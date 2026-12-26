const INLINE_TOKEN_PATTERN = /\[([^\]]+)\]\(([^)]+)\)|\*\*([^*]+)\*\*|\*([^*]+)\*/g
const COPYABLE_CONTACTS = Object.freeze({
  email: { kind: 'email', toastMessage: 'Email copied to clipboard', title: 'Click to copy email' },
  phone: { kind: 'phone', toastMessage: 'Phone number copied to clipboard', title: 'Click to copy phone number' },
})

export function parseInlineNodes(text) {
  if (!text) return []
  const nodes = []
  let cursor = 0
  for (const m of text.matchAll(INLINE_TOKEN_PATTERN)) {
    if (m.index > cursor) nodes.push({ type: 'text', value: text.slice(cursor, m.index) })
    if (m[1] !== undefined && m[2] !== undefined) nodes.push({ type: 'link', label: m[1], href: m[2] })
    else if (m[3] !== undefined) nodes.push({ type: 'strong', value: m[3] })
    else if (m[4] !== undefined) nodes.push({ type: 'em', value: m[4] })
    cursor = m.index + m[0].length
  }
  if (cursor < text.length) nodes.push({ type: 'text', value: text.slice(cursor) })
  return nodes
}

export function parseMarkdownSection(markdownBlock) {
  const trimmed = (markdownBlock ?? '').trim()
  if (!trimmed) return { title: '', blocks: [] }
  const [firstLine, ...rest] = trimmed.split('\n')
  const title = firstLine.replace(/^#+\s*/, '').trim()
  const body = rest.join('\n').trim()
  if (!body) return { title, blocks: [] }

  const blocks = body.split(/\n{2,}/).map((c) => c.trim()).filter(Boolean).map((chunk) => {
    const lines = chunk.split('\n').map((l) => l.trim()).filter(Boolean)
    if (lines.length === 1 && lines[0].startsWith('### ')) {
      return { type: 'heading', level: 3, nodes: parseInlineNodes(lines[0].slice(4).trim()) }
    }
    if (lines.every((l) => l.startsWith('- '))) {
      return { type: 'list', items: lines.map((l) => parseInlineNodes(l.slice(2).trim())) }
    }
    return { type: 'paragraph', lines: lines.map((l) => parseInlineNodes(l.replace(/\\$/, '').trim())) }
  })
  return { title, blocks }
}

const nodesToPlainText = (nodes) => nodes.map((n) => (n.type === 'link' ? n.label : n.value)).join('')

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
        shortName: shortName.trim(), subtitle: subtitle.trim(), fullTitle,
        links: [], bullets: [], technologies: null,
      }
      projects.push(current)
    } else if (current && block.type === 'list') {
      current.bullets.push(...block.items)
    } else if (current && block.type === 'paragraph' && block.lines.length === 1) {
      const nodes = block.lines[0]
      const links = nodes.filter((n) => n.type === 'link')
      const other = nodes.filter((n) => n.type === 'text').map((n) => n.value.replace(/[|\s]/g, '')).join('')
      if (links.length > 0 && !other) current.links.push(...links)
      else if (nodes.length >= 2 && nodes[0].type === 'em' && /^technologies:?$/i.test(nodes[0].value.trim())) {
        current.technologies = { label: nodes[0].value.trim(), value: nodesToPlainText(nodes.slice(1)).trim() }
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
        rows.push({ label: first.value.trim(), nodes: itemNodes.slice(1) })
      } else if (first?.type === 'text' && /^[^:]+:\s*/.test(first.value)) {
        const m = first.value.match(/^([^:]+:)\s*(.*)$/)
        rows.push({ label: m[1], nodes: [...(m[2] ? [{ type: 'text', value: m[2] }] : []), ...itemNodes.slice(1)] })
      } else {
        rows.push({ label: '', nodes: itemNodes })
      }
    }
  }
  return { title, rows }
}

export function extractCopyableContact(row) {
  const config = COPYABLE_CONTACTS[(row?.label ?? '').replace(/:$/, '').trim().toLowerCase()]
  if (!config) return null
  const nodes = row?.nodes ?? []
  const link = nodes.find((n) => n.type === 'link')
  const displayText = (link ? link.label : nodesToPlainText(nodes)).trim()
  const copyText = (link && /^mailto:/i.test(link.href) ? link.href.replace(/^mailto:/i, '') : displayText).trim()
  return copyText ? { ...config, displayText: displayText || copyText, copyText, href: link?.href ?? null } : null
}

export async function copyTextToClipboard(text) {
  if (!text) return false
  if (typeof navigator !== 'undefined' && typeof navigator.clipboard?.writeText === 'function') {
    try { await navigator.clipboard.writeText(text); return true } catch { /* fallback */ }
  }
  if (typeof document === 'undefined' || !document.body || typeof document.execCommand !== 'function') return false
  const ta = document.createElement('textarea')
  ta.value = text
  ta.setAttribute('readonly', '')
  Object.assign(ta.style, { position: 'fixed', top: '-9999px', left: '-9999px', opacity: '0' })
  document.body.appendChild(ta)
  ta.select()
  let ok = false
  try { ok = document.execCommand('copy') } catch { ok = false }
  document.body.removeChild(ta)
  return ok
}
