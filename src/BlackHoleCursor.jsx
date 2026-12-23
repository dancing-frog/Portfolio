import { useEffect, useMemo, useRef, useState } from 'react'
import './BlackHoleCursor.css'

const FIELD_SIZE = 184
const R_MAX = FIELD_SIZE / 2
const REST_DIAMETER = 32
const REST_RADIUS = REST_DIAMETER / 2

const U0 = REST_RADIUS / R_MAX
const U_MID = 0.44
const U_EDGE = 0.94
const ZONE1_EXP = 2.4
const ZONE2_PEAK = 0.42
const ZONE2_PEAK_FRAC = 0.32

const BASE_SCALE = 56
const PULSE_SCALE_SPIKE = 34
const PULSE_CORE_DIP = 0.24
const SNAP_PULSE_DIP = 0.15
const PULSE_DURATION_MS = 400

const SNAP_PROXIMITY_PX = 26
const SNAP_RELEASE_PX = 34
const SNAP_PAD_X = 16
const SNAP_PAD_Y = 10
const SNAP_CORNER_RADIUS = 8
const SNAP_MAX_W = 320
const SNAP_MAX_H = 96
const SNAP_MAGNET_DRIFT = 0.08
const CLICK_DRAG_MAX_PX = 6

const FOLLOW_LERP = 0.45
const SNAP_POS_LERP = 0.65
const SNAP_MORPH_LERP = 0.58
const STRETCH_LERP = 0.38
const MAX_STRETCH_X = 0.12
const MAX_STRETCH_Y = 0.10
const STRETCH_SPEED_REF = 30
const SETTLE_EPS = 0.002

const INTERACTIVE_SELECTOR =
  'a, button, [role="button"], input, textarea, select, label, [data-cursor="interactive"]'

const clamp = (value, min, max) => Math.max(min, Math.min(max, value))

function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1)
  return t * t * (3 - 2 * t)
}

function computeRadialMagnitude(u) {
  if (u >= U_EDGE) return 0
  if (u <= U0) return -smoothstep(0, U0, u)
  if (u <= U_MID) {
    const t = (u - U0) / (U_MID - U0)
    return -Math.pow(1 - t, ZONE1_EXP)
  }
  const s = (u - U_MID) / (U_EDGE - U_MID)
  const envelope = s < ZONE2_PEAK_FRAC
    ? smoothstep(0, ZONE2_PEAK_FRAC, s)
    : 1 - smoothstep(ZONE2_PEAK_FRAC, 1, s)
  return ZONE2_PEAK * envelope
}

function buildDisplacementMapDataUrl() {
  const canvas = document.createElement('canvas')
  canvas.width = FIELD_SIZE
  canvas.height = FIELD_SIZE
  const ctx = canvas.getContext('2d')
  if (!ctx) return ''

  const imageData = ctx.createImageData(FIELD_SIZE, FIELD_SIZE)
  const data = imageData.data
  const center = FIELD_SIZE / 2

  for (let y = 0; y < FIELD_SIZE; y += 1) {
    const dy = y + 0.5 - center
    for (let x = 0; x < FIELD_SIZE; x += 1) {
      const dx = x + 0.5 - center
      const r = Math.hypot(dx, dy)
      const u = r / R_MAX
      const mag = r > 0 ? computeRadialMagnitude(u) : 0
      const nx = r > 0 ? dx / r : 0
      const ny = r > 0 ? dy / r : 0

      const idx = (y * FIELD_SIZE + x) * 4
      data[idx] = clamp(Math.round(128 + nx * mag * 127), 0, 255)
      data[idx + 1] = clamp(Math.round(128 + ny * mag * 127), 0, 255)
      data[idx + 2] = 128
      data[idx + 3] = 255
    }
  }

  ctx.putImageData(imageData, 0, 0)
  return canvas.toDataURL('image/png')
}

function supportsSvgBackdropFilter() {
  if (typeof window === 'undefined' || typeof CSS === 'undefined') return false
  const ua = navigator.userAgent
  const isChromium = /Chrome|Chromium|Edg|OPR/i.test(ua) && !/Firefox|FxiOS/i.test(ua)
  return isChromium && CSS.supports('backdrop-filter', 'url(#blackhole-lens)')
}

