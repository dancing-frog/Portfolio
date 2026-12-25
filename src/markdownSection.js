const INLINE_TOKEN_PATTERN = /\[([^\]]+)\]\(([^)]+)\)|\*\*([^*]+)\*\*|\*([^*]+)\*/g

export function parseInlineNodes(text) {
  if (!text) return []
  const nodes = []
  let cursor = 0

  for (const match of text.matchAll(INLINE_TOKEN_PATTERN)) {
    const start = match.index ?? 0
    if (start > cursor) {
      nodes.push({ type: 'text', value: text.slice(cursor, start) })
    }

    if (match[1] !== undefined && match[2] !== undefined) {
      nodes.push({ type: 'link', label: match[1], href: match[2] })
    } else if (match[3] !== undefined) {
      nodes.push({ type: 'strong', value: match[3] })
    } else if (match[4] !== undefined) {
      nodes.push({ type: 'em', value: match[4] })
    }

    cursor = start + match[0].length
  }

  if (cursor < text.length) {
    nodes.push({ type: 'text', value: text.slice(cursor) })
  }
  return nodes
}

export function parseMarkdownSection(markdownBlock) {
  const trimmed = (markdownBlock ?? '').trim()
  if (!trimmed) return { title: '', blocks: [] }

  const [firstLine, ...restLines] = trimmed.split('\n')
  const title = firstLine.replace(/^#+\s*/, '').trim()
  const body = restLines.join('\n').trim()
  if (!body) return { title, blocks: [] }

  const rawChunks = body.split(/\n{2,}/).map((c) => c.trim()).filter(Boolean)
  const blocks = []

  for (const chunk of rawChunks) {
    const lines = chunk.split('\n').map((l) => l.trim()).filter(Boolean)
    if (lines.length === 1 && lines[0].startsWith('### ')) {
      blocks.push({ type: 'heading', level: 3, nodes: parseInlineNodes(lines[0].slice(4).trim()) })
      continue
    }

    if (lines.every((l) => l.startsWith('- '))) {
      blocks.push({
        type: 'list',
        items: lines.map((l) => parseInlineNodes(l.slice(2).trim())),
      })
      continue
    }

    blocks.push({
      type: 'paragraph',
      lines: lines.map((l) => parseInlineNodes(l.replace(/\\$/, '').trim())),
    })
  }

  return { title, blocks }
}
