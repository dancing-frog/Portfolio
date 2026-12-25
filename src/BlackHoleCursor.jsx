import { useEffect, useRef, useState } from 'react'

const FIELD_SIZE = 184, R_MAX = FIELD_SIZE / 2, REST_DIAMETER = 32, REST_RADIUS = 16
const U0 = REST_RADIUS / R_MAX, U_MID = 0.44, U_EDGE = 0.94, ZONE1_EXP = 2.4, ZONE2_PEAK = 0.42, ZONE2_PEAK_FRAC = 0.32
const BASE_SCALE = 56, PULSE_SCALE_SPIKE = 34, PULSE_CORE_DIP = 0.24, SNAP_PULSE_DIP = 0.15, PULSE_DURATION_MS = 400
const SNAP_PROXIMITY_PX = 26, SNAP_RELEASE_PX = 34, SNAP_PAD_X = 16, SNAP_PAD_Y = 10, SNAP_CORNER_RADIUS = 8
const SNAP_MAX_W = 320, SNAP_MAX_H = 96, SNAP_MAGNET_DRIFT = 0.08, CLICK_DRAG_MAX_PX = 6
const FOLLOW_LERP = 0.45, SNAP_POS_LERP = 0.65, SNAP_MORPH_LERP = 0.58, STRETCH_LERP = 0.38
const MAX_STRETCH_X = 0.12, MAX_STRETCH_Y = 0.10, STRETCH_SPEED_REF = 30, SETTLE_EPS = 0.002
const INTERACTIVE_SELECTOR = 'a, button, [role="button"], input, textarea, select, label, [data-cursor="interactive"]'
const NO_LENS_SELECTOR = '[data-cursor="no-lens"]'
const DEFAULT_BOX = { x: -FIELD_SIZE, y: -FIELD_SIZE, w: REST_DIAMETER, h: REST_DIAMETER, r: REST_RADIUS }

