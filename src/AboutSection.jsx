import { Fragment, useMemo } from 'react'
import { parseAboutSection } from './aboutSection.js'

function InlineSegments({ segments }) {
  return segments.map((seg, idx) =>
    seg.bold ? <strong key={idx}>{seg.text}</strong> : <Fragment key={idx}>{seg.text}</Fragment>,
  )
}

function SubsectionCard({ heading, items }) {
  return (
    <article className="about-card about-card--credential">
      <h3 className="about-card-label">{heading}</h3>
      <div className="about-card-body">
        {items.map((item, idx) =>
          item.type === 'bullet' ? (
            <p key={idx} className="about-credential-line about-credential-line--bullet">
              <InlineSegments segments={item.lines[0]} />
            </p>
          ) : (
            <div key={idx} className="about-credential-block">
              {item.lines.map((lineSegs, lineIdx) => (
                <p
                  key={lineIdx}
                  className={lineIdx === 0 ? 'about-credential-primary' : 'about-credential-meta'}
                >
                  <InlineSegments segments={lineSegs} />
                </p>
              ))}
            </div>
          ),
        )}
      </div>
    </article>
  )
}

export default function AboutSection({ title, markdown }) {
  const parsed = useMemo(() => parseAboutSection(markdown), [markdown])
  const heading = parsed.title || title

  return (
    <div className="about-stage">
      <div className="about-col about-col--left">
        <header className="about-header">
          <span className="about-accent-rule" aria-hidden="true" />
          <h2 className="about-title">{heading}</h2>
        </header>

        <article className="about-card about-card--bio">
          {parsed.summary.map((paragraph, idx) => (
            <p key={idx} className="about-summary">
              {paragraph}
            </p>
          ))}

          {parsed.highlights.length > 0 ? (
            <dl className="about-metrics">
              {parsed.highlights.map((metric) => (
                <div key={metric.label} className="about-metric">
                  <dt className="about-metric-label">{metric.label}</dt>
                  <dd className="about-metric-value">{metric.value}</dd>
                </div>
              ))}
            </dl>
          ) : null}
        </article>
      </div>

      <div className="about-focal-spacer" aria-hidden="true" />

      <div className="about-col about-col--right">
        {parsed.subsections.map((sub) => (
          <SubsectionCard key={sub.heading} heading={sub.heading} items={sub.items} />
        ))}
      </div>
    </div>
  )
}
