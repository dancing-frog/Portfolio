export const SKILLS_IMAGE_WIDTH = 2000
export const SKILLS_IMAGE_HEIGHT = 1125
export const CALLOUT_STAGGER_MS = 65

export const SKILLS_ANCHOR_SLOTS = Object.freeze([
  Object.freeze({ id: 'programming-languages', match: /programming|language/i, side: 'left', u: 0.51, v: 0.355, slotRatio: 0.06, revealOrder: 1 }),
  Object.freeze({ id: 'cs-fundamentals', match: /fundamental|cs\b/i, side: 'left', u: 0.402, v: 0.452, slotRatio: 0.46, revealOrder: 3 }),
  Object.freeze({ id: 'backend-apis', match: /backend|api/i, side: 'left', u: 0.365, v: 0.644, slotRatio: 0.75, revealOrder: 5 }),
  Object.freeze({ id: 'frontend', match: /frontend|ui/i, side: 'right', u: 0.618, v: 0.255, slotRatio: 0.02, revealOrder: 0 }),
  Object.freeze({ id: 'cloud-aws', match: /cloud|aws|infra/i, side: 'right', u: 0.605, v: 0.475, slotRatio: 0.35, revealOrder: 2 }),
  Object.freeze({ id: 'databases', match: /database|data/i, side: 'right', u: 0.592, v: 0.618, slotRatio: 0.67, revealOrder: 4 }),
  Object.freeze({ id: 'tools-platforms', match: /tool|platform/i, side: 'right', u: 0.506, v: 0.773, slotRatio: 0.96, revealOrder: 6 }),
])

const clamp = (v, min, max) => Math.max(min, Math.min(max, v))
export const stripTrailingColon = (label) => (label ?? '').trim().replace(/:$/, '')

export function projectCoverPoint(u, v, viewW, viewH, imgW = SKILLS_IMAGE_WIDTH, imgH = SKILLS_IMAGE_HEIGHT) {
  const scale = Math.max(viewW / imgW, viewH / imgH), rw = imgW * scale, rh = imgH * scale
  return { x: (viewW - rw) / 2 + u * rw, y: (viewH - rh) / 2 + v * rh }
}

function assignRowsToSlots(rows) {
  const used = new Set()
  const matched = rows.map((row) => {
    const cleanLabel = stripTrailingColon(row.label)
    const slotIdx = SKILLS_ANCHOR_SLOTS.findIndex((s, i) => !used.has(i) && s.match.test(cleanLabel))
    if (slotIdx !== -1) used.add(slotIdx)
    return { row, cleanLabel, slotIdx }
  })
  return matched.map((entry, idx) => {
    let si = entry.slotIdx
    if (si === -1) { si = SKILLS_ANCHOR_SLOTS.findIndex((_, i) => !used.has(i)); if (si !== -1) used.add(si) }
    const slot = si !== -1 ? SKILLS_ANCHOR_SLOTS[si] : SKILLS_ANCHOR_SLOTS[idx % SKILLS_ANCHOR_SLOTS.length]
    return { key: `${slot.id}-${idx}`, label: entry.cleanLabel, nodes: entry.row.nodes, slot }
  })
}

function buildBentPolyline(anchor, labelEndX, labelY, side) {
  const diagDx = clamp(Math.abs(labelY - anchor.y) * 0.85, 14, Math.max(14, Math.abs(anchor.x - labelEndX) - 24))
  const elbowX = side === 'left' ? anchor.x - diagDx : anchor.x + diagDx
  return [
    { x: Number(anchor.x.toFixed(1)), y: Number(anchor.y.toFixed(1)) },
    { x: Number(elbowX.toFixed(1)), y: Number(labelY.toFixed(1)) },
    { x: Number(labelEndX.toFixed(1)), y: Number(labelY.toFixed(1)) },
  ]
}

export function buildSkillsDiagramLayout(rows, viewW, viewH) {
  const safeRows = Array.isArray(rows) ? rows : []
  if (!safeRows.length) return { mode: 'compact', viewW, viewH, labelWidth: 0, callouts: [] }

  const assigned = assignRowsToSlots(safeRows)
  const projected = assigned.map((item) => ({ ...item, anchor: projectCoverPoint(item.slot.u, item.slot.v, viewW, viewH) }))
  const lefts = projected.filter((i) => i.slot.side === 'left').sort((a, b) => a.anchor.y - b.anchor.y)
  const rights = projected.filter((i) => i.slot.side === 'right').sort((a, b) => a.anchor.y - b.anchor.y)

  const edgePad = clamp(viewW * 0.028, 18, 44)
  const minLeftX = lefts.length ? Math.min(...lefts.map((i) => i.anchor.x)) : viewW * 0.4
  const maxRightX = rights.length ? Math.max(...rights.map((i) => i.anchor.x)) : viewW * 0.6
  const labelWidth = Math.floor(Math.min(360, minLeftX - edgePad - 56, viewW - edgePad - maxRightX - 56))

  if (viewW < 820 || viewH < 540 || labelWidth < 168) {
    return {
      mode: 'compact', viewW, viewH, labelWidth: 0,
      callouts: assigned.map((item, idx) => ({
        key: item.key, label: item.label, nodes: item.nodes, side: item.slot.side,
        revealIndex: idx, anchor: null, labelX: 0, labelY: 0, points: [],
      })),
    }
  }

  const topSafe = Math.max(128, viewH * 0.185), bandH = Math.max(120, viewH - 54 - topSafe)
  const layoutSide = (items, side, boxX, lineEndX) => items.map((item, idx) => {
    const labelY = topSafe + (item.slot.slotRatio ?? (items.length > 1 ? idx / (items.length - 1) : 0.5)) * bandH
    return {
      key: item.key, label: item.label, nodes: item.nodes, side,
      revealIndex: item.slot.revealOrder ?? idx, anchor: item.anchor,
      labelX: Number(boxX.toFixed(1)), labelY: Number(labelY.toFixed(1)),
      points: buildBentPolyline(item.anchor, lineEndX, labelY, side),
    }
  })

  return {
    mode: 'diagram', viewW, viewH, labelWidth,
    callouts: [
      ...layoutSide(lefts, 'left', edgePad, edgePad + labelWidth + 10),
      ...layoutSide(rights, 'right', viewW - edgePad - labelWidth, viewW - edgePad - labelWidth - 10),
    ],
  }
}
