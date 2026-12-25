import { Component, Suspense, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Text3D } from '@react-three/drei'
import CustomShaderMaterial from 'three-custom-shader-material'
import { easing } from 'maath'
import StudioChromeEnvironment from './StudioChromeEnvironment.jsx'
import {
  CAMERA_FOV,
  CAMERA_Z,
  CANVAS_RESIZE_CONFIG,
  CHROME_MATERIAL_PARAMS,
  CHROME_SHADER_CACHE_KEY,
  CHROME_SWEEP_FRAGMENT_SHADER,
  CHROME_SWEEP_PATCH_MAP,
  CHROME_SWEEP_VERTEX_SHADER,
  HERO_COMMA,
  HERO_LINE_1,
  HERO_LINE_2,
  PARALLAX_CONFIG,
  STERION_TEXT_OPTIONS,
  computeLockupLayout,
  computeResponsiveScale,
  createChromeSweepUniforms,
  loadSterionFontData,
  smoothBevelNormals,
  supportsWebGL,
  syncChromeUniforms,
} from './heroChromeConfig.js'

const STERION_FONT_URL = `${import.meta.env.BASE_URL}fonts/Sterion.ttf`
const MAX_FRAME_DELTA = 0.05
const ENV_BAKE_FRAMES = 4
const STUDIO_ENV_RESOLUTION = 512

let cachedHeroBundlePromise = null

function loadHeroAssets() {
  if (!cachedHeroBundlePromise) {
    cachedHeroBundlePromise = loadSterionFontData(STERION_FONT_URL)
      .then((fontData) => ({ fontData, layout: computeLockupLayout(fontData) }))
      .catch((err) => {
        cachedHeroBundlePromise = null
        throw err
      })
  }
  return cachedHeroBundlePromise
}

class HeroCanvasBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false }
  }

  static getDerivedStateFromError() {
    return { hasError: true }
  }

  render() {
    if (this.state.hasError) return this.props.fallback
    return this.props.children
  }
}

function HeroFallbackLockup() {
  return (
    <div className="hero-fallback" aria-hidden="true">
      <span className="hero-fallback-line hero-fallback-line--first">
        {HERO_LINE_1}
        <span className="hero-fallback-comma">{HERO_COMMA}</span>
      </span>
      <span className="hero-fallback-line">{HERO_LINE_2}</span>
    </div>
  )
}

