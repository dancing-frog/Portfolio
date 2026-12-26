import { useEffect, useRef, useState } from 'react'
import ChromeHeroText from './ChromeHeroText.jsx'
import MarkdownSection from './MarkdownSection.jsx'
import md from './portfolio.md?raw'
import moonImg from './assets/moon.png'
import starImg from './assets/star.png'
import catImg from './assets/cat.png'

const FRAMES = 96, BRIDGES = 4, BG_COUNT = 5, SPACE6_START = 4, SPACE6_SKY_END = 0.4, REDUCED_MOTION_SNAP = 0.5
const PRELOAD_CONCURRENCY = 6, MOUNT_NEAR_DIST = 1.35
const TRACKED_SECTIONS = { home: 0, 'about-and-education': 1, projects: 2, skills: 3, achievements: 4 }
const LAZY_3D_ORDER = ['about-and-education', 'projects', 'skills', 'achievements']
const ACTIVE_ENTER = 0.58, ACTIVE_EXIT = 0.92, LEAVE = 2.5, ENTER = 0.4, SMOOTH = 14, FADE = 0.06, SNAP_EDGE = 0.18, SNAP_DELAY = 120, EPS = 5e-4
const clamp = (v, min, max) => Math.max(min, Math.min(max, v))
const ease = (t) => t * t * (3 - 2 * t)
const stageProgress = (t, start, end) => 1 - Math.pow(1 - clamp((t - start) / (end - start), 0, 1), 3)
const hideEl = (el) => { if (el.style.visibility !== 'hidden') el.style.visibility = 'hidden' }

const RIM_POINTS = '-9.2,428.3 1.3,375.7 31.4,281.5 90.3,191.3 160.2,109.1 250.8,50.4 348.8,5.6 455.3,-11.0 553.9,-13.2 658.8,11.2 759.0,51.4 843.9,118.0 918.3,196.1 964.9,283.2 1000.7,375.2 1010.0,428.3'
const SPACE6_STARS = [
  { id: 'a', left: '30%', top: '21%', width: '7.5%', tilt: -10, fromX: -48, fromY: -36, spin: -45, start: 0.42, end: 0.78 },
  { id: 'b', left: '81.5%', top: '41%', width: '13%', tilt: 12, fromX: 36, fromY: -8, spin: 34, start: 0.48, end: 0.82 },
  { id: 'c', left: '57%', top: '76.5%', width: '7.5%', tilt: -15, fromX: 58, fromY: 38, spin: 55, start: 0.54, end: 0.85 },
]

