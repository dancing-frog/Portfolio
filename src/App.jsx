import { useEffect, useRef } from 'react'
import md from './portfolio.md?raw'

const FRAMES = 96, BRIDGES = 4, BG_COUNT = 5
const LEAVE = 2.5, ENTER = 0.4, SMOOTH = 14, FADE = 0.06, SNAP_EDGE = 0.18, SNAP_DELAY = 120, EPS = 5e-4
const ease = (t) => t * t * (3 - 2 * t)

const sections = md.split(/^## /m).map((block, i) => {
  const title = block.split('\n', 1)[0].replace(/^# /, '').trim()
  return {
    id: i ? title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') : 'home',
    label: i ? title : 'Home',
    title,
  }
})

const bridges = Array(BRIDGES).fill(null)
const loadBridge = (bi) => (bridges[bi] ??= Array.from({ length: FRAMES }, (_, i) => {
  const img = new Image()
  img.src = `${import.meta.env.BASE_URL}frames/${bi}/${String(i).padStart(2, '0')}.webp`
  img.decode?.().catch(() => {})
  return img
}))

function applyDepthZoom(el, distance) {
  const abs = Math.abs(distance), visible = abs < 1
  el.style.visibility = visible ? 'visible' : 'hidden'
  if (!visible) return false
  const e = ease(abs), s = distance >= 0 ? 1 + e * (LEAVE - 1) : 1 - e * (1 - ENTER)
  Object.assign(el.style, { opacity: 1 - e, transform: `scale3d(${s},${s},1)` })
  return true
}

loadBridge(0)
setTimeout(() => { for (let bi = 1; bi < BRIDGES; bi += 1) loadBridge(bi) }, 150)

export default function App() {
  const stage = useRef(null)

  useEffect(() => {
    const children = [...stage.current.children]
    const bgEls = children.slice(0, BG_COUNT), canvas = children[BG_COUNT], sectionEls = children.slice(BG_COUNT + 1)
    const ctx = canvas.getContext('2d')
    let raf = 0, prev = 0, snapTimer = 0, drawn = -1, cur = scrollY / innerHeight

    const paint = (rawP) => {
      const p = Math.max(0, Math.min(sections.length - 1, rawP))
      const bi = Math.floor(p), frac = p - bi
      let showCanvas = false
      if (bi < BRIDGES && frac > 0) {
        const idx = Math.min(FRAMES - 1, Math.max(0, Math.round(frac * (FRAMES - 1))))
        const img = loadBridge(bi)[idx], key = bi * FRAMES + idx
        if (img.complete && img.naturalWidth && key !== drawn) {
          ctx.drawImage(img, 0, 0)
          drawn = key
        }
        showCanvas = drawn >= bi * FRAMES && drawn < (bi + 1) * FRAMES
      }
      canvas.style.visibility = showCanvas ? 'visible' : 'hidden'
      if (showCanvas) canvas.style.opacity = Math.min(1, frac / FADE, (1 - frac) / FADE)

      bgEls.forEach((bg, j) => {
        const d = p - j
        if (!(d >= 0 ? j < BRIDGES : j > 0 && j - 1 < BRIDGES)) {
          applyDepthZoom(bg, d)
          return
        }
        const vis = Math.abs(d) < 1 && (!showCanvas || (d >= 0 ? d < 0.5 : d >= -0.5))
        bg.style.visibility = vis ? 'visible' : 'hidden'
        if (vis) Object.assign(bg.style, { opacity: showCanvas ? 1 : 1 - ease(Math.abs(d)), transform: 'none' })
      })

      sectionEls.forEach((el, i) => {
        const d = p - i
        if (applyDepthZoom(el, d)) el.style.pointerEvents = Math.abs(d) < 0.5 ? 'auto' : 'none'
      })
    }

    const tick = (t) => {
      const dt = prev ? Math.min((t - prev) / 1000, 0.1) : 1 / 60
      prev = t
      const target = scrollY / innerHeight, gap = target - cur, done = Math.abs(gap) < EPS
      cur = done ? target : cur + gap * (1 - Math.exp(-SMOOTH * dt))
      paint(cur)
      raf = done ? 0 : requestAnimationFrame(tick)
      if (done) prev = 0
    }

    const sync = () => {
      raf ||= requestAnimationFrame(tick)
      clearTimeout(snapTimer)
      snapTimer = setTimeout(() => {
        const p = scrollY / innerHeight, nearest = Math.round(p), dist = Math.abs(p - nearest)
        if (dist > EPS && dist < SNAP_EDGE) scrollTo({ top: nearest * innerHeight, behavior: 'smooth' })
      }, SNAP_DELAY)
    }

    paint(cur)
    addEventListener('scroll', sync, { passive: true })
    addEventListener('resize', sync)
    return () => {
      clearTimeout(snapTimer)
      cancelAnimationFrame(raf)
      removeEventListener('scroll', sync)
      removeEventListener('resize', sync)
    }
  }, [])

  return (
    <>
      <nav>{sections.map((s) => <a key={s.id} href={`#${s.id}`}>{s.label}</a>)}</nav>
      <main ref={stage}>
        {Array.from({ length: BG_COUNT }, (_, i) => <div key={i} className={`bg s${i}`} />)}
        <canvas className="bg" width={1280} height={720} />
        {sections.map((s, i) => (
          <section key={s.id} style={{ zIndex: sections.length - i + 2 }}>
            {i ? <h2>{s.title}</h2> : <h1>{s.title}</h1>}
          </section>
        ))}
      </main>
      {sections.map((s) => <div key={s.id} id={s.id} className="stop" />)}
    </>
  )
}
