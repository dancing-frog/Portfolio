import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import CustomShaderMaterial from 'three-custom-shader-material'
import { easing } from 'maath'
import StudioChromeEnvironment from './StudioChromeEnvironment.jsx'
import {
  CANVAS_RESIZE_CONFIG, CHROME_CSM_PROPS, CHROME_GL_CONFIG, HERO_SWEEP_REFERENCE_WIDTH, PARALLAX_CONFIG,
  bindContextLost, computeTargetTilt, createChromeBorderGeometry, createChromeSweepUniforms,
  stepBakeFrame, supportsWebGL, syncChromeUniforms,
} from './heroChromeConfig.js'

const BASE_ENV_PITCH = 0.26, BORDER_LIGHT_Z = [14, 12]

function ChromeBorderMesh({ width, height, pointerRef, active, reducedMotion, onBaked }) {
  const matRef = useRef(null), matRefs = useRef([matRef]), tiltScratch = useRef([0, 0, 0]), targetScratch = useRef([0, 0, 0])
  const bakeRef = useRef({ frames: 0, done: false })
  const envEulerRef = useRef(new THREE.Euler(BASE_ENV_PITCH, 0, 0))
  const scene = useThree((s) => s.scene), invalidate = useThree((s) => s.invalidate)
  const [initialUniforms] = useState(createChromeSweepUniforms)
  const geometry = useMemo(() => createChromeBorderGeometry(width, height, 14), [width, height])
  const sweepScale = Math.max(width, 64) / HERO_SWEEP_REFERENCE_WIDTH

  useEffect(() => () => geometry.dispose(), [geometry])
  useEffect(() => {
    if (reducedMotion) {
      syncChromeUniforms(matRefs.current, { time: 0, lockupScale: sweepScale, sweepEnabled: 0 })
      envEulerRef.current.set(BASE_ENV_PITCH, 0, 0)
      scene.environmentRotation?.set(BASE_ENV_PITCH, 0, 0)
    } else {
      syncChromeUniforms(matRefs.current, { lockupScale: sweepScale, sweepEnabled: 1 })
      scene.environmentRotation?.copy(envEulerRef.current)
    }
    invalidate()
  }, [sweepScale, reducedMotion, active, scene, invalidate])

  useFrame((_, rawDelta) => {
    stepBakeFrame(bakeRef.current, onBaked, invalidate)
    if (reducedMotion) { syncChromeUniforms(matRefs.current, { time: 0, lockupScale: sweepScale, sweepEnabled: 0 }); return }
    if (!active) { syncChromeUniforms(matRefs.current, { lockupScale: sweepScale }); return }
    const elapsed = performance.now() * 0.001
    syncChromeUniforms(matRefs.current, { time: elapsed, lockupScale: sweepScale, sweepEnabled: 1 })
    const [rotX, rotY] = computeTargetTilt(elapsed, pointerRef.current, PARALLAX_CONFIG.maxRotationY, PARALLAX_CONFIG.idleRotYAmplitude, tiltScratch.current)
    const t = targetScratch.current
    t[0] = BASE_ENV_PITCH + rotX * 2.4; t[1] = rotY * 2.4; t[2] = 0
    easing.dampE(envEulerRef.current, t, PARALLAX_CONFIG.rotationSmoothTime, Math.min(rawDelta, 0.05))
    scene.environmentRotation?.copy(envEulerRef.current)
  })

  return <mesh geometry={geometry}><CustomShaderMaterial ref={matRef} uniforms={initialUniforms} {...CHROME_CSM_PROPS} /></mesh>
}

export default function ChromeFrameBorder({ width, height, pointerRef, active = true, reducedMotion = false, mount3d = true }) {
  const [webglReady, setWebglReady] = useState(supportsWebGL)
  const [envBaked, setEnvBaked] = useState(false)
  const handleEnvBaked = useCallback(() => setEnvBaked(true), [])
  if (!webglReady || !mount3d || width < 64 || height < 64) return null

  return (
    <div className="chrome-border-wrap" aria-hidden="true">
      <StudioChromeEnvironment boundary>
        <Canvas
          orthographic
          dpr={[1, 2]}
          frameloop={(!active || reducedMotion) && envBaked ? 'demand' : 'always'}
          resize={CANVAS_RESIZE_CONFIG}
          camera={{ position: [0, 0, 40], near: 0.1, far: 100, zoom: 1 }}
          gl={CHROME_GL_CONFIG}
          style={{ pointerEvents: 'none' }}
          onCreated={bindContextLost(setWebglReady)}
        >
          <StudioChromeEnvironment resolution={256} lightZ={BORDER_LIGHT_Z}>
            <ChromeBorderMesh width={width} height={height} pointerRef={pointerRef} active={active} reducedMotion={reducedMotion} onBaked={handleEnvBaked} />
          </StudioChromeEnvironment>
        </Canvas>
      </StudioChromeEnvironment>
    </div>
  )
}
