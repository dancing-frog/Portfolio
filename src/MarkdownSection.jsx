import { Fragment, useMemo } from 'react'
import { parseMarkdownSection } from './markdownSection.js'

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

export default function MarkdownSection({ title, markdown }) {
  const parsed = useMemo(() => parseMarkdownSection(markdown), [markdown])

  return (
    <div>
      <h2>{parsed.title || title}</h2>
      {parsed.blocks.map((block, idx) => {
        if (block.type === 'heading') {
          return (
            <h3 key={idx}>
              <InlineNodes nodes={block.nodes} />
            </h3>
          )
        }
        if (block.type === 'list') {
          return (
            <ul key={idx}>
              {block.items.map((itemNodes, itemIdx) => (
                <li key={itemIdx}>
                  <InlineNodes nodes={itemNodes} />
                </li>
              ))}
            </ul>
          )
        }
        return (
          <p key={idx}>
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
  )
}
