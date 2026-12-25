export const SKILLS_IMAGE_WIDTH = 2000
export const SKILLS_IMAGE_HEIGHT = 1125
export const CALLOUT_STAGGER_MS = 65

const DEFAULT_EDGE_PAD_RATIO = 0.028
const MIN_EDGE_PAD_PX = 18
const MAX_EDGE_PAD_PX = 44
const MAX_LABEL_WIDTH_PX = 360
const MIN_LABEL_WIDTH_PX = 168
const MIN_LEADER_SPAN_PX = 56
const LABEL_LINE_GAP_PX = 10
const MIN_HORIZONTAL_LEG_PX = 24
const MIN_ANGLED_DX_PX = 14
const DIAGRAM_MIN_WIDTH_PX = 820
const DIAGRAM_MIN_HEIGHT_PX = 540
const TOP_SAFE_MIN_PX = 128
const TOP_SAFE_RATIO = 0.185
const BOTTOM_SAFE_MARGIN_PX = 54

// Pixel-verified anchors on src/assets/skills.jpg (2000x1125):
// Left 3 sit cleanly above the diagonal port exhaust plumes (port fore-wing, delta wing, port engine nozzle);
// Right 4 fill the wide-open starboard corridor (nosecone, sunlit hull, starboard aft wing, starboard engine nozzle).
export const SKILLS_ANCHOR_SLOTS = Object.freeze([
  Object.freeze({
    id: 'programming-languages',
    match: /programming|language/i,
    side: 'left',
    u: 0.51,
    v: 0.355,
    slotRatio: 0.06,
    revealOrder: 1,
  }),
  Object.freeze({
    id: 'cs-fundamentals',
    match: /fundamental|cs\b/i,
    side: 'left',
    u: 0.402,
    v: 0.452,
    slotRatio: 0.46,
    revealOrder: 3,
  }),
  Object.freeze({
    id: 'backend-apis',
    match: /backend|api/i,
    side: 'left',
    u: 0.365,
    v: 0.644,
    slotRatio: 0.75,
    revealOrder: 5,
  }),
  Object.freeze({
    id: 'frontend',
    match: /frontend|ui/i,
    side: 'right',
    u: 0.618,
    v: 0.255,
    slotRatio: 0.02,
    revealOrder: 0,
  }),
  Object.freeze({
    id: 'cloud-aws',
    match: /cloud|aws|infra/i,
    side: 'right',
    u: 0.605,
    v: 0.475,
    slotRatio: 0.35,
    revealOrder: 2,
  }),
  Object.freeze({
    id: 'databases',
    match: /database|data/i,
    side: 'right',
    u: 0.592,
    v: 0.618,
    slotRatio: 0.67,
    revealOrder: 4,
  }),
  Object.freeze({
    id: 'tools-platforms',
    match: /tool|platform/i,
    side: 'right',
    u: 0.506,
    v: 0.773,
    slotRatio: 0.96,
    revealOrder: 6,
  }),
])

const clamp = (value, min, max) => Math.max(min, Math.min(max, value))

export function stripTrailingColon(label) {
  return (label ?? '').trim().replace(/:$/, '')
}

export function projectCoverPoint(
  u,
  v,
  viewW,
  viewH,
  imgW = SKILLS_IMAGE_WIDTH,
  imgH = SKILLS_IMAGE_HEIGHT,
) {
  const scale = Math.max(viewW / imgW, viewH / imgH)
  const renderedW = imgW * scale
  const renderedH = imgH * scale
  const offsetX = (viewW - renderedW) / 2
  const offsetY = (viewH - renderedH) / 2
  return {
    x: offsetX + u * renderedW,
    y: offsetY + v * renderedH,
  }
}

function assignRowsToSlots(rows) {
  const usedIndices = new Set()
  const matched = rows.map((row) => {
    const cleanLabel = stripTrailingColon(row.label)
    const slotIdx = SKILLS_ANCHOR_SLOTS.findIndex(
      (slot, idx) => !usedIndices.has(idx) && slot.match.test(cleanLabel),
    )
    if (slotIdx !== -1) usedIndices.add(slotIdx)
    return { row, cleanLabel, slotIdx }
  })

  return matched.map((entry, idx) => {
    let slotIdx = entry.slotIdx
    if (slotIdx === -1) {
      slotIdx = SKILLS_ANCHOR_SLOTS.findIndex((_, i) => !usedIndices.has(i))
      if (slotIdx !== -1) usedIndices.add(slotIdx)
    }
    const slot = slotIdx !== -1
      ? SKILLS_ANCHOR_SLOTS[slotIdx]
      : SKILLS_ANCHOR_SLOTS[idx % SKILLS_ANCHOR_SLOTS.length]
    return {
      key: `${slot.id}-${idx}`,
      label: entry.cleanLabel,
      nodes: entry.row.nodes,
      slot,
    }
  })
}

