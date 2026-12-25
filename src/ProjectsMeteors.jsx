import { Fragment, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import meteorImg from './assets/meteor.png'
import ChromeSectionHeading from './ChromeSectionHeading.jsx'
import { parseProjectsSection } from './markdownSection.js'
import {
  computeArenaBounds,
  computeDetailCardRect,
  computeMeteorRadius,
  createInitialMeteors,
  repositionMeteorsOnResize,
  stepMeteors,
} from './projectMeteors.js'

const FALLBACK_VIEWPORT = { width: 1440, height: 900 }
const DEFAULT_CARD_WIDTH = 450
const DEFAULT_CARD_HEIGHT = 310

function readStageSize(el) {
  if (el && el.offsetWidth > 0 && el.offsetHeight > 0) {
    return { width: el.offsetWidth, height: el.offsetHeight }
  }
  if (typeof window !== 'undefined' && window.innerWidth > 0 && window.innerHeight > 0) {
    return { width: window.innerWidth, height: window.innerHeight }
  }
  return FALLBACK_VIEWPORT
}

function ProjectInlineNodes({ nodes }) {
  return nodes.map((node, idx) => {
    if (node.type === 'strong') return <strong key={idx}>{node.value}</strong>
    if (node.type === 'em') return <em key={idx}>{node.value}</em>
    if (node.type === 'link') {
      const isExternal = /^https?:\/\//i.test(node.href)
      return (
        <a
          key={idx}
          href={node.href}
          className="section-inline-link"
          target={isExternal ? '_blank' : undefined}
          rel={isExternal ? 'noreferrer' : undefined}
        >
          {node.label}
        </a>
      )
    }
    return <Fragment key={idx}>{node.value}</Fragment>
  })
}

export default function ProjectsMeteors({ title, markdown, active = true }) {
  const parsed = useMemo(() => parseProjectsSection(markdown), [markdown])
  const projects = parsed.projects
  const heading = parsed.title || title

  const stageRef = useRef(null)
  const cardRef = useRef(null)
  const meteorElRefs = useRef([])
  const meteorsRef = useRef(null)
  const boundsRef = useRef(computeArenaBounds(FALLBACK_VIEWPORT.width, FALLBACK_VIEWPORT.height))
  const pausedIndexRef = useRef(-1)
  const obstacleRectRef = useRef(null)

  const [viewport, setViewport] = useState(() => readStageSize(null))
  const [activeIndex, setActiveIndex] = useState(null)
  const [pinned, setPinned] = useState(false)
  const [cardRect, setCardRect] = useState(null)
  const [prevActive, setPrevActive] = useState(active)
  const [reducedMotion, setReducedMotion] = useState(() =>
    typeof window !== 'undefined' && typeof matchMedia === 'function'
      ? matchMedia('(prefers-reduced-motion: reduce)').matches
      : false,
  )

  if (active !== prevActive) {
    setPrevActive(active)
    if (!active) {
      setActiveIndex(null)
      setPinned(false)
      setCardRect(null)
    }
  }

  const paintMeteorsToDom = useCallback(() => {
    const meteors = meteorsRef.current
    if (!meteors) return
    for (let i = 0; i < meteors.length; i += 1) {
      const el = meteorElRefs.current[i]
      const m = meteors[i]
      if (!el || !m) continue
      const diameter = m.r * 2
      el.style.width = `${diameter}px`
      el.style.height = `${diameter}px`
      el.style.setProperty?.('--meteor-diameter', `${diameter}px`)
      el.style.transform = `translate3d(${(m.x - m.r).toFixed(2)}px, ${(m.y - m.r).toFixed(2)}px, 0)`
    }
  }, [])

  const closeCard = useCallback(() => {
    pausedIndexRef.current = -1
    obstacleRectRef.current = null
    setActiveIndex(null)
    setPinned(false)
    setCardRect(null)
  }, [])

  const openCardForMeteor = useCallback(
    (idx, shouldPin) => {
      const meteors = meteorsRef.current
      const target = meteors?.[idx]
      const size = readStageSize(stageRef.current)
      pausedIndexRef.current = idx
      const estW = Math.min(DEFAULT_CARD_WIDTH, size.width - 32)
      const estH = Math.min(DEFAULT_CARD_HEIGHT, size.height - 140)
      const cx = target ? target.x : size.width / 2
      const cy = target ? target.y : size.height / 2
      const rect = computeDetailCardRect(cx, cy, estW, estH, size.width, size.height)
      obstacleRectRef.current = rect
      setActiveIndex(idx)
      setPinned(shouldPin)
      setCardRect(rect)
    },
    [],
  )

  useEffect(() => {
    if (typeof window === 'undefined' || typeof matchMedia !== 'function') return undefined
    const query = matchMedia('(prefers-reduced-motion: reduce)')
    const onMotionChange = (e) => setReducedMotion(e.matches)
    query.addEventListener('change', onMotionChange)
    return () => query.removeEventListener('change', onMotionChange)
  }, [])

  // Initialize and resize-sync meteor physics using untransformed offsetWidth/offsetHeight
  useLayoutEffect(() => {
    const syncLayout = () => {
      const next = readStageSize(stageRef.current)
      setViewport((prev) => (prev.width === next.width && prev.height === next.height ? prev : next))

      if (!meteorsRef.current || meteorsRef.current.length !== projects.length) {
        meteorsRef.current = createInitialMeteors(projects.length, next.width, next.height)
        boundsRef.current = computeArenaBounds(next.width, next.height)
      } else {
        boundsRef.current = repositionMeteorsOnResize(
          meteorsRef.current,
          next.width,
          next.height,
          pausedIndexRef.current,
          obstacleRectRef.current,
        )
      }

      if (pausedIndexRef.current >= 0 && meteorsRef.current[pausedIndexRef.current]) {
        const m = meteorsRef.current[pausedIndexRef.current]
        const cw = cardRef.current?.offsetWidth || Math.min(DEFAULT_CARD_WIDTH, next.width - 32)
        const ch = cardRef.current?.offsetHeight || Math.min(DEFAULT_CARD_HEIGHT, next.height - 140)
        const clamped = computeDetailCardRect(m.x, m.y, cw, ch, next.width, next.height)
        obstacleRectRef.current = clamped
        setCardRect(clamped)
      }

      paintMeteorsToDom()
    }

    syncLayout()
    window.addEventListener('resize', syncLayout, { passive: true })
    return () => window.removeEventListener('resize', syncLayout)
  }, [projects.length, paintMeteorsToDom])

  // Re-clamp detail card to its exact rendered height right when opened
  useLayoutEffect(() => {
    if (activeIndex === null || !cardRef.current || !meteorsRef.current?.[activeIndex]) return
    const size = readStageSize(stageRef.current)
    const m = meteorsRef.current[activeIndex]
    const cw = cardRef.current.offsetWidth
    const ch = cardRef.current.offsetHeight
    if (!cw || !ch) return
    const exactRect = computeDetailCardRect(m.x, m.y, cw, ch, size.width, size.height)
    obstacleRectRef.current = exactRect
    setCardRect((prev) =>
      prev && prev.left === exactRect.left && prev.top === exactRect.top &&
      prev.width === exactRect.width && prev.height === exactRect.height
        ? prev
        : exactRect,
    )
  }, [activeIndex, viewport.width, viewport.height])

  // Clear mutable physics pause/obstacle refs cleanly whenever leaving the Projects section
  useEffect(() => {
    if (!active) {
      pausedIndexRef.current = -1
      obstacleRectRef.current = null
    }
  }, [active])

  // Close pinned card on Escape key
  useEffect(() => {
    if (activeIndex === null) return undefined
    const onKeyDown = (e) => {
      if (e.key === 'Escape') closeCard()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [activeIndex, closeCard])

  // Main elastic physics rAF loop — paused when off-section or under prefers-reduced-motion
  useEffect(() => {
    if (!active || reducedMotion) return undefined
    let rafId = 0
    let prevTime = 0

    const tick = (now) => {
      const dt = prevTime ? (now - prevTime) / 1000 : 1 / 60
      prevTime = now
      if (meteorsRef.current) {
        stepMeteors(meteorsRef.current, dt, boundsRef.current, {
          pausedIndex: pausedIndexRef.current,
          obstacleRect: obstacleRectRef.current,
        })
        paintMeteorsToDom()
      }
      rafId = requestAnimationFrame(tick)
    }

    rafId = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(rafId)
  }, [active, reducedMotion, paintMeteorsToDom])

  const fallbackRadius = computeMeteorRadius(viewport.width, viewport.height)
  const activeProject = activeIndex !== null ? projects[activeIndex] : null

  const handleStagePointerDown = (e) => {
    if (activeIndex === null) return
    if (cardRef.current?.contains(e.target)) return
    if (e.target.closest?.('.project-meteor')) return
    closeCard()
  }

  return (
    <div
      ref={stageRef}
      className="projects-meteors-stage"
      onPointerDown={handleStagePointerDown}
    >
      <header className="projects-stage-header">
        <ChromeSectionHeading title={heading} active={active} />
      </header>

      <div className="projects-meteors-arena">
        {projects.map((project, idx) => {
          const isStopped = activeIndex === idx
          return (
            <button
              key={project.id}
              ref={(node) => { meteorElRefs.current[idx] = node }}
              type="button"
              className={isStopped ? 'project-meteor project-meteor--stopped' : 'project-meteor'}
              data-cursor="no-lens"
              style={{
                width: `${fallbackRadius * 2}px`,
                height: `${fallbackRadius * 2}px`,
                '--meteor-diameter': `${fallbackRadius * 2}px`,
              }}
              aria-expanded={isStopped}
              aria-controls={`meteor-card-${project.id}`}
              onPointerEnter={(e) => {
                if (e.pointerType === 'touch') return
                if (activeIndex === idx) return
                openCardForMeteor(idx, false)
              }}
              onPointerLeave={(e) => {
                if (e.pointerType === 'touch' || pinned) return
                if (cardRef.current && e.relatedTarget instanceof Node && cardRef.current.contains(e.relatedTarget)) {
                  return
                }
                if (activeIndex === idx) closeCard()
              }}
              onClick={() => {
                if (activeIndex === idx && pinned) {
                  closeCard()
                } else {
                  openCardForMeteor(idx, true)
                }
              }}
              onFocus={() => {
                if (activeIndex === null) openCardForMeteor(idx, false)
              }}
            >
              <img className="project-meteor-sprite" src={meteorImg} alt="" draggable="false" />
              <span className="project-meteor-label">{project.shortName}</span>
            </button>
          )
        })}
      </div>

      {activeProject && cardRect ? (
        <article
          ref={cardRef}
          id={`meteor-card-${activeProject.id}`}
          className="project-meteor-card"
          data-cursor="no-lens"
          style={{
            left: `${cardRect.left}px`,
            top: `${cardRect.top}px`,
            width: `${cardRect.width}px`,
          }}
          onPointerLeave={(e) => {
            if (e.pointerType === 'touch' || pinned) return
            const stoppedEl = meteorElRefs.current[activeIndex]
            if (stoppedEl && e.relatedTarget instanceof Node && stoppedEl.contains(e.relatedTarget)) {
              return
            }
            closeCard()
          }}
        >
          <div className="project-meteor-card-head">
            <h3 className="project-detail-title">{activeProject.fullTitle}</h3>
            <button
              type="button"
              className="project-meteor-close"
              aria-label={`Close ${activeProject.shortName} details`}
              onClick={closeCard}
            >
              ×
            </button>
          </div>

          {activeProject.links.length > 0 ? (
            <div className="project-links">
              {activeProject.links.map((link) => (
                <a
                  key={link.href}
                  href={link.href}
                  className="section-action-link"
                  target="_blank"
                  rel="noreferrer"
                >
                  {link.label}
                </a>
              ))}
            </div>
          ) : null}

          <ul className="section-bullet-list project-meteor-bullets">
            {activeProject.bullets.map((bulletNodes, bIdx) => (
              <li key={bIdx}>
                <ProjectInlineNodes nodes={bulletNodes} />
              </li>
            ))}
          </ul>

          {activeProject.technologies ? (
            <p className="project-tech">
              <em className="project-tech-label">{activeProject.technologies.label}</em>{' '}
              <span>{activeProject.technologies.value}</span>
            </p>
          ) : null}
        </article>
      ) : null}

      {/* Accessible static summary of all projects for screen readers and static markup */}
      <div className="sr-only">
        {projects.map((project) => (
          <article key={project.id}>
            <h3>{project.fullTitle}</h3>
            {project.links.map((link) => (
              <a key={link.href} href={link.href}>{link.label}</a>
            ))}
            <ul>
              {project.bullets.map((bulletNodes, bIdx) => (
                <li key={bIdx}><ProjectInlineNodes nodes={bulletNodes} /></li>
              ))}
            </ul>
            {project.technologies ? (
              <p>{project.technologies.label} {project.technologies.value}</p>
            ) : null}
          </article>
        ))}
      </div>
    </div>
  )
}
