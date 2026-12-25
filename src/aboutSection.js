const INLINE_BOLD_PATTERN = /\*\*([^*]+)\*\*/g
const DSA_HIGHLIGHT_PATTERN = /(\d+\+)\s+DSA\s+problems/i
const CODEFORCES_HIGHLIGHT_PATTERN = /(\d{3,4})\s+peak\s+Codeforces\s+rating/i

export function parseInlineSegments(text) {
  if (!text) return []
  const segments = []
  let cursor = 0

  for (const match of text.matchAll(INLINE_BOLD_PATTERN)) {
    const start = match.index ?? 0
    if (start > cursor) {
      segments.push({ text: text.slice(cursor, start), bold: false })
    }
    segments.push({ text: match[1], bold: true })
    cursor = start + match[0].length
  }

  if (cursor < text.length) {
    segments.push({ text: text.slice(cursor), bold: false })
  }
  return segments
}

function parseSubsectionBody(bodyText) {
  const blocks = bodyText
    .trim()
    .split(/\n{2,}/)
    .map((chunk) => chunk.trim())
    .filter(Boolean)

  const items = []
  for (const block of blocks) {
    const rawLines = block.split('\n').map((line) => line.trim()).filter(Boolean)
    const isBulletList = rawLines.every((line) => line.startsWith('- '))

    if (isBulletList) {
      for (const line of rawLines) {
        items.push({
          type: 'bullet',
          lines: [parseInlineSegments(line.slice(2).trim())],
        })
      }
      continue
    }

    const lines = rawLines.map((line) => parseInlineSegments(line.replace(/\\$/, '').trim()))
    items.push({ type: 'paragraph', lines })
  }

  return items
}

function extractHighlights(summaryText) {
  const highlights = []
  const dsaMatch = summaryText.match(DSA_HIGHLIGHT_PATTERN)
  if (dsaMatch) {
    highlights.push({ value: dsaMatch[1], label: 'DSA Problems Solved' })
  }
  const cfMatch = summaryText.match(CODEFORCES_HIGHLIGHT_PATTERN)
  if (cfMatch) {
    highlights.push({ value: cfMatch[1], label: 'Peak Codeforces Rating' })
  }
  return highlights
}

export function parseAboutSection(markdownBlock) {
  const trimmed = (markdownBlock ?? '').trim()
  if (!trimmed) {
    return { title: '', summary: [], highlights: [], subsections: [] }
  }

  const [firstLine, ...restLines] = trimmed.split('\n')
  const title = firstLine.replace(/^#+\s*/, '').trim()
  const body = restLines.join('\n').trim()
  const parts = body.split(/^###\s+/m)
  const leadRaw = (parts[0] ?? '').trim()

  const summary = leadRaw
    ? leadRaw
        .split(/\n{2,}/)
        .map((p) => p.replace(/\s*\n\s*/g, ' ').trim())
        .filter(Boolean)
    : []

  const subsections = parts.slice(1).map((subBlock) => {
    const newlineIdx = subBlock.indexOf('\n')
    const heading = (newlineIdx === -1 ? subBlock : subBlock.slice(0, newlineIdx)).trim()
    const subBody = newlineIdx === -1 ? '' : subBlock.slice(newlineIdx + 1)
    return {
      heading,
      items: parseSubsectionBody(subBody),
    }
  })

  return {
    title,
    summary,
    highlights: extractHighlights(summary.join(' ')),
    subsections,
  }
}
