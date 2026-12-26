const INITIAL_LAUNCH_PRESETS = Object.freeze([
  Object.freeze({ fx: 0.24, fy: 0.28, angleDeg: 34, speed: 112 }),
  Object.freeze({ fx: 0.76, fy: 0.26, angleDeg: 142, speed: 124 }),
  Object.freeze({ fx: 0.28, fy: 0.74, angleDeg: -38, speed: 104 }),
  Object.freeze({ fx: 0.74, fy: 0.72, angleDeg: -146, speed: 118 }),
])

const clamp = (v, min, max) => Math.max(min, Math.min(max, v))

export function computeArenaBounds(viewW, viewH) {
  const w = Math.max(320, viewW || 1440), h = Math.max(320, viewH || 900)
  return { left: 18, right: w - 18, top: Math.min(h * 0.28, Math.max(136, h * 0.175)), bottom: h - 18 }
}

export function computeMeteorRadius(viewW, viewH) {
  return clamp(Math.round(Math.min(Math.max(320, viewW || 1440), Math.max(320, viewH || 900)) * 0.104), 52, 90)
}

export function computeDetailCardRect(meteorX, meteorY, cardW, cardH, viewW, viewH) {
  const bounds = computeArenaBounds(viewW, viewH)
  const width = Math.min(cardW, Math.max(240, viewW - 32))
  const height = Math.min(cardH, Math.max(200, viewH - bounds.top - 16))
  const minTop = Math.max(16, bounds.top - 12)
  const left = clamp(meteorX - width / 2, 16, Math.max(16, viewW - 16 - width))
  const top = clamp(meteorY - height / 2, minTop, Math.max(minTop, viewH - 16 - height))
  const round = (n) => Number(n.toFixed(1))
  return { left: round(left), top: round(top), width: round(width), height: round(height), right: round(left + width), bottom: round(top + height) }
}

function clampMeteorToBounds(m, b) {
  if (m.x - m.r < b.left) { m.x = b.left + m.r; m.vx = Math.abs(m.vx) }
  else if (m.x + m.r > b.right) { m.x = b.right - m.r; m.vx = -Math.abs(m.vx) }
  if (m.y - m.r < b.top) { m.y = b.top + m.r; m.vy = Math.abs(m.vy) }
  else if (m.y + m.r > b.bottom) { m.y = b.bottom - m.r; m.vy = -Math.abs(m.vy) }
}

function resolveCircleVsObstacle(m, rect, bounds) {
  const ox0 = rect.left - 10, oy0 = rect.top - 10, ox1 = rect.right + 10, oy1 = rect.bottom + 10
  const dx = m.x - clamp(m.x, ox0, ox1), dy = m.y - clamp(m.y, oy0, oy1), distSq = dx * dx + dy * dy
  if (distSq >= m.r * m.r) return

  let nx = 0, ny = 0, push = 0
  if (distSq > 1e-6) {
    const dist = Math.sqrt(distSq)
    nx = dx / dist; ny = dy / dist; push = m.r - dist + 0.05
  } else {
    const cands = [
      { nx: -1, ny: 0, push: Math.abs(m.x - ox0) + m.r + 0.05, fits: !bounds || ox0 - bounds.left >= m.r * 2 },
      { nx: 1, ny: 0, push: Math.abs(ox1 - m.x) + m.r + 0.05, fits: !bounds || bounds.right - ox1 >= m.r * 2 },
      { nx: 0, ny: -1, push: Math.abs(m.y - oy0) + m.r + 0.05, fits: !bounds || oy0 - bounds.top >= m.r * 2 },
      { nx: 0, ny: 1, push: Math.abs(oy1 - m.y) + m.r + 0.05, fits: !bounds || bounds.bottom - oy1 >= m.r * 2 },
    ]
    const pool = cands.filter((c) => c.fits)
    ;({ nx, ny, push } = (pool.length ? pool : cands).sort((a, b) => a.push - b.push)[0])
  }
  m.x += nx * push; m.y += ny * push
  const vn = m.vx * nx + m.vy * ny
  if (vn < 0) { m.vx -= 2 * vn * nx; m.vy -= 2 * vn * ny }
}

