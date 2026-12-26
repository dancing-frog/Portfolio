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
  out = [0, 0, 0],
) {
  const idleY = Math.sin(elapsed * PARALLAX_CONFIG.idleRotYSpeed) * idleAmpY
  const idleX = Math.cos(elapsed * PARALLAX_CONFIG.idleRotXSpeed) * PARALLAX_CONFIG.idleRotXAmplitude
  out[0] = THREE.MathUtils.clamp(-pointer.y * PARALLAX_CONFIG.maxRotationX + idleX, -PARALLAX_CONFIG.maxRotationX, PARALLAX_CONFIG.maxRotationX)
  out[1] = THREE.MathUtils.clamp(pointer.x * maxRotY + idleY, -maxRotY, maxRotY)
  out[2] = 0
  return out
}

let cachedFontDataPromise = null
let cachedParsedFont = null
let cachedParsedFontSource = null
const cachedGlyphGeoms = new Map()
const cachedWordBundles = new Map()
let cachedHeroBundle = null

function getFontInstance(fontData) {
  if (cachedParsedFontSource !== fontData) {
    cachedParsedFontSource = fontData
    cachedParsedFont = new FontLoader().parse(fontData)
    cachedGlyphGeoms.clear()
    cachedWordBundles.clear()
    cachedHeroBundle = null
  }
  return cachedParsedFont
}

export function loadSterionFontData(fontUrl) {
  return (cachedFontDataPromise ??= fetch(fontUrl)
    .then((res) => { if (!res.ok) throw new Error(`Failed to fetch Sterion font (${res.status})`); return res.arrayBuffer() })
    .then((buf) => parseSterionFont(buf).fontData)
    .catch((err) => { cachedFontDataPromise = null; throw err }))
}

export function parseSterionFont(arrayBuffer) {
  const fontData = new TTFLoader().parse(arrayBuffer)
  const font = getFontInstance(fontData)
  for (const ch of HERO_REQUIRED_GLYPHS) {
    if (!fontData.glyphs[ch]) throw new Error(`Sterion font is missing required glyph: ${JSON.stringify(ch)}`)
  }
  return { fontData, font }
}

function fastIndexGeometry(geom) {
  const pos = geom.attributes.position, norm = geom.attributes.normal, count = pos.count
  const pArr = pos.array, nArr = norm.array, map = new Map()
  const idx = new Uint32Array(count), outP = new Float32Array(count * 3), outN = new Float32Array(count * 3)
  let uniq = 0
  for (let i = 0; i < count; i += 1) {
    const i3 = i * 3
    const kx = Math.round(pArr[i3] * 1e4), ky = Math.round(pArr[i3 + 1] * 1e4), kz = Math.round(pArr[i3 + 2] * 1e4)
    const nx = Math.round(nArr[i3] * 1e3) + 1024, ny = Math.round(nArr[i3 + 1] * 1e3) + 1024, nz = Math.round(nArr[i3 + 2] * 1e3) + 1024
    const key = (((kx * 73856093) ^ (ky * 19349663) ^ (kz * 83492791)) | 0) * 4294967296 + (((nx << 22) ^ (ny << 11) ^ nz) >>> 0)
    let u = map.get(key)
    if (u !== undefined) {
      const u3 = u * 3
      if (Math.abs(outP[u3] - pArr[i3]) > 1e-4 || Math.abs(outP[u3 + 1] - pArr[i3 + 1]) > 1e-4 || Math.abs(outP[u3 + 2] - pArr[i3 + 2]) > 1e-4 ||
        Math.abs(outN[u3] - nArr[i3]) > 2e-3 || Math.abs(outN[u3 + 1] - nArr[i3 + 1]) > 2e-3 || Math.abs(outN[u3 + 2] - nArr[i3 + 2]) > 2e-3) u = undefined
    }
    if (u === undefined) {
      u = uniq++; const u3 = u * 3
      outP[u3] = pArr[i3]; outP[u3 + 1] = pArr[i3 + 1]; outP[u3 + 2] = pArr[i3 + 2]
      outN[u3] = nArr[i3]; outN[u3 + 1] = nArr[i3 + 1]; outN[u3 + 2] = nArr[i3 + 2]
      map.set(key, u)
    }
    idx[i] = u
  }
  const out = new THREE.BufferGeometry()
  out.setAttribute('position', new THREE.BufferAttribute(outP.slice(0, uniq * 3), 3))
  out.setAttribute('normal', new THREE.BufferAttribute(outN.slice(0, uniq * 3), 3))
  out.setIndex(new THREE.BufferAttribute(uniq < 65536 ? new Uint16Array(idx) : idx, 1))
  return out
}

