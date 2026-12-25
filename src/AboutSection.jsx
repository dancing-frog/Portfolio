import { Fragment, useMemo } from 'react'
import { parseAboutSection } from './aboutSection.js'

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

export default function AboutSection({ title, markdown }) {
  const parsed = useMemo(() => parseAboutSection(markdown), [markdown])
  const heading = parsed.title || title

  return (
    <div className="section-frame about-stage">
      <div className="section-panel section-panel--about">
        <header className="section-header">
          <h2 className="section-heading">{heading}</h2>
        </header>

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
    </div>
  )
}