function resolveMeteorPair(a, b, aPaused, bPaused) {
  const dx = b.x - a.x, dy = b.y - a.y, minDist = a.r + b.r, distSq = dx * dx + dy * dy
  if (distSq >= minDist * minDist || (aPaused && bPaused)) return
  const dist = Math.sqrt(distSq), nx = dist > 1e-6 ? dx / dist : 1, ny = dist > 1e-6 ? dy / dist : 0
  const overlap = minDist - dist + 0.05

  if (aPaused || bPaused) {
    const m = aPaused ? b : a, dir = aPaused ? 1 : -1
    m.x += dir * nx * overlap; m.y += dir * ny * overlap
    const vn = (m.vx * nx + m.vy * ny) * dir
    if (vn < 0) { m.vx -= 2 * vn * dir * nx; m.vy -= 2 * vn * dir * ny }
    return
  }
  a.x -= nx * overlap * 0.5; a.y -= ny * overlap * 0.5
  b.x += nx * overlap * 0.5; b.y += ny * overlap * 0.5
  const rvn = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny
  if (rvn < 0) { a.vx += rvn * nx; a.vy += rvn * ny; b.vx -= rvn * nx; b.vy -= rvn * ny }
}

function separateAllMeteors(meteors, bounds, pausedIndex = -1, obstacleRect = null) {
  for (let iter = 0; iter < 6; iter += 1) {
    for (let i = 0; i < meteors.length; i += 1) {
      if (i === pausedIndex) continue
      if (obstacleRect) resolveCircleVsObstacle(meteors[i], obstacleRect, bounds)
      clampMeteorToBounds(meteors[i], bounds)
    }
    for (let i = 0; i < meteors.length; i += 1) {
      for (let j = i + 1; j < meteors.length; j += 1) resolveMeteorPair(meteors[i], meteors[j], i === pausedIndex, j === pausedIndex)
    }
  }
}

export function createInitialMeteors(count, viewW, viewH) {
  const bounds = computeArenaBounds(viewW, viewH), r = computeMeteorRadius(viewW, viewH)
  const spanX = Math.max(1, bounds.right - bounds.left - r * 2), spanY = Math.max(1, bounds.bottom - bounds.top - r * 2)
  const meteors = Array.from({ length: count }, (_, idx) => {
    const p = INITIAL_LAUNCH_PRESETS[idx % INITIAL_LAUNCH_PRESETS.length], rad = (p.angleDeg * Math.PI) / 180
    return { x: bounds.left + r + p.fx * spanX, y: bounds.top + r + p.fy * spanY, vx: Math.cos(rad) * p.speed, vy: Math.sin(rad) * p.speed, r }
  })
  separateAllMeteors(meteors, bounds)
  return meteors
}

export function repositionMeteorsOnResize(meteors, viewW, viewH, pausedIndex = -1, obstacleRect = null) {
  const bounds = computeArenaBounds(viewW, viewH), r = computeMeteorRadius(viewW, viewH)
  for (const m of meteors) { m.r = r; clampMeteorToBounds(m, bounds) }
  separateAllMeteors(meteors, bounds, pausedIndex, obstacleRect)
  return bounds
}

export function stepMeteors(meteors, dt, bounds, { pausedIndex = -1, obstacleRect = null } = {}) {
  const safeDt = clamp(dt, 0, 0.04)
  if (safeDt <= 0 || !meteors.length) return
  const kineticEnergy = () => meteors.reduce((s, m, i) => (i === pausedIndex ? s : s + m.vx * m.vx + m.vy * m.vy), 0)
  const initialE = kineticEnergy(), subDt = safeDt / 4

  for (let step = 0; step < 4; step += 1) {
    for (let i = 0; i < meteors.length; i += 1) {
      if (i === pausedIndex) continue
      const m = meteors[i]
      m.x += m.vx * subDt; m.y += m.vy * subDt
      clampMeteorToBounds(m, bounds)
      if (obstacleRect) { resolveCircleVsObstacle(m, obstacleRect, bounds); clampMeteorToBounds(m, bounds) }
    }
    for (let i = 0; i < meteors.length; i += 1) {
      for (let j = i + 1; j < meteors.length; j += 1) resolveMeteorPair(meteors[i], meteors[j], i === pausedIndex, j === pausedIndex)
    }
    for (let i = 0; i < meteors.length; i += 1) {
      if (i === pausedIndex) continue
      if (obstacleRect) resolveCircleVsObstacle(meteors[i], obstacleRect, bounds)
      clampMeteorToBounds(meteors[i], bounds)
    }
  }

  const finalE = initialE > 1e-6 ? kineticEnergy() : 0
  if (finalE > 1e-6 && Math.abs(finalE - initialE) > 1e-9) {
    const scale = Math.sqrt(initialE / finalE)
    for (let i = 0; i < meteors.length; i += 1) if (i !== pausedIndex) { meteors[i].vx *= scale; meteors[i].vy *= scale }
  }
}