function buildBentPolyline(anchor, labelEndX, labelY, side) {
  const gap = Math.abs(anchor.x - labelEndX)
  const dy = Math.abs(labelY - anchor.y)
  const maxDiagDx = Math.max(MIN_ANGLED_DX_PX, gap - MIN_HORIZONTAL_LEG_PX)
  const diagDx = clamp(dy * 0.85, MIN_ANGLED_DX_PX, maxDiagDx)
  const elbowX = side === 'left' ? anchor.x - diagDx : anchor.x + diagDx

  return [
    { x: Number(anchor.x.toFixed(1)), y: Number(anchor.y.toFixed(1)) },
    { x: Number(elbowX.toFixed(1)), y: Number(labelY.toFixed(1)) },
    { x: Number(labelEndX.toFixed(1)), y: Number(labelY.toFixed(1)) },
  ]
}

export function buildSkillsDiagramLayout(rows, viewW, viewH) {
  const safeRows = Array.isArray(rows) ? rows : []
  if (safeRows.length === 0) {
    return { mode: 'compact', viewW, viewH, labelWidth: 0, callouts: [] }
  }

  const assigned = assignRowsToSlots(safeRows)
  const projected = assigned.map((item) => ({
    ...item,
    anchor: projectCoverPoint(item.slot.u, item.slot.v, viewW, viewH),
  }))

  const leftItems = projected.filter((item) => item.slot.side === 'left').sort((a, b) => a.anchor.y - b.anchor.y)
  const rightItems = projected.filter((item) => item.slot.side === 'right').sort((a, b) => a.anchor.y - b.anchor.y)

  const edgePad = clamp(viewW * DEFAULT_EDGE_PAD_RATIO, MIN_EDGE_PAD_PX, MAX_EDGE_PAD_PX)
  const minLeftAnchorX = leftItems.length
    ? Math.min(...leftItems.map((i) => i.anchor.x))
    : viewW * 0.4
  const maxRightAnchorX = rightItems.length
    ? Math.max(...rightItems.map((i) => i.anchor.x))
    : viewW * 0.6

  const availableLeft = minLeftAnchorX - edgePad - MIN_LEADER_SPAN_PX
  const availableRight = viewW - edgePad - maxRightAnchorX - MIN_LEADER_SPAN_PX
  const labelWidth = Math.floor(Math.min(MAX_LABEL_WIDTH_PX, availableLeft, availableRight))

  const canRenderDiagram =
    viewW >= DIAGRAM_MIN_WIDTH_PX &&
    viewH >= DIAGRAM_MIN_HEIGHT_PX &&
    labelWidth >= MIN_LABEL_WIDTH_PX

  if (!canRenderDiagram) {
    return {
      mode: 'compact',
      viewW,
      viewH,
      labelWidth: 0,
      callouts: assigned.map((item, idx) => ({
        key: item.key,
        label: item.label,
        nodes: item.nodes,
        side: item.slot.side,
        revealIndex: idx,
        anchor: null,
        labelX: 0,
        labelY: 0,
        points: [],
      })),
    }
  }

  const topSafe = Math.max(TOP_SAFE_MIN_PX, viewH * TOP_SAFE_RATIO)
  const bottomSafe = viewH - BOTTOM_SAFE_MARGIN_PX
  const bandHeight = Math.max(120, bottomSafe - topSafe)

  const leftBoxX = edgePad
  const leftLineEndX = leftBoxX + labelWidth + LABEL_LINE_GAP_PX
  const rightBoxX = viewW - edgePad - labelWidth
  const rightLineEndX = rightBoxX - LABEL_LINE_GAP_PX

  const layoutSide = (items, side, boxX, lineEndX) =>
    items.map((item, idx) => {
      const evenRatio = items.length > 1 ? idx / (items.length - 1) : 0.5
      const slotRatio = item.slot.slotRatio ?? evenRatio
      const labelY = topSafe + slotRatio * bandHeight
      return {
        key: item.key,
        label: item.label,
        nodes: item.nodes,
        side,
        revealIndex: item.slot.revealOrder ?? idx,
        anchor: item.anchor,
        labelX: Number(boxX.toFixed(1)),
        labelY: Number(labelY.toFixed(1)),
        points: buildBentPolyline(item.anchor, lineEndX, labelY, side),
      }
    })

  return {
    mode: 'diagram',
    viewW,
    viewH,
    labelWidth,
    callouts: [
      ...layoutSide(leftItems, 'left', leftBoxX, leftLineEndX),
      ...layoutSide(rightItems, 'right', rightBoxX, rightLineEndX),
    ],
  }
}
