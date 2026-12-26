import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Text3D } from '@react-three/drei'
import CustomShaderMaterial from 'three-custom-shader-material'
import { easing } from 'maath'
import StudioChromeEnvironment from './StudioChromeEnvironment.jsx'
import {
  CAMERA_FOV, CAMERA_Z, CANVAS_RESIZE_CONFIG, CHROME_CSM_PROPS, CHROME_GL_CONFIG,
  HERO_COMMA, HERO_LINE_1, HERO_LINE_2, PARALLAX_CONFIG, STERION_TEXT_OPTIONS,
  applyMeshCreasedNormals, bindContextLost, bindNormalizedPointer, computeLockupLayout, computeResponsiveScale,
  computeTargetTilt, createChromeSweepUniforms, getReducedMotion, loadSterionFontData,
  resetPointer, stepBakeFrame, subscribeReducedMotion, supportsWebGL, syncChromeUniforms,
} from './heroChromeConfig.js'

const STERION_FONT_URL = `${import.meta.env.BASE_URL}fonts/Sterion.ttf`
let cachedHeroBundlePromise = null
const loadHeroAssets = () => (cachedHeroBundlePromise ??= loadSterionFontData(STERION_FONT_URL)
  .then((fontData) => ({ fontData, layout: computeLockupLayout(fontData) }))
  .catch((err) => { cachedHeroBundlePromise = null; throw err }))

function SterionChromeLockup({ fontData, layout, pointerRef, scrollProgressRef, reducedMotion, onBaked }) {
  const rootGroupRef = useRef(null), line1GroupRef = useRef(null), line2GroupRef = useRef(null)
  const line1MeshRef = useRef(null), commaMeshRef = useRef(null), line2MeshRef = useRef(null)
  const line1MatRef = useRef(null), commaMatRef = useRef(null), line2MatRef = useRef(null)
  const elapsedRef = useRef(0), bakeRef = useRef({ frames: 0, done: false })

  const viewport = useThree((s) => s.viewport), invalidate = useThree((s) => s.invalidate)
  const [initialUniforms] = useState(createChromeSweepUniforms)
  const lockupScale = computeResponsiveScale(viewport.width, viewport.height, layout)

  useLayoutEffect(() => applyMeshCreasedNormals([line1MeshRef.current, commaMeshRef.current, line2MeshRef.current], invalidate), [fontData, invalidate])

  useEffect(() => {
    const matRefs = [line1MatRef, commaMatRef, line2MatRef]
    if (reducedMotion) {
      elapsedRef.current = 0
      syncChromeUniforms(matRefs, { time: 0, lockupScale, sweepEnabled: 0 })
      rootGroupRef.current?.rotation.set(0, 0, 0)
      line1GroupRef.current?.position.set(0, layout.line1BaselineY, PARALLAX_CONFIG.line1BaseZ)
      line2GroupRef.current?.position.set(0, layout.line2BaselineY, PARALLAX_CONFIG.line2BaseZ)
    } else {
      syncChromeUniforms(matRefs, { lockupScale, sweepEnabled: 1 })
    }
    invalidate()
  }, [lockupScale, reducedMotion, layout, invalidate])

  useFrame((_, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05), matRefs = [line1MatRef, commaMatRef, line2MatRef]
    if (reducedMotion) {
      syncChromeUniforms(matRefs, { time: 0, lockupScale, sweepEnabled: 0 })
      stepBakeFrame(bakeRef.current, onBaked, invalidate)
      return
    }
    const elapsed = (elapsedRef.current += delta)
    syncChromeUniforms(matRefs, { time: elapsed, lockupScale, sweepEnabled: 1 })

    const px = pointerRef.current.x, py = pointerRef.current.y, scrollP = scrollProgressRef?.current ?? 0
    if (rootGroupRef.current) {
      easing.dampE(rootGroupRef.current.rotation, computeTargetTilt(elapsed, pointerRef.current), PARALLAX_CONFIG.rotationSmoothTime, delta)
    }
    if (line1GroupRef.current) {
      const floatY = Math.sin(elapsed * PARALLAX_CONFIG.idleFloatSpeed) * PARALLAX_CONFIG.idleLine1FloatY
      easing.damp3(line1GroupRef.current.position, [
        px * PARALLAX_CONFIG.line1PointerX,
        layout.line1BaselineY + floatY + py * PARALLAX_CONFIG.line1PointerY + scrollP * PARALLAX_CONFIG.scrollSepLine1Y,
        PARALLAX_CONFIG.line1BaseZ + scrollP * PARALLAX_CONFIG.scrollSepLine1Z,
      ], PARALLAX_CONFIG.line1SmoothTime, delta)
    }
    if (line2GroupRef.current) {
      const floatY = Math.sin(elapsed * PARALLAX_CONFIG.idleFloatSpeed - 0.65) * PARALLAX_CONFIG.idleLine2FloatY
      easing.damp3(line2GroupRef.current.position, [
        px * PARALLAX_CONFIG.line2PointerX,
        layout.line2BaselineY + floatY + py * PARALLAX_CONFIG.line2PointerY + scrollP * PARALLAX_CONFIG.scrollSepLine2Y,
        PARALLAX_CONFIG.line2BaseZ + scrollP * PARALLAX_CONFIG.scrollSepLine2Z,
      ], PARALLAX_CONFIG.line2SmoothTime, delta)
    }
  })

  return (
    <group ref={rootGroupRef} scale={lockupScale}>
      <group ref={line1GroupRef} position={[0, layout.line1BaselineY, PARALLAX_CONFIG.line1BaseZ]}>
        <Text3D ref={line1MeshRef} font={fontData} position={[layout.line1OffsetX, 0, layout.offsetZ]} {...STERION_TEXT_OPTIONS}>
          {HERO_LINE_1}<CustomShaderMaterial ref={line1MatRef} uniforms={initialUniforms} {...CHROME_CSM_PROPS} />
        </Text3D>
        <Text3D ref={commaMeshRef} font={fontData} position={[layout.commaOffsetX, 0, layout.offsetZ]} {...STERION_TEXT_OPTIONS}>
          {HERO_COMMA}<CustomShaderMaterial ref={commaMatRef} uniforms={initialUniforms} {...CHROME_CSM_PROPS} />
        </Text3D>
      </group>
      <group ref={line2GroupRef} position={[0, layout.line2BaselineY, PARALLAX_CONFIG.line2BaseZ]}>
        <Text3D ref={line2MeshRef} font={fontData} position={[layout.line2OffsetX, 0, layout.offsetZ]} {...STERION_TEXT_OPTIONS}>
          {HERO_LINE_2}<CustomShaderMaterial ref={line2MatRef} uniforms={initialUniforms} {...CHROME_CSM_PROPS} />
        </Text3D>
      </group>
    </group>
  )
}

