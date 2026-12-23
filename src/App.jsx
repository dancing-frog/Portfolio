import { useEffect, useRef } from 'react'
import md from './portfolio.md?raw'
import './index.css'

const FRAMES = 96, LEAVE = 2.5, ENTER = 0.4, SMOOTH = 14, FADE = 0.06, SNAP_EDGE = 0.18, SNAP_DELAY = 120, EPS = 5e-4
const ease = (t) => t * t * (3 - 2 * t)

const sections = md.split(/^## /m).map((block, i) => {
  const title = block.split('\n', 1)[0].replace(/^# /, '').trim()
  return {
    id: i ? title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') : 'home',
    label: i ? title : 'Home',
    title,
  }
})

const frames = Array.from({ length: FRAMES }, (_, i) => {
  const img = new Image()
  img.src = `${import.meta.env.BASE_URL}frames/${String(i).padStart(2, '0')}.webp`
  img.decode?.().catch(() => {})
  return img
})

export default function App() {
  const stage = useRef(null)

  useEffect(() => {
    const [heroBg, aboutBg, canvas, ...els] = stage.current.children
    const ctx = canvas.getContext('2d')
    let raf = 0, prev = 0, snapTimer = 0, drawn = -1, cur = scrollY / innerHeight

    const paint = (p) => {
      let showCanvas = false
      if (p > 0 && p < 1) {
        const idx = Math.min(FRAMES - 1, Math.max(0, Math.round(p * (FRAMES - 1))))
        const img = frames[idx]
        if (img.complete && img.naturalWidth && idx !== drawn) {
          ctx.drawImage(img, 0, 0)
          drawn = idx
        }
        showCanvas = drawn >= 0
      }
      canvas.style.visibility = showCanvas ? 'visible' : 'hidden'
      if (showCanvas) canvas.style.opacity = Math.min(1, p / FADE, (1 - p) / FADE)

      const showHero = showCanvas ? p < 0.5 : p < 1
      heroBg.style.visibility = showHero ? 'visible' : 'hidden'
      if (showHero) heroBg.style.opacity = showCanvas ? 1 : 1 - ease(Math.max(0, p))

      const showAbout = (showCanvas ? p >= 0.5 : p > 0) && p < 2
      aboutBg.style.visibility = showAbout ? 'visible' : 'hidden'
      if (showAbout) {
        const out = p > 1 ? ease(p - 1) : 0
        const s = 1 + out * (LEAVE - 1)
        Object.assign(aboutBg.style, { opacity: p > 1 ? 1 - out : showCanvas ? 1 : ease(p), transform: `scale3d(${s},${s},1)` })
      }

      els.forEach((el, i) => {
        const d = p - i, a = Math.abs(d), vis = a < 1
        el.style.visibility = vis ? 'visible' : 'hidden'
        if (!vis) return
        const e = ease(a), s = d >= 0 ? 1 + e * (LEAVE - 1) : 1 - e * (1 - ENTER)
        Object.assign(el.style, { opacity: 1 - e, transform: `scale3d(${s},${s},1)`, pointerEvents: a < 0.5 ? 'auto' : 'none' })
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
      removeEventListener('scroll', sync)
      removeEventListener('resize', sync)
      cancelAnimationFrame(raf)
    }
  }, [])

  return (
    <>
      <nav>{sections.map((s) => <a key={s.id} href={`#${s.id}`}>{s.label}</a>)}</nav>
      <main ref={stage}>
        <div className="bg hero" />
        <div className="bg about" />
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
