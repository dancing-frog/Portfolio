import { useCallback, useEffect, useRef, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import CustomShaderMaterial from 'three-custom-shader-material'
import { easing } from 'maath'
import StudioChromeEnvironment from './StudioChromeEnvironment.jsx'
import {
  CAMERA_FOV, CAMERA_Z, CANVAS_RESIZE_CONFIG, CHROME_CSM_PROPS, CHROME_GL_CONFIG,
  HERO_COMMA, HERO_LINE_1, HERO_LINE_2, PARALLAX_CONFIG,
  bindContextLost, bindNormalizedPointer, computeResponsiveScale, computeTargetTilt,
  createChromeSweepUniforms, getHeroLockupBundle, getReducedMotion, loadSterionFontData,
  resetPointer, stepBakeFrame, subscribeReducedMotion, supportsWebGL, syncChromeUniforms,
} from './heroChromeConfig.js'

const STERION_FONT_URL = `${import.meta.env.BASE_URL}fonts/Sterion.ttf`
let cachedHeroPromise = null
const loadHeroBundle = () => (cachedHeroPromise ??= loadSterionFontData(STERION_FONT_URL)
  .then(getHeroLockupBundle)
  .catch((err) => { cachedHeroPromise = null; throw err }))

function SterionChromeLockup({ bundle, pointerRef, scrollProgressRef, reducedMotion, active, onBaked }) {
  const rootGroupRef = useRef(null), line1GroupRef = useRef(null), line2GroupRef = useRef(null)
  const line1MatRef = useRef(null), commaMatRef = useRef(null), line2MatRef = useRef(null)
  const matRefs = useRef([line1MatRef, commaMatRef, line2MatRef])
  const tiltScratch = useRef([0, 0, 0]), posScratch = useRef([0, 0, 0])
  const elapsedRef = useRef(0), bakeRef = useRef({ frames: 0, done: false })

  const { layout, line1Geometry, commaGeometry, line2Geometry } = bundle
  const viewport = useThree((s) => s.viewport), invalidate = useThree((s) => s.invalidate)
  const [initialUniforms] = useState(createChromeSweepUniforms)
  const lockupScale = computeResponsiveScale(viewport.width, viewport.height, layout)

  useEffect(() => {
    if (reducedMotion) {
      elapsedRef.current = 0
      syncChromeUniforms(matRefs.current, { time: 0, lockupScale, sweepEnabled: 0 })
      rootGroupRef.current?.rotation.set(0, 0, 0)
      line1GroupRef.current?.position.set(0, layout.line1BaselineY, PARALLAX_CONFIG.line1BaseZ)
      line2GroupRef.current?.position.set(0, layout.line2BaselineY, PARALLAX_CONFIG.line2BaseZ)
    } else {
      syncChromeUniforms(matRefs.current, { lockupScale, sweepEnabled: 1 })
    }
    invalidate()
  }, [lockupScale, reducedMotion, active, layout, invalidate])

  useFrame((_, rawDelta) => {
    stepBakeFrame(bakeRef.current, onBaked, invalidate)
    if (reducedMotion) { syncChromeUniforms(matRefs.current, { time: 0, lockupScale, sweepEnabled: 0 }); return }
    if (!active) { syncChromeUniforms(matRefs.current, { lockupScale }); return }

    const delta = Math.min(rawDelta, 0.05), elapsed = (elapsedRef.current += delta)
    syncChromeUniforms(matRefs.current, { time: elapsed, lockupScale, sweepEnabled: 1 })

    const px = pointerRef.current.x, py = pointerRef.current.y, scrollP = scrollProgressRef?.current ?? 0
    if (rootGroupRef.current) {
      const target = computeTargetTilt(elapsed, pointerRef.current, PARALLAX_CONFIG.maxRotationY, PARALLAX_CONFIG.idleRotYAmplitude, tiltScratch.current)
      easing.dampE(rootGroupRef.current.rotation, target, PARALLAX_CONFIG.rotationSmoothTime, delta)
    }
    if (line1GroupRef.current) {
      const p = posScratch.current
      p[0] = px * PARALLAX_CONFIG.line1PointerX
      p[1] = layout.line1BaselineY + Math.sin(elapsed * PARALLAX_CONFIG.idleFloatSpeed) * PARALLAX_CONFIG.idleLine1FloatY + py * PARALLAX_CONFIG.line1PointerY + scrollP * PARALLAX_CONFIG.scrollSepLine1Y
      p[2] = PARALLAX_CONFIG.line1BaseZ + scrollP * PARALLAX_CONFIG.scrollSepLine1Z
      easing.damp3(line1GroupRef.current.position, p, PARALLAX_CONFIG.line1SmoothTime, delta)
    }
    if (line2GroupRef.current) {
      const p = posScratch.current
      p[0] = px * PARALLAX_CONFIG.line2PointerX
      p[1] = layout.line2BaselineY + Math.sin(elapsed * PARALLAX_CONFIG.idleFloatSpeed - 0.65) * PARALLAX_CONFIG.idleLine2FloatY + py * PARALLAX_CONFIG.line2PointerY + scrollP * PARALLAX_CONFIG.scrollSepLine2Y
      p[2] = PARALLAX_CONFIG.line2BaseZ + scrollP * PARALLAX_CONFIG.scrollSepLine2Z
      easing.damp3(line2GroupRef.current.position, p, PARALLAX_CONFIG.line2SmoothTime, delta)
    }
  })

  return (
    <group ref={rootGroupRef} scale={lockupScale}>
      <group ref={line1GroupRef} position={[0, layout.line1BaselineY, PARALLAX_CONFIG.line1BaseZ]}>
        <mesh geometry={line1Geometry} position={[layout.line1OffsetX, 0, layout.offsetZ]}>
          <CustomShaderMaterial ref={line1MatRef} uniforms={initialUniforms} {...CHROME_CSM_PROPS} />
        </mesh>
        <mesh geometry={commaGeometry} position={[layout.commaOffsetX, 0, layout.offsetZ]}>
          <CustomShaderMaterial ref={commaMatRef} uniforms={initialUniforms} {...CHROME_CSM_PROPS} />
        </mesh>
      </group>
      <group ref={line2GroupRef} position={[0, layout.line2BaselineY, PARALLAX_CONFIG.line2BaseZ]}>
        <mesh geometry={line2Geometry} position={[layout.line2OffsetX, 0, layout.offsetZ]}>
          <CustomShaderMaterial ref={line2MatRef} uniforms={initialUniforms} {...CHROME_CSM_PROPS} />
        </mesh>
      </group>
    </group>
  )
}

export default function ChromeHeroText({ title, scrollProgressRef, active = true }) {
  const [webglReady, setWebglReady] = useState(supportsWebGL)
  const [bundle, setBundle] = useState(null)
  const [fontFailed, setFontFailed] = useState(false)
  const [reducedMotion, setReducedMotion] = useState(getReducedMotion)
  const [envBaked, setEnvBaked] = useState(false)
  const pointerRef = useRef({ x: 0, y: 0 })
  const handleEnvBaked = useCallback(() => setEnvBaked(true), [])

  useEffect(() => subscribeReducedMotion((m) => { setReducedMotion(m); if (!m) setEnvBaked(false) }), [])
  useEffect(() => {
    if (!webglReady) return undefined
    let live = true
    loadHeroBundle().then((b) => { if (live) setBundle(b) }).catch(() => { if (live) setFontFailed(true) })
    return () => { live = false }
  }, [webglReady])
  useEffect(() => (webglReady && !reducedMotion && active ? bindNormalizedPointer(pointerRef) : resetPointer(pointerRef)), [webglReady, reducedMotion, active])

  const fallback = (
    <div className="hero-fallback" aria-hidden="true">
      <span className="hero-fallback-line hero-fallback-line--first">{HERO_LINE_1}<span className="hero-fallback-comma">{HERO_COMMA}</span></span>
      <span className="hero-fallback-line">{HERO_LINE_2}</span>
    </div>
  )
  return (
    <div className="hero-lockup">
      <div className="sr-only"><h1>{title}</h1></div>
      {webglReady && !fontFailed && bundle ? (
        <div className="hero-canvas-wrap" aria-hidden="true">
          <StudioChromeEnvironment boundary fallback={fallback}>
            <Canvas
              dpr={[1, 2]}
              frameloop={(!active || reducedMotion) && envBaked ? 'demand' : 'always'}
              resize={CANVAS_RESIZE_CONFIG}
              camera={{ position: [0, 0, CAMERA_Z], fov: CAMERA_FOV, near: 0.1, far: 100 }}
              gl={CHROME_GL_CONFIG}
              style={{ pointerEvents: 'none' }}
              onCreated={bindContextLost(setWebglReady)}
            >
              <StudioChromeEnvironment resolution={512}>
                <SterionChromeLockup bundle={bundle} pointerRef={pointerRef} scrollProgressRef={scrollProgressRef} reducedMotion={reducedMotion} active={active} onBaked={handleEnvBaked} />
              </StudioChromeEnvironment>
            </Canvas>
          </StudioChromeEnvironment>
        </div>
      ) : (!webglReady || fontFailed) ? fallback : null}
    </div>
  )
}
