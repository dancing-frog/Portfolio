const ARENA_EDGE_PAD_PX = 18
const ARENA_TOP_SAFE_MIN_PX = 136
const ARENA_TOP_SAFE_RATIO = 0.175
const METEOR_MIN_RADIUS_PX = 52
const METEOR_MAX_RADIUS_PX = 90
const METEOR_RADIUS_RATIO = 0.104
const CARD_EDGE_PAD_PX = 16
const OBSTACLE_MARGIN_PX = 10
const MAX_PHYSICS_DT = 0.04
const PHYSICS_SUBSTEPS = 4
const OVERLAP_EPS = 0.05

// Distinct non-axis launch angles & speeds so all 4 meteors weave organically across the starfield
const INITIAL_LAUNCH_PRESETS = Object.freeze([
  Object.freeze({ fx: 0.24, fy: 0.28, angleDeg: 34, speed: 112 }),
  Object.freeze({ fx: 0.76, fy: 0.26, angleDeg: 142, speed: 124 }),
  Object.freeze({ fx: 0.28, fy: 0.74, angleDeg: -38, speed: 104 }),
  Object.freeze({ fx: 0.74, fy: 0.72, angleDeg: -146, speed: 118 }),
])

const clamp = (value, min, max) => Math.max(min, Math.min(max, value))

export function computeArenaBounds(viewW, viewH) {
  const safeW = Math.max(320, viewW || 1440)
  const safeH = Math.max(320, viewH || 900)
  const top = Math.min(safeH * 0.28, Math.max(ARENA_TOP_SAFE_MIN_PX, safeH * ARENA_TOP_SAFE_RATIO))
  return {
    left: ARENA_EDGE_PAD_PX,
    right: safeW - ARENA_EDGE_PAD_PX,
    top,
    bottom: safeH - ARENA_EDGE_PAD_PX,
  }
}

export function computeMeteorRadius(viewW, viewH) {
  const minDim = Math.min(Math.max(320, viewW || 1440), Math.max(320, viewH || 900))
  return clamp(Math.round(minDim * METEOR_RADIUS_RATIO), METEOR_MIN_RADIUS_PX, METEOR_MAX_RADIUS_PX)
}

export function computeDetailCardRect(meteorX, meteorY, cardW, cardH, viewW, viewH) {
  const bounds = computeArenaBounds(viewW, viewH)
  const maxW = Math.max(240, viewW - CARD_EDGE_PAD_PX * 2)
  const maxH = Math.max(200, viewH - bounds.top - CARD_EDGE_PAD_PX)
  const width = Math.min(cardW, maxW)
  const height = Math.min(cardH, maxH)

  const minLeft = CARD_EDGE_PAD_PX
  const maxLeft = Math.max(minLeft, viewW - CARD_EDGE_PAD_PX - width)
  const minTop = Math.max(CARD_EDGE_PAD_PX, bounds.top - 12)
  const maxTop = Math.max(minTop, viewH - CARD_EDGE_PAD_PX - height)

  const left = clamp(meteorX - width / 2, minLeft, maxLeft)
  const top = clamp(meteorY - height / 2, minTop, maxTop)

  return {
    left: Number(left.toFixed(1)),
    top: Number(top.toFixed(1)),
    width: Number(width.toFixed(1)),
    height: Number(height.toFixed(1)),
    right: Number((left + width).toFixed(1)),
    bottom: Number((top + height).toFixed(1)),
  }
}

function clampMeteorToBounds(m, bounds) {
  if (m.x - m.r < bounds.left) {
    m.x = bounds.left + m.r
    m.vx = Math.abs(m.vx)
  } else if (m.x + m.r > bounds.right) {
    m.x = bounds.right - m.r
    m.vx = -Math.abs(m.vx)
  }

  if (m.y - m.r < bounds.top) {
    m.y = bounds.top + m.r
    m.vy = Math.abs(m.vy)
  } else if (m.y + m.r > bounds.bottom) {
    m.y = bounds.bottom - m.r
    m.vy = -Math.abs(m.vy)
  }
}

