import { Fragment, useMemo } from 'react'
import ChromePanelStage from './ChromePanelStage.jsx'
import { parseAboutSection } from './aboutSection.js'

const ABOUT_DISPLAY_HEADING = 'About'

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

  return (
    <ChromePanelStage
      heading={ABOUT_DISPLAY_HEADING}
      stageClassName="about-stage"
      headerClassName="about-stage-header"
      shellClassName="about-chrome-shell"
      panelClassName="section-panel--about"
      active={active}
      contentKey={markdown}
    >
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
    </ChromePanelStage>
  )
}