const clamp = (val, min, max) => Math.max(min, Math.min(max, val))
const smoothstep = (e0, e1, x) => { const t = clamp((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t) }
const approach = (cur, target, alpha, eps) => { const next = cur + (target - cur) * alpha; return Math.abs(target - next) < eps ? target : next }

function computeRadialMagnitude(u) {
  if (u >= U_EDGE) return 0
  if (u <= U0) return -smoothstep(0, U0, u)
  if (u <= U_MID) return -Math.pow(1 - (u - U0) / (U_MID - U0), ZONE1_EXP)
  const s = (u - U_MID) / (U_EDGE - U_MID)
  return ZONE2_PEAK * (s < ZONE2_PEAK_FRAC ? smoothstep(0, ZONE2_PEAK_FRAC, s) : 1 - smoothstep(ZONE2_PEAK_FRAC, 1, s))
}

let cachedMapUrl = ''
function getDisplacementMapDataUrl() {
  if (cachedMapUrl) return cachedMapUrl
  const canvas = document.createElement('canvas')
  canvas.width = FIELD_SIZE
  canvas.height = FIELD_SIZE
  const ctx = canvas.getContext('2d')
  if (!ctx) return ''
  const imageData = ctx.createImageData(FIELD_SIZE, FIELD_SIZE)
  const { data } = imageData
  for (let y = 0; y < FIELD_SIZE; y += 1) {
    const dy = y + 0.5 - R_MAX
    for (let x = 0; x < FIELD_SIZE; x += 1) {
      const dx = x + 0.5 - R_MAX, r = Math.hypot(dx, dy)
      const mag = r > 0 ? computeRadialMagnitude(r / R_MAX) : 0
      const idx = (y * FIELD_SIZE + x) * 4
      data[idx] = clamp(Math.round(128 + (r > 0 ? dx / r : 0) * mag * 127), 0, 255)
      data[idx + 1] = clamp(Math.round(128 + (r > 0 ? dy / r : 0) * mag * 127), 0, 255)
      data[idx + 2] = 128
      data[idx + 3] = 255
    }
  }
  ctx.putImageData(imageData, 0, 0)
  return (cachedMapUrl = canvas.toDataURL('image/png'))
}

const supportsSvgBackdropFilter = () =>
  typeof window !== 'undefined' && typeof CSS !== 'undefined' &&
  /Chrome|Chromium|Edg|OPR/i.test(navigator.userAgent) && !/Firefox|FxiOS/i.test(navigator.userAgent) &&
  CSS.supports('backdrop-filter', 'url(#blackhole-lens)')

const matchesFinePointer = () =>
  typeof window !== 'undefined' && matchMedia('(hover: hover) and (pointer: fine)').matches

function pulseEnvelope(elapsedMs) {
  if (elapsedMs < 0 || elapsedMs >= PULSE_DURATION_MS) return 0
  const t = elapsedMs / PULSE_DURATION_MS
  const primary = Math.sin(Math.PI * Math.pow(t, 0.52)) * Math.pow(1 - t, 0.6) / 0.82
  const echo = t > 0.25 ? Math.sin(Math.PI * ((t - 0.25) / 0.75)) * 0.28 * (1 - t) : 0
  return clamp(primary + echo, 0, 1)
}

function paintShockRing(el, progress, maxPad, maxOpacity, origin) {
  if (!el) return
  if (progress <= 0 || progress >= 1) { el.style.opacity = '0'; return }
  const pad = -2 + (1 - Math.pow(1 - progress, 2.2)) * (maxPad + 2)
  Object.assign(el.style, {
    width: `${(origin.w + pad * 2).toFixed(2)}px`,
    height: `${(origin.h + pad * 2).toFixed(2)}px`,
    borderRadius: `${(origin.r + pad).toFixed(2)}px`,
    transform: `translate3d(${origin.x.toFixed(2)}px, ${origin.y.toFixed(2)}px, 0) translate(-50%, -50%)`,
    opacity: (maxOpacity * Math.pow(1 - progress, 1.45)).toFixed(3),
  })
}

const isValidSnapRect = (rect) =>
  rect.width > 0 && rect.height > 0 && rect.width <= SNAP_MAX_W && rect.height <= SNAP_MAX_H

function findNearestSnapTarget(px, py, currentEl) {
  let bestEl = null, bestDist = Infinity
  for (const el of document.querySelectorAll(INTERACTIVE_SELECTOR)) {
    const rect = el.getBoundingClientRect()
    if (!isValidSnapRect(rect)) continue
    const dist = Math.hypot(Math.max(rect.left - px, 0, px - rect.right), Math.max(rect.top - py, 0, py - rect.bottom))
    if (dist > (el === currentEl ? SNAP_RELEASE_PX : SNAP_PROXIMITY_PX) || dist >= bestDist) continue
    const cs = getComputedStyle(el)
    if (cs.visibility === 'hidden' || cs.pointerEvents === 'none' || cs.opacity === '0') continue
    bestDist = dist
    bestEl = el
  }
  return bestEl
}

function isInsideNoLensZone(px, py) {
  for (const el of document.querySelectorAll(NO_LENS_SELECTOR)) {
    if (el.dataset?.cursor !== 'no-lens') continue
    const rect = el.getBoundingClientRect()
    if (rect.width <= 0 || rect.height <= 0) continue
    if (px < rect.left || px > rect.right || py < rect.top || py > rect.bottom) continue
    const cs = getComputedStyle(el)
    if (cs.visibility === 'hidden' || cs.pointerEvents === 'none' || cs.opacity === '0') continue
    return true
  }
  return false
}

function getSnapGeometry(el) {
  if (!el || !el.isConnected) return null
  const rect = el.getBoundingClientRect()
  if (!isValidSnapRect(rect)) return null
  const w = Math.max(REST_DIAMETER, rect.width + SNAP_PAD_X), h = Math.max(REST_DIAMETER, rect.height + SNAP_PAD_Y)
  const parsed = parseFloat(getComputedStyle(el).borderRadius) || 0
  return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2, w, h, r: parsed > 0 ? Math.min(h / 2, parsed + 2) : SNAP_CORNER_RADIUS }
}

const setOpticalVisible = (el, show) => {
  if (el) Object.assign(el.style, { visibility: show ? 'visible' : 'hidden', opacity: show ? '1' : '0' })
}

