const INLINE_BOLD_PATTERN = /\*\*([^*]+)\*\*/g

export function parseInlineSegments(text) {
  if (!text) return []
  const segments = []
  let cursor = 0
  for (const m of text.matchAll(INLINE_BOLD_PATTERN)) {
    if (m.index > cursor) segments.push({ text: text.slice(cursor, m.index), bold: false })
    segments.push({ text: m[1], bold: true })
    cursor = m.index + m[0].length
  }
  if (cursor < text.length) segments.push({ text: text.slice(cursor), bold: false })
  return segments
}

function parseSubsectionBody(bodyText) {
  const items = []
  for (const block of bodyText.trim().split(/\n{2,}/).map((c) => c.trim()).filter(Boolean)) {
    const lines = block.split('\n').map((l) => l.trim()).filter(Boolean)
    if (lines.every((l) => l.startsWith('- '))) {
      for (const l of lines) items.push({ type: 'bullet', lines: [parseInlineSegments(l.slice(2).trim())] })
    } else {
      items.push({ type: 'paragraph', lines: lines.map((l) => parseInlineSegments(l.replace(/\\$/, '').trim())) })
    }
  }
  return items
}

export function parseAboutSection(markdownBlock) {
  const trimmed = (markdownBlock ?? '').trim()
  if (!trimmed) return { title: '', summary: [], highlights: [], subsections: [] }

  const [firstLine, ...rest] = trimmed.split('\n')
  const title = firstLine.replace(/^#+\s*/, '').trim()
  const parts = rest.join('\n').trim().split(/^###\s+/m)
  const lead = (parts[0] ?? '').trim()
  const summary = lead ? lead.split(/\n{2,}/).map((p) => p.replace(/\s*\n\s*/g, ' ').trim()).filter(Boolean) : []
  const joined = summary.join(' ')
  const highlights = []
  const dsa = joined.match(/(\d+\+)\s+DSA\s+problems/i)
  if (dsa) highlights.push({ value: dsa[1], label: 'DSA Problems Solved' })
  const cf = joined.match(/(\d{3,4})\s+peak\s+Codeforces\s+rating/i)
  if (cf) highlights.push({ value: cf[1], label: 'Peak Codeforces Rating' })

  const subsections = parts.slice(1).map((sub) => {
    const nl = sub.indexOf('\n')
    return {
      heading: (nl === -1 ? sub : sub.slice(0, nl)).trim(),
      items: parseSubsectionBody(nl === -1 ? '' : sub.slice(nl + 1)),
    }
  })
  return { title, summary, highlights, subsections }
}
