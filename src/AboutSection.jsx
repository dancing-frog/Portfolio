import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { easing } from 'maath'
import ChromeFrameBorder from './ChromeFrameBorder.jsx'
import ChromeSectionHeading from './ChromeSectionHeading.jsx'
import { parseAboutSection } from './aboutSection.js'
import { PARALLAX_CONFIG, supportsWebGL } from './heroChromeConfig.js'

const ABOUT_DISPLAY_HEADING = 'About'
const MAX_FRAME_DELTA = 0.05
const BOX_PARALLAX_PERSPECTIVE_PX = 1200
const BOX_MAX_ROT_Y_DEG = 6.8
const BOX_MAX_ROT_X_DEG = 4.4
const BOX_IDLE_ROT_Y_DEG = 1.5
const BOX_IDLE_ROT_X_DEG = 0.95
const BOX_POINTER_SHIFT_X_PX = 14
const BOX_POINTER_SHIFT_Y_PX = 9
const BOX_IDLE_FLOAT_Y_PX = 4.5

function InlineSegments({ segments }) {
  return segments.map((seg, idx) =>
    seg.bold ? <strong key={idx}>{seg.text}</strong> : <Fragment key={idx}>{seg.text}</Fragment>,
  )
}

function AboutSubsection({ heading, items }) {
  return (
    <div className="about-subsection">
      <h3 className="section-subheading">{heading}</h3>
      <div className="about-subsection-body">
        {items.map((item, idx) =>
          item.type === 'bullet' ? (
            <p key={idx} className="about-item-line">
              <InlineSegments segments={item.lines[0]} />
            </p>
          ) : (
            <div key={idx} className="about-item-group">
              {item.lines.map((lineSegs, lineIdx) => (
                <p
                  key={lineIdx}
                  className={lineIdx === 0 ? 'about-item-line' : 'about-item-meta'}
                >
                  <InlineSegments segments={lineSegs} />
                </p>
              ))}
            </div>
          ),
        )}
      </div>
    </div>
  )
}