const sections = md.split(/^## /m).map((raw, i) => {
  const title = raw.split('\n', 1)[0].replace(/^# /, '').trim()
  return { id: i ? title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') : 'home', label: i ? title : 'Home', title, raw }
})

// Keyframe-strided order (8 -> 4 -> 2 -> 1) gives full-timeline scrub coverage in 12 frames before filling intermediates
const STRIDED_FRAMES = (() => {
  const seen = new Set(), order = []
  for (const step of [8, 4, 2, 1]) {
    for (let i = 0; i < FRAMES; i += step) if (!seen.has(i)) { seen.add(i); order.push(i) }
  }
  return order
})()

const bridges = Array.from({ length: BRIDGES }, () => Array(FRAMES).fill(null))
function requestFrame(bi, idx, onSettled) {
  let img = bridges[bi][idx]
  if (img) return img
  img = new Image()
  img.decoding = 'async'
  if (onSettled) { img.onload = onSettled; img.onerror = onSettled }
  img.src = `${import.meta.env.BASE_URL}frames/${bi}/${String(idx).padStart(2, '0')}.webp`
  return (bridges[bi][idx] = img)
}

function findBestLoadedFrame(bi, targetIdx) {
  const exact = requestFrame(bi, targetIdx)
  if (exact.complete && exact.naturalWidth) return [exact, targetIdx]
  const row = bridges[bi]
  for (let d = 1; d <= 8; d += 1) {
    const lo = targetIdx - d, hi = targetIdx + d
    if (lo >= 0 && row[lo]?.complete && row[lo].naturalWidth) return [row[lo], lo]
    if (hi < FRAMES && row[hi]?.complete && row[hi].naturalWidth) return [row[hi], hi]
  }
  return [exact, targetIdx]
}

function applyDepthZoom(el, distance) {
  const abs = Math.abs(distance)
  if (abs >= 1) { hideEl(el); return false }
  el.style.visibility = 'visible'
  const e = ease(abs), s = distance >= 0 ? 1 + e * (LEAVE - 1) : 1 - e * (1 - ENTER)
  Object.assign(el.style, { opacity: 1 - e, transform: `scale3d(${s},${s},1)` })
  return true
}

function paintSpace6(sceneEl, progress, skyU) {
  const [skyEl, domeEl, starA, starB, starC, catEl] = sceneEl.children
  const starEls = [starA, starB, starC], domeU = stageProgress(progress, 0.18, 0.68), catU = stageProgress(progress, 0.62, 1)
  skyEl.style.transform = `translate3d(${((1 - skyU) * 100).toFixed(3)}%, 0, 0)`
  domeEl.style.transform = `translate3d(${(-50 + (1 - domeU) * 45).toFixed(3)}%, ${((1 - domeU) * 65).toFixed(3)}%, 0)`
  SPACE6_STARS.forEach((s, i) => {
    const u = stageProgress(progress, s.start, s.end)
    starEls[i].style.transform = `translate3d(calc(-50% + ${((1 - u) * s.fromX).toFixed(2)}vw), calc(-50% + ${((1 - u) * s.fromY).toFixed(2)}vh), 0) rotate(${(s.tilt + (1 - u) * s.spin).toFixed(2)}deg)`
  })
  catEl.style.transform = `translate3d(calc(-50% + ${((1 - catU) * 85).toFixed(2)}vw), 0, 0)`
}

export default function App() {
  const stage = useRef(null)
  const heroScrollRef = useRef(0)
  const [activeSections, setActiveSections] = useState({ home: true, 'about-and-education': false, projects: false, skills: false, achievements: false })
  const [mounted3d, setMounted3d] = useState({ 'about-and-education': false, projects: false, skills: false, achievements: false })

  useEffect(() => {
    const children = [...stage.current.children]
    const bgEls = children.slice(0, BG_COUNT), canvas = children[BG_COUNT], space6El = children[BG_COUNT + 1], sectionEls = children.slice(BG_COUNT + 2)
    const ctx = canvas.getContext('2d', { alpha: false }) || canvas.getContext('2d')
    const reducedQuery = matchMedia('(prefers-reduced-motion: reduce)')
    let reducedMotion = reducedQuery.matches, raf = 0, prev = 0, snapTimer = 0, warmTimer = 0, preloadTimer = 0, drawn = -1, cur = scrollY / innerHeight, disposed = false
    const prevActive = { home: true, 'about-and-education': false, projects: false, skills: false, achievements: false }
    const mounted = { 'about-and-education': false, projects: false, skills: false, achievements: false }

    // Bounded-concurrency strided frame preloader prioritized around current scroll position
    let inFlight = 0
    const bridgeCursors = Array(BRIDGES).fill(0)
    const pumpPreload = () => {
      if (disposed) return
      while (inFlight < PRELOAD_CONCURRENCY) {
        const focus = clamp(Math.floor(cur), 0, BRIDGES - 1)
        let pickedBi = -1, pickedIdx = -1
        for (let off = 0; off < BRIDGES; off += 1) {
          for (const bi of [focus + off, focus - off]) {
            if (bi < 0 || bi >= BRIDGES) continue
            while (bridgeCursors[bi] < FRAMES && bridges[bi][STRIDED_FRAMES[bridgeCursors[bi]]]) bridgeCursors[bi] += 1
            if (bridgeCursors[bi] < FRAMES) { pickedBi = bi; pickedIdx = STRIDED_FRAMES[bridgeCursors[bi]++]; break }
          }
          if (pickedBi !== -1) break
        }
        if (pickedBi === -1) return
        inFlight += 1
        const done = () => { inFlight = Math.max(0, inFlight - 1); pumpPreload() }
        const img = requestFrame(pickedBi, pickedIdx, done)
        if (img.complete) { img.onload = null; img.onerror = null; inFlight -= 1 }
      }
    }

    // Staggered background pre-warming of off-screen 3D sections one at a time after Hero renders
    const warmNextSection = () => {
      if (disposed) return
      const nextKey = LAZY_3D_ORDER.find((k) => !mounted[k])
      if (!nextKey) return
      mounted[nextKey] = true
      setMounted3d({ ...mounted })
      warmTimer = setTimeout(warmNextSection, 200)
    }
    warmTimer = setTimeout(warmNextSection, 320)
    preloadTimer = setTimeout(pumpPreload, 380)

    const paint = (rawP) => {
      const p = clamp(rawP, 0, sections.length - 1)
      heroScrollRef.current = clamp(p, 0, 1)

      let activeChanged = false, mountChanged = false
      for (const [key, idx] of Object.entries(TRACKED_SECTIONS)) {
        const dist = Math.abs(p - idx)
        const next = dist < (prevActive[key] ? ACTIVE_EXIT : ACTIVE_ENTER)
        if (next !== prevActive[key]) { prevActive[key] = next; activeChanged = true }
        if (key !== 'home' && !mounted[key] && dist < MOUNT_NEAR_DIST) { mounted[key] = true; mountChanged = true }
      }
      if (activeChanged) setActiveSections({ ...prevActive })
      if (mountChanged) setMounted3d({ ...mounted })

      const bi = Math.floor(p), frac = p - bi
      let showCanvas = false
      if (bi < BRIDGES && frac > 0) {
        const targetIdx = clamp(Math.round(frac * (FRAMES - 1)), 0, FRAMES - 1)
        const [img, chosenIdx] = findBestLoadedFrame(bi, targetIdx)
        const key = bi * FRAMES + chosenIdx
        if (img.complete && img.naturalWidth && key !== drawn) { ctx.drawImage(img, 0, 0); drawn = key }
        showCanvas = drawn >= bi * FRAMES && drawn < (bi + 1) * FRAMES
      }
      if (showCanvas) {
        canvas.style.visibility = 'visible'
        canvas.style.opacity = Math.min(1, frac / FADE, (1 - frac) / FADE)
      } else {
        hideEl(canvas)
      }

      const space6T = clamp(p - SPACE6_START, 0, 1)
      const space6Progress = reducedMotion ? (space6T >= REDUCED_MOTION_SNAP ? 1 : 0) : space6T
      const space6SkyU = stageProgress(space6Progress, 0, SPACE6_SKY_END)
      if (space6T > 0) {
        space6El.style.visibility = 'visible'
        paintSpace6(space6El, space6Progress, space6SkyU)
      } else {
        hideEl(space6El)
      }

      bgEls.forEach((bg, j) => {
        const d = p - j
        if (j === SPACE6_START && d >= 0) {
          if (space6SkyU < 1) Object.assign(bg.style, { visibility: 'visible', opacity: 1, transform: 'none' })
          else hideEl(bg)
        } else if (!(d >= 0 ? j < BRIDGES : j > 0 && j - 1 < BRIDGES)) {
          applyDepthZoom(bg, d)
        } else if (Math.abs(d) < 1 && (!showCanvas || (d >= 0 ? d < 0.5 : d >= -0.5))) {
          Object.assign(bg.style, { visibility: 'visible', opacity: showCanvas ? 1 : 1 - ease(Math.abs(d)), transform: 'none' })
        } else {
          hideEl(bg)
        }
      })

      sectionEls.forEach((el, i) => {
        const d = p - i
        if (i === SPACE6_START && d >= 0) {
          if (space6SkyU >= 1) { hideEl(el); el.style.pointerEvents = 'none'; return }
          Object.assign(el.style, {
            visibility: 'visible', opacity: 1,
            transform: `translate3d(${space6SkyU > 0 ? (-space6SkyU * 100).toFixed(3) : '0.000'}%, 0, 0)`,
            pointerEvents: space6SkyU < 0.5 ? 'auto' : 'none',
          })
        } else if (applyDepthZoom(el, d)) {
          el.style.pointerEvents = Math.abs(d) < 0.5 ? 'auto' : 'none'
        }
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

    const onMotion = (e) => { reducedMotion = e.matches; paint(cur) }
    paint(cur)
    addEventListener('scroll', sync, { passive: true })
    addEventListener('resize', sync)
    reducedQuery.addEventListener('change', onMotion)
    return () => {
      disposed = true
      clearTimeout(snapTimer); clearTimeout(warmTimer); clearTimeout(preloadTimer)
      cancelAnimationFrame(raf)
      removeEventListener('scroll', sync); removeEventListener('resize', sync)
      reducedQuery.removeEventListener('change', onMotion)
    }
  }, [])

  return (
    <>
      <nav>{sections.map((s) => <a key={s.id} href={`#${s.id}`}>{s.label}</a>)}</nav>
      <main ref={stage}>
        {Array.from({ length: BG_COUNT }, (_, i) => <div key={i} className={`bg s${i}`} />)}
        <canvas className="bg" width={1280} height={720} />
        <div className="s6" aria-hidden="true">
          <div className="s6-bg" />
          <div className="s6-dome">
            <div className="s6-moon-wrap">
              <img className="s6-moon" src={moonImg} alt="" draggable="false" />
              <div className="s6-moon-tint" />
            </div>
            <svg className="s6-rim" viewBox="-24 -24 1048 1048" fill="none">
              <polyline points={RIM_POINTS} stroke="#ffffff" strokeWidth="1.8" strokeLinejoin="miter" vectorEffect="non-scaling-stroke" />
            </svg>
          </div>
          {SPACE6_STARS.map((s) => <img key={s.id} className="s6-star" src={starImg} alt="" draggable="false" style={{ left: s.left, top: s.top, width: s.width }} />)}
          <img className="s6-cat" src={catImg} alt="" draggable="false" />
        </div>
        {sections.map((s, i) => (
          <section key={s.id} style={{ zIndex: sections.length - i + 3 }}>
            {i === 0 ? (
              <ChromeHeroText title={s.title} scrollProgressRef={heroScrollRef} active={activeSections.home} />
            ) : (
              <MarkdownSection id={s.id} title={s.title} markdown={s.raw} active={activeSections[s.id] ?? true} mount3d={mounted3d[s.id] ?? true} />
            )}
          </section>
        ))}
      </main>
      {sections.map((s) => <div key={s.id} id={s.id} className="stop" />)}
    </>
  )
}
