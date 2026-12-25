import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import ChromeSectionHeading from './ChromeSectionHeading.jsx'
import { parseKeyValueList } from './markdownSection.js'
import { CALLOUT_STAGGER_MS, buildSkillsDiagramLayout } from './skillsDiagram.js'

const FALLBACK_VIEWPORT = { width: 1440, height: 900 }

function readViewportSize(el) {
  if (el && el.offsetWidth > 0 && el.offsetHeight > 0) {
    return { width: el.offsetWidth, height: el.offsetHeight }
  }
  if (typeof window !== 'undefined' && window.innerWidth > 0 && window.innerHeight > 0) {
    return { width: window.innerWidth, height: window.innerHeight }
  }
  return FALLBACK_VIEWPORT
}

function SkillInlineText({ nodes }) {
  return nodes.map((node, idx) => {
    if (node.type === 'strong') return <strong key={idx}>{node.value}</strong>
    if (node.type === 'em') return <em key={idx}>{node.value}</em>
    return <Fragment key={idx}>{node.value}</Fragment>
  })
}

export default function SkillsDiagram({ title, markdown, active = true }) {
  const stageRef = useRef(null)
  const parsed = useMemo(() => parseKeyValueList(markdown), [markdown])
  const [viewport, setViewport] = useState(() => readViewportSize(null))

  useLayoutEffect(() => {
    const syncSize = () => {
      const next = readViewportSize(stageRef.current)
      setViewport((prev) =>
        prev.width === next.width && prev.height === next.height ? prev : next,
      )
    }
    syncSize()
    window.addEventListener('resize', syncSize, { passive: true })
    return () => window.removeEventListener('resize', syncSize)
  }, [])

  useEffect(() => {
    if (typeof ResizeObserver === 'undefined' || !stageRef.current) return undefined
    const el = stageRef.current
    const observer = new ResizeObserver(() => {
      const next = readViewportSize(el)
      setViewport((prev) =>
        prev.width === next.width && prev.height === next.height ? prev : next,
      )
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  const layout = useMemo(
    () => buildSkillsDiagramLayout(parsed.rows, viewport.width, viewport.height),
    [parsed.rows, viewport.width, viewport.height],
  )
  const heading = parsed.title || title
  const rootClass = `skills-diagram skills-diagram--${layout.mode}${active ? ' skills-diagram--revealed' : ''}`

  return (
    <div ref={stageRef} className={rootClass}>
      <header className="skills-diagram-header">
        <ChromeSectionHeading title={heading} active={active} />
      </header>

      {layout.mode === 'diagram' ? (
        <>
          <svg
            className="skills-leader-svg"
            viewBox={`0 0 ${layout.viewW} ${layout.viewH}`}
            preserveAspectRatio="none"
            aria-hidden="true"
            focusable="false"
          >
            {layout.callouts.map((callout) => {
              const pointsAttr = callout.points.map((pt) => `${pt.x},${pt.y}`).join(' ')
              const delayStyle = { '--callout-delay': `${callout.revealIndex * CALLOUT_STAGGER_MS}ms` }
              return (
                <g key={callout.key} className="skills-leader-group" style={delayStyle}>
                  <polyline className="skills-leader-halo" pathLength="1" points={pointsAttr} />
                  <polyline className="skills-leader-line" pathLength="1" points={pointsAttr} />
                  <circle
                    className="skills-leader-dot"
                    cx={callout.anchor.x}
                    cy={callout.anchor.y}
                    r="3.2"
                  />
                </g>
              )
            })}
          </svg>

          <div className="skills-callouts-layer">
            {layout.callouts.map((callout) => (
              <article
                key={callout.key}
                className={`skills-callout skills-callout--${callout.side}`}
                data-cursor="no-lens"
                style={{
                  left: `${callout.labelX}px`,
                  top: `${callout.labelY}px`,
                  width: `${layout.labelWidth}px`,
                  '--callout-delay': `${callout.revealIndex * CALLOUT_STAGGER_MS}ms`,
                }}
              >
                <h3 className="skills-callout-title">{callout.label}</h3>
                <p className="skills-callout-items">
                  <SkillInlineText nodes={callout.nodes} />
                </p>
              </article>
            ))}
          </div>
        </>
      ) : (
        <div className="skills-compact-grid">
          {layout.callouts.map((callout) => (
            <article
              key={callout.key}
              className="skills-callout skills-callout--compact"
              data-cursor="no-lens"
              style={{ '--callout-delay': `${callout.revealIndex * CALLOUT_STAGGER_MS}ms` }}
            >
              <h3 className="skills-callout-title">{callout.label}</h3>
              <p className="skills-callout-items">
                <SkillInlineText nodes={callout.nodes} />
              </p>
            </article>
          ))}
        </div>
      )}
    </div>
  )
}
