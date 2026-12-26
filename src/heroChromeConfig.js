import * as THREE from 'three'
import { FontLoader, TTFLoader, TextGeometry } from 'three-stdlib'
import { toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

export const HERO_LINE_1 = 'Vaibhav Kalani'
export const HERO_COMMA = ','
export const HERO_LINE_2 = 'Kalani Vaibhav'
export const HERO_REQUIRED_GLYPHS = [...new Set(`${HERO_LINE_1}${HERO_COMMA}${HERO_LINE_2}`)]

export const STERION_TEXT_OPTIONS = Object.freeze({
  size: 1,
  height: 0.16,
  curveSegments: 20,
  bevelEnabled: true,
  bevelThickness: 0.14,
  bevelSize: 0.028,
  bevelSegments: 10,
  letterSpacing: 0.065,
})

// Tight vertical emblem rhythm between Line 1 and Line 2 (cap height ~1.03)
export const LOCKUP_VERTICAL_GAP = 0.22
export const CAMERA_FOV = 32
export const CAMERA_Z = 12
export const HERO_SWEEP_REFERENCE_WIDTH = 15.82
export const CHROME_SHADER_CACHE_KEY = () => 'sterion-liquid-chrome-sweep-v3'
// Disable scroll-triggered getBoundingClientRect() re-measures so App's scale3d depth-zoom never resizes the WebGL canvas
export const CANVAS_RESIZE_CONFIG = Object.freeze({ scroll: false, offsetSize: true })

export const CHROME_MATERIAL_PARAMS = Object.freeze({
  color: '#ffffff',
  metalness: 1.0,
  roughness: 0.035,
  clearcoat: 1.0,
  clearcoatRoughness: 0.02,
  envMapIntensity: 2.4,
})

export const PARALLAX_CONFIG = Object.freeze({
  maxRotationY: 0.18,
  maxRotationX: 0.14,
  headingMaxRotationY: 0.13,
  headingIdleRotYAmplitude: 0.03,
  rotationSmoothTime: 0.16,
  idleRotYAmplitude: 0.042,
  idleRotXAmplitude: 0.026,
  idleRotYSpeed: 0.72,
  idleRotXSpeed: 0.54,
  idleLine1FloatY: 0.045,
  idleLine2FloatY: 0.032,
  idleFloatSpeed: 0.9,
  line1BaseZ: 0.26,
  line2BaseZ: -0.26,
  line1PointerX: 0.32,
  line1PointerY: 0.28,
  line2PointerX: 0.13,
  line2PointerY: 0.11,
  line1SmoothTime: 0.16,
  line2SmoothTime: 0.22,
  scrollSepLine1Y: 0.68,
  scrollSepLine2Y: -0.44,
  scrollSepLine1Z: 0.52,
  scrollSepLine2Z: -0.36,
})

export const SWEEP_CONFIG = Object.freeze({
  cycleDuration: 8.4,
  colorSweepStart: 0.0,
  colorSweepDuration: 2.9,
  colorBandWidth: 5.4,
  darkSweepStart: 4.1,
  darkSweepDuration: 2.7,
  darkBandWidth: 3.6,
  travelHalfSpan: 11.4,
})

export const RESPONSIVE_FIT = Object.freeze({
  desktopWidthRatio: 0.84,
  narrowWidthRatio: 0.9,
  narrowAspectThreshold: 0.95,
  maxHeightRatio: 0.44,
  horizontalSafetyMargin: 1.05,
  verticalSafetyMargin: 0.48,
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
  col = mix(col, stop4, clamp(s - 3.0, 0.0, 1.0));
  return col;
}

void main() {
  float csm_SweepGain = 1.0;
  vec3 csm_SweepSheen = vec3(0.0);

  if (uSweepEnabled > 0.5) {
    float heroCycle = ${SWEEP_CONFIG.cycleDuration.toFixed(2)};
    float heroPhase = mod(uTime, heroCycle);

    vec2 heroLockupXY = vHeroWorldPos.xy / max(uLockupScale, 0.001);
    vec3 heroNormalW = normalize(vHeroNormalW);
    float heroBevelRidge = pow(1.0 - abs(heroNormalW.z), 1.35);

    // ~120deg diagonal sweeping from top-left of Line 1 down-right through Line 2
    vec2 heroSweepDir = vec2(0.8660254, -0.5);
    float heroNormalWarp = heroNormalW.x * 0.56 - heroNormalW.y * 0.36 + (1.0 - abs(heroNormalW.z)) * 0.24;
    float heroDiag = dot(heroLockupXY, heroSweepDir) + heroNormalWarp;

    // Pass 1: Vivid diagonal iridescent rainbow sweep
    float heroColorDur = ${SWEEP_CONFIG.colorSweepDuration.toFixed(2)};
    if (heroPhase < heroColorDur) {
      float heroProgress = heroPhase / heroColorDur;
      float heroEased = heroProgress * heroProgress * (3.0 - 2.0 * heroProgress);
      float heroSweepCenter = mix(-${SWEEP_CONFIG.travelHalfSpan.toFixed(2)}, ${SWEEP_CONFIG.travelHalfSpan.toFixed(2)}, heroEased);

      float heroBandU = (heroDiag - heroSweepCenter) / ${SWEEP_CONFIG.colorBandWidth.toFixed(2)} + 0.5;
      float heroRibbonEnv = smoothstep(0.0, 0.16, heroBandU) * (1.0 - smoothstep(0.84, 1.0, heroBandU));
      float heroTimeFade = smoothstep(0.0, 0.06, heroProgress) * (1.0 - smoothstep(0.94, 1.0, heroProgress));
      float heroSweepMask = heroRibbonEnv * heroTimeFade;

      vec3 heroPrism = heroSampleIridescentRamp(heroBandU);
      csm_DiffuseColor = vec4(mix(vec3(1.0), heroPrism, heroSweepMask * 0.96), 1.0);
      // Slightly tame peak reflection inside band so ACES preserves rich prismatic saturation
      csm_SweepGain = mix(1.0, 0.68, heroSweepMask);
      csm_SweepSheen = heroPrism * heroSweepMask * (0.48 + 0.88 * heroBevelRidge);
    }

    // Pass 2: Periodic glossy dark liquid-mercury streak kissed with a subtle rainbow edge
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
      vec3 heroObsidianTint = mix(vec3(0.11, 0.13, 0.17), heroDarkPrism, 0.24);
      csm_DiffuseColor = vec4(mix(vec3(1.0), heroObsidianTint, heroDarkOuter * 0.92), 1.0);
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

export function createChromeSweepUniforms() {
  return {
    uTime: { value: 0 },
    uLockupScale: { value: 1 },
    uSweepEnabled: { value: 1 },
  }
}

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
    const canvas = document.createElement('canvas')
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl')
    return Boolean(gl && typeof gl.getParameter === 'function')
  } catch {
    return false
  }
}

let cachedFontDataPromise = null

export function loadSterionFontData(fontUrl) {
  if (!cachedFontDataPromise) {
    cachedFontDataPromise = fetch(fontUrl)
      .then((res) => {
        if (!res.ok) throw new Error(`Failed to fetch Sterion font (${res.status})`)
        return res.arrayBuffer()
      })
      .then((buffer) => parseSterionFont(buffer).fontData)
      .catch((err) => {
        cachedFontDataPromise = null
        throw err
      })
  }
  return cachedFontDataPromise
}

export function computeSingleLineLayout(fontData, text, options = STERION_TEXT_OPTIONS) {
  const font = new FontLoader().parse(fontData)
  const geom = new TextGeometry(text, { ...options, font })
  geom.computeBoundingBox()
  const bb = geom.boundingBox
  const width = bb.max.x - bb.min.x
  const height = bb.max.y - bb.min.y
  const offsetX = -(bb.min.x + bb.max.x) / 2
  const offsetY = -(bb.min.y + bb.max.y) / 2
  const offsetZ = -(bb.min.z + bb.max.z) / 2
  geom.dispose()
  return { width, height, offsetX, offsetY, offsetZ }
}

export function parseSterionFont(arrayBuffer) {
  const fontData = new TTFLoader().parse(arrayBuffer)
  const font = new FontLoader().parse(fontData)
  for (const ch of HERO_REQUIRED_GLYPHS) {
    if (!fontData.glyphs[ch]) {
      throw new Error(`Sterion font is missing required glyph: ${JSON.stringify(ch)}`)
    }
  }
  return { fontData, font }
}

function measureTextAdvance(fontData, text, size, letterSpacing) {
  const scale = size / fontData.resolution
  let advance = 0
  for (const ch of text) {
    const glyph = fontData.glyphs[ch]
    if (glyph) advance += glyph.ha * scale + letterSpacing
  }
  return advance
}

// 20 deg smooths all 10 curved bevel rings (~9 deg/step) while keeping flat caps (21.4 deg edge) free of earcut banding
export const BEVEL_CREASE_ANGLE = (20 * Math.PI) / 180
const BORDER_CREASE_ANGLE = (65 * Math.PI) / 180
export const CHROME_BORDER_BLEED_PX = 12

export function smoothBevelNormals(geometry, creaseAngle = BEVEL_CREASE_ANGLE) {
  const smoothed = toCreasedNormals(geometry, creaseAngle)
  smoothed.computeBoundingBox()
  smoothed.computeBoundingSphere()
  smoothed.userData.creasedNormalsApplied = true
  return smoothed
}

function createRoundedRectPath(width, height, radius, clockwise) {
  const hw = width / 2
  const hh = height / 2
  const cr = Math.max(1, Math.min(radius, hw * 0.45, hh * 0.45))
  const path = new THREE.Path()

  if (!clockwise) {
    path.moveTo(-hw + cr, -hh)
    path.lineTo(hw - cr, -hh)
    path.absarc(hw - cr, -hh + cr, cr, -Math.PI / 2, 0, false)
    path.lineTo(hw, hh - cr)
    path.absarc(hw - cr, hh - cr, cr, 0, Math.PI / 2, false)
    path.lineTo(-hw + cr, hh)
    path.absarc(-hw + cr, hh - cr, cr, Math.PI / 2, Math.PI, false)
    path.lineTo(-hw, -hh + cr)
    path.absarc(-hw + cr, -hh + cr, cr, Math.PI, Math.PI * 1.5, false)
  } else {
    path.moveTo(-hw + cr, -hh)
    path.absarc(-hw + cr, -hh + cr, cr, Math.PI * 1.5, Math.PI, true)
    path.lineTo(-hw, hh - cr)
    path.absarc(-hw + cr, hh - cr, cr, Math.PI, Math.PI / 2, true)
    path.lineTo(hw - cr, hh)
    path.absarc(hw - cr, hh - cr, cr, Math.PI / 2, 0, true)
    path.lineTo(hw, -hh + cr)
    path.absarc(hw - cr, -hh + cr, cr, 0, -Math.PI / 2, true)
    path.lineTo(-hw + cr, -hh)
  }

  return path
}

export function createChromeBorderGeometry(width, height, radius = 14) {
  const safeW = Math.max(64, width)
  const safeH = Math.max(64, height)
  const coreHalfThick = 0.6
  const outerPath = createRoundedRectPath(
    safeW + coreHalfThick * 2,
    safeH + coreHalfThick * 2,
    radius + coreHalfThick,
    false,
  )
  const shape = new THREE.Shape(outerPath.getPoints(20))
  shape.holes.push(
    createRoundedRectPath(
      safeW - coreHalfThick * 2,
      safeH - coreHalfThick * 2,
      Math.max(2, radius - coreHalfThick),
      true,
    ),
  )

  const extruded = new THREE.ExtrudeGeometry(shape, {
    depth: 4,
    bevelEnabled: true,
    bevelThickness: 9,
    bevelSize: 4.6,
    bevelSegments: 12,
    curveSegments: 20,
  })
  extruded.translate(0, 0, -2)
  const smoothed = smoothBevelNormals(extruded, BORDER_CREASE_ANGLE)
  extruded.dispose()
  return smoothed
}

export function computeLockupLayout(fontData, options = STERION_TEXT_OPTIONS) {
  const font = new FontLoader().parse(fontData)
  const geomOpts = { ...options, font }

  const line1Geom = new TextGeometry(HERO_LINE_1, geomOpts)
  const commaGeom = new TextGeometry(HERO_COMMA, geomOpts)
  const line2Geom = new TextGeometry(HERO_LINE_2, geomOpts)

  line1Geom.computeBoundingBox()
  commaGeom.computeBoundingBox()
  line2Geom.computeBoundingBox()

  const bb1 = line1Geom.boundingBox
  const bbc = commaGeom.boundingBox
  const bb2 = line2Geom.boundingBox

  const line1CenterX = (bb1.min.x + bb1.max.x) / 2
  const line2CenterX = (bb2.min.x + bb2.max.x) / 2
  const line1OffsetX = -line1CenterX
  const line2OffsetX = -line2CenterX

  const line1Advance = measureTextAdvance(fontData, HERO_LINE_1, options.size, options.letterSpacing)
  const commaOffsetX = line1OffsetX + line1Advance

  const centerZ = (bb1.min.z + bb1.max.z) / 2
  const capHeight = bb1.max.y - bb1.min.y
  const capMidY = (bb1.min.y + bb1.max.y) / 2
  const lineStep = capHeight + LOCKUP_VERTICAL_GAP
  const line1BaselineY = lineStep / 2 - capMidY
  const line2BaselineY = -lineStep / 2 - capMidY

  const line1Left = bb1.min.x + line1OffsetX
  const line1Right = bb1.max.x + line1OffsetX
  const commaRight = bbc.max.x + commaOffsetX
  const line2Left = bb2.min.x + line2OffsetX
  const line2Right = bb2.max.x + line2OffsetX

  const maxHalfX = Math.max(
    Math.abs(line1Left),
    Math.abs(line1Right),
    Math.abs(commaRight),
    Math.abs(line2Left),
    Math.abs(line2Right),
  )
  const topY = bb1.max.y + line1BaselineY
  const bottomY = bb2.min.y + line2BaselineY

  line1Geom.dispose()
  commaGeom.dispose()
  line2Geom.dispose()

  return {
    line1OffsetX,
    commaOffsetX,
    line2OffsetX,
    line1BaselineY,
    line2BaselineY,
    offsetZ: -centerZ,
    line1Width: bb1.max.x - bb1.min.x,
    line2Width: bb2.max.x - bb2.min.x,
    commaWidth: bbc.max.x - bbc.min.x,
    lockupWidth: maxHalfX * 2,
    lockupHeight: topY - bottomY,
    line1Advance,
  }
}

export function computeResponsiveScale(viewportWidth, viewportHeight, layout) {
  if (!viewportWidth || !viewportHeight || !layout.lockupWidth || !layout.lockupHeight) return 0.5
  const aspect = viewportWidth / viewportHeight
  const widthRatio = aspect < RESPONSIVE_FIT.narrowAspectThreshold
    ? RESPONSIVE_FIT.narrowWidthRatio
    : RESPONSIVE_FIT.desktopWidthRatio
  const safeW = layout.lockupWidth + RESPONSIVE_FIT.horizontalSafetyMargin
  const safeH = layout.lockupHeight + RESPONSIVE_FIT.verticalSafetyMargin
  return Math.min(
    (viewportWidth * widthRatio) / safeW,
    (viewportHeight * RESPONSIVE_FIT.maxHeightRatio) / safeH,
  )
}