export function smoothBevelNormals(geometry, creaseAngle = BEVEL_CREASE_ANGLE) {
  const creased = toCreasedNormals(geometry, creaseAngle)
  const indexed = fastIndexGeometry(creased)
  creased.dispose()
  indexed.computeBoundingBox()
  indexed.computeBoundingSphere()
  indexed.userData.creasedNormalsApplied = true
  return indexed
}

function getCachedGlyphGeometry(font, ch) {
  let g = cachedGlyphGeoms.get(ch)
  if (g !== undefined) return g
  const shapes = font.generateShapes(ch, STERION_TEXT_OPTIONS.size)
  if (!shapes.length) { cachedGlyphGeoms.set(ch, null); return null }
  const raw = new THREE.ExtrudeGeometry(shapes, { ...STERION_TEXT_OPTIONS, depth: STERION_TEXT_OPTIONS.height })
  g = smoothBevelNormals(raw)
  raw.dispose()
  cachedGlyphGeoms.set(ch, g)
  return g
}

function assembleCachedWordGeometry(fontData, text) {
  const font = getFontInstance(fontData), scale = STERION_TEXT_OPTIONS.size / fontData.resolution
  const parts = []
  let x = 0, vTotal = 0, iTotal = 0
  for (const ch of text) {
    const g = getCachedGlyphGeometry(font, ch)
    if (g) { parts.push([g, x]); vTotal += g.attributes.position.count; iTotal += g.index.count }
    const gl = fontData.glyphs[ch] || fontData.glyphs['?']
    if (gl) x += gl.ha * scale + STERION_TEXT_OPTIONS.letterSpacing
  }
  const pos = new Float32Array(vTotal * 3), norm = new Float32Array(vTotal * 3)
  const idx = vTotal < 65536 ? new Uint16Array(iTotal) : new Uint32Array(iTotal)
  let vOff = 0, iOff = 0
  for (const [g, ox] of parts) {
    const gp = g.attributes.position.array, gn = g.attributes.normal.array, gi = g.index.array, vc = g.attributes.position.count
    for (let i = 0; i < vc * 3; i += 3) { pos[vOff * 3 + i] = gp[i] + ox; pos[vOff * 3 + i + 1] = gp[i + 1]; pos[vOff * 3 + i + 2] = gp[i + 2] }
    norm.set(gn, vOff * 3)
    for (let i = 0; i < gi.length; i += 1) idx[iOff + i] = gi[i] + vOff
    vOff += vc; iOff += gi.length
  }
  const out = new THREE.BufferGeometry()
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  out.setAttribute('normal', new THREE.BufferAttribute(norm, 3))
  out.setIndex(new THREE.BufferAttribute(idx, 1))
  out.computeBoundingBox()
  out.computeBoundingSphere()
  out.userData.creasedNormalsApplied = true
  return out
}

export function getSterionWordBundle(fontData, text, options = STERION_TEXT_OPTIONS) {
  if (options === STERION_TEXT_OPTIONS) {
    getFontInstance(fontData)
    const hit = cachedWordBundles.get(text)
    if (hit) return hit
  }
  const geometry = options === STERION_TEXT_OPTIONS
    ? assembleCachedWordGeometry(fontData, text)
    : (() => { const raw = new TextGeometry(text, { ...options, font: getFontInstance(fontData) }); const g = smoothBevelNormals(raw); raw.dispose(); return g })()
  const bb = geometry.boundingBox
  const layout = {
    width: bb.max.x - bb.min.x, height: bb.max.y - bb.min.y,
    offsetX: -(bb.min.x + bb.max.x) / 2, offsetY: -(bb.min.y + bb.max.y) / 2, offsetZ: -(bb.min.z + bb.max.z) / 2,
  }
  const bundle = { geometry, layout }
  if (options === STERION_TEXT_OPTIONS) cachedWordBundles.set(text, bundle)
  return bundle
}