export default function BlackHoleCursor() {
  const [enabled, setEnabled] = useState(matchesFinePointer)
  const lensRef = useRef(null), rimRef = useRef(null), shockRef = useRef(null)
  const coreRef = useRef(null), dotRef = useRef(null), dispRef = useRef(null)
  const useSvgLens = enabled && supportsSvgBackdropFilter()
  const mapDataUrl = useSvgLens ? getDisplacementMapDataUrl() : ''

  useEffect(() => {
    const query = matchMedia('(hover: hover) and (pointer: fine)')
    const onChange = (e) => setEnabled(e.matches)
    query.addEventListener('change', onChange)
    return () => query.removeEventListener('change', onChange)
  }, [])

  useEffect(() => {
    if (!enabled) return undefined
    const root = document.documentElement
    root.classList.add('bh-cursor-active')
    const reducedQuery = matchMedia('(prefers-reduced-motion: reduce)')
    let reducedMotion = reducedQuery.matches
    const onMotionChange = (e) => { reducedMotion = e.matches }
    reducedQuery.addEventListener('change', onMotionChange)

    const lensEl = lensRef.current, rimEl = rimRef.current, shockEl = shockRef.current
    const coreEl = coreRef.current, dotEl = dotRef.current
    const pulseOrigin = { ...DEFAULT_BOX }
    const cursor = {
      ...DEFAULT_BOX, rawX: -FIELD_SIZE, rawY: -FIELD_SIZE, downX: -FIELD_SIZE, downY: -FIELD_SIZE,
      raf: 0, prevTime: 0, initialized: false, visible: false, hoverEl: null, noLens: false,
      snapT: 0, stretch: 0, angle: 0, pulseStart: -Infinity, pulseSnapped: false, lastScale: -1,
    }

    const setVisibility = (next) => {
      if (cursor.visible === next) return
      cursor.visible = next
      setOpticalVisible(lensEl, next && !cursor.hoverEl && !cursor.noLens)
      setOpticalVisible(rimEl, next && !cursor.hoverEl && !cursor.noLens)
      if (coreEl) coreEl.style.opacity = next ? '1' : '0'
      if (dotEl) dotEl.style.opacity = next ? '1' : '0'
      if (!next && shockEl) shockEl.style.opacity = '0'
    }

    const applyFrame = (now) => {
      const dt = cursor.prevTime ? Math.min((now - cursor.prevTime) / 1000, 0.1) : 1 / 60
      cursor.prevTime = now

      const snap = getSnapGeometry(cursor.hoverEl), isSnapped = Boolean(snap)
      const targetX = snap ? snap.x + (cursor.rawX - snap.x) * SNAP_MAGNET_DRIFT : cursor.rawX
      const targetY = snap ? snap.y + (cursor.rawY - snap.y) * SNAP_MAGNET_DRIFT : cursor.rawY
      const targetW = snap ? snap.w : REST_DIAMETER, targetH = snap ? snap.h : REST_DIAMETER
      const targetR = snap ? snap.r : REST_RADIUS, targetSnap = isSnapped ? 1 : 0

      const alphaFor = (rate) => (reducedMotion ? 1 : 1 - Math.pow(1 - rate, dt * 60))
      const posAlpha = alphaFor(isSnapped ? SNAP_POS_LERP : FOLLOW_LERP), morphAlpha = alphaFor(SNAP_MORPH_LERP)
      const prevX = cursor.x, prevY = cursor.y

      cursor.x = approach(cursor.x, targetX, posAlpha, 0.08)
      cursor.y = approach(cursor.y, targetY, posAlpha, 0.08)
      cursor.w = approach(cursor.w, targetW, morphAlpha, 0.08)
      cursor.h = approach(cursor.h, targetH, morphAlpha, 0.08)
      cursor.r = approach(cursor.r, targetR, morphAlpha, 0.08)
      cursor.snapT = approach(cursor.snapT, targetSnap, morphAlpha, SETTLE_EPS)

      if (isSnapped || cursor.snapT > 0.01) {
        cursor.stretch = 0
      } else {
        const stepNorm = Math.max(dt * 60, 0.25)
        const vx = (cursor.x - prevX) / stepNorm, vy = (cursor.y - prevY) / stepNorm, speed = Math.hypot(vx, vy)
        if (!reducedMotion && speed > 0.35) cursor.angle = Math.atan2(vy, vx)
        cursor.stretch = approach(cursor.stretch, reducedMotion ? 0 : Math.min(1, speed / STRETCH_SPEED_REF), alphaFor(STRETCH_LERP), SETTLE_EPS)
      }

      const elapsedPulse = reducedMotion ? PULSE_DURATION_MS : now - cursor.pulseStart
      const pulse = pulseEnvelope(elapsedPulse)
      const pulseActive = !reducedMotion && elapsedPulse >= 0 && elapsedPulse < PULSE_DURATION_MS
      const sx = 1 + cursor.stretch * MAX_STRETCH_X, sy = 1 - cursor.stretch * MAX_STRETCH_Y
      const press = 1 - (cursor.pulseSnapped ? SNAP_PULSE_DIP : PULSE_CORE_DIP) * pulse
      const rot = cursor.stretch > 0.005 ? ` rotate(${cursor.angle.toFixed(4)}rad)` : ''

      const tint = cursor.pulseSnapped ? pulse : 0
      const rC = Math.round(cursor.snapT * (255 - tint * 60)), gC = Math.round(cursor.snapT * (255 - tint * 18)), bC = Math.round(cursor.snapT * 255)
      const fillAlpha = (1 - cursor.snapT) + cursor.snapT * (0.11 + tint * 0.2)

      if (dotEl) dotEl.style.transform = `translate3d(${cursor.rawX.toFixed(2)}px, ${cursor.rawY.toFixed(2)}px, 0)`

      const suppressLens = isSnapped || cursor.noLens
      const showOptical = cursor.visible && !suppressLens
      setOpticalVisible(lensEl, showOptical)
      setOpticalVisible(rimEl, showOptical)
      if (showOptical) {
        const xy = `translate3d(${cursor.x.toFixed(2)}px, ${cursor.y.toFixed(2)}px, 0)${rot}`
        if (lensEl) lensEl.style.transform = `${xy} scale(${sx.toFixed(4)}, ${sy.toFixed(4)})`
        if (rimEl) rimEl.style.transform = `${xy} scale(${(press * sx).toFixed(4)}, ${(press * sy).toFixed(4)})`
      }

      if (coreEl) {
        Object.assign(coreEl.style, {
          width: `${cursor.w.toFixed(2)}px`,
          height: `${cursor.h.toFixed(2)}px`,
          borderRadius: `${cursor.r.toFixed(2)}px`,
          background: `rgba(${rC}, ${gC}, ${bC}, ${fillAlpha.toFixed(3)})`,
          transform: `translate3d(${cursor.x.toFixed(2)}px, ${cursor.y.toFixed(2)}px, 0) translate(-50%, -50%)${rot} scale(${(press * sx).toFixed(4)}, ${(press * sy).toFixed(4)})`,
        })
        coreEl.dataset.snap = isSnapped ? '1' : ''
      }

      paintShockRing(shockEl, pulseActive && cursor.visible ? elapsedPulse / PULSE_DURATION_MS : 0, cursor.pulseSnapped ? 14 : 18, cursor.pulseSnapped ? 0.96 : 0.72, pulseOrigin)

      if (useSvgLens && dispRef.current) {
        const nextScale = suppressLens ? 0 : BASE_SCALE + pulse * PULSE_SCALE_SPIKE
        if (nextScale !== cursor.lastScale) {
          dispRef.current.scale.baseVal = nextScale
          cursor.lastScale = nextScale
        }
      }

      const settled = cursor.x === targetX && cursor.y === targetY && cursor.w === targetW &&
        cursor.h === targetH && cursor.r === targetR && cursor.snapT === targetSnap && cursor.stretch === 0 && !pulseActive
      cursor.raf = settled ? 0 : requestAnimationFrame(applyFrame)
      if (settled) cursor.prevTime = 0
    }

    const wake = () => { cursor.raf ||= requestAnimationFrame(applyFrame) }
    const hideCursor = () => { cursor.hoverEl = null; cursor.noLens = false; setVisibility(false) }

    const movePointer = (clientX, clientY) => {
      cursor.rawX = clientX
      cursor.rawY = clientY
      if (!cursor.initialized) { cursor.initialized = true; cursor.x = clientX; cursor.y = clientY }
      cursor.hoverEl = findNearestSnapTarget(clientX, clientY, cursor.hoverEl)
      cursor.noLens = isInsideNoLensZone(clientX, clientY)
      setVisibility(true)
      wake()
    }

    const onPointerMove = (e) => (e.pointerType === 'touch' ? setVisibility(false) : movePointer(e.clientX, e.clientY))

    const onPointerDown = (e) => {
      if (e.pointerType === 'touch') { setVisibility(false); return }
      cursor.downX = e.clientX
      cursor.downY = e.clientY
      movePointer(e.clientX, e.clientY)
      if (!reducedMotion) {
        const snap = getSnapGeometry(cursor.hoverEl)
        cursor.pulseStart = performance.now()
        cursor.pulseSnapped = Boolean(snap)
        Object.assign(pulseOrigin, snap ?? { ...DEFAULT_BOX, x: e.clientX, y: e.clientY })
        wake()
      }
    }

    const onClick = (e) => {
      const targetEl = cursor.hoverEl
      if (e.button !== 0 || !targetEl || !targetEl.isConnected) return
      if (e.target instanceof Node && targetEl.contains(e.target)) return
      if (Math.hypot(e.clientX - cursor.downX, e.clientY - cursor.downY) <= CLICK_DRAG_MAX_PX) targetEl.click()
    }

    const onScroll = () => {
      if (!cursor.visible) return
      cursor.hoverEl = findNearestSnapTarget(cursor.rawX, cursor.rawY, cursor.hoverEl)
      cursor.noLens = isInsideNoLensZone(cursor.rawX, cursor.rawY)
      wake()
    }

    const bindings = [
      [window, 'pointermove', onPointerMove, { passive: true }],
      [window, 'pointerover', onScroll, { passive: true }],
      [window, 'pointerout', onScroll, { passive: true }],
      [window, 'pointerdown', onPointerDown, { passive: true }],
      [window, 'click', onClick],
      [window, 'scroll', onScroll, { passive: true }],
      [window, 'blur', hideCursor],
      [root, 'mouseleave', hideCursor],
      [root, 'mouseenter', (e) => movePointer(e.clientX, e.clientY)],
    ]
    for (const [target, type, fn, opts] of bindings) target.addEventListener(type, fn, opts)

    return () => {
      cancelAnimationFrame(cursor.raf)
      root.classList.remove('bh-cursor-active')
      reducedQuery.removeEventListener('change', onMotionChange)
      for (const [target, type, fn] of bindings) target.removeEventListener(type, fn)
    }
  }, [enabled, useSvgLens])

  if (!enabled) return null

  return (
    <>
      {useSvgLens && mapDataUrl && (
        <svg className="bh-svg-defs" aria-hidden="true" focusable="false">
          <defs>
            <filter id="blackhole-lens" x="0" y="0" width={FIELD_SIZE} height={FIELD_SIZE} filterUnits="userSpaceOnUse" primitiveUnits="userSpaceOnUse" colorInterpolationFilters="sRGB">
              <feImage href={mapDataUrl} result="dispMap" x="0" y="0" width={FIELD_SIZE} height={FIELD_SIZE} preserveAspectRatio="none" />
              <feDisplacementMap ref={dispRef} in="SourceGraphic" in2="dispMap" scale={BASE_SCALE} xChannelSelector="R" yChannelSelector="G" />
            </filter>
          </defs>
        </svg>
      )}
      <div ref={lensRef} className={useSvgLens ? 'bh-lens bh-lens--svg' : 'bh-lens bh-lens--fallback'} aria-hidden="true" />
      <div ref={rimRef} className="bh-rim" aria-hidden="true" />
      <div ref={shockRef} className="bh-shock" aria-hidden="true" />
      <div ref={coreRef} className="bh-core" aria-hidden="true" />
      <div ref={dotRef} className="bh-dot" aria-hidden="true" />
    </>
  )
}
