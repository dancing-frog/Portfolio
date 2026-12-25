import { Component, Suspense, memo, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Environment, Lightformer, Text3D } from '@react-three/drei'
import CustomShaderMaterial from 'three-custom-shader-material'
import { easing } from 'maath'
import {
  CAMERA_FOV,
  CAMERA_Z,
  CHROME_MATERIAL_PARAMS,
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
  parseSterionFont,
  smoothBevelNormals,
  supportsWebGL,
} from './heroChromeConfig.js'

const STERION_FONT_URL = `${import.meta.env.BASE_URL}fonts/Sterion.ttf`
const STUDIO_HDRI_URL = `${import.meta.env.BASE_URL}hdri/studio_small_03_1k.hdr`
const MAX_FRAME_DELTA = 0.05
const ENV_BAKE_FRAMES = 4
const STUDIO_ENV_RESOLUTION = 512
const CHROME_SHADER_CACHE_KEY = () => 'sterion-liquid-chrome-sweep-v3'
// Disable scroll-triggered getBoundingClientRect() re-measures so App's scale3d depth-zoom never resizes the WebGL canvas
const CANVAS_RESIZE_CONFIG = Object.freeze({ scroll: false, offsetSize: true })

let cachedFontPromise = null

function loadSterionAssets() {
  if (!cachedFontPromise) {
    cachedFontPromise = fetch(STERION_FONT_URL)
      .then((res) => {
        if (!res.ok) throw new Error(`Failed to fetch Sterion font (${res.status})`)
        return res.arrayBuffer()
      })
      .then((buffer) => {
        const { fontData } = parseSterionFont(buffer)
        const layout = computeLockupLayout(fontData)
        return { fontData, layout }
      })
      .catch((err) => {
        cachedFontPromise = null
        throw err
      })
  }
  return cachedFontPromise
}

function syncMaterialUniforms(matRefs, { time, lockupScale, sweepEnabled }) {
  for (const ref of matRefs) {
    const u = ref.current?.uniforms
    if (!u) continue
    if (time !== undefined && u.uTime) u.uTime.value = time
    if (lockupScale !== undefined && u.uLockupScale) u.uLockupScale.value = lockupScale
    if (sweepEnabled !== undefined && u.uSweepEnabled) u.uSweepEnabled.value = sweepEnabled
  }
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

const StudioChromeEnvironment = memo(function StudioChromeEnvironment() {
  return (
    <Environment resolution={STUDIO_ENV_RESOLUTION} frames={ENV_BAKE_FRAMES} files={STUDIO_HDRI_URL}>
      {/* Blazing overhead & front-upper softboxes so ~75-80% reads as high-value platinum chrome */}
      <Lightformer
        form="rect"
        intensity={5.6}
        color="#ffffff"
        position={[0, 7.5, 4.5]}
        rotation={[Math.PI * 0.36, 0, 0]}
        scale={[26, 9.5, 1]}
      />
      <Lightformer
        form="rect"
        intensity={6.2}
        color="#ffffff"
        position={[0, 2.4, 9.5]}
        rotation={[0.16, Math.PI, 0]}
        scale={[24, 6.2, 1]}
      />
      <Lightformer
        form="rect"
        intensity={3.6}
        color="#f2f7ff"
        position={[0, -5.8, 7.5]}
        rotation={[-0.45, Math.PI, 0]}
        scale={[24, 4.8, 1]}
      />
      {/* Crisp left & right vertical rim softboxes illuminating Sterion's angled edges */}
      <Lightformer
        form="rect"
        intensity={5.4}
        color="#ffffff"
        position={[-11.5, 1.4, 4.2]}
        rotation={[0, Math.PI * 0.42, 0]}
        scale={[7.5, 14, 1]}
      />
      <Lightformer
        form="rect"
        intensity={5.4}
        color="#ffffff"
        position={[11.5, 1.4, 4.2]}
        rotation={[0, -Math.PI * 0.42, 0]}
        scale={[7.5, 14, 1]}
      />
      {/* High-contrast upper specular strip behind-top for back bevel shoulders */}
      <Lightformer
        form="rect"
        intensity={4.2}
        color="#ffffff"
        position={[0, 9, -6]}
        rotation={[Math.PI * 0.65, 0, 0]}
        scale={[22, 6, 1]}
      />

      {/* Stark pure-black negative-fill strips carving razor-crisp dark liquid bevel creases */}
      <Lightformer
        form="rect"
        intensity={1}
        color="#000000"
        position={[0, -0.55, 8.2]}
        rotation={[0, Math.PI, -0.05]}
        scale={[26, 0.95, 1]}
      />
      <Lightformer
        form="rect"
        intensity={1}
        color="#000000"
        position={[-6.2, 4.8, 7.6]}
        rotation={[0.25, Math.PI + 0.18, 0.34]}
        scale={[11, 0.82, 1]}
      />
      <Lightformer
        form="rect"
        intensity={1}
        color="#000000"
        position={[6.4, -3.2, 7.6]}
        rotation={[-0.22, Math.PI - 0.18, -0.28]}
        scale={[11, 0.88, 1]}
      />
      <Lightformer
        form="rect"
        intensity={1}
        color="#000000"
        position={[-8.8, 0.5, 6.2]}
        rotation={[0, Math.PI * 0.72, 0]}
        scale={[1.4, 14, 1]}
      />
      <Lightformer
        form="rect"
        intensity={1}
        color="#000000"
        position={[8.8, 0.5, 6.2]}
        rotation={[0, -Math.PI * 0.72, 0]}
        scale={[1.4, 14, 1]}
      />
    </Environment>
  )
})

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
      syncMaterialUniforms(matRefs, { time: 0, lockupScale, sweepEnabled: 0 })
      if (rootGroupRef.current) rootGroupRef.current.rotation.set(0, 0, 0)
      if (line1GroupRef.current) line1GroupRef.current.position.set(0, layout.line1BaselineY, PARALLAX_CONFIG.line1BaseZ)
      if (line2GroupRef.current) line2GroupRef.current.position.set(0, layout.line2BaselineY, PARALLAX_CONFIG.line2BaseZ)
    } else {
      syncMaterialUniforms(matRefs, { lockupScale, sweepEnabled: 1 })
    }
    invalidate()
  }, [lockupScale, reducedMotion, layout, invalidate])

  useFrame((_, rawDelta) => {
    const delta = Math.min(rawDelta, MAX_FRAME_DELTA)
    const matRefs = [line1MatRef, commaMatRef, line2MatRef]

    if (reducedMotion) {
      syncMaterialUniforms(matRefs, { time: 0, lockupScale, sweepEnabled: 0 })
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
    syncMaterialUniforms(matRefs, { time: elapsed, lockupScale, sweepEnabled: 1 })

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
    loadSterionAssets()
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
                <StudioChromeEnvironment />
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