function resolveCircleVsObstacle(m, rect, bounds) {
  const ox0 = rect.left - OBSTACLE_MARGIN_PX
  const oy0 = rect.top - OBSTACLE_MARGIN_PX
  const ox1 = rect.right + OBSTACLE_MARGIN_PX
  const oy1 = rect.bottom + OBSTACLE_MARGIN_PX

  const cx = clamp(m.x, ox0, ox1)
  const cy = clamp(m.y, oy0, oy1)
  const dx = m.x - cx
  const dy = m.y - cy
  const distSq = dx * dx + dy * dy
  if (distSq >= m.r * m.r) return

  let nx = 0
  let ny = 0
  let push = 0

  if (distSq > 1e-6) {
    const dist = Math.sqrt(distSq)
    nx = dx / dist
    ny = dy / dist
    push = m.r - dist + OVERLAP_EPS
  } else {
    // Meteor center is inside the newly opened card: pick shortest axis with room inside arena walls
    const candidates = [
      { nx: -1, ny: 0, push: Math.abs(m.x - ox0) + m.r + OVERLAP_EPS, fits: !bounds || ox0 - bounds.left >= m.r * 2 },
      { nx: 1, ny: 0, push: Math.abs(ox1 - m.x) + m.r + OVERLAP_EPS, fits: !bounds || bounds.right - ox1 >= m.r * 2 },
      { nx: 0, ny: -1, push: Math.abs(m.y - oy0) + m.r + OVERLAP_EPS, fits: !bounds || oy0 - bounds.top >= m.r * 2 },
      { nx: 0, ny: 1, push: Math.abs(oy1 - m.y) + m.r + OVERLAP_EPS, fits: !bounds || bounds.bottom - oy1 >= m.r * 2 },
    ]
    const viable = candidates.filter((c) => c.fits)
    const pool = viable.length ? viable : candidates
    pool.sort((a, b) => a.push - b.push)
    nx = pool[0].nx
    ny = pool[0].ny
    push = pool[0].push
  }

  m.x += nx * push
  m.y += ny * push

  const vn = m.vx * nx + m.vy * ny
  if (vn < 0) {
    m.vx -= 2 * vn * nx
    m.vy -= 2 * vn * ny
  }
}

function resolveMeteorPair(a, b, aPaused, bPaused) {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const minDist = a.r + b.r
  const distSq = dx * dx + dy * dy
  if (distSq >= minDist * minDist) return

  const dist = Math.sqrt(distSq)
  const nx = dist > 1e-6 ? dx / dist : 1
  const ny = dist > 1e-6 ? dy / dist : 0
  const overlap = minDist - dist + OVERLAP_EPS

  if (aPaused && !bPaused) {
    b.x += nx * overlap
    b.y += ny * overlap
    const vn = b.vx * nx + b.vy * ny
    if (vn < 0) {
      b.vx -= 2 * vn * nx
      b.vy -= 2 * vn * ny
    }
    return
  }

  if (bPaused && !aPaused) {
    a.x -= nx * overlap
    a.y -= ny * overlap
    const vn = a.vx * nx + a.vy * ny
    if (vn > 0) {
      a.vx -= 2 * vn * nx
      a.vy -= 2 * vn * ny
    }
    return
  }

  if (aPaused && bPaused) return

  const half = overlap * 0.5
  a.x -= nx * half
  a.y -= ny * half
  b.x += nx * half
  b.y += ny * half

  // Equal-mass 1D elastic velocity exchange along collision normal (e = 1.0)
  const rvn = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny
  if (rvn < 0) {
    a.vx += rvn * nx
    a.vy += rvn * ny
    b.vx -= rvn * nx
    b.vy -= rvn * ny
  }
}

function separateAllMeteors(meteors, bounds, pausedIndex = -1, obstacleRect = null) {
  for (let iter = 0; iter < 6; iter += 1) {
    for (let i = 0; i < meteors.length; i += 1) {
      if (i === pausedIndex) continue
      if (obstacleRect) resolveCircleVsObstacle(meteors[i], obstacleRect, bounds)
      clampMeteorToBounds(meteors[i], bounds)
    }
    for (let i = 0; i < meteors.length; i += 1) {
      for (let j = i + 1; j < meteors.length; j += 1) {
        resolveMeteorPair(meteors[i], meteors[j], i === pausedIndex, j === pausedIndex)
      }
    }
  }
}

