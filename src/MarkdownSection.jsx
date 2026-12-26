import { Fragment, useEffect, useMemo, useRef, useState } from 'react'
import ChromePanelStage from './ChromePanelStage.jsx'
import ProjectsMeteors from './ProjectsMeteors.jsx'
import SkillsDiagram from './SkillsDiagram.jsx'
import {
  copyTextToClipboard,
  extractCopyableContact,
  parseKeyValueList,
  parseMarkdownSection,
} from './markdownSection.js'

const COPY_TOAST_DURATION_MS = 2200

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

function AchievementsPanel({ title, markdown, active = true }) {
  const parsed = useMemo(() => parseMarkdownSection(markdown), [markdown])
  const items = parsed.blocks.flatMap((b) => (b.type === 'list' ? b.items : []))

  return (
    <ChromePanelStage
      heading={parsed.title || title}
      stageClassName="achievements-stage"
      headerClassName="achievements-stage-header"
      shellClassName="achievements-chrome-shell"
      panelClassName="section-panel--achievements"
      active={active}
      contentKey={markdown}
    >
      <ul className="achievements-list">
        {items.map((itemNodes, idx) => (
          <li key={idx} className="achievements-item">
            <InlineNodes nodes={itemNodes} />
          </li>
        ))}
      </ul>
    </ChromePanelStage>
  )
}

function ContactPanel({ title, markdown }) {
  const parsed = useMemo(() => parseKeyValueList(markdown), [markdown])
  const directRows = parsed.rows.filter((row) => row.label)
  const linkRows = parsed.rows.filter((row) => !row.label)
  const [toast, setToast] = useState(null)
  const toastTimerRef = useRef(0)

  useEffect(() => () => clearTimeout(toastTimerRef.current), [])

  const triggerCopy = async (contact) => {
    const copied = await copyTextToClipboard(contact.copyText)
    clearTimeout(toastTimerRef.current)
    setToast({
      ok: copied,
      message: copied ? contact.toastMessage : 'Could not copy to clipboard',
    })
    toastTimerRef.current = setTimeout(() => setToast(null), COPY_TOAST_DURATION_MS)
  }

  return (
    <div className="section-frame section-frame--contact">
      <div className="contact-card-wrap">
        <div className="section-panel section-panel--contact">
          <header className="section-header">
            <h2 className="section-heading">{parsed.title || title}</h2>
          </header>

          <dl className="contact-list">
            {directRows.map((row, idx) => {
              const contact = extractCopyableContact(row)
              return (
                <div key={idx} className="contact-row">
                  <dt className="contact-label">{row.label}</dt>
                  <dd className="contact-value">
                    {contact ? (
                      contact.href ? (
                        <a
                          href={contact.href}
                          className="section-inline-link contact-copy-trigger"
                          title={contact.title}
                          onClick={(e) => {
                            if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
                            e.preventDefault()
                            triggerCopy(contact)
                          }}
                        >
                          {contact.displayText}
                        </a>
                      ) : (
                        <button
                          type="button"
                          className="section-inline-link contact-copy-trigger"
                          title={contact.title}
                          onClick={() => triggerCopy(contact)}
                        >
                          {contact.displayText}
                        </button>
                      )
                    ) : (
                      <InlineNodes nodes={row.nodes} />
                    )}
                  </dd>
                </div>
              )
            })}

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

        <div
          className={`contact-copy-toast${toast ? ' contact-copy-toast--visible' : ''}`}
          role="status"
          aria-live="polite"
          aria-atomic="true"
        >
          {toast ? (
            <>
              {toast.ok ? (
                <svg className="contact-copy-toast-icon" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                  <path
                    d="M3.2 8.4L6.4 11.5L12.8 4.8"
                    stroke="currentColor"
                    strokeWidth="1.9"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              ) : null}
              <span>{toast.message}</span>
            </>
          ) : null}
        </div>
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

export default function MarkdownSection({ id, title, markdown, active = true }) {
  if (id === 'projects') return <ProjectsMeteors title={title} markdown={markdown} active={active} />
  if (id === 'skills') return <SkillsDiagram title={title} markdown={markdown} active={active} />
  if (id === 'achievements') return <AchievementsPanel title={title} markdown={markdown} active={active} />
  if (id === 'get-in-touch') return <ContactPanel title={title} markdown={markdown} />
  return <GenericMarkdownPanel title={title} markdown={markdown} />
}