function SterionChromeLockup({ fontData, layout, pointerRef, scrollProgressRef, reducedMotion, onBaked }) {
  const rootGroupRef = useRef(null)
  const line1GroupRef = useRef(null)
  const line2GroupRef = useRef(null)
  const line1MeshRef = useRef(null)
  const commaMeshRef = useRef(null)
  const line2MeshRef = useRef(null)
  const line1MatRef = useRef(null)
  const commaMatRef = useRef(null)
  const line2MatRef = useRef(null)
  const elapsedTimeRef = useRef(0)
  const bakeFramesRef = useRef(0)
  const bakedSignaledRef = useRef(false)

  const viewport = useThree((state) => state.viewport)
  const invalidate = useThree((state) => state.invalidate)
  const [initialUniforms] = useState(() => createChromeSweepUniforms())
  const lockupScale = computeResponsiveScale(viewport.width, viewport.height, layout)

  useLayoutEffect(() => {
    const meshes = [line1MeshRef.current, commaMeshRef.current, line2MeshRef.current]
    for (const mesh of meshes) {
      const prev = mesh?.geometry
      if (prev && !prev.userData?.creasedNormalsApplied) {
        mesh.geometry = smoothBevelNormals(prev)
        prev.dispose()
      }
    }
    invalidate()
  }, [fontData, invalidate])

  useEffect(() => {
    const matRefs = [line1MatRef, commaMatRef, line2MatRef]
    if (reducedMotion) {
      elapsedTimeRef.current = 0
      syncChromeUniforms(matRefs, { time: 0, lockupScale, sweepEnabled: 0 })
      if (rootGroupRef.current) rootGroupRef.current.rotation.set(0, 0, 0)
      if (line1GroupRef.current) line1GroupRef.current.position.set(0, layout.line1BaselineY, PARALLAX_CONFIG.line1BaseZ)
      if (line2GroupRef.current) line2GroupRef.current.position.set(0, layout.line2BaselineY, PARALLAX_CONFIG.line2BaseZ)
    } else {
      syncChromeUniforms(matRefs, { lockupScale, sweepEnabled: 1 })
    }
    invalidate()
  }, [lockupScale, reducedMotion, layout, invalidate])

  useFrame((_, rawDelta) => {
    const delta = Math.min(rawDelta, MAX_FRAME_DELTA)
    const matRefs = [line1MatRef, commaMatRef, line2MatRef]

    if (reducedMotion) {
      syncChromeUniforms(matRefs, { time: 0, lockupScale, sweepEnabled: 0 })
      if (!bakedSignaledRef.current) {
        bakeFramesRef.current += 1
        if (bakeFramesRef.current > ENV_BAKE_FRAMES) {
          bakedSignaledRef.current = true
          onBaked?.()
        } else {
          invalidate()
        }
      }
      return
    }

    elapsedTimeRef.current += delta
    const elapsed = elapsedTimeRef.current
    syncChromeUniforms(matRefs, { time: elapsed, lockupScale, sweepEnabled: 1 })

    const px = pointerRef.current.x
    const py = pointerRef.current.y
    const scrollP = scrollProgressRef?.current ?? 0

    // Autonomous gentle chrome sway keeps liquid reflections gliding visibly even at rest
    const idleRotY = Math.sin(elapsed * PARALLAX_CONFIG.idleRotYSpeed) * PARALLAX_CONFIG.idleRotYAmplitude
    const idleRotX = Math.cos(elapsed * PARALLAX_CONFIG.idleRotXSpeed) * PARALLAX_CONFIG.idleRotXAmplitude
    const idleFloat1Y = Math.sin(elapsed * PARALLAX_CONFIG.idleFloatSpeed) * PARALLAX_CONFIG.idleLine1FloatY
    const idleFloat2Y = Math.sin(elapsed * PARALLAX_CONFIG.idleFloatSpeed - 0.65) * PARALLAX_CONFIG.idleLine2FloatY

    if (rootGroupRef.current) {
      const targetRotY = THREE.MathUtils.clamp(
        px * PARALLAX_CONFIG.maxRotationY + idleRotY,
        -PARALLAX_CONFIG.maxRotationY,
        PARALLAX_CONFIG.maxRotationY,
      )
      const targetRotX = THREE.MathUtils.clamp(
        -py * PARALLAX_CONFIG.maxRotationX + idleRotX,
        -PARALLAX_CONFIG.maxRotationX,
        PARALLAX_CONFIG.maxRotationX,
      )
      easing.dampE(
        rootGroupRef.current.rotation,
        [targetRotX, targetRotY, 0],
        PARALLAX_CONFIG.rotationSmoothTime,
        delta,
      )
    }

    if (line1GroupRef.current) {
      easing.damp3(
        line1GroupRef.current.position,
        [
          px * PARALLAX_CONFIG.line1PointerX,
          layout.line1BaselineY + idleFloat1Y + py * PARALLAX_CONFIG.line1PointerY + scrollP * PARALLAX_CONFIG.scrollSepLine1Y,
          PARALLAX_CONFIG.line1BaseZ + scrollP * PARALLAX_CONFIG.scrollSepLine1Z,
        ],
        PARALLAX_CONFIG.line1SmoothTime,
        delta,
      )
    }

    if (line2GroupRef.current) {
      easing.damp3(
        line2GroupRef.current.position,
        [
          px * PARALLAX_CONFIG.line2PointerX,
          layout.line2BaselineY + idleFloat2Y + py * PARALLAX_CONFIG.line2PointerY + scrollP * PARALLAX_CONFIG.scrollSepLine2Y,
          PARALLAX_CONFIG.line2BaseZ + scrollP * PARALLAX_CONFIG.scrollSepLine2Z,
        ],
        PARALLAX_CONFIG.line2SmoothTime,
        delta,
      )
    }
  })

  const renderChromeMaterial = (matRef) => (
    <CustomShaderMaterial
      ref={matRef}
      baseMaterial={THREE.MeshPhysicalMaterial}
      vertexShader={CHROME_SWEEP_VERTEX_SHADER}
      fragmentShader={CHROME_SWEEP_FRAGMENT_SHADER}
      patchMap={CHROME_SWEEP_PATCH_MAP}
      uniforms={initialUniforms}
      cacheKey={CHROME_SHADER_CACHE_KEY}
      {...CHROME_MATERIAL_PARAMS}
    />
  )

  return (
    <group ref={rootGroupRef} scale={lockupScale}>
      <group ref={line1GroupRef} position={[0, layout.line1BaselineY, PARALLAX_CONFIG.line1BaseZ]}>
        <Text3D
          ref={line1MeshRef}
          font={fontData}
          position={[layout.line1OffsetX, 0, layout.offsetZ]}
          {...STERION_TEXT_OPTIONS}
        >
          {HERO_LINE_1}
          {renderChromeMaterial(line1MatRef)}
        </Text3D>
        <Text3D
          ref={commaMeshRef}
          font={fontData}
          position={[layout.commaOffsetX, 0, layout.offsetZ]}
          {...STERION_TEXT_OPTIONS}
        >
          {HERO_COMMA}
          {renderChromeMaterial(commaMatRef)}
        </Text3D>
      </group>

      <group ref={line2GroupRef} position={[0, layout.line2BaselineY, PARALLAX_CONFIG.line2BaseZ]}>
        <Text3D
          ref={line2MeshRef}
          font={fontData}
          position={[layout.line2OffsetX, 0, layout.offsetZ]}
          {...STERION_TEXT_OPTIONS}
        >
          {HERO_LINE_2}
          {renderChromeMaterial(line2MatRef)}
        </Text3D>
      </group>
    </group>
  )
}

