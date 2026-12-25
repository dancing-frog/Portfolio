import { Fragment, useMemo, useState } from 'react'
import {
  parseKeyValueList,
  parseMarkdownSection,
  parseProjectsSection,
} from './markdownSection.js'

function InlineNodes({ nodes }) {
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

function ProjectsPanel({ title, markdown }) {
  const parsed = useMemo(() => parseProjectsSection(markdown), [markdown])
  const [activeIndex, setActiveIndex] = useState(0)
  const projects = parsed.projects
  const safeIndex = activeIndex < projects.length ? activeIndex : 0

  const handleTabKeyDown = (event, idx) => {
    if (!projects.length) return
    if (event.key === 'ArrowRight') {
      event.preventDefault()
      setActiveIndex((idx + 1) % projects.length)
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault()
      setActiveIndex((idx - 1 + projects.length) % projects.length)
    }
  }

  return (
    <div className="section-frame">
      <div className="section-panel section-panel--projects">
        <header className="section-header section-header--split">
          <h2 className="section-heading">{parsed.title || title}</h2>
          <div className="project-tabs" role="tablist" aria-label="Projects">
            {projects.map((project, idx) => (
              <button
                key={project.id}
                type="button"
                role="tab"
                id={`project-tab-${project.id}`}
                aria-selected={idx === safeIndex}
                aria-controls={`project-panel-${project.id}`}
                className={idx === safeIndex ? 'project-tab project-tab--active' : 'project-tab'}
                onClick={() => setActiveIndex(idx)}
                onKeyDown={(e) => handleTabKeyDown(e, idx)}
              >
                {project.shortName}
              </button>
            ))}
          </div>
        </header>

        <div className="project-panels">
          {projects.map((project, idx) => (
            <article
              key={project.id}
              id={`project-panel-${project.id}`}
              role="tabpanel"
              aria-labelledby={`project-tab-${project.id}`}
              className="project-detail"
              hidden={idx !== safeIndex}
            >
              <div className="project-detail-head">
                <h3 className="project-detail-title">{project.fullTitle}</h3>
                {project.links.length > 0 ? (
                  <div className="project-links">
                    {project.links.map((link) => (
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
              </div>

              <ul className="section-bullet-list">
                {project.bullets.map((bulletNodes, bIdx) => (
                  <li key={bIdx}>
                    <InlineNodes nodes={bulletNodes} />
                  </li>
                ))}
              </ul>

              {project.technologies ? (
                <p className="project-tech">
                  <em className="project-tech-label">{project.technologies.label}</em>{' '}
                  <span>{project.technologies.value}</span>
                </p>
              ) : null}
            </article>
          ))}
        </div>
      </div>
    </div>
  )
}

function SkillsPanel({ title, markdown }) {
  const parsed = useMemo(() => parseKeyValueList(markdown), [markdown])

  return (
    <div className="section-frame">
      <div className="section-panel section-panel--skills">
        <header className="section-header">
          <h2 className="section-heading">{parsed.title || title}</h2>
        </header>

        <dl className="skills-list">
          {parsed.rows.map((row, idx) => (
            <div key={idx} className="skills-row">
              <dt className="skills-category">{row.label}</dt>
              <dd className="skills-items">
                <InlineNodes nodes={row.nodes} />
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  )
}

function AchievementsPanel({ title, markdown }) {
  const parsed = useMemo(() => parseMarkdownSection(markdown), [markdown])
  const items = parsed.blocks.flatMap((b) => (b.type === 'list' ? b.items : []))

  return (
    <div className="section-frame">
      <div className="section-panel section-panel--achievements">
        <header className="section-header">
          <h2 className="section-heading">{parsed.title || title}</h2>
        </header>

        <ul className="achievements-list">
          {items.map((itemNodes, idx) => (
            <li key={idx} className="achievements-item">
              <InlineNodes nodes={itemNodes} />
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}

function ContactPanel({ title, markdown }) {
  const parsed = useMemo(() => parseKeyValueList(markdown), [markdown])
  const directRows = parsed.rows.filter((row) => row.label)
  const linkRows = parsed.rows.filter((row) => !row.label)

  return (
    <div className="section-frame section-frame--contact">
      <div className="section-panel section-panel--contact">
        <header className="section-header">
          <h2 className="section-heading">{parsed.title || title}</h2>
        </header>

        <dl className="contact-list">
          {directRows.map((row, idx) => (
            <div key={idx} className="contact-row">
              <dt className="contact-label">{row.label}</dt>
              <dd className="contact-value">
                <InlineNodes nodes={row.nodes} />
              </dd>
            </div>
          ))}

          {linkRows.length > 0 ? (
            <div className="contact-row contact-row--links">
              <dt className="contact-label">Profiles</dt>
              <dd className="contact-links">
                {linkRows.map((row, idx) => {
                  const linkNode = row.nodes.find((n) => n.type === 'link')
                  if (!linkNode) return <InlineNodes key={idx} nodes={row.nodes} />
                  return (
                    <a
                      key={linkNode.href}
                      href={linkNode.href}
                      className="section-action-link"
                      target="_blank"
                      rel="noreferrer"
                    >
                      {linkNode.label}
                    </a>
                  )
                })}
              </dd>
            </div>
          ) : null}
        </dl>
      </div>
    </div>
  )
}

function GenericMarkdownPanel({ title, markdown }) {
  const parsed = useMemo(() => parseMarkdownSection(markdown), [markdown])

  return (
    <div className="section-frame">
      <div className="section-panel">
        <header className="section-header">
          <h2 className="section-heading">{parsed.title || title}</h2>
        </header>
        {parsed.blocks.map((block, idx) => {
          if (block.type === 'heading') {
            return (
              <h3 key={idx} className="section-subheading">
                <InlineNodes nodes={block.nodes} />
              </h3>
            )
          }
          if (block.type === 'list') {
            return (
              <ul key={idx} className="section-bullet-list">
                {block.items.map((itemNodes, itemIdx) => (
                  <li key={itemIdx}>
                    <InlineNodes nodes={itemNodes} />
                  </li>
                ))}
              </ul>
            )
          }
          return (
            <p key={idx} className="about-summary">
              {block.lines.map((lineNodes, lineIdx) => (
                <Fragment key={lineIdx}>
                  {lineIdx > 0 ? <br /> : null}
                  <InlineNodes nodes={lineNodes} />
                </Fragment>
              ))}
            </p>
          )
        })}
      </div>
    </div>
  )
}

export default function MarkdownSection({ id, title, markdown }) {
  if (id === 'projects') return <ProjectsPanel title={title} markdown={markdown} />
  if (id === 'skills') return <SkillsPanel title={title} markdown={markdown} />
  if (id === 'achievements') return <AchievementsPanel title={title} markdown={markdown} />
  if (id === 'get-in-touch') return <ContactPanel title={title} markdown={markdown} />
  return <GenericMarkdownPanel title={title} markdown={markdown} />
}