function pulseEnvelope(elapsedMs) {
  if (elapsedMs < 0 || elapsedMs >= PULSE_DURATION_MS) return 0
  const t = elapsedMs / PULSE_DURATION_MS
  const primary = Math.sin(Math.PI * Math.pow(t, 0.52)) * Math.pow(1 - t, 0.6) / 0.82
  const echo = t > 0.25 ? Math.sin(Math.PI * ((t - 0.25) / 0.75)) * 0.28 * (1 - t) : 0
  return clamp(primary + echo, 0, 1)
}

function paintShockRing(el, progress, maxPad, maxOpacity, origin) {
  if (!el) return
  if (progress <= 0 || progress >= 1) {
    el.style.opacity = '0'
    return
  }
  const eased = 1 - Math.pow(1 - progress, 2.2)
  const pad = -2 + eased * (maxPad + 2)
  el.style.width = `${(origin.w + pad * 2).toFixed(2)}px`
  el.style.height = `${(origin.h + pad * 2).toFixed(2)}px`
  el.style.borderRadius = `${(origin.r + pad).toFixed(2)}px`
  el.style.transform = `translate3d(${origin.x.toFixed(2)}px, ${origin.y.toFixed(2)}px, 0) translate(-50%, -50%)`
  el.style.opacity = (maxOpacity * Math.pow(1 - progress, 1.45)).toFixed(3)
}

function matchesFinePointer() {
  return typeof window !== 'undefined' && matchMedia('(hover: hover) and (pointer: fine)').matches
}

function distToRect(px, py, rect) {
  const dx = Math.max(rect.left - px, 0, px - rect.right)
  const dy = Math.max(rect.top - py, 0, py - rect.bottom)
  return Math.hypot(dx, dy)
}

function findNearestSnapTarget(px, py, currentEl) {
  let bestEl = null
  let bestDist = Infinity
  const nodes = document.querySelectorAll(INTERACTIVE_SELECTOR)
  for (let i = 0; i < nodes.length; i += 1) {
    const el = nodes[i]
    const rect = el.getBoundingClientRect()
    if (rect.width <= 0 || rect.height <= 0 || rect.width > SNAP_MAX_W || rect.height > SNAP_MAX_H) {
      continue
    }
    const maxDist = el === currentEl ? SNAP_RELEASE_PX : SNAP_PROXIMITY_PX
    const dist = distToRect(px, py, rect)
    if (dist > maxDist || dist >= bestDist) continue
    const cs = getComputedStyle(el)
    if (cs.visibility === 'hidden' || cs.pointerEvents === 'none' || cs.opacity === '0') continue
    bestDist = dist
    bestEl = el
  }
  return bestEl
}

function getSnapGeometry(el) {
  if (!el || !el.isConnected) return null
  const rect = el.getBoundingClientRect()
  if (rect.width <= 0 || rect.height <= 0 || rect.width > SNAP_MAX_W || rect.height > SNAP_MAX_H) {
    return null
  }
  const w = Math.max(REST_DIAMETER, rect.width + SNAP_PAD_X)
  const h = Math.max(REST_DIAMETER, rect.height + SNAP_PAD_Y)
  const parsedRadius = parseFloat(getComputedStyle(el).borderRadius) || 0
  const r = parsedRadius > 0 ? Math.min(h / 2, parsedRadius + 2) : SNAP_CORNER_RADIUS
  return { cx: rect.left + rect.width / 2, cy: rect.top + rect.height / 2, w, h, r }
}