export default function ChromeHeroText({ title, scrollProgressRef }) {
  const [webglReady, setWebglReady] = useState(supportsWebGL)
  const [fontBundle, setFontBundle] = useState(null)
  const [fontFailed, setFontFailed] = useState(false)
  const [reducedMotion, setReducedMotion] = useState(() =>
    typeof window !== 'undefined' && typeof matchMedia === 'function'
      ? matchMedia('(prefers-reduced-motion: reduce)').matches
      : false,
  )
  const [envBaked, setEnvBaked] = useState(false)
  const pointerRef = useRef({ x: 0, y: 0 })
  const handleEnvBaked = useCallback(() => setEnvBaked(true), [])

  useEffect(() => {
    if (typeof window === 'undefined' || typeof matchMedia !== 'function') return undefined
    const query = matchMedia('(prefers-reduced-motion: reduce)')
    const onMotionChange = (e) => {
      setReducedMotion(e.matches)
      if (!e.matches) setEnvBaked(false)
    }
    query.addEventListener('change', onMotionChange)
    return () => query.removeEventListener('change', onMotionChange)
  }, [])

  useEffect(() => {
    if (!webglReady) return undefined
    let active = true
    loadHeroAssets()
      .then((bundle) => {
        if (active) setFontBundle(bundle)
      })
      .catch(() => {
        if (active) setFontFailed(true)
      })
    return () => {
      active = false
    }
  }, [webglReady])

  useEffect(() => {
    if (!webglReady || reducedMotion) {
      pointerRef.current.x = 0
      pointerRef.current.y = 0
      return undefined
    }
    const onPointerMove = (e) => {
      if (e.pointerType === 'touch') return
      const w = window.innerWidth || 1
      const h = window.innerHeight || 1
      pointerRef.current.x = (e.clientX / w) * 2 - 1
      pointerRef.current.y = -(e.clientY / h) * 2 + 1
    }
    const onPointerReset = () => {
      pointerRef.current.x = 0
      pointerRef.current.y = 0
    }
    const root = document.documentElement
    window.addEventListener('pointermove', onPointerMove, { passive: true })
    window.addEventListener('blur', onPointerReset)
    root.addEventListener('mouseleave', onPointerReset)
    return () => {
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('blur', onPointerReset)
      root.removeEventListener('mouseleave', onPointerReset)
    }
  }, [webglReady, reducedMotion])

  const showCanvas = webglReady && !fontFailed && Boolean(fontBundle)
  const showFallback = !webglReady || fontFailed
  const frameloopMode = reducedMotion && envBaked ? 'demand' : 'always'

  return (
    <div className="hero-lockup">
      <div className="sr-only"><h1>{title}</h1></div>
      {showCanvas ? (
        <div className="hero-canvas-wrap" aria-hidden="true">
          <HeroCanvasBoundary fallback={<HeroFallbackLockup />}>
            <Canvas
              dpr={[1, 2]}
              frameloop={frameloopMode}
              resize={CANVAS_RESIZE_CONFIG}
              camera={{ position: [0, 0, CAMERA_Z], fov: CAMERA_FOV, near: 0.1, far: 100 }}
              gl={{
                alpha: true,
                antialias: true,
                powerPreference: 'high-performance',
                toneMapping: THREE.ACESFilmicToneMapping,
                toneMappingExposure: 1.08,
              }}
              style={{ pointerEvents: 'none' }}
              onCreated={({ gl }) => {
                gl.domElement.addEventListener(
                  'webglcontextlost',
                  (ev) => {
                    ev.preventDefault()
                    setWebglReady(false)
                  },
                  { once: true },
                )
              }}
            >
              <directionalLight position={[4, 7, 10]} intensity={1.6} color="#ffffff" />
              <directionalLight position={[-6, -2, 8]} intensity={0.85} color="#e8f3ff" />
              <Suspense fallback={null}>
                <StudioChromeEnvironment resolution={STUDIO_ENV_RESOLUTION} frames={ENV_BAKE_FRAMES} />
                <SterionChromeLockup
                  fontData={fontBundle.fontData}
                  layout={fontBundle.layout}
                  pointerRef={pointerRef}
                  scrollProgressRef={scrollProgressRef}
                  reducedMotion={reducedMotion}
                  onBaked={handleEnvBaked}
                />
              </Suspense>
            </Canvas>
          </HeroCanvasBoundary>
        </div>
      ) : showFallback ? (
        <HeroFallbackLockup />
      ) : null}
    </div>
  )
}