export function createInitialMeteors(count, viewW, viewH) {
  const bounds = computeArenaBounds(viewW, viewH)
  const r = computeMeteorRadius(viewW, viewH)
  const spanX = Math.max(1, bounds.right - bounds.left - r * 2)
  const spanY = Math.max(1, bounds.bottom - bounds.top - r * 2)

  const meteors = Array.from({ length: count }, (_, idx) => {
    const preset = INITIAL_LAUNCH_PRESETS[idx % INITIAL_LAUNCH_PRESETS.length]
    const rad = (preset.angleDeg * Math.PI) / 180
    return {
      x: bounds.left + r + preset.fx * spanX,
      y: bounds.top + r + preset.fy * spanY,
      vx: Math.cos(rad) * preset.speed,
      vy: Math.sin(rad) * preset.speed,
      r,
    }
  })

  separateAllMeteors(meteors, bounds)
  return meteors
}

export function repositionMeteorsOnResize(meteors, viewW, viewH, pausedIndex = -1, obstacleRect = null) {
  const bounds = computeArenaBounds(viewW, viewH)
  const r = computeMeteorRadius(viewW, viewH)
  for (const m of meteors) {
    m.r = r
    clampMeteorToBounds(m, bounds)
  }
  separateAllMeteors(meteors, bounds, pausedIndex, obstacleRect)
  return bounds
}

export function stepMeteors(meteors, dt, bounds, { pausedIndex = -1, obstacleRect = null } = {}) {
  const safeDt = clamp(dt, 0, MAX_PHYSICS_DT)
  if (safeDt <= 0 || !meteors.length) return

  // Measure pre-step kinetic energy of moving meteors so floating drift never bleeds momentum
  let initialEnergy = 0
  for (let i = 0; i < meteors.length; i += 1) {
    if (i === pausedIndex) continue
    const m = meteors[i]
    initialEnergy += m.vx * m.vx + m.vy * m.vy
  }

  const subDt = safeDt / PHYSICS_SUBSTEPS
  for (let step = 0; step < PHYSICS_SUBSTEPS; step += 1) {
    for (let i = 0; i < meteors.length; i += 1) {
      if (i === pausedIndex) continue
      const m = meteors[i]
      m.x += m.vx * subDt
      m.y += m.vy * subDt
      clampMeteorToBounds(m, bounds)
      if (obstacleRect) {
        resolveCircleVsObstacle(m, obstacleRect, bounds)
        clampMeteorToBounds(m, bounds)
      }
    }

    for (let i = 0; i < meteors.length; i += 1) {
      for (let j = i + 1; j < meteors.length; j += 1) {
        resolveMeteorPair(meteors[i], meteors[j], i === pausedIndex, j === pausedIndex)
      }
    }

    for (let i = 0; i < meteors.length; i += 1) {
      if (i === pausedIndex) continue
      if (obstacleRect) resolveCircleVsObstacle(meteors[i], obstacleRect, bounds)
      clampMeteorToBounds(meteors[i], bounds)
    }
  }

  // Exact energy conservation renormalization (eliminates cumulative float drift across hours)
  if (initialEnergy > 1e-6) {
    let finalEnergy = 0
    for (let i = 0; i < meteors.length; i += 1) {
      if (i === pausedIndex) continue
      const m = meteors[i]
      finalEnergy += m.vx * m.vx + m.vy * m.vy
    }
    if (finalEnergy > 1e-6 && Math.abs(finalEnergy - initialEnergy) > 1e-9) {
      const scale = Math.sqrt(initialEnergy / finalEnergy)
      for (let i = 0; i < meteors.length; i += 1) {
        if (i === pausedIndex) continue
        meteors[i].vx *= scale
        meteors[i].vy *= scale
      }
    }
  }
}