export default function BlackHoleCursor() {
  const [enabled, setEnabled] = useState(matchesFinePointer)
  const lensRef = useRef(null)
  const rimRef = useRef(null)
  const shockRef = useRef(null)
  const coreRef = useRef(null)
  const dotRef = useRef(null)
  const dispRef = useRef(null)

  const useSvgLens = useMemo(() => (enabled ? supportsSvgBackdropFilter() : false), [enabled])
  const mapDataUrl = useMemo(() => (enabled && useSvgLens ? buildDisplacementMapDataUrl() : ''), [enabled, useSvgLens])

  useEffect(() => {
    const pointerQuery = matchMedia('(hover: hover) and (pointer: fine)')
    const onPointerMediaChange = (e) => setEnabled(e.matches)
    pointerQuery.addEventListener('change', onPointerMediaChange)
    return () => pointerQuery.removeEventListener('change', onPointerMediaChange)
  }, [])

  useEffect(() => {
    if (!enabled) return undefined

    const root = document.documentElement
    root.classList.add('bh-cursor-active')

    const reducedQuery = matchMedia('(prefers-reduced-motion: reduce)')
    let reducedMotion = reducedQuery.matches
    const onMotionChange = (e) => { reducedMotion = e.matches }
    reducedQuery.addEventListener('change', onMotionChange)

    const lensEl = lensRef.current
    const rimEl = rimRef.current
    const shockEl = shockRef.current
    const coreEl = coreRef.current
    const dotEl = dotRef.current

    let raf = 0
    let prevTime = 0
    let initialized = false
    let visible = false
    let hoverEl = null

    let rawX = -FIELD_SIZE
    let rawY = -FIELD_SIZE
    let downX = rawX
    let downY = rawY
    let x = rawX
    let y = rawY
    let curW = REST_DIAMETER
    let curH = REST_DIAMETER
    let curR = REST_RADIUS
    let snapT = 0
    let stretch = 0
    let angle = 0

    let pulseStart = -Infinity
    let pulseSnapped = false
    const pulseOrigin = { x: rawX, y: rawY, w: REST_DIAMETER, h: REST_DIAMETER, r: REST_RADIUS }
    let lastScale = -1

    const setVisibility = (nextVisible) => {
      if (visible === nextVisible) return
      visible = nextVisible
      const baseOpacity = visible ? '1' : '0'
      const showOptical = visible && !hoverEl
      if (lensEl) {
        lensEl.style.visibility = showOptical ? 'visible' : 'hidden'
        lensEl.style.opacity = showOptical ? '1' : '0'
      }
      if (rimEl) {
        rimEl.style.visibility = showOptical ? 'visible' : 'hidden'
        rimEl.style.opacity = showOptical ? '1' : '0'
      }
      if (coreEl) coreEl.style.opacity = baseOpacity
      if (dotEl) dotEl.style.opacity = baseOpacity
      if (!visible && shockEl) shockEl.style.opacity = '0'
    }

    const applyFrame = (now) => {
      const dt = prevTime ? Math.min((now - prevTime) / 1000, 0.1) : 1 / 60
      prevTime = now

      const snap = getSnapGeometry(hoverEl)
      const isSnapped = Boolean(snap)
      const targetX = snap ? snap.cx + (rawX - snap.cx) * SNAP_MAGNET_DRIFT : rawX
      const targetY = snap ? snap.cy + (rawY - snap.cy) * SNAP_MAGNET_DRIFT : rawY
      const targetW = snap ? snap.w : REST_DIAMETER
      const targetH = snap ? snap.h : REST_DIAMETER
      const targetR = snap ? snap.r : REST_RADIUS
      const targetSnap = isSnapped ? 1 : 0

      const posRate = isSnapped ? SNAP_POS_LERP : FOLLOW_LERP
      const posAlpha = reducedMotion ? 1 : 1 - Math.pow(1 - posRate, dt * 60)
      const morphAlpha = reducedMotion ? 1 : 1 - Math.pow(1 - SNAP_MORPH_LERP, dt * 60)
      const stretchAlpha = reducedMotion ? 1 : 1 - Math.pow(1 - STRETCH_LERP, dt * 60)

      const prevX = x
      const prevY = y
      x += (targetX - x) * posAlpha
      y += (targetY - y) * posAlpha
      curW += (targetW - curW) * morphAlpha
      curH += (targetH - curH) * morphAlpha
      curR += (targetR - curR) * morphAlpha
      snapT += (targetSnap - snapT) * morphAlpha

      if (Math.hypot(targetX - x, targetY - y) < 0.08) { x = targetX; y = targetY }
      if (Math.abs(targetW - curW) < 0.08) curW = targetW
      if (Math.abs(targetH - curH) < 0.08) curH = targetH
      if (Math.abs(targetR - curR) < 0.08) curR = targetR
      if (Math.abs(targetSnap - snapT) < SETTLE_EPS) snapT = targetSnap

      const stepNorm = Math.max(dt * 60, 0.25)
      const vx = (x - prevX) / stepNorm
      const vy = (y - prevY) / stepNorm
      const speed = Math.hypot(vx, vy)

      // Zero out rotation & velocity stretch immediately when snapped so the highlight stays level horizontal.
      if (isSnapped || snapT > 0.01) {
        stretch = 0
      } else {
        if (!reducedMotion && speed > 0.35) angle = Math.atan2(vy, vx)
        const targetStretch = reducedMotion ? 0 : Math.min(1, speed / STRETCH_SPEED_REF)
        stretch += (targetStretch - stretch) * stretchAlpha
        if (targetStretch === 0 && stretch < SETTLE_EPS) stretch = 0
      }

      const elapsedPulse = reducedMotion ? PULSE_DURATION_MS : now - pulseStart
      const pulse = pulseEnvelope(elapsedPulse)
      const pulseActive = !reducedMotion && elapsedPulse >= 0 && elapsedPulse < PULSE_DURATION_MS
      const coreDip = pulseSnapped ? SNAP_PULSE_DIP : PULSE_CORE_DIP

      const sx = 1 + stretch * MAX_STRETCH_X
      const sy = 1 - stretch * MAX_STRETCH_Y
      const pressScale = 1 - coreDip * pulse
      const rot = stretch > 0.005 ? ` rotate(${angle.toFixed(4)}rad)` : ''
      const freeFactor = 1 - snapT

      const pulseTint = pulseSnapped ? pulse : 0
      const rChan = Math.round(snapT * (255 - pulseTint * 60))
      const gChan = Math.round(snapT * (255 - pulseTint * 18))
      const bChan = Math.round(snapT * 255)
      const snapFill = 0.11 + pulseTint * 0.20
      const fillAlpha = freeFactor + snapT * snapFill

      if (dotEl) {
        dotEl.style.transform = `translate3d(${rawX.toFixed(2)}px, ${rawY.toFixed(2)}px, 0)`
      }

      const showOptical = visible && !isSnapped
      if (lensEl) {
        lensEl.style.visibility = showOptical ? 'visible' : 'hidden'
        lensEl.style.opacity = showOptical ? '1' : '0'
        if (showOptical) {
          lensEl.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0)${rot} scale(${sx.toFixed(4)}, ${sy.toFixed(4)})`
        }
      }
      if (rimEl) {
        rimEl.style.visibility = showOptical ? 'visible' : 'hidden'
        rimEl.style.opacity = showOptical ? '1' : '0'
        if (showOptical) {
          rimEl.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0)${rot} scale(${(pressScale * sx).toFixed(4)}, ${(pressScale * sy).toFixed(4)})`
        }
      }
      if (coreEl) {
        coreEl.style.width = `${curW.toFixed(2)}px`
        coreEl.style.height = `${curH.toFixed(2)}px`
        coreEl.style.borderRadius = `${curR.toFixed(2)}px`
        coreEl.style.background = `rgba(${rChan}, ${gChan}, ${bChan}, ${fillAlpha.toFixed(3)})`
        coreEl.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0) translate(-50%, -50%)${rot} scale(${(pressScale * sx).toFixed(4)}, ${(pressScale * sy).toFixed(4)})`
        coreEl.dataset.snap = isSnapped ? '1' : ''
      }

      if (pulseActive && visible) {
        paintShockRing(shockEl, elapsedPulse / PULSE_DURATION_MS, pulseSnapped ? 14 : 18, pulseSnapped ? 0.96 : 0.72, pulseOrigin)
      } else if (shockEl) {
        shockEl.style.opacity = '0'
      }

      if (useSvgLens && dispRef.current) {
        const nextScale = isSnapped ? 0 : BASE_SCALE + pulse * PULSE_SCALE_SPIKE
        if (nextScale !== lastScale) {
          dispRef.current.scale.baseVal = nextScale
          lastScale = nextScale
        }
      }

      const settled =
        x === targetX &&
        y === targetY &&
        curW === targetW &&
        curH === targetH &&
        curR === targetR &&
        snapT === targetSnap &&
        stretch === 0 &&
        !pulseActive

      if (settled) {
        raf = 0
        prevTime = 0
      } else {
        raf = requestAnimationFrame(applyFrame)
      }
    }

    const wake = () => {
      if (!raf) raf = requestAnimationFrame(applyFrame)
    }

    const refreshSnapTarget = (px, py) => {
      hoverEl = findNearestSnapTarget(px, py, hoverEl)
    }

    const onPointerMove = (e) => {
      if (e.pointerType === 'touch') {
        setVisibility(false)
        return
      }
      rawX = e.clientX
      rawY = e.clientY
      if (!initialized) {
        initialized = true
        x = rawX
        y = rawY
      }
      refreshSnapTarget(rawX, rawY)
      setVisibility(true)
      wake()
    }

    const onPointerDown = (e) => {
      if (e.pointerType === 'touch') {
        setVisibility(false)
        return
      }
      rawX = e.clientX
      rawY = e.clientY
      downX = rawX
      downY = rawY
      refreshSnapTarget(rawX, rawY)
      if (!reducedMotion) {
        const snap = getSnapGeometry(hoverEl)
        pulseStart = performance.now()
        pulseSnapped = Boolean(snap)
        pulseOrigin.x = snap ? snap.cx : rawX
        pulseOrigin.y = snap ? snap.cy : rawY
        pulseOrigin.w = snap ? snap.w : REST_DIAMETER
        pulseOrigin.h = snap ? snap.h : REST_DIAMETER
        pulseOrigin.r = snap ? snap.r : REST_RADIUS
      }
      setVisibility(true)
      wake()
    }

    const onClick = (e) => {
      if (e.button !== 0 || !hoverEl || !hoverEl.isConnected) return
      if (e.target instanceof Node && hoverEl.contains(e.target)) return
      if (Math.hypot(e.clientX - downX, e.clientY - downY) > CLICK_DRAG_MAX_PX) return
      hoverEl.click()
    }

    const onMouseLeave = () => {
      hoverEl = null
      setVisibility(false)
    }

    const onMouseEnter = (e) => {
      rawX = e.clientX
      rawY = e.clientY
      if (!initialized) {
        initialized = true
        x = rawX
        y = rawY
      }
      refreshSnapTarget(rawX, rawY)
      setVisibility(true)
      wake()
    }

    const onBlur = () => {
      hoverEl = null
      setVisibility(false)
    }

    const onScroll = () => {
      if (!visible) return
      refreshSnapTarget(rawX, rawY)
      wake()
    }

    addEventListener('pointermove', onPointerMove, { passive: true })
    addEventListener('pointerdown', onPointerDown, { passive: true })
    addEventListener('click', onClick)
    addEventListener('scroll', onScroll, { passive: true })
    addEventListener('blur', onBlur)
    root.addEventListener('mouseleave', onMouseLeave)
    root.addEventListener('mouseenter', onMouseEnter)

    return () => {
      cancelAnimationFrame(raf)
      root.classList.remove('bh-cursor-active')
      reducedQuery.removeEventListener('change', onMotionChange)
      removeEventListener('pointermove', onPointerMove)
      removeEventListener('pointerdown', onPointerDown)
      removeEventListener('click', onClick)
      removeEventListener('scroll', onScroll)
      removeEventListener('blur', onBlur)
      root.removeEventListener('mouseleave', onMouseLeave)
      root.removeEventListener('mouseenter', onMouseEnter)
    }
  }, [enabled, useSvgLens])

  if (!enabled) return null

  return (
    <>
      {useSvgLens && mapDataUrl && (
        <svg className="bh-svg-defs" aria-hidden="true" focusable="false">
          <defs>
            <filter
              id="blackhole-lens"
              x="0"
              y="0"
              width={FIELD_SIZE}
              height={FIELD_SIZE}
              filterUnits="userSpaceOnUse"
              primitiveUnits="userSpaceOnUse"
              colorInterpolationFilters="sRGB"
            >
              <feImage
                href={mapDataUrl}
                result="dispMap"
                x="0"
                y="0"
                width={FIELD_SIZE}
                height={FIELD_SIZE}
                preserveAspectRatio="none"
              />
              <feDisplacementMap
                ref={dispRef}
                in="SourceGraphic"
                in2="dispMap"
                scale={BASE_SCALE}
                xChannelSelector="R"
                yChannelSelector="G"
              />
            </filter>
          </defs>
        </svg>
      )}
      <div
        ref={lensRef}
        className={useSvgLens ? 'bh-lens bh-lens--svg' : 'bh-lens bh-lens--fallback'}
        aria-hidden="true"
      />
      <div ref={rimRef} className="bh-rim" aria-hidden="true" />
      <div ref={shockRef} className="bh-shock" aria-hidden="true" />
      <div ref={coreRef} className="bh-core" aria-hidden="true" />
      <div ref={dotRef} className="bh-dot" aria-hidden="true" />
    </>
  )
}
