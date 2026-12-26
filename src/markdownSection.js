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

function nodesToPlainText(nodes) {
  return nodes.map((n) => (n.type === 'link' ? n.label : n.value)).join('')
}

function extractLinksOnly(nodes) {
  const links = nodes.filter((n) => n.type === 'link')
  const nonSeparatorText = nodes
    .filter((n) => n.type === 'text')
    .map((n) => n.value.replace(/[|\s]/g, ''))
    .join('')
  return links.length > 0 && nonSeparatorText.length === 0 ? links : null
}

function extractTechnologiesLine(nodes) {
  if (nodes.length < 2 || nodes[0].type !== 'em') return null
  const label = nodes[0].value.trim()
  if (!/^technologies:?$/i.test(label)) return null
  return {
    label,
    value: nodesToPlainText(nodes.slice(1)).trim(),
  }
}

export function parseProjectsSection(markdownBlock) {
  const { title, blocks } = parseMarkdownSection(markdownBlock)
  const projects = []
  let current = null

  for (const block of blocks) {
    if (block.type === 'heading') {
      const fullTitle = nodesToPlainText(block.nodes).trim()
      const [shortName, subtitle = ''] = fullTitle.split(/\s+—\s+/)
      current = {
        id: shortName.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
        shortName: shortName.trim(),
        subtitle: subtitle.trim(),
        fullTitle,
        links: [],
        bullets: [],
        technologies: null,
      }
      projects.push(current)
      continue
    }

    if (!current) continue

    if (block.type === 'list') {
      current.bullets.push(...block.items)
      continue
    }

    if (block.type === 'paragraph' && block.lines.length === 1) {
      const lineNodes = block.lines[0]
      const links = extractLinksOnly(lineNodes)
      if (links) {
        current.links.push(...links)
        continue
      }
      const tech = extractTechnologiesLine(lineNodes)
      if (tech) {
        current.technologies = tech
      }
    }
  }

  return { title, projects }
}

export function parseKeyValueList(markdownBlock) {
  const { title, blocks } = parseMarkdownSection(markdownBlock)
  const rows = []

  for (const block of blocks) {
    if (block.type !== 'list') continue
    for (const itemNodes of block.items) {
      const first = itemNodes[0]
      if (first?.type === 'strong' && first.value.trim().endsWith(':')) {
        rows.push({
          label: first.value.trim(),
          nodes: itemNodes.slice(1),
        })
      } else if (first?.type === 'text' && /^[^:]+:\s*/.test(first.value)) {
        const match = first.value.match(/^([^:]+:)\s*(.*)$/)
        const restNodes = []
        if (match[2]) restNodes.push({ type: 'text', value: match[2] })
        restNodes.push(...itemNodes.slice(1))
        rows.push({ label: match[1], nodes: restNodes })
      } else {
        rows.push({ label: '', nodes: itemNodes })
      }
    }
  }

  return { title, rows }
}

const COPYABLE_CONTACT_CONFIG = Object.freeze({
  email: { kind: 'email', toastMessage: 'Email copied to clipboard', title: 'Click to copy email' },
  phone: { kind: 'phone', toastMessage: 'Phone number copied to clipboard', title: 'Click to copy phone number' },
})

export function extractCopyableContact(row) {
  const key = (row?.label ?? '').replace(/:$/, '').trim().toLowerCase()
  const config = COPYABLE_CONTACT_CONFIG[key]
  if (!config) return null

  const nodes = row?.nodes ?? []
  const linkNode = nodes.find((n) => n.type === 'link')
  const displayText = (linkNode ? linkNode.label : nodesToPlainText(nodes)).trim()
  const copyText = (
    linkNode && /^mailto:/i.test(linkNode.href)
      ? linkNode.href.replace(/^mailto:/i, '')
      : displayText
  ).trim()

  if (!copyText) return null
  return {
    ...config,
    displayText: displayText || copyText,
    copyText,
    href: linkNode?.href ?? null,
  }
}

export async function copyTextToClipboard(text) {
  if (!text) return false
  if (typeof navigator !== 'undefined' && typeof navigator.clipboard?.writeText === 'function') {
    try {
      await navigator.clipboard.writeText(text)
      return true
    } catch {
      // Fall through to legacy textarea copy fallback when Clipboard API is restricted
    }
  }
  if (typeof document === 'undefined' || !document.body || typeof document.execCommand !== 'function') {
    return false
  }
  const textarea = document.createElement('textarea')
  textarea.value = text
  textarea.setAttribute('readonly', '')
  Object.assign(textarea.style, {
    position: 'fixed',
    top: '-9999px',
    left: '-9999px',
    opacity: '0',
  })
  document.body.appendChild(textarea)
  textarea.select()
  let copied = false
  try {
    copied = document.execCommand('copy')
  } catch {
    copied = false
  }
  document.body.removeChild(textarea)
  return copied
}
