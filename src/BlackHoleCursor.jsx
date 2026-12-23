import { useEffect, useMemo, useRef, useState } from 'react'
import './BlackHoleCursor.css'

const FIELD_SIZE = 184
const R_MAX = FIELD_SIZE / 2
const REST_DIAMETER = 32
const HOVER_DIAMETER = 44
const HOVER_CORE_SCALE = HOVER_DIAMETER / REST_DIAMETER

const U0 = (REST_DIAMETER / 2) / R_MAX
const U_MID = 0.44
const U_EDGE = 0.94
const ZONE1_EXP = 2.4
const ZONE2_PEAK = 0.42
const ZONE2_PEAK_FRAC = 0.32

const BASE_SCALE = 56
const HOVER_SCALE = 76
const PULSE_SCALE_SPIKE = 32
const INTERACTIVE_PULSE_SCALE_SPIKE = 54
const PULSE_CORE_DIP = 0.24
const INTERACTIVE_PULSE_CORE_DIP = 0.34
const PULSE_DURATION_MS = 340
const PULSE_NORM = 0.31

const FOLLOW_LERP = 0.16
const HOVER_LERP = 0.18
const STRETCH_LERP = 0.18
const MAX_STRETCH_X = 0.12
const MAX_STRETCH_Y = 0.10
const STRETCH_SPEED_REF = 28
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
  const raw = Math.exp(-2.8 * t) * Math.sin(1.65 * Math.PI * t) * (1 - t)
  return clamp(raw / PULSE_NORM, -0.42, 1)
}

