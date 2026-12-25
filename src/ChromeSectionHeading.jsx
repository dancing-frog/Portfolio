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
  HERO_SWEEP_REFERENCE_WIDTH,
  PARALLAX_CONFIG,
  STERION_TEXT_OPTIONS,
  computeSingleLineLayout,
  createChromeSweepUniforms,
  loadSterionFontData,
  smoothBevelNormals,
  supportsWebGL,
  syncChromeUniforms,
} from './heroChromeConfig.js'

const STERION_FONT_URL = `${import.meta.env.BASE_URL}fonts/Sterion.ttf`
const MAX_FRAME_DELTA = 0.05
const ENV_BAKE_FRAMES = 4
const HEADING_ENV_RESOLUTION = 256
const HEADING_WIDTH_FIT = 0.84
const HEADING_HEIGHT_FIT = 0.62

class HeadingCanvasBoundary extends Component {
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

function HeadingFallback({ title }) {
  return (
    <span className="chrome-heading-fallback" aria-hidden="true">
      {title}
    </span>
  )
}

function SterionChromeWord({ title, fontData, layout, pointerRef, reducedMotion, active, onBaked }) {
  const groupRef = useRef(null)
  const meshRef = useRef(null)
  const matRef = useRef(null)
  const elapsedRef = useRef(0)
  const bakeFramesRef = useRef(0)
  const bakedRef = useRef(false)

  const viewport = useThree((state) => state.viewport)
  const invalidate = useThree((state) => state.invalidate)
  const [initialUniforms] = useState(() => createChromeSweepUniforms())

  const wordScale = Math.min(
    (viewport.width * HEADING_WIDTH_FIT) / Math.max(layout.width + 0.5, 1),
    (viewport.height * HEADING_HEIGHT_FIT) / Math.max(layout.height + 0.3, 1),
  )
  // Normalize sweep coordinate span so the rainbow & dark streaks travel identically to the Hero lockup
  const normalizedSweepScale = wordScale * (layout.width / HERO_SWEEP_REFERENCE_WIDTH)

  useLayoutEffect(() => {
    const prev = meshRef.current?.geometry
    if (prev && !prev.userData?.creasedNormalsApplied) {
      meshRef.current.geometry = smoothBevelNormals(prev)
      prev.dispose()
    }
    invalidate()
  }, [fontData, title, invalidate])

  useEffect(() => {
    const matRefs = [matRef]
    if (reducedMotion) {
      elapsedRef.current = 0
      syncChromeUniforms(matRefs, { time: 0, lockupScale: normalizedSweepScale, sweepEnabled: 0 })
      if (groupRef.current) groupRef.current.rotation.set(0, 0, 0)
    } else {
      syncChromeUniforms(matRefs, { lockupScale: normalizedSweepScale, sweepEnabled: 1 })
    }
    invalidate()
  }, [normalizedSweepScale, reducedMotion, active, invalidate])

  useFrame((_, rawDelta) => {
    const delta = Math.min(rawDelta, MAX_FRAME_DELTA)
    const matRefs = [matRef]

    if (!bakedRef.current) {
      bakeFramesRef.current += 1
      if (bakeFramesRef.current > ENV_BAKE_FRAMES) {
        bakedRef.current = true
        onBaked?.()
      } else {
        invalidate()
      }
    }

    if (reducedMotion) {
      syncChromeUniforms(matRefs, { time: 0, lockupScale: normalizedSweepScale, sweepEnabled: 0 })
      return
    }

    if (!active) {
      syncChromeUniforms(matRefs, { lockupScale: normalizedSweepScale })
      return
    }

    elapsedRef.current += delta
    const elapsed = elapsedRef.current
    syncChromeUniforms(matRefs, { time: elapsed, lockupScale: normalizedSweepScale, sweepEnabled: 1 })

    if (groupRef.current) {
      const idleRotY = Math.sin(elapsed * PARALLAX_CONFIG.idleRotYSpeed) * PARALLAX_CONFIG.idleRotYAmplitude
      const idleRotX = Math.cos(elapsed * PARALLAX_CONFIG.idleRotXSpeed) * PARALLAX_CONFIG.idleRotXAmplitude
      const targetRotY = THREE.MathUtils.clamp(
        pointerRef.current.x * PARALLAX_CONFIG.maxRotationY + idleRotY,
        -PARALLAX_CONFIG.maxRotationY,
        PARALLAX_CONFIG.maxRotationY,
      )
      const targetRotX = THREE.MathUtils.clamp(
        -pointerRef.current.y * PARALLAX_CONFIG.maxRotationX + idleRotX,
        -PARALLAX_CONFIG.maxRotationX,
        PARALLAX_CONFIG.maxRotationX,
      )
      easing.dampE(
        groupRef.current.rotation,
        [targetRotX, targetRotY, 0],
        PARALLAX_CONFIG.rotationSmoothTime,
        delta,
      )
    }
  })

  return (
    <group ref={groupRef} scale={wordScale}>
      <Text3D
        ref={meshRef}
        font={fontData}
        position={[layout.offsetX, layout.offsetY, layout.offsetZ]}
        {...STERION_TEXT_OPTIONS}
      >
        {title}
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
      </Text3D>
    </group>
  )
}

export default function ChromeSectionHeading({ title, active = true }) {
  const [webglReady, setWebglReady] = useState(supportsWebGL)
  const [fontBundle, setFontBundle] = useState(null)
  const [fontFailed, setFontFailed] = useState(false)
  const [envBaked, setEnvBaked] = useState(false)
  const [reducedMotion, setReducedMotion] = useState(() =>
    typeof window !== 'undefined' && typeof matchMedia === 'function'
      ? matchMedia('(prefers-reduced-motion: reduce)').matches
      : false,
  )
  const pointerRef = useRef({ x: 0, y: 0 })
  const handleEnvBaked = useCallback(() => setEnvBaked(true), [])

  useEffect(() => {
    if (typeof window === 'undefined' || typeof matchMedia !== 'function') return undefined
    const query = matchMedia('(prefers-reduced-motion: reduce)')
    const onMotionChange = (e) => setReducedMotion(e.matches)
    query.addEventListener('change', onMotionChange)
    return () => query.removeEventListener('change', onMotionChange)
  }, [])

  useEffect(() => {
    if (!webglReady) return undefined
    let mounted = true
    loadSterionFontData(STERION_FONT_URL)
      .then((fontData) => {
        if (!mounted) return
        setFontBundle({ fontData, layout: computeSingleLineLayout(fontData, title) })
      })
      .catch(() => {
        if (mounted) setFontFailed(true)
      })
    return () => {
      mounted = false
    }
  }, [webglReady, title])

  useEffect(() => {
    if (!webglReady || reducedMotion || !active) {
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
  }, [webglReady, reducedMotion, active])

  const showCanvas = webglReady && !fontFailed && Boolean(fontBundle)
  const showFallback = !webglReady || fontFailed
  const frameloopMode = (!active || reducedMotion) && envBaked ? 'demand' : 'always'

  return (
    <div className="chrome-heading">
      <div className="sr-only"><h2>{title}</h2></div>
      {showCanvas ? (
        <div className="chrome-heading-canvas" aria-hidden="true">
          <HeadingCanvasBoundary fallback={<HeadingFallback title={title} />}>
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
                <StudioChromeEnvironment resolution={HEADING_ENV_RESOLUTION} frames={ENV_BAKE_FRAMES} />
                <SterionChromeWord
                  title={title}
                  fontData={fontBundle.fontData}
                  layout={fontBundle.layout}
                  pointerRef={pointerRef}
                  reducedMotion={reducedMotion}
                  active={active}
                  onBaked={handleEnvBaked}
                />
              </Suspense>
            </Canvas>
          </HeadingCanvasBoundary>
        </div>
      ) : showFallback ? (
        <HeadingFallback title={title} />
      ) : null}
    </div>
  )
}