export function computeSingleLineLayout(fontData, text, options = STERION_TEXT_OPTIONS) {
  if (options === STERION_TEXT_OPTIONS) return getSterionWordBundle(fontData, text, options).layout
  const geom = new TextGeometry(text, { ...options, font: getFontInstance(fontData) })
  geom.computeBoundingBox()
  const bb = geom.boundingBox
  const layout = {
    width: bb.max.x - bb.min.x, height: bb.max.y - bb.min.y,
    offsetX: -(bb.min.x + bb.max.x) / 2, offsetY: -(bb.min.y + bb.max.y) / 2, offsetZ: -(bb.min.z + bb.max.z) / 2,
  }
  geom.dispose()
  return layout
}

export function stepBakeFrame(bakeState, onBaked, invalidate, maxFrames = 2) {
  if (bakeState.done) return
  if (++bakeState.frames >= maxFrames) { bakeState.done = true; onBaked?.() }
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

function measureLockupBoxes(bb1, bbc, bb2, fontData, options) {
  const line1OffsetX = -(bb1.min.x + bb1.max.x) / 2, line2OffsetX = -(bb2.min.x + bb2.max.x) / 2
  const scale = options.size / fontData.resolution
  let line1Advance = 0
  for (const ch of HERO_LINE_1) if (fontData.glyphs[ch]) line1Advance += fontData.glyphs[ch].ha * scale + options.letterSpacing
  const commaOffsetX = line1OffsetX + line1Advance
  const capHeight = bb1.max.y - bb1.min.y, capMidY = (bb1.min.y + bb1.max.y) / 2, lineStep = capHeight + LOCKUP_VERTICAL_GAP
  const line1BaselineY = lineStep / 2 - capMidY, line2BaselineY = -lineStep / 2 - capMidY
  const maxHalfX = Math.max(
    Math.abs(bb1.min.x + line1OffsetX), Math.abs(bb1.max.x + line1OffsetX),
    Math.abs(bbc.max.x + commaOffsetX), Math.abs(bb2.min.x + line2OffsetX), Math.abs(bb2.max.x + line2OffsetX),
  )
  return {
    line1OffsetX, commaOffsetX, line2OffsetX, line1BaselineY, line2BaselineY,
    offsetZ: -(bb1.min.z + bb1.max.z) / 2,
    line1Width: bb1.max.x - bb1.min.x, line2Width: bb2.max.x - bb2.min.x, commaWidth: bbc.max.x - bbc.min.x,
    lockupWidth: maxHalfX * 2, lockupHeight: bb1.max.y + line1BaselineY - (bb2.min.y + line2BaselineY), line1Advance,
  }
}

export function getHeroLockupBundle(fontData) {
  getFontInstance(fontData)
  if (cachedHeroBundle) return cachedHeroBundle
  const b1 = getSterionWordBundle(fontData, HERO_LINE_1)
  const bc = getSterionWordBundle(fontData, HERO_COMMA)
  const b2 = getSterionWordBundle(fontData, HERO_LINE_2)
  cachedHeroBundle = {
    line1Geometry: b1.geometry,
    commaGeometry: bc.geometry,
    line2Geometry: b2.geometry,
    layout: measureLockupBoxes(b1.geometry.boundingBox, bc.geometry.boundingBox, b2.geometry.boundingBox, fontData, STERION_TEXT_OPTIONS),
  }
  return cachedHeroBundle
}

export function computeLockupLayout(fontData, options = STERION_TEXT_OPTIONS) {
  if (options === STERION_TEXT_OPTIONS) return getHeroLockupBundle(fontData).layout
  const geomOpts = { ...options, font: getFontInstance(fontData) }
  const g1 = new TextGeometry(HERO_LINE_1, geomOpts), gc = new TextGeometry(HERO_COMMA, geomOpts), g2 = new TextGeometry(HERO_LINE_2, geomOpts)
  g1.computeBoundingBox(); gc.computeBoundingBox(); g2.computeBoundingBox()
  const result = measureLockupBoxes(g1.boundingBox, gc.boundingBox, g2.boundingBox, fontData, options)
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
