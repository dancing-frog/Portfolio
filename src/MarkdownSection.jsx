import { Fragment, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { easing } from 'maath'
import meteorImg from './assets/meteor.png'
import ChromeFrameBorder from './ChromeFrameBorder.jsx'
import ChromeSectionHeading from './ChromeSectionHeading.jsx'
import { parseAboutSection } from './aboutSection.js'
import { PARALLAX_CONFIG, bindNormalizedPointer, getReducedMotion, resetPointer, subscribeReducedMotion, supportsWebGL } from './heroChromeConfig.js'
import { copyTextToClipboard, extractCopyableContact, parseKeyValueList, parseMarkdownSection, parseProjectsSection } from './markdownSection.js'
import { computeArenaBounds, computeDetailCardRect, computeMeteorRadius, createInitialMeteors, repositionMeteorsOnResize, stepMeteors } from './projectMeteors.js'
import { CALLOUT_STAGGER_MS, buildSkillsDiagramLayout } from './skillsDiagram.js'

const FALLBACK_VIEWPORT = { width: 1440, height: 900 }
const readStageSize = (el) =>
  el && el.offsetWidth > 0 && el.offsetHeight > 0 ? { width: el.offsetWidth, height: el.offsetHeight }
    : typeof window !== 'undefined' && window.innerWidth > 0 && window.innerHeight > 0 ? { width: window.innerWidth, height: window.innerHeight }
      : FALLBACK_VIEWPORT

function useReducedMotion() {
  const [reduced, setReduced] = useState(getReducedMotion)
  useEffect(() => subscribeReducedMotion(setReduced), [])
  return reduced
}

function useObservedSize(ref, initial, dep) {
  const [size, setSize] = useState(initial)
  useLayoutEffect(() => {
    const sync = () => {
      const el = ref.current
      const next = initial.width === 0
        ? (el && el.offsetWidth > 0 && el.offsetHeight > 0 ? { width: el.offsetWidth, height: el.offsetHeight } : null)
        : readStageSize(el)
      if (next) setSize((p) => (p.width === next.width && p.height === next.height ? p : next))
    }
    sync()
    window.addEventListener('resize', sync, { passive: true })
    const obs = typeof ResizeObserver !== 'undefined' && ref.current ? new ResizeObserver(sync) : null
    obs?.observe(ref.current)
    return () => { obs?.disconnect(); window.removeEventListener('resize', sync) }
  }, [ref, initial.width, dep])
  return size
}

function InlineNodes({ nodes, allowLinks = true }) {
  return nodes.map((n, i) => {
    if (n.bold || n.type === 'strong') return <strong key={i}>{n.text ?? n.value}</strong>
    if (n.type === 'em') return <em key={i}>{n.value}</em>
    if (allowLinks && n.type === 'link') {
      const ext = /^https?:\/\//i.test(n.href)
      return <a key={i} href={n.href} className="section-inline-link" target={ext ? '_blank' : undefined} rel={ext ? 'noreferrer' : undefined}>{n.label}</a>
    }
    return <Fragment key={i}>{n.text ?? n.value}</Fragment>
  })
}

function ChromePanelStage({ heading, stageClass, headerClass, shellClass, panelClass, active, mount3d, contentKey, children }) {
  const shellRef = useRef(null), panelRef = useRef(null), pointerRef = useRef({ x: 0, y: 0 })
  const [hasWebGL] = useState(supportsWebGL)
  const boxSize = useObservedSize(panelRef, { width: 0, height: 0 }, contentKey)
  const reducedMotion = useReducedMotion()

  useEffect(() => (active && !reducedMotion ? bindNormalizedPointer(pointerRef) : resetPointer(pointerRef)), [active, reducedMotion])
  useEffect(() => {
    const el = shellRef.current
    if (!el) return undefined
    if (!active || reducedMotion) { el.style.transform = ''; return undefined }
    let raf = 0, prev = 0
    const m = { rotX: 0, rotY: 0, tx: 0, ty: 0 }
    const tick = (now) => {
      const dt = prev ? Math.min((now - prev) / 1000, 0.05) : 1 / 60, t = now * 0.001, px = pointerRef.current.x, py = pointerRef.current.y
      prev = now
      easing.damp(m, 'rotY', Math.max(-6.8, Math.min(6.8, px * 6.8 + Math.sin(t * PARALLAX_CONFIG.idleRotYSpeed) * 1.5)), PARALLAX_CONFIG.rotationSmoothTime, dt)
      easing.damp(m, 'rotX', Math.max(-4.4, Math.min(4.4, py * 4.4 + Math.cos(t * PARALLAX_CONFIG.idleRotXSpeed) * 0.95)), PARALLAX_CONFIG.rotationSmoothTime, dt)
      easing.damp(m, 'tx', px * 14, PARALLAX_CONFIG.line1SmoothTime, dt)
      easing.damp(m, 'ty', -py * 9 + Math.sin(t * PARALLAX_CONFIG.idleFloatSpeed) * 4.5, PARALLAX_CONFIG.line1SmoothTime, dt)
      el.style.transform = `perspective(1200px) translate3d(${m.tx.toFixed(2)}px, ${m.ty.toFixed(2)}px, 0) rotateX(${m.rotX.toFixed(3)}deg) rotateY(${m.rotY.toFixed(3)}deg)`
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [active, reducedMotion])

  return (
    <div className={`chrome-panel-stage ${stageClass}`}>
      <header className={`chrome-panel-header ${headerClass}`}><ChromeSectionHeading title={heading} active={active} mount3d={mount3d} /></header>
      <div ref={shellRef} className={`chrome-panel-shell ${shellClass}${hasWebGL ? '' : ' chrome-panel-shell--fallback'}`} data-cursor="no-lens">
        <div ref={panelRef} className={`section-panel ${panelClass}`}>{children}</div>
        <ChromeFrameBorder width={boxSize.width} height={boxSize.height} pointerRef={pointerRef} active={active} reducedMotion={reducedMotion} mount3d={mount3d} />
      </div>
    </div>
  )
}

function AboutPanel({ markdown, active, mount3d }) {
  const parsed = useMemo(() => parseAboutSection(markdown), [markdown])
  return (
    <ChromePanelStage heading="About" stageClass="about-stage" headerClass="about-stage-header" shellClass="about-chrome-shell" panelClass="section-panel--about" active={active} mount3d={mount3d} contentKey={markdown}>
      <div className="about-bio">{parsed.summary.map((p, i) => <p key={i} className="about-summary">{p}</p>)}</div>
      {parsed.subsections.length > 0 && (
        <div className="about-subsections">
          {parsed.subsections.map((sub) => (
            <div key={sub.heading} className="about-subsection">
              <h3 className="section-subheading">{sub.heading}</h3>
              <div className="about-subsection-body">
                {sub.items.map((item, idx) => item.type === 'bullet' ? (
                  <p key={idx} className="about-item-line"><InlineNodes nodes={item.lines[0]} /></p>
                ) : (
                  <div key={idx} className="about-item-group">
                    {item.lines.map((segs, li) => <p key={li} className={li === 0 ? 'about-item-line' : 'about-item-meta'}><InlineNodes nodes={segs} /></p>)}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </ChromePanelStage>
  )
}

function ProjectsPanel({ title, markdown, active, mount3d }) {
  const parsed = useMemo(() => parseProjectsSection(markdown), [markdown])
  const { projects } = parsed
  const stageRef = useRef(null), cardRef = useRef(null), meteorElRefs = useRef([]), meteorsRef = useRef(null)
  const boundsRef = useRef(computeArenaBounds(1440, 900)), pausedRef = useRef(-1), obstacleRef = useRef(null), paintedRadiusRef = useRef(0)
  const [viewport, setViewport] = useState(() => readStageSize(null))
  const [activeIndex, setActiveIndex] = useState(null)
  const [pinned, setPinned] = useState(false)
  const [cardRect, setCardRect] = useState(null)
  const [prevActive, setPrevActive] = useState(active)
  const reducedMotion = useReducedMotion()

  if (active !== prevActive) {
    setPrevActive(active)
    if (!active) { setActiveIndex(null); setPinned(false); setCardRect(null) }
  }

  const paintDom = useCallback(() => {
    const meteors = meteorsRef.current
    if (!meteors?.length) return
    const r = meteors[0].r, sizeChanged = r !== paintedRadiusRef.current
    if (sizeChanged) paintedRadiusRef.current = r
    const d = sizeChanged ? `${r * 2}px` : ''
    for (let i = 0; i < meteors.length; i += 1) {
      const el = meteorElRefs.current[i], m = meteors[i]
      if (!el) continue
      if (sizeChanged) { el.style.width = d; el.style.height = d; el.style.setProperty?.('--meteor-diameter', d) }
      el.style.transform = `translate3d(${(m.x - m.r).toFixed(2)}px, ${(m.y - m.r).toFixed(2)}px, 0)`
    }
  }, [])

  const closeCard = useCallback(() => {
    pausedRef.current = -1; obstacleRef.current = null
    setActiveIndex(null); setPinned(false); setCardRect(null)
  }, [])

  const openCard = useCallback((idx, shouldPin) => {
    const size = readStageSize(stageRef.current), t = meteorsRef.current?.[idx]
    pausedRef.current = idx
    const rect = computeDetailCardRect(t ? t.x : size.width / 2, t ? t.y : size.height / 2, Math.min(450, size.width - 32), Math.min(310, size.height - 140), size.width, size.height)
    obstacleRef.current = rect
    setActiveIndex(idx); setPinned(shouldPin); setCardRect(rect)
  }, [])

  useLayoutEffect(() => {
    const sync = () => {
      const next = readStageSize(stageRef.current)
      setViewport((p) => (p.width === next.width && p.height === next.height ? p : next))
      if (!meteorsRef.current || meteorsRef.current.length !== projects.length) {
        meteorsRef.current = createInitialMeteors(projects.length, next.width, next.height)
        boundsRef.current = computeArenaBounds(next.width, next.height)
      } else {
        boundsRef.current = repositionMeteorsOnResize(meteorsRef.current, next.width, next.height, pausedRef.current, obstacleRef.current)
      }
      const m = meteorsRef.current[pausedRef.current]
      if (m) {
        const clamped = computeDetailCardRect(m.x, m.y, cardRef.current?.offsetWidth || Math.min(450, next.width - 32), cardRef.current?.offsetHeight || Math.min(310, next.height - 140), next.width, next.height)
        obstacleRef.current = clamped; setCardRect(clamped)
      }
      paintDom()
    }
    sync()
    window.addEventListener('resize', sync, { passive: true })
    return () => window.removeEventListener('resize', sync)
  }, [projects.length, paintDom])

  useLayoutEffect(() => {
    const m = activeIndex !== null ? meteorsRef.current?.[activeIndex] : null
    const cw = cardRef.current?.offsetWidth, ch = cardRef.current?.offsetHeight
    if (!m || !cw || !ch) return
    const size = readStageSize(stageRef.current), exact = computeDetailCardRect(m.x, m.y, cw, ch, size.width, size.height)
    obstacleRef.current = exact
    setCardRect((p) => (p && p.left === exact.left && p.top === exact.top && p.width === exact.width && p.height === exact.height ? p : exact))
  }, [activeIndex, viewport.width, viewport.height])

  useEffect(() => { if (!active) { pausedRef.current = -1; obstacleRef.current = null } }, [active])
  useEffect(() => {
    if (activeIndex === null) return undefined
    const onKey = (e) => { if (e.key === 'Escape') closeCard() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [activeIndex, closeCard])

  useEffect(() => {
    if (!active || reducedMotion) return undefined
    let raf = 0, prev = 0
    const tick = (now) => {
      const dt = prev ? (now - prev) / 1000 : 1 / 60
      prev = now
      if (meteorsRef.current) { stepMeteors(meteorsRef.current, dt, boundsRef.current, { pausedIndex: pausedRef.current, obstacleRect: obstacleRef.current }); paintDom() }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [active, reducedMotion, paintDom])

  const dPx = `${computeMeteorRadius(viewport.width, viewport.height) * 2}px`
  const activeProject = activeIndex !== null ? projects[activeIndex] : null
  const leaveUnless = (e, stayEl, shouldClose = true) => {
    if (e.pointerType !== 'touch' && !pinned && shouldClose && !(stayEl && e.relatedTarget instanceof Node && stayEl.contains(e.relatedTarget))) closeCard()
  }

  return (
    <div ref={stageRef} className="projects-meteors-stage" onPointerDown={(e) => { if (activeIndex !== null && !cardRef.current?.contains(e.target) && !e.target.closest?.('.project-meteor')) closeCard() }}>
      <header className="projects-stage-header"><ChromeSectionHeading title={parsed.title || title} active={active} mount3d={mount3d} /></header>
      <div className="projects-meteors-arena">
        {projects.map((p, idx) => {
          const stopped = activeIndex === idx
          return (
            <button
              key={p.id}
              ref={(node) => { meteorElRefs.current[idx] = node }}
              type="button"
              className={stopped ? 'project-meteor project-meteor--stopped' : 'project-meteor'}
              data-cursor="no-lens"
              style={{ width: dPx, height: dPx, '--meteor-diameter': dPx }}
              aria-expanded={stopped}
              aria-controls={`meteor-card-${p.id}`}
              onPointerEnter={(e) => { if (e.pointerType !== 'touch' && !stopped) openCard(idx, false) }}
              onPointerLeave={(e) => leaveUnless(e, cardRef.current, stopped)}
              onClick={() => (stopped && pinned ? closeCard() : openCard(idx, true))}
              onFocus={() => { if (activeIndex === null) openCard(idx, false) }}
            >
              <img className="project-meteor-sprite" src={meteorImg} alt="" draggable="false" />
              <span className="project-meteor-label">{p.shortName}</span>
            </button>
          )
        })}
      </div>

      {activeProject && cardRect && (
        <article
          ref={cardRef}
          id={`meteor-card-${activeProject.id}`}
          className="project-meteor-card"
          data-cursor="no-lens"
          style={{ left: `${cardRect.left}px`, top: `${cardRect.top}px`, width: `${cardRect.width}px` }}
          onPointerLeave={(e) => leaveUnless(e, meteorElRefs.current[activeIndex])}
        >
          <div className="project-meteor-card-head">
            <h3 className="project-detail-title">{activeProject.fullTitle}</h3>
            <button type="button" className="project-meteor-close" aria-label={`Close ${activeProject.shortName} details`} onClick={closeCard}>×</button>
          </div>
          {activeProject.links.length > 0 && (
            <div className="project-links">
              {activeProject.links.map((l) => <a key={l.href} href={l.href} className="section-action-link" target="_blank" rel="noreferrer">{l.label}</a>)}
            </div>
          )}
          <ul className="section-bullet-list project-meteor-bullets">
            {activeProject.bullets.map((b, bi) => <li key={bi}><InlineNodes nodes={b} /></li>)}
          </ul>
          {activeProject.technologies && (
            <p className="project-tech"><em className="project-tech-label">{activeProject.technologies.label}</em> <span>{activeProject.technologies.value}</span></p>
          )}
        </article>
      )}

      <div className="sr-only">
        {projects.map((p) => (
          <article key={p.id}>
            <h3>{p.fullTitle}</h3>
            {p.links.map((l) => <a key={l.href} href={l.href}>{l.label}</a>)}
            <ul>{p.bullets.map((b, bi) => <li key={bi}><InlineNodes nodes={b} /></li>)}</ul>
            {p.technologies && <p>{p.technologies.label} {p.technologies.value}</p>}
          </article>
        ))}
      </div>
    </div>
  )
}

function SkillsPanel({ title, markdown, active, mount3d }) {
  const stageRef = useRef(null)
  const parsed = useMemo(() => parseKeyValueList(markdown), [markdown])
  const viewport = useObservedSize(stageRef, readStageSize(null), markdown)
  const layout = useMemo(() => buildSkillsDiagramLayout(parsed.rows, viewport.width, viewport.height), [parsed.rows, viewport.width, viewport.height])

  return (
    <div ref={stageRef} className={`skills-diagram skills-diagram--${layout.mode}${active ? ' skills-diagram--revealed' : ''}`}>
      <header className="skills-diagram-header"><ChromeSectionHeading title={parsed.title || title} active={active} mount3d={mount3d} /></header>
      {layout.mode === 'diagram' ? (
        <>
          <svg className="skills-leader-svg" viewBox={`0 0 ${layout.viewW} ${layout.viewH}`} preserveAspectRatio="none" aria-hidden="true" focusable="false">
            {layout.callouts.map((c) => {
              const pts = c.points.map((pt) => `${pt.x},${pt.y}`).join(' ')
              return (
                <g key={c.key} className="skills-leader-group" style={{ '--callout-delay': `${c.revealIndex * CALLOUT_STAGGER_MS}ms` }}>
                  <polyline className="skills-leader-halo" pathLength="1" points={pts} />
                  <polyline className="skills-leader-line" pathLength="1" points={pts} />
                  <circle className="skills-leader-dot" cx={c.anchor.x} cy={c.anchor.y} r="3.2" />
                </g>
              )
            })}
          </svg>
          <div className="skills-callouts-layer">
            {layout.callouts.map((c) => (
              <article key={c.key} className={`skills-callout skills-callout--${c.side}`} data-cursor="no-lens" style={{ left: `${c.labelX}px`, top: `${c.labelY}px`, width: `${layout.labelWidth}px`, '--callout-delay': `${c.revealIndex * CALLOUT_STAGGER_MS}ms` }}>
                <h3 className="skills-callout-title">{c.label}</h3>
                <p className="skills-callout-items"><InlineNodes nodes={c.nodes} allowLinks={false} /></p>
              </article>
            ))}
          </div>
        </>
      ) : (
        <div className="skills-compact-grid">
          {layout.callouts.map((c) => (
            <article key={c.key} className="skills-callout skills-callout--compact" data-cursor="no-lens" style={{ '--callout-delay': `${c.revealIndex * CALLOUT_STAGGER_MS}ms` }}>
              <h3 className="skills-callout-title">{c.label}</h3>
              <p className="skills-callout-items"><InlineNodes nodes={c.nodes} allowLinks={false} /></p>
            </article>
          ))}
        </div>
      )}
    </div>
  )
}

function AchievementsPanel({ title, markdown, active, mount3d }) {
  const parsed = useMemo(() => parseMarkdownSection(markdown), [markdown])
  const items = parsed.blocks.flatMap((b) => (b.type === 'list' ? b.items : []))
  return (
    <ChromePanelStage heading={parsed.title || title} stageClass="achievements-stage" headerClass="achievements-stage-header" shellClass="achievements-chrome-shell" panelClass="section-panel--achievements" active={active} mount3d={mount3d} contentKey={markdown}>
      <ul className="achievements-list">{items.map((nodes, i) => <li key={i} className="achievements-item"><InlineNodes nodes={nodes} /></li>)}</ul>
    </ChromePanelStage>
  )
}

function ContactPanel({ title, markdown }) {
  const parsed = useMemo(() => parseKeyValueList(markdown), [markdown])
  const directRows = parsed.rows.filter((r) => r.label), linkRows = parsed.rows.filter((r) => !r.label)
  const [toast, setToast] = useState(null)
  const timerRef = useRef(0)
  useEffect(() => () => clearTimeout(timerRef.current), [])

  const triggerCopy = async (contact) => {
    const ok = await copyTextToClipboard(contact.copyText)
    clearTimeout(timerRef.current)
    setToast({ ok, message: ok ? contact.toastMessage : 'Could not copy to clipboard' })
    timerRef.current = setTimeout(() => setToast(null), 2200)
  }

  return (
    <div className="section-frame section-frame--contact">
      <div className="contact-card-wrap">
        <div className="section-panel section-panel--contact">
          <header className="section-header"><h2 className="section-heading">{parsed.title || title}</h2></header>
          <dl className="contact-list">
            {directRows.map((row, idx) => {
              const c = extractCopyableContact(row)
              return (
                <div key={idx} className="contact-row">
                  <dt className="contact-label">{row.label}</dt>
                  <dd className="contact-value">
                    {!c ? <InlineNodes nodes={row.nodes} /> : c.href ? (
                      <a href={c.href} className="section-inline-link contact-copy-trigger" title={c.title} onClick={(e) => { if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) { e.preventDefault(); triggerCopy(c) } }}>{c.displayText}</a>
                    ) : (
                      <button type="button" className="section-inline-link contact-copy-trigger" title={c.title} onClick={() => triggerCopy(c)}>{c.displayText}</button>
                    )}
                  </dd>
                </div>
              )
            })}
            {linkRows.length > 0 && (
              <div className="contact-row contact-row--links">
                <dt className="contact-label">Profiles</dt>
                <dd className="contact-links">
                  {linkRows.map((row, idx) => {
                    const l = row.nodes.find((n) => n.type === 'link')
                    return l ? <a key={l.href} href={l.href} className="section-action-link" target="_blank" rel="noreferrer">{l.label}</a> : <InlineNodes key={idx} nodes={row.nodes} />
                  })}
                </dd>
              </div>
            )}
          </dl>
        </div>
        <div className={`contact-copy-toast${toast ? ' contact-copy-toast--visible' : ''}`} role="status" aria-live="polite" aria-atomic="true">
          {toast && (
            <>
              {toast.ok && (
                <svg className="contact-copy-toast-icon" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                  <path d="M3.2 8.4L6.4 11.5L12.8 4.8" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              )}
              <span>{toast.message}</span>
            </>
          )}
        </div>
      </div>
    </div>
  )
}

export default function MarkdownSection({ id, title, markdown, active = true, mount3d = true }) {
  if (id === 'about-and-education') return <AboutPanel markdown={markdown} active={active} mount3d={mount3d} />
  if (id === 'projects') return <ProjectsPanel title={title} markdown={markdown} active={active} mount3d={mount3d} />
  if (id === 'skills') return <SkillsPanel title={title} markdown={markdown} active={active} mount3d={mount3d} />
  if (id === 'achievements') return <AchievementsPanel title={title} markdown={markdown} active={active} mount3d={mount3d} />
  return <ContactPanel title={title} markdown={markdown} />
}
