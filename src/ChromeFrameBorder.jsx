import { Component, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import CustomShaderMaterial from 'three-custom-shader-material'
import { easing } from 'maath'
import StudioChromeEnvironment from './StudioChromeEnvironment.jsx'
import {
  CANVAS_RESIZE_CONFIG,
  CHROME_MATERIAL_PARAMS,
  CHROME_SHADER_CACHE_KEY,
  CHROME_SWEEP_FRAGMENT_SHADER,
  CHROME_SWEEP_PATCH_MAP,
  CHROME_SWEEP_VERTEX_SHADER,
  HERO_SWEEP_REFERENCE_WIDTH,
  PARALLAX_CONFIG,
  createChromeBorderGeometry,
  createChromeSweepUniforms,
  supportsWebGL,
  syncChromeUniforms,
} from './heroChromeConfig.js'

const MAX_FRAME_DELTA = 0.05
const ENV_BAKE_FRAMES = 4
const BORDER_ENV_RESOLUTION = 256
const BORDER_RADIUS_PX = 14
const BASE_ENV_PITCH = 0.26
const ENV_REFLECTION_GAIN = 2.4

class BorderCanvasBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false }
  }

  static getDerivedStateFromError() {
    return { hasError: true }
  }

  render() {
    if (this.state.hasError) return null
    return this.props.children
  }
}

function ChromeBorderMesh({ width, height, pointerRef, active, reducedMotion, onBaked }) {
  const matRef = useRef(null)
  const bakeFramesRef = useRef(0)
  const bakedRef = useRef(false)
  const envEulerRef = useRef(new THREE.Euler(BASE_ENV_PITCH, 0, 0))

  const scene = useThree((state) => state.scene)
  const invalidate = useThree((state) => state.invalidate)
  const [initialUniforms] = useState(() => createChromeSweepUniforms())

  const geometry = useMemo(
    () => createChromeBorderGeometry(width, height, BORDER_RADIUS_PX),
    [width, height],
  )
  const normalizedSweepScale = Math.max(width, 64) / HERO_SWEEP_REFERENCE_WIDTH

  useEffect(() => () => geometry.dispose(), [geometry])

  useEffect(() => {
    const matRefs = [matRef]
    if (reducedMotion) {
      syncChromeUniforms(matRefs, { time: 0, lockupScale: normalizedSweepScale, sweepEnabled: 0 })
      envEulerRef.current.set(BASE_ENV_PITCH, 0, 0)
      scene.environmentRotation?.set(BASE_ENV_PITCH, 0, 0)
    } else {
      syncChromeUniforms(matRefs, { lockupScale: normalizedSweepScale, sweepEnabled: 1 })
      scene.environmentRotation?.copy(envEulerRef.current)
    }
    invalidate()
  }, [normalizedSweepScale, reducedMotion, active, scene, invalidate])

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

    // Shared performance clock keeps rainbow & dark-mercury sweep in exact phase with the 3D heading
    const elapsed = performance.now() * 0.001
    syncChromeUniforms(matRefs, { time: elapsed, lockupScale: normalizedSweepScale, sweepEnabled: 1 })

    // Rotate the studio reflection map in sync with panel tilt so liquid highlights glide along the 3D bevels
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
      envEulerRef.current,
      [BASE_ENV_PITCH + targetRotX * ENV_REFLECTION_GAIN, targetRotY * ENV_REFLECTION_GAIN, 0],
      PARALLAX_CONFIG.rotationSmoothTime,
      delta,
    )
    scene.environmentRotation?.copy(envEulerRef.current)
  })

  return (
    <mesh geometry={geometry}>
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
    </mesh>
  )
}

export default function ChromeFrameBorder({ width, height, pointerRef, active = true, reducedMotion = false }) {
  const [webglReady, setWebglReady] = useState(supportsWebGL)
  const [envBaked, setEnvBaked] = useState(false)
  const handleEnvBaked = useCallback(() => setEnvBaked(true), [])

  if (!webglReady || width < 64 || height < 64) return null

  const frameloopMode = (!active || reducedMotion) && envBaked ? 'demand' : 'always'

  return (
    <div className="about-chrome-border-wrap" aria-hidden="true">
      <BorderCanvasBoundary>
        <Canvas
          orthographic
          dpr={[1, 2]}
          frameloop={frameloopMode}
          resize={CANVAS_RESIZE_CONFIG}
          camera={{ position: [0, 0, 40], near: 0.1, far: 100, zoom: 1 }}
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
          <directionalLight position={[4, 7, 14]} intensity={1.6} color="#ffffff" />
          <directionalLight position={[-6, -2, 12]} intensity={0.85} color="#e8f3ff" />
          <Suspense fallback={null}>
            <StudioChromeEnvironment resolution={BORDER_ENV_RESOLUTION} frames={ENV_BAKE_FRAMES} />
            <ChromeBorderMesh
              width={width}
              height={height}
              pointerRef={pointerRef}
              active={active}
              reducedMotion={reducedMotion}
              onBaked={handleEnvBaked}
            />
          </Suspense>
        </Canvas>
      </BorderCanvasBoundary>
    </div>
  )
}
