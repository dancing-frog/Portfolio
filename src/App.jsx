import { useEffect, useRef } from 'react'
import md from './portfolio.md?raw'
import './index.css'

const LEAVE = 2.5, ENTER = 0.4, SMOOTH = 6, EPS = 5e-4

const sections = md.split(/^## /m).map((block, i) => {
  const title = block.split('\n', 1)[0].replace(/^# /, '').trim()
  return {
    id: i ? title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') : 'home',
    label: i ? title : 'Home',
    title,
  }
})

export default function App() {
  const stage = useRef(null)

  useEffect(() => {
    const els = [...stage.current.children]
    let raf = 0, prev = 0, cur = scrollY / innerHeight

    const paint = (p) => els.forEach((el, i) => {
      const d = p - i, a = Math.abs(d), vis = a < 1
      el.style.visibility = vis ? 'visible' : 'hidden'
      if (!vis) return
      const e = a * a * (3 - 2 * a)
      const s = d >= 0 ? 1 + e * (LEAVE - 1) : 1 - e * (1 - ENTER)
      Object.assign(el.style, { opacity: 1 - e, transform: `scale3d(${s},${s},1)`, pointerEvents: a < 0.5 ? 'auto' : 'none' })
    })

    const tick = (t) => {
      const dt = prev ? (t - prev) / 1000 : 1 / 60
      prev = t
      const target = scrollY / innerHeight, gap = target - cur, done = Math.abs(gap) < EPS
      cur = done ? target : cur + gap * (1 - Math.exp(-SMOOTH * dt))
      paint(cur)
      raf = done ? 0 : requestAnimationFrame(tick)
      if (done) prev = 0
    }

    const sync = () => { raf ||= requestAnimationFrame(tick) }
    paint(cur)
    addEventListener('scroll', sync, { passive: true })
    addEventListener('resize', sync)
    return () => { removeEventListener('scroll', sync); removeEventListener('resize', sync); cancelAnimationFrame(raf) }
  }, [])

  return (
    <>
      <nav>{sections.map((s) => <a key={s.id} href={`#${s.id}`}>{s.label}</a>)}</nav>
      <main ref={stage}>
        {sections.map((s, i) => (
          <section key={s.id} style={{ zIndex: sections.length - i }}>
            {i ? <h2>{s.title}</h2> : <h1>{s.title}</h1>}
          </section>
        ))}
      </main>
      {sections.map((s) => <div key={s.id} id={s.id} className="stop" />)}
    </>
  )
}
