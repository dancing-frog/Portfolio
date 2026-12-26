import * as THREE from 'three'
import { FontLoader, TTFLoader, TextGeometry } from 'three-stdlib'
import { toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

export const HERO_LINE_1 = 'Vaibhav Kalani'
export const HERO_COMMA = ','
export const HERO_LINE_2 = 'Kalani Vaibhav'
export const HERO_REQUIRED_GLYPHS = [...new Set(`${HERO_LINE_1}${HERO_COMMA}${HERO_LINE_2}`)]

export const STERION_TEXT_OPTIONS = Object.freeze({
  size: 1, height: 0.16, curveSegments: 20,
  bevelEnabled: true, bevelThickness: 0.14, bevelSize: 0.028, bevelSegments: 10, letterSpacing: 0.065,
})

export const LOCKUP_VERTICAL_GAP = 0.22
export const CAMERA_FOV = 32
export const CAMERA_Z = 12
export const HERO_SWEEP_REFERENCE_WIDTH = 15.82
export const CHROME_SHADER_CACHE_KEY = () => 'sterion-liquid-chrome-sweep-v3'
export const CANVAS_RESIZE_CONFIG = Object.freeze({ scroll: false, offsetSize: true })
export const BEVEL_CREASE_ANGLE = (20 * Math.PI) / 180
export const CHROME_BORDER_BLEED_PX = 12
const BORDER_CREASE_ANGLE = (65 * Math.PI) / 180

export const CHROME_MATERIAL_PARAMS = Object.freeze({
  color: '#ffffff', metalness: 1.0, roughness: 0.035, clearcoat: 1.0, clearcoatRoughness: 0.02, envMapIntensity: 2.4,
})

export const CHROME_GL_CONFIG = Object.freeze({
  alpha: true, antialias: true, powerPreference: 'high-performance',
  toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.08,
})

export const PARALLAX_CONFIG = Object.freeze({
  maxRotationY: 0.18, maxRotationX: 0.14, headingMaxRotationY: 0.13, headingIdleRotYAmplitude: 0.03,
  rotationSmoothTime: 0.16, idleRotYAmplitude: 0.042, idleRotXAmplitude: 0.026,
  idleRotYSpeed: 0.72, idleRotXSpeed: 0.54, idleLine1FloatY: 0.045, idleLine2FloatY: 0.032, idleFloatSpeed: 0.9,
  line1BaseZ: 0.26, line2BaseZ: -0.26, line1PointerX: 0.32, line1PointerY: 0.28, line2PointerX: 0.13, line2PointerY: 0.11,
  line1SmoothTime: 0.16, line2SmoothTime: 0.22,
  scrollSepLine1Y: 0.68, scrollSepLine2Y: -0.44, scrollSepLine1Z: 0.52, scrollSepLine2Z: -0.36,
})

export const SWEEP_CONFIG = Object.freeze({
  cycleDuration: 8.4, colorSweepStart: 0.0, colorSweepDuration: 2.9, colorBandWidth: 5.4,
  darkSweepStart: 4.1, darkSweepDuration: 2.7, darkBandWidth: 3.6, travelHalfSpan: 11.4,
})

export const RESPONSIVE_FIT = Object.freeze({
  desktopWidthRatio: 0.84, narrowWidthRatio: 0.9, narrowAspectThreshold: 0.95,
  maxHeightRatio: 0.44, horizontalSafetyMargin: 1.05, verticalSafetyMargin: 0.48,
})

export const CHROME_SWEEP_VERTEX_SHADER = /* glsl */ `
varying vec3 vHeroWorldPos;
varying vec3 vHeroNormalW;
void main() {
  vec4 heroWorldPosition = modelMatrix * vec4(position, 1.0);
  vHeroWorldPos = heroWorldPosition.xyz;
  vHeroNormalW = normalize(mat3(modelMatrix) * normal);
}
`

export const CHROME_SWEEP_FRAGMENT_SHADER = /* glsl */ `
uniform float uTime;
uniform float uLockupScale;
uniform float uSweepEnabled;
varying vec3 vHeroWorldPos;
varying vec3 vHeroNormalW;

vec3 heroSampleIridescentRamp(float t) {
  vec3 stop0 = vec3(0.220, 0.949, 1.000); // #38f2ff
  vec3 stop1 = vec3(0.431, 0.545, 1.000); // #6e8bff
  vec3 stop2 = vec3(1.000, 1.000, 1.000); // #ffffff
  vec3 stop3 = vec3(0.839, 0.420, 1.000); // #d66bff
  vec3 stop4 = vec3(1.000, 0.369, 0.769); // #ff5ec4
  float s = clamp(t, 0.0, 1.0) * 4.0;
  vec3 col = mix(stop0, stop1, clamp(s, 0.0, 1.0));
  col = mix(col, stop2, clamp(s - 1.0, 0.0, 1.0));
  col = mix(col, stop3, clamp(s - 2.0, 0.0, 1.0));
  return mix(col, stop4, clamp(s - 3.0, 0.0, 1.0));
}

void main() {
  float csm_SweepGain = 1.0;
  vec3 csm_SweepSheen = vec3(0.0);
  if (uSweepEnabled > 0.5) {
    float heroPhase = mod(uTime, ${SWEEP_CONFIG.cycleDuration.toFixed(2)});
    vec2 heroLockupXY = vHeroWorldPos.xy / max(uLockupScale, 0.001);
    vec3 heroNormalW = normalize(vHeroNormalW);
    float heroBevelRidge = pow(1.0 - abs(heroNormalW.z), 1.35);
    float heroDiag = dot(heroLockupXY, vec2(0.8660254, -0.5))
      + heroNormalW.x * 0.56 - heroNormalW.y * 0.36 + (1.0 - abs(heroNormalW.z)) * 0.24;

    float heroColorDur = ${SWEEP_CONFIG.colorSweepDuration.toFixed(2)};
    if (heroPhase < heroColorDur) {
      float heroProgress = heroPhase / heroColorDur;
      float heroEased = heroProgress * heroProgress * (3.0 - 2.0 * heroProgress);
      float heroSweepCenter = mix(-${SWEEP_CONFIG.travelHalfSpan.toFixed(2)}, ${SWEEP_CONFIG.travelHalfSpan.toFixed(2)}, heroEased);
      float heroBandU = (heroDiag - heroSweepCenter) / ${SWEEP_CONFIG.colorBandWidth.toFixed(2)} + 0.5;
      float heroSweepMask = smoothstep(0.0, 0.16, heroBandU) * (1.0 - smoothstep(0.84, 1.0, heroBandU))
        * smoothstep(0.0, 0.06, heroProgress) * (1.0 - smoothstep(0.94, 1.0, heroProgress));
      vec3 heroPrism = heroSampleIridescentRamp(heroBandU);
      csm_DiffuseColor = vec4(mix(vec3(1.0), heroPrism, heroSweepMask * 0.96), 1.0);
      csm_SweepGain = mix(1.0, 0.68, heroSweepMask);
      csm_SweepSheen = heroPrism * heroSweepMask * (0.48 + 0.88 * heroBevelRidge);
    }

    float heroDarkStart = ${SWEEP_CONFIG.darkSweepStart.toFixed(2)};
    float heroDarkDur = ${SWEEP_CONFIG.darkSweepDuration.toFixed(2)};
    if (heroPhase >= heroDarkStart && heroPhase < heroDarkStart + heroDarkDur) {
      float heroDarkProg = (heroPhase - heroDarkStart) / heroDarkDur;
      float heroDarkEased = heroDarkProg * heroDarkProg * (3.0 - 2.0 * heroDarkProg);
      float heroDarkCenter = mix(-${SWEEP_CONFIG.travelHalfSpan.toFixed(2)}, ${SWEEP_CONFIG.travelHalfSpan.toFixed(2)}, heroDarkEased);
      float heroDarkU = (heroDiag - heroDarkCenter) / ${SWEEP_CONFIG.darkBandWidth.toFixed(2)} + 0.5;
      float heroDarkTimeFade = smoothstep(0.0, 0.06, heroDarkProg) * (1.0 - smoothstep(0.94, 1.0, heroDarkProg));
      float heroDarkOuter = smoothstep(0.0, 0.18, heroDarkU) * (1.0 - smoothstep(0.82, 1.0, heroDarkU)) * heroDarkTimeFade;
      float heroDarkCore = smoothstep(0.16, 0.42, heroDarkU) * (1.0 - smoothstep(0.58, 0.84, heroDarkU)) * heroDarkTimeFade;
      float heroDarkRainbowEdge = heroDarkOuter * (1.0 - heroDarkCore * 0.72);
      vec3 heroDarkPrism = heroSampleIridescentRamp(heroDarkU);
      csm_DiffuseColor = vec4(mix(vec3(1.0), mix(vec3(0.11, 0.13, 0.17), heroDarkPrism, 0.24), heroDarkOuter * 0.92), 1.0);
      csm_SweepGain = mix(1.0, 0.18, heroDarkCore * 0.94);
      csm_SweepSheen = heroDarkPrism * (heroDarkRainbowEdge * (0.28 + 0.42 * heroBevelRidge) + heroDarkCore * 0.11 * heroBevelRidge);
    }
  }
}
`

export const CHROME_SWEEP_PATCH_MAP = Object.freeze({
  csm_SweepSheen: {
    '#include <lights_fragment_end>': {
      type: 'fs',
      value: `#include <lights_fragment_end>
      reflectedLight.indirectSpecular = reflectedLight.indirectSpecular * csm_SweepGain + csm_SweepSheen;
      reflectedLight.directSpecular *= csm_SweepGain;`,
    },
  },
})

export const CHROME_CSM_PROPS = Object.freeze({
  baseMaterial: THREE.MeshPhysicalMaterial,
  vertexShader: CHROME_SWEEP_VERTEX_SHADER,
  fragmentShader: CHROME_SWEEP_FRAGMENT_SHADER,
  patchMap: CHROME_SWEEP_PATCH_MAP,
  cacheKey: CHROME_SHADER_CACHE_KEY,
  ...CHROME_MATERIAL_PARAMS,
})

export const createChromeSweepUniforms = () => ({ uTime: { value: 0 }, uLockupScale: { value: 1 }, uSweepEnabled: { value: 1 } })

export function syncChromeUniforms(matRefs, { time, lockupScale, sweepEnabled }) {
  for (const ref of matRefs) {
    const u = ref.current?.uniforms
    if (!u) continue
    if (time !== undefined && u.uTime) u.uTime.value = time
    if (lockupScale !== undefined && u.uLockupScale) u.uLockupScale.value = lockupScale
    if (sweepEnabled !== undefined && u.uSweepEnabled) u.uSweepEnabled.value = sweepEnabled
  }
}

export function supportsWebGL() {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false
  try {
    const c = document.createElement('canvas')
    const gl = c.getContext('webgl2') || c.getContext('webgl')
    return Boolean(gl && typeof gl.getParameter === 'function')
  } catch {
    return false
  }
}

export const getReducedMotion = () =>
  typeof window !== 'undefined' && typeof matchMedia === 'function'
    ? matchMedia('(prefers-reduced-motion: reduce)').matches
    : false

export function subscribeReducedMotion(onChange) {
  if (typeof window === 'undefined' || typeof matchMedia !== 'function') return undefined
  const query = matchMedia('(prefers-reduced-motion: reduce)')
  const handler = (e) => onChange(e.matches)
  query.addEventListener('change', handler)
  return () => query.removeEventListener('change', handler)
}

export function resetPointer(pointerRef) {
  pointerRef.current.x = 0
  pointerRef.current.y = 0
}

export function bindNormalizedPointer(pointerRef) {
  const onMove = (e) => {
    if (e.pointerType === 'touch') return
    pointerRef.current.x = (e.clientX / (window.innerWidth || 1)) * 2 - 1
    pointerRef.current.y = -(e.clientY / (window.innerHeight || 1)) * 2 + 1
  }
  const onReset = () => resetPointer(pointerRef)
  const root = document.documentElement
  window.addEventListener('pointermove', onMove, { passive: true })
  window.addEventListener('blur', onReset)
  root.addEventListener('mouseleave', onReset)
  return () => {
    window.removeEventListener('pointermove', onMove)
    window.removeEventListener('blur', onReset)
    root.removeEventListener('mouseleave', onReset)
  }
}

export const bindContextLost = (setWebglReady) => ({ gl }) => {
  gl.domElement.addEventListener('webglcontextlost', (ev) => { ev.preventDefault(); setWebglReady(false) }, { once: true })
}

export function computeTargetTilt(
  elapsed,
  pointer,
  maxRotY = PARALLAX_CONFIG.maxRotationY,
  idleAmpY = PARALLAX_CONFIG.idleRotYAmplitude,
) {
  const idleY = Math.sin(elapsed * PARALLAX_CONFIG.idleRotYSpeed) * idleAmpY
  const idleX = Math.cos(elapsed * PARALLAX_CONFIG.idleRotXSpeed) * PARALLAX_CONFIG.idleRotXAmplitude
  return [
    THREE.MathUtils.clamp(-pointer.y * PARALLAX_CONFIG.maxRotationX + idleX, -PARALLAX_CONFIG.maxRotationX, PARALLAX_CONFIG.maxRotationX),
    THREE.MathUtils.clamp(pointer.x * maxRotY + idleY, -maxRotY, maxRotY),
    0,
  ]
}

let cachedFontDataPromise = null
export function loadSterionFontData(fontUrl) {
  return (cachedFontDataPromise ??= fetch(fontUrl)
    .then((res) => { if (!res.ok) throw new Error(`Failed to fetch Sterion font (${res.status})`); return res.arrayBuffer() })
    .then((buf) => parseSterionFont(buf).fontData)
    .catch((err) => { cachedFontDataPromise = null; throw err }))
}

export function parseSterionFont(arrayBuffer) {
  const fontData = new TTFLoader().parse(arrayBuffer)
  const font = new FontLoader().parse(fontData)
  for (const ch of HERO_REQUIRED_GLYPHS) {
    if (!fontData.glyphs[ch]) throw new Error(`Sterion font is missing required glyph: ${JSON.stringify(ch)}`)
  }
  return { fontData, font }
}

export function computeSingleLineLayout(fontData, text, options = STERION_TEXT_OPTIONS) {
  const geom = new TextGeometry(text, { ...options, font: new FontLoader().parse(fontData) })
  geom.computeBoundingBox()
  const bb = geom.boundingBox
  const layout = {
    width: bb.max.x - bb.min.x, height: bb.max.y - bb.min.y,
    offsetX: -(bb.min.x + bb.max.x) / 2, offsetY: -(bb.min.y + bb.max.y) / 2, offsetZ: -(bb.min.z + bb.max.z) / 2,
  }
  geom.dispose()
  return layout
}

export function smoothBevelNormals(geometry, creaseAngle = BEVEL_CREASE_ANGLE) {
  const smoothed = toCreasedNormals(geometry, creaseAngle)
  smoothed.computeBoundingBox()
  smoothed.computeBoundingSphere()
  smoothed.userData.creasedNormalsApplied = true
  return smoothed
}

export function applyMeshCreasedNormals(meshes, invalidate) {
  for (const mesh of meshes) {
    const prev = mesh?.geometry
    if (prev && !prev.userData?.creasedNormalsApplied) { mesh.geometry = smoothBevelNormals(prev); prev.dispose() }
  }
  invalidate()
}

export function stepBakeFrame(bakeState, onBaked, invalidate, maxFrames = 4) {
  if (bakeState.done) return
  if (++bakeState.frames > maxFrames) { bakeState.done = true; onBaked?.() }
  else invalidate()
}

function roundedRectPoints(width, height, radius) {
  const hw = width / 2, hh = height / 2, cr = Math.max(1, Math.min(radius, hw * 0.45, hh * 0.45))
  const path = new THREE.Path()
  path.moveTo(-hw + cr, -hh)
  path.lineTo(hw - cr, -hh); path.absarc(hw - cr, -hh + cr, cr, -Math.PI / 2, 0, false)
  path.lineTo(hw, hh - cr); path.absarc(hw - cr, hh - cr, cr, 0, Math.PI / 2, false)
  path.lineTo(-hw + cr, hh); path.absarc(-hw + cr, hh - cr, cr, Math.PI / 2, Math.PI, false)
  path.lineTo(-hw, -hh + cr); path.absarc(-hw + cr, -hh + cr, cr, Math.PI, Math.PI * 1.5, false)
  return path.getPoints(20)
}

export function createChromeBorderGeometry(width, height, radius = 14) {
  const safeW = Math.max(64, width), safeH = Math.max(64, height), c = 0.6
  const shape = new THREE.Shape(roundedRectPoints(safeW + c * 2, safeH + c * 2, radius + c))
  shape.holes.push(new THREE.Path(roundedRectPoints(safeW - c * 2, safeH - c * 2, Math.max(2, radius - c)).reverse()))
  const extruded = new THREE.ExtrudeGeometry(shape, {
    depth: 4, bevelEnabled: true, bevelThickness: 9, bevelSize: 4.6, bevelSegments: 12, curveSegments: 20,
  })
  extruded.translate(0, 0, -2)
  const smoothed = smoothBevelNormals(extruded, BORDER_CREASE_ANGLE)
  extruded.dispose()
  return smoothed
}

export function computeLockupLayout(fontData, options = STERION_TEXT_OPTIONS) {
  const geomOpts = { ...options, font: new FontLoader().parse(fontData) }
  const g1 = new TextGeometry(HERO_LINE_1, geomOpts)
  const gc = new TextGeometry(HERO_COMMA, geomOpts)
  const g2 = new TextGeometry(HERO_LINE_2, geomOpts)
  g1.computeBoundingBox(); gc.computeBoundingBox(); g2.computeBoundingBox()
  const bb1 = g1.boundingBox, bbc = gc.boundingBox, bb2 = g2.boundingBox
  const line1OffsetX = -(bb1.min.x + bb1.max.x) / 2
  const line2OffsetX = -(bb2.min.x + bb2.max.x) / 2
  const scale = options.size / fontData.resolution
  let line1Advance = 0
  for (const ch of HERO_LINE_1) if (fontData.glyphs[ch]) line1Advance += fontData.glyphs[ch].ha * scale + options.letterSpacing
  const commaOffsetX = line1OffsetX + line1Advance
  const capHeight = bb1.max.y - bb1.min.y, capMidY = (bb1.min.y + bb1.max.y) / 2
  const lineStep = capHeight + LOCKUP_VERTICAL_GAP
  const line1BaselineY = lineStep / 2 - capMidY, line2BaselineY = -lineStep / 2 - capMidY
  const maxHalfX = Math.max(
    Math.abs(bb1.min.x + line1OffsetX), Math.abs(bb1.max.x + line1OffsetX),
    Math.abs(bbc.max.x + commaOffsetX), Math.abs(bb2.min.x + line2OffsetX), Math.abs(bb2.max.x + line2OffsetX),
  )
  const result = {
    line1OffsetX, commaOffsetX, line2OffsetX, line1BaselineY, line2BaselineY,
    offsetZ: -(bb1.min.z + bb1.max.z) / 2,
    line1Width: bb1.max.x - bb1.min.x, line2Width: bb2.max.x - bb2.min.x, commaWidth: bbc.max.x - bbc.min.x,
    lockupWidth: maxHalfX * 2, lockupHeight: bb1.max.y + line1BaselineY - (bb2.min.y + line2BaselineY), line1Advance,
  }
  g1.dispose(); gc.dispose(); g2.dispose()
  return result
}

export function computeResponsiveScale(viewportWidth, viewportHeight, layout) {
  if (!viewportWidth || !viewportHeight || !layout.lockupWidth || !layout.lockupHeight) return 0.5
  const widthRatio = viewportWidth / viewportHeight < RESPONSIVE_FIT.narrowAspectThreshold
    ? RESPONSIVE_FIT.narrowWidthRatio : RESPONSIVE_FIT.desktopWidthRatio
  return Math.min(
    (viewportWidth * widthRatio) / (layout.lockupWidth + RESPONSIVE_FIT.horizontalSafetyMargin),
    (viewportHeight * RESPONSIVE_FIT.maxHeightRatio) / (layout.lockupHeight + RESPONSIVE_FIT.verticalSafetyMargin),
  )
}