export default function ChromeHeroText({ title, scrollProgressRef }) {
  const [webglReady, setWebglReady] = useState(supportsWebGL)
  const [fontBundle, setFontBundle] = useState(null)
  const [fontFailed, setFontFailed] = useState(false)
  const [reducedMotion, setReducedMotion] = useState(getReducedMotion)
  const [envBaked, setEnvBaked] = useState(false)
  const pointerRef = useRef({ x: 0, y: 0 })
  const handleEnvBaked = useCallback(() => setEnvBaked(true), [])

  useEffect(() => subscribeReducedMotion((m) => { setReducedMotion(m); if (!m) setEnvBaked(false) }), [])
  useEffect(() => {
    if (!webglReady) return undefined
    let live = true
    loadHeroAssets().then((b) => { if (live) setFontBundle(b) }).catch(() => { if (live) setFontFailed(true) })
    return () => { live = false }
  }, [webglReady])
  useEffect(() => (webglReady && !reducedMotion ? bindNormalizedPointer(pointerRef) : resetPointer(pointerRef)), [webglReady, reducedMotion])

  const fallback = (
    <div className="hero-fallback" aria-hidden="true">
      <span className="hero-fallback-line hero-fallback-line--first">{HERO_LINE_1}<span className="hero-fallback-comma">{HERO_COMMA}</span></span>
      <span className="hero-fallback-line">{HERO_LINE_2}</span>
    </div>
  )
  return (
    <div className="hero-lockup">
      <div className="sr-only"><h1>{title}</h1></div>
      {webglReady && !fontFailed && fontBundle ? (
        <div className="hero-canvas-wrap" aria-hidden="true">
          <StudioChromeEnvironment boundary fallback={fallback}>
            <Canvas
              dpr={[1, 2]}
              frameloop={reducedMotion && envBaked ? 'demand' : 'always'}
              resize={CANVAS_RESIZE_CONFIG}
              camera={{ position: [0, 0, CAMERA_Z], fov: CAMERA_FOV, near: 0.1, far: 100 }}
              gl={CHROME_GL_CONFIG}
              style={{ pointerEvents: 'none' }}
              onCreated={bindContextLost(setWebglReady)}
            >
              <StudioChromeEnvironment resolution={512}>
                <SterionChromeLockup fontData={fontBundle.fontData} layout={fontBundle.layout} pointerRef={pointerRef} scrollProgressRef={scrollProgressRef} reducedMotion={reducedMotion} onBaked={handleEnvBaked} />
              </StudioChromeEnvironment>
            </Canvas>
          </StudioChromeEnvironment>
        </div>
      ) : (!webglReady || fontFailed) ? fallback : null}
    </div>
  )
}