function matchesFinePointer() {
  return typeof window !== 'undefined' && matchMedia('(hover: hover) and (pointer: fine)').matches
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
    let hovered = false

    let rawX = -FIELD_SIZE
    let rawY = -FIELD_SIZE
    let x = rawX
    let y = rawY
    let hoverT = 0
    let stretch = 0
    let angle = 0
    let pulseStart = -Infinity
    let pulseInteractive = false
    let pulseX = rawX
    let pulseY = rawY
    let lastScale = -1

    const setVisibility = (nextVisible) => {
      if (visible === nextVisible) return
      visible = nextVisible
      const opacity = visible ? '1' : '0'
      if (lensEl) lensEl.style.opacity = opacity
      if (rimEl) rimEl.style.opacity = opacity
      if (coreEl) coreEl.style.opacity = opacity
      if (dotEl) dotEl.style.opacity = opacity
      if (!visible && shockEl) shockEl.style.opacity = '0'
    }

    const applyFrame = (now) => {
      const dt = prevTime ? Math.min((now - prevTime) / 1000, 0.1) : 1 / 60
      prevTime = now

      const followAlpha = reducedMotion ? 1 : 1 - Math.pow(1 - FOLLOW_LERP, dt * 60)
      const hoverAlpha = reducedMotion ? 1 : 1 - Math.pow(1 - HOVER_LERP, dt * 60)
      const stretchAlpha = reducedMotion ? 1 : 1 - Math.pow(1 - STRETCH_LERP, dt * 60)

      const prevX = x
      const prevY = y
      x += (rawX - x) * followAlpha
      y += (rawY - y) * followAlpha
      if (Math.hypot(rawX - x, rawY - y) < 0.08) {
        x = rawX
        y = rawY
      }

      const stepNorm = Math.max(dt * 60, 0.25)
      const vx = (x - prevX) / stepNorm
      const vy = (y - prevY) / stepNorm
      const speed = Math.hypot(vx, vy)
      if (!reducedMotion && speed > 0.35) angle = Math.atan2(vy, vx)

      const targetStretch = reducedMotion ? 0 : Math.min(1, speed / STRETCH_SPEED_REF)
      stretch += (targetStretch - stretch) * stretchAlpha
      if (targetStretch === 0 && stretch < SETTLE_EPS) stretch = 0

      const targetHover = hovered ? 1 : 0
      hoverT += (targetHover - hoverT) * hoverAlpha
      if (Math.abs(targetHover - hoverT) < SETTLE_EPS) hoverT = targetHover

      const elapsedPulse = reducedMotion ? PULSE_DURATION_MS : now - pulseStart
      const pulse = pulseEnvelope(elapsedPulse)
      const pulseActive = !reducedMotion && elapsedPulse >= 0 && elapsedPulse < PULSE_DURATION_MS
      const coreDip = pulseInteractive ? INTERACTIVE_PULSE_CORE_DIP : PULSE_CORE_DIP
      const scaleSpike = pulseInteractive ? INTERACTIVE_PULSE_SCALE_SPIKE : PULSE_SCALE_SPIKE

      const sx = 1 + stretch * MAX_STRETCH_X
      const sy = 1 - stretch * MAX_STRETCH_Y
      const coreBase = 1 + hoverT * (HOVER_CORE_SCALE - 1)
      const coreScale = coreBase * (1 - coreDip * pulse)
      const rot = stretch > 0.005 ? ` rotate(${angle.toFixed(4)}rad)` : ''
      const bodyTransform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0)${rot}`
      const coreTransform = `${bodyTransform} scale(${(coreScale * sx).toFixed(4)}, ${(coreScale * sy).toFixed(4)})`

      if (dotEl) {
        dotEl.style.transform = `translate3d(${rawX.toFixed(2)}px, ${rawY.toFixed(2)}px, 0)`
      }
      if (lensEl) {
        lensEl.style.transform = `${bodyTransform} scale(${sx.toFixed(4)}, ${sy.toFixed(4)})`
      }
      if (rimEl) {
        rimEl.style.transform = coreTransform
      }
      if (coreEl) {
        coreEl.style.transform = coreTransform
        coreEl.dataset.hover = hovered ? '1' : ''
        coreEl.dataset.pulse = pulseActive && pulseInteractive ? '1' : ''
      }
      if (shockEl) {
        if (pulseActive && visible) {
          const p = elapsedPulse / PULSE_DURATION_MS
          const eased = 1 - Math.pow(1 - p, 3)
          const maxScale = pulseInteractive ? 2.8 : 1.9
          const shockScale = coreBase * (0.9 + eased * (maxScale - 0.9))
          const shockOpacity = (pulseInteractive ? 0.9 : 0.42) * Math.pow(1 - p, 1.5)
          shockEl.style.transform = `translate3d(${pulseX.toFixed(2)}px, ${pulseY.toFixed(2)}px, 0) scale(${shockScale.toFixed(4)})`
          shockEl.style.opacity = shockOpacity.toFixed(3)
        } else {
          shockEl.style.opacity = '0'
        }
      }

      if (useSvgLens && dispRef.current) {
        const nextScale = BASE_SCALE + hoverT * (HOVER_SCALE - BASE_SCALE) + Math.max(0, pulse) * scaleSpike
        if (Math.abs(nextScale - lastScale) > 0.05) {
          dispRef.current.scale.baseVal = nextScale
          lastScale = nextScale
        }
      }

      const settled =
        x === rawX &&
        y === rawY &&
        hoverT === targetHover &&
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

    const updateHover = (target) => {
      hovered = target instanceof Element && Boolean(target.closest(INTERACTIVE_SELECTOR))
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
      updateHover(e.target)
      setVisibility(true)
      wake()
    }

    const onPointerOver = (e) => {
      if (e.pointerType === 'touch') return
      updateHover(e.target)
      wake()
    }

    const onPointerDown = (e) => {
      if (e.pointerType === 'touch') {
        setVisibility(false)
        return
      }
      rawX = e.clientX
      rawY = e.clientY
      updateHover(e.target)
      if (!reducedMotion) {
        pulseStart = performance.now()
        pulseInteractive = hovered
        pulseX = rawX
        pulseY = rawY
      }
      setVisibility(true)
      wake()
    }

    const onMouseLeave = () => {
      hovered = false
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
      setVisibility(true)
      wake()
    }

    const onBlur = () => {
      hovered = false
      setVisibility(false)
    }

    const onScroll = () => {
      if (!visible) return
      const el = document.elementFromPoint(rawX, rawY)
      updateHover(el)
      wake()
    }

    addEventListener('pointermove', onPointerMove, { passive: true })
    addEventListener('pointerover', onPointerOver, { passive: true })
    addEventListener('pointerdown', onPointerDown, { passive: true })
    addEventListener('scroll', onScroll, { passive: true })
    addEventListener('blur', onBlur)
    root.addEventListener('mouseleave', onMouseLeave)
    root.addEventListener('mouseenter', onMouseEnter)

    return () => {
      cancelAnimationFrame(raf)
      root.classList.remove('bh-cursor-active')
      reducedQuery.removeEventListener('change', onMotionChange)
      removeEventListener('pointermove', onPointerMove)
      removeEventListener('pointerover', onPointerOver)
      removeEventListener('pointerdown', onPointerDown)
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
