import { useCallback, useEffect, useRef, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import CustomShaderMaterial from 'three-custom-shader-material'
import { easing } from 'maath'
import StudioChromeEnvironment from './StudioChromeEnvironment.jsx'
import {
  CANVAS_RESIZE_CONFIG, CHROME_CSM_PROPS, CHROME_GL_CONFIG, HERO_SWEEP_REFERENCE_WIDTH, PARALLAX_CONFIG,
  bindContextLost, bindNormalizedPointer, computeTargetTilt, createChromeSweepUniforms,
  getReducedMotion, getSterionWordBundle, loadSterionFontData,
  resetPointer, stepBakeFrame, subscribeReducedMotion, supportsWebGL, syncChromeUniforms,
} from './heroChromeConfig.js'

const STERION_FONT_URL = `${import.meta.env.BASE_URL}fonts/Sterion.ttf`

function SterionChromeWord({ bundle, pointerRef, reducedMotion, active, onBaked }) {
  const groupRef = useRef(null), matRef = useRef(null), matRefs = useRef([matRef])
  const tiltScratch = useRef([0, 0, 0]), bakeRef = useRef({ frames: 0, done: false })
  const { geometry, layout } = bundle
  const viewport = useThree((s) => s.viewport), invalidate = useThree((s) => s.invalidate)
  const [initialUniforms] = useState(createChromeSweepUniforms)
  const wordScale = Math.min((viewport.width * 0.9) / Math.max(layout.width + 0.5, 1), (viewport.height * 0.72) / Math.max(layout.height + 0.3, 1))
  const sweepScale = wordScale * (layout.width / HERO_SWEEP_REFERENCE_WIDTH)

  useEffect(() => {
    if (reducedMotion) { syncChromeUniforms(matRefs.current, { time: 0, lockupScale: sweepScale, sweepEnabled: 0 }); groupRef.current?.rotation.set(0, 0, 0) }
    else syncChromeUniforms(matRefs.current, { lockupScale: sweepScale, sweepEnabled: 1 })
    invalidate()
  }, [sweepScale, reducedMotion, active, invalidate])

  useFrame((_, rawDelta) => {
    stepBakeFrame(bakeRef.current, onBaked, invalidate)
    if (reducedMotion) { syncChromeUniforms(matRefs.current, { time: 0, lockupScale: sweepScale, sweepEnabled: 0 }); return }
    if (!active) { syncChromeUniforms(matRefs.current, { lockupScale: sweepScale }); return }
    const elapsed = performance.now() * 0.001
    syncChromeUniforms(matRefs.current, { time: elapsed, lockupScale: sweepScale, sweepEnabled: 1 })
    if (groupRef.current) {
      const target = computeTargetTilt(elapsed, pointerRef.current, PARALLAX_CONFIG.headingMaxRotationY, PARALLAX_CONFIG.headingIdleRotYAmplitude, tiltScratch.current)
      easing.dampE(groupRef.current.rotation, target, PARALLAX_CONFIG.rotationSmoothTime, Math.min(rawDelta, 0.05))
    }
  })

  return (
    <group ref={groupRef} scale={wordScale}>
      <mesh geometry={geometry} position={[layout.offsetX, layout.offsetY, layout.offsetZ]}>
        <CustomShaderMaterial ref={matRef} uniforms={initialUniforms} {...CHROME_CSM_PROPS} />
      </mesh>
    </group>
  )
}

export default function ChromeSectionHeading({ title, active = true, mount3d = true }) {
  const [webglReady, setWebglReady] = useState(supportsWebGL)
  const [bundle, setBundle] = useState(null)
  const [fontFailed, setFontFailed] = useState(false)
  const [envBaked, setEnvBaked] = useState(false)
  const [reducedMotion, setReducedMotion] = useState(getReducedMotion)
  const pointerRef = useRef({ x: 0, y: 0 })
  const handleEnvBaked = useCallback(() => setEnvBaked(true), [])

  useEffect(() => subscribeReducedMotion(setReducedMotion), [])
  useEffect(() => {
    if (!webglReady || !mount3d) return undefined
    let live = true
    loadSterionFontData(STERION_FONT_URL)
      .then((fontData) => { if (live) setBundle(getSterionWordBundle(fontData, title)) })
      .catch(() => { if (live) setFontFailed(true) })
    return () => { live = false }
  }, [webglReady, mount3d, title])
  useEffect(() => (webglReady && mount3d && !reducedMotion && active ? bindNormalizedPointer(pointerRef) : resetPointer(pointerRef)), [webglReady, mount3d, reducedMotion, active])

  const fallback = <span className="chrome-heading-fallback" aria-hidden="true">{title}</span>
  return (
    <div className="chrome-heading">
      <div className="sr-only"><h2>{title}</h2></div>
      {webglReady && mount3d && !fontFailed && bundle ? (
        <div className="chrome-heading-canvas" aria-hidden="true">
          <StudioChromeEnvironment boundary fallback={fallback}>
            <Canvas
              dpr={[1, 2]}
              frameloop={(!active || reducedMotion) && envBaked ? 'demand' : 'always'}
              resize={CANVAS_RESIZE_CONFIG}
              camera={{ position: [0, 0, 24], fov: 16.5, near: 0.1, far: 100 }}
              gl={CHROME_GL_CONFIG}
              style={{ pointerEvents: 'none' }}
              onCreated={bindContextLost(setWebglReady)}
            >
              <StudioChromeEnvironment resolution={256}>
                <SterionChromeWord bundle={bundle} pointerRef={pointerRef} reducedMotion={reducedMotion} active={active} onBaked={handleEnvBaked} />
              </StudioChromeEnvironment>
            </Canvas>
          </StudioChromeEnvironment>
        </div>
      ) : (!webglReady || fontFailed) ? fallback : null}
    </div>
  )
}