export default function AboutSection({ markdown, active = true }) {
  const parsed = useMemo(() => parseAboutSection(markdown), [markdown])
  const heading = ABOUT_DISPLAY_HEADING

  const shellRef = useRef(null)
  const panelRef = useRef(null)
  const pointerRef = useRef({ x: 0, y: 0 })

  const [hasWebGL] = useState(supportsWebGL)
  const [boxSize, setBoxSize] = useState({ width: 0, height: 0 })
  const [reducedMotion, setReducedMotion] = useState(() =>
    typeof window !== 'undefined' && typeof matchMedia === 'function'
      ? matchMedia('(prefers-reduced-motion: reduce)').matches
      : false,
  )

  useEffect(() => {
    if (typeof window === 'undefined' || typeof matchMedia !== 'function') return undefined
    const query = matchMedia('(prefers-reduced-motion: reduce)')
    const onMotionChange = (e) => setReducedMotion(e.matches)
    query.addEventListener('change', onMotionChange)
    return () => query.removeEventListener('change', onMotionChange)
  }, [])

  // Measure untransformed panel dimensions (immune to CSS perspective tilt and App's scale3d)
  useLayoutEffect(() => {
    const syncSize = () => {
      const el = panelRef.current
      if (!el || el.offsetWidth <= 0 || el.offsetHeight <= 0) return
      const width = el.offsetWidth
      const height = el.offsetHeight
      setBoxSize((prev) => (prev.width === width && prev.height === height ? prev : { width, height }))
    }
    syncSize()
    window.addEventListener('resize', syncSize, { passive: true })
    if (typeof ResizeObserver === 'undefined' || !panelRef.current) {
      return () => window.removeEventListener('resize', syncSize)
    }
    const observer = new ResizeObserver(syncSize)
    observer.observe(panelRef.current)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', syncSize)
    }
  }, [markdown])

  // Track normalized pointer coordinates while About is active
  useEffect(() => {
    if (!active || reducedMotion) {
      pointerRef.current.x = 0
      pointerRef.current.y = 0
      return undefined
    }
    const onPointerMove = (e) => {
      if (e.pointerType === 'touch') return
      const w = window.innerWidth || 1
      const h = window.innerHeight || 1
      pointerRef.current.x = (e.clientX / w) * 2 - 1
      pointerRef.current.y = -(e.clientY / h) * 2 + 1
    }
    const onPointerReset = () => {
      pointerRef.current.x = 0
      pointerRef.current.y = 0
    }
    const root = document.documentElement
    window.addEventListener('pointermove', onPointerMove, { passive: true })
    window.addEventListener('blur', onPointerReset)
    root.addEventListener('mouseleave', onPointerReset)
    return () => {
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('blur', onPointerReset)
      root.removeEventListener('mouseleave', onPointerReset)
    }
  }, [active, reducedMotion])

  // Smooth maath-damped 3D parallax & autonomous breathing motion matching the chrome text
  useEffect(() => {
    const el = shellRef.current
    if (!el) return undefined
    if (!active || reducedMotion) {
      el.style.transform = ''
      return undefined
    }

    let rafId = 0
    let prevTime = 0
    const motion = { rotX: 0, rotY: 0, tx: 0, ty: 0 }

    const tick = (now) => {
      const dt = prevTime ? Math.min((now - prevTime) / 1000, MAX_FRAME_DELTA) : 1 / 60
      prevTime = now
      const elapsed = now * 0.001

      const px = pointerRef.current.x
      const py = pointerRef.current.y

      const idleRotY = Math.sin(elapsed * PARALLAX_CONFIG.idleRotYSpeed) * BOX_IDLE_ROT_Y_DEG
      const idleRotX = Math.cos(elapsed * PARALLAX_CONFIG.idleRotXSpeed) * BOX_IDLE_ROT_X_DEG
      const idleFloatY = Math.sin(elapsed * PARALLAX_CONFIG.idleFloatSpeed) * BOX_IDLE_FLOAT_Y_PX

      const targetRotY = Math.max(-BOX_MAX_ROT_Y_DEG, Math.min(BOX_MAX_ROT_Y_DEG, px * BOX_MAX_ROT_Y_DEG + idleRotY))
      const targetRotX = Math.max(-BOX_MAX_ROT_X_DEG, Math.min(BOX_MAX_ROT_X_DEG, py * BOX_MAX_ROT_X_DEG + idleRotX))
      const targetTx = px * BOX_POINTER_SHIFT_X_PX
      const targetTy = -py * BOX_POINTER_SHIFT_Y_PX + idleFloatY

      easing.damp(motion, 'rotY', targetRotY, PARALLAX_CONFIG.rotationSmoothTime, dt)
      easing.damp(motion, 'rotX', targetRotX, PARALLAX_CONFIG.rotationSmoothTime, dt)
      easing.damp(motion, 'tx', targetTx, PARALLAX_CONFIG.line1SmoothTime, dt)
      easing.damp(motion, 'ty', targetTy, PARALLAX_CONFIG.line1SmoothTime, dt)

      el.style.transform =
        `perspective(${BOX_PARALLAX_PERSPECTIVE_PX}px) translate3d(${motion.tx.toFixed(2)}px, ${motion.ty.toFixed(2)}px, 0) rotateX(${motion.rotX.toFixed(3)}deg) rotateY(${motion.rotY.toFixed(3)}deg)`

      rafId = requestAnimationFrame(tick)
    }

    rafId = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(rafId)
  }, [active, reducedMotion])

  const shellClass = hasWebGL ? 'about-chrome-shell' : 'about-chrome-shell about-chrome-shell--fallback'

  return (
    <div className="about-stage">
      <header className="about-stage-header">
        <ChromeSectionHeading title={heading} active={active} />
      </header>

      <div ref={shellRef} className={shellClass} data-cursor="no-lens">
        <div ref={panelRef} className="section-panel section-panel--about">
          <div className="about-bio">
            {parsed.summary.map((paragraph, idx) => (
              <p key={idx} className="about-summary">
                {paragraph}
              </p>
            ))}
          </div>

          {parsed.subsections.length > 0 ? (
            <div className="about-subsections">
              {parsed.subsections.map((sub) => (
                <AboutSubsection key={sub.heading} heading={sub.heading} items={sub.items} />
              ))}
            </div>
          ) : null}
        </div>

        <ChromeFrameBorder
          width={boxSize.width}
          height={boxSize.height}
          pointerRef={pointerRef}
          active={active}
          reducedMotion={reducedMotion}
        />
      </div>
    </div>
  )
}
