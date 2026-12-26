import { useEffect, useRef, useState } from 'react'

const FIELD_SIZE = 184, R_MAX = 92, REST_DIAMETER = 32, REST_RADIUS = 16
const U0 = REST_RADIUS / R_MAX, U_MID = 0.44, U_EDGE = 0.94, BASE_SCALE = 56, PULSE_DURATION_MS = 400
const INTERACTIVE_SELECTOR = 'a, button, [role="button"], input, textarea, select, label, [data-cursor="interactive"]'
const DEFAULT_BOX = { x: -FIELD_SIZE, y: -FIELD_SIZE, w: REST_DIAMETER, h: REST_DIAMETER, r: REST_RADIUS }

const clamp = (v, min, max) => Math.max(min, Math.min(max, v))
const smoothstep = (e0, e1, x) => { const t = clamp((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t) }
const approach = (cur, target, alpha, eps) => { const n = cur + (target - cur) * alpha; return Math.abs(target - n) < eps ? target : n }

function computeRadialMagnitude(u) {
  if (u >= U_EDGE) return 0
  if (u <= U0) return -smoothstep(0, U0, u)
  if (u <= U_MID) return -Math.pow(1 - (u - U0) / (U_MID - U0), 2.4)
  const s = (u - U_MID) / (U_EDGE - U_MID)
  return 0.42 * (s < 0.32 ? smoothstep(0, 0.32, s) : 1 - smoothstep(0.32, 1, s))
}

let cachedMapUrl = ''
function getDisplacementMapDataUrl() {
  if (cachedMapUrl) return cachedMapUrl
  const canvas = document.createElement('canvas')
  canvas.width = FIELD_SIZE; canvas.height = FIELD_SIZE
  const ctx = canvas.getContext('2d')
  if (!ctx) return ''
  const img = ctx.createImageData(FIELD_SIZE, FIELD_SIZE), { data } = img
  for (let y = 0; y < FIELD_SIZE; y += 1) {
    const dy = y + 0.5 - R_MAX
    for (let x = 0; x < FIELD_SIZE; x += 1) {
      const dx = x + 0.5 - R_MAX, r = Math.hypot(dx, dy), mag = r > 0 ? computeRadialMagnitude(r / R_MAX) : 0, idx = (y * FIELD_SIZE + x) * 4
      data[idx] = clamp(Math.round(128 + (r > 0 ? dx / r : 0) * mag * 127), 0, 255)
      data[idx + 1] = clamp(Math.round(128 + (r > 0 ? dy / r : 0) * mag * 127), 0, 255)
      data[idx + 2] = 128; data[idx + 3] = 255
    }
  }
  ctx.putImageData(img, 0, 0)
  return (cachedMapUrl = canvas.toDataURL('image/png'))
}

const supportsSvgLens = () =>
  typeof window !== 'undefined' && typeof CSS !== 'undefined' &&
  /Chrome|Chromium|Edg|OPR/i.test(navigator.userAgent) && !/Firefox|FxiOS/i.test(navigator.userAgent) &&
  CSS.supports('backdrop-filter', 'url(#blackhole-lens)')

const matchesFinePointer = () => typeof window !== 'undefined' && matchMedia('(hover: hover) and (pointer: fine)').matches
const isValidSnapRect = (r) => r.width > 0 && r.height > 0 && r.width <= 320 && r.height <= 96
const isFastSkipped = (el) => Boolean(el.closest?.('.sr-only') || el.closest?.('section')?.style.visibility === 'hidden')
const isVisibleComputed = (el) => { const cs = getComputedStyle(el); return cs.visibility !== 'hidden' && cs.pointerEvents !== 'none' && cs.opacity !== '0' }
const setOpticalVisible = (el, show) => { if (el) Object.assign(el.style, { visibility: show ? 'visible' : 'hidden', opacity: show ? '1' : '0' }) }

function pulseEnvelope(elapsedMs) {
  if (elapsedMs < 0 || elapsedMs >= PULSE_DURATION_MS) return 0
  const t = elapsedMs / PULSE_DURATION_MS
  const primary = (Math.sin(Math.PI * Math.pow(t, 0.52)) * Math.pow(1 - t, 0.6)) / 0.82
  return clamp(primary + (t > 0.25 ? Math.sin(Math.PI * ((t - 0.25) / 0.75)) * 0.28 * (1 - t) : 0), 0, 1)
}

function findNearestSnapTarget(px, py, currentEl) {
  let bestEl = null, bestDist = Infinity
  for (const el of document.querySelectorAll(INTERACTIVE_SELECTOR)) {
    if (isFastSkipped(el)) continue
    const r = el.getBoundingClientRect()
    if (!isValidSnapRect(r)) continue
    const dist = Math.hypot(Math.max(r.left - px, 0, px - r.right), Math.max(r.top - py, 0, py - r.bottom))
    if (dist <= (el === currentEl ? 34 : 26) && dist < bestDist && isVisibleComputed(el)) { bestDist = dist; bestEl = el }
  }
  return bestEl
}

function isInsideNoLensZone(px, py) {
  for (const el of document.querySelectorAll('[data-cursor="no-lens"]')) {
    if (el.dataset?.cursor !== 'no-lens' || isFastSkipped(el)) continue
    const r = el.getBoundingClientRect()
    if (r.width > 0 && r.height > 0 && px >= r.left && px <= r.right && py >= r.top && py <= r.bottom && isVisibleComputed(el)) return true
  }
  return false
}

function getSnapGeometry(el) {
  if (!el || !el.isConnected) return null
  const r = el.getBoundingClientRect()
  if (!isValidSnapRect(r)) return null
  const w = Math.max(REST_DIAMETER, r.width + 16), h = Math.max(REST_DIAMETER, r.height + 10)
  const br = parseFloat(getComputedStyle(el).borderRadius) || 0
  return { x: r.left + r.width / 2, y: r.top + r.height / 2, w, h, r: br > 0 ? Math.min(h / 2, br + 2) : 8 }
}

export default function BlackHoleCursor() {
  const [enabled, setEnabled] = useState(matchesFinePointer)
  const lensRef = useRef(null), rimRef = useRef(null), shockRef = useRef(null)
  const coreRef = useRef(null), dotRef = useRef(null), dispRef = useRef(null)
  const useSvg = enabled && supportsSvgLens()
  const mapDataUrl = useSvg ? getDisplacementMapDataUrl() : ''

  useEffect(() => {
    const q = matchMedia('(hover: hover) and (pointer: fine)'), onChange = (e) => setEnabled(e.matches)
    q.addEventListener('change', onChange)
    return () => q.removeEventListener('change', onChange)
  }, [])

  useEffect(() => {
    if (!enabled) return undefined
    const root = document.documentElement
    root.classList.add('bh-cursor-active')
    const reducedQ = matchMedia('(prefers-reduced-motion: reduce)')
    let reducedMotion = reducedQ.matches
    const onMotion = (e) => { reducedMotion = e.matches }
    reducedQ.addEventListener('change', onMotion)

    const lensEl = lensRef.current, rimEl = rimRef.current, shockEl = shockRef.current, coreEl = coreRef.current, dotEl = dotRef.current
    const pulseOrigin = { ...DEFAULT_BOX }
    const c = {
      ...DEFAULT_BOX, rawX: -FIELD_SIZE, rawY: -FIELD_SIZE, downX: -FIELD_SIZE, downY: -FIELD_SIZE,
      raf: 0, prevTime: 0, initialized: false, visible: false, hitDirty: false, hoverEl: null, noLens: false,
      snapT: 0, stretch: 0, angle: 0, pulseStart: -Infinity, pulseSnapped: false, lastScale: -1,
    }

    const syncHits = () => {
      c.hitDirty = false
      c.hoverEl = findNearestSnapTarget(c.rawX, c.rawY, c.hoverEl)
      c.noLens = isInsideNoLensZone(c.rawX, c.rawY)
    }

    const setVis = (next) => {
      if (c.visible === next) return
      c.visible = next
      setOpticalVisible(lensEl, next && !c.hoverEl && !c.noLens)
      setOpticalVisible(rimEl, next && !c.hoverEl && !c.noLens)
      if (coreEl) coreEl.style.opacity = next ? '1' : '0'
      if (dotEl) dotEl.style.opacity = next ? '1' : '0'
      if (!next && shockEl) shockEl.style.opacity = '0'
    }

    const applyFrame = (now) => {
      const dt = c.prevTime ? Math.min((now - c.prevTime) / 1000, 0.1) : 1 / 60
      c.prevTime = now
      if (c.hitDirty) syncHits()
      const snap = getSnapGeometry(c.hoverEl), snapped = Boolean(snap)
      const tx = snap ? snap.x + (c.rawX - snap.x) * 0.08 : c.rawX, ty = snap ? snap.y + (c.rawY - snap.y) * 0.08 : c.rawY
      const tw = snap ? snap.w : REST_DIAMETER, th = snap ? snap.h : REST_DIAMETER, tr = snap ? snap.r : REST_RADIUS, tSnap = snapped ? 1 : 0
      const alpha = (rate) => (reducedMotion ? 1 : 1 - Math.pow(1 - rate, dt * 60))
      const posA = alpha(snapped ? 0.65 : 0.45), morphA = alpha(0.58), prevX = c.x, prevY = c.y

      c.x = approach(c.x, tx, posA, 0.08); c.y = approach(c.y, ty, posA, 0.08)
      c.w = approach(c.w, tw, morphA, 0.08); c.h = approach(c.h, th, morphA, 0.08)
      c.r = approach(c.r, tr, morphA, 0.08); c.snapT = approach(c.snapT, tSnap, morphA, 0.002)

      if (snapped || c.snapT > 0.01) c.stretch = 0
      else {
        const norm = Math.max(dt * 60, 0.25), vx = (c.x - prevX) / norm, vy = (c.y - prevY) / norm, sp = Math.hypot(vx, vy)
        if (!reducedMotion && sp > 0.35) c.angle = Math.atan2(vy, vx)
        c.stretch = approach(c.stretch, reducedMotion ? 0 : Math.min(1, sp / 30), alpha(0.38), 0.002)
      }

      const elapsed = reducedMotion ? PULSE_DURATION_MS : now - c.pulseStart
      const pulse = pulseEnvelope(elapsed), pulseActive = !reducedMotion && elapsed >= 0 && elapsed < PULSE_DURATION_MS
      const sx = 1 + c.stretch * 0.12, sy = 1 - c.stretch * 0.1, press = 1 - (c.pulseSnapped ? 0.15 : 0.24) * pulse
      const rot = c.stretch > 0.005 ? ` rotate(${c.angle.toFixed(4)}rad)` : ''
      const tint = c.pulseSnapped ? pulse : 0

      if (dotEl) dotEl.style.transform = `translate3d(${c.rawX.toFixed(2)}px, ${c.rawY.toFixed(2)}px, 0)`

      const suppress = snapped || c.noLens, showOpt = c.visible && !suppress
      setOpticalVisible(lensEl, showOpt); setOpticalVisible(rimEl, showOpt)
      if (showOpt) {
        const xy = `translate3d(${c.x.toFixed(2)}px, ${c.y.toFixed(2)}px, 0)${rot}`
        if (lensEl) lensEl.style.transform = `${xy} scale(${sx.toFixed(4)}, ${sy.toFixed(4)})`
        if (rimEl) rimEl.style.transform = `${xy} scale(${(press * sx).toFixed(4)}, ${(press * sy).toFixed(4)})`
      }
      if (coreEl) {
        const fillA = (1 - c.snapT) + c.snapT * (0.11 + tint * 0.2)
        Object.assign(coreEl.style, {
          width: `${c.w.toFixed(2)}px`, height: `${c.h.toFixed(2)}px`, borderRadius: `${c.r.toFixed(2)}px`,
          background: `rgba(${Math.round(c.snapT * (255 - tint * 60))}, ${Math.round(c.snapT * (255 - tint * 18))}, ${Math.round(c.snapT * 255)}, ${fillA.toFixed(3)})`,
          transform: `translate3d(${c.x.toFixed(2)}px, ${c.y.toFixed(2)}px, 0) translate(-50%, -50%)${rot} scale(${(press * sx).toFixed(4)}, ${(press * sy).toFixed(4)})`,
        })
        coreEl.dataset.snap = snapped ? '1' : ''
      }
      if (shockEl) {
        const prog = pulseActive && c.visible ? elapsed / PULSE_DURATION_MS : 0
        if (prog <= 0 || prog >= 1) shockEl.style.opacity = '0'
        else {
          const maxPad = c.pulseSnapped ? 14 : 18, pad = -2 + (1 - Math.pow(1 - prog, 2.2)) * (maxPad + 2)
          Object.assign(shockEl.style, {
            width: `${(pulseOrigin.w + pad * 2).toFixed(2)}px`, height: `${(pulseOrigin.h + pad * 2).toFixed(2)}px`, borderRadius: `${(pulseOrigin.r + pad).toFixed(2)}px`,
            transform: `translate3d(${pulseOrigin.x.toFixed(2)}px, ${pulseOrigin.y.toFixed(2)}px, 0) translate(-50%, -50%)`,
            opacity: ((c.pulseSnapped ? 0.96 : 0.72) * Math.pow(1 - prog, 1.45)).toFixed(3),
          })
        }
      }
      if (useSvg && dispRef.current) {
        const nextScale = suppress ? 0 : BASE_SCALE + pulse * 34
        if (nextScale !== c.lastScale) { dispRef.current.scale.baseVal = nextScale; c.lastScale = nextScale }
      }

      const settled = c.x === tx && c.y === ty && c.w === tw && c.h === th && c.r === tr && c.snapT === tSnap && c.stretch === 0 && !pulseActive
      c.raf = settled ? 0 : requestAnimationFrame(applyFrame)
      if (settled) c.prevTime = 0
    }

    const wake = () => { c.raf ||= requestAnimationFrame(applyFrame) }
    const markDirty = () => { if (c.visible) { c.hitDirty = true; wake() } }
    const hide = () => { c.hoverEl = null; c.noLens = false; c.hitDirty = false; setVis(false) }
    const move = (x, y) => {
      c.rawX = x; c.rawY = y; c.hitDirty = true
      if (!c.initialized) { c.initialized = true; c.x = x; c.y = y }
      setVis(true); wake()
    }

    const bindings = [
      [window, 'pointermove', (e) => (e.pointerType === 'touch' ? setVis(false) : move(e.clientX, e.clientY)), { passive: true }],
      [window, 'pointerover', markDirty, { passive: true }],
      [window, 'pointerout', markDirty, { passive: true }],
      [window, 'pointerdown', (e) => {
        if (e.pointerType === 'touch') { setVis(false); return }
        c.downX = e.clientX; c.downY = e.clientY; move(e.clientX, e.clientY); syncHits()
        if (!reducedMotion) {
          const snap = getSnapGeometry(c.hoverEl)
          c.pulseStart = performance.now(); c.pulseSnapped = Boolean(snap)
          Object.assign(pulseOrigin, snap ?? { ...DEFAULT_BOX, x: e.clientX, y: e.clientY }); wake()
        }
      }, { passive: true }],
      [window, 'click', (e) => {
        const t = c.hoverEl
        if (e.button === 0 && t?.isConnected && !(e.target instanceof Node && t.contains(e.target)) && Math.hypot(e.clientX - c.downX, e.clientY - c.downY) <= 6) t.click()
      }],
      [window, 'scroll', markDirty, { passive: true }],
      [window, 'blur', hide],
      [root, 'mouseleave', hide],
      [root, 'mouseenter', (e) => move(e.clientX, e.clientY)],
    ]
    for (const [t, type, fn, opts] of bindings) t.addEventListener(type, fn, opts)
    return () => {
      cancelAnimationFrame(c.raf); root.classList.remove('bh-cursor-active'); reducedQ.removeEventListener('change', onMotion)
      for (const [t, type, fn] of bindings) t.removeEventListener(type, fn)
    }
  }, [enabled, useSvg])

  if (!enabled) return null
  return (
    <>
      {useSvg && mapDataUrl && (
        <svg className="bh-svg-defs" aria-hidden="true" focusable="false">
          <defs>
            <filter id="blackhole-lens" x="0" y="0" width={FIELD_SIZE} height={FIELD_SIZE} filterUnits="userSpaceOnUse" primitiveUnits="userSpaceOnUse" colorInterpolationFilters="sRGB">
              <feImage href={mapDataUrl} result="dispMap" x="0" y="0" width={FIELD_SIZE} height={FIELD_SIZE} preserveAspectRatio="none" />
              <feDisplacementMap ref={dispRef} in="SourceGraphic" in2="dispMap" scale={BASE_SCALE} xChannelSelector="R" yChannelSelector="G" />
            </filter>
          </defs>
        </svg>
      )}
      <div ref={lensRef} className={useSvg ? 'bh-lens bh-lens--svg' : 'bh-lens bh-lens--fallback'} aria-hidden="true" />
      <div ref={rimRef} className="bh-rim" aria-hidden="true" />
      <div ref={shockRef} className="bh-shock" aria-hidden="true" />
      <div ref={coreRef} className="bh-core" aria-hidden="true" />
      <div ref={dotRef} className="bh-dot" aria-hidden="true" />
    </>
  )
}
