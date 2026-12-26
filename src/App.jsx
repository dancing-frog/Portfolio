import { useEffect, useRef, useState } from 'react'
import AboutSection from './AboutSection.jsx'
import ChromeHeroText from './ChromeHeroText.jsx'
import MarkdownSection from './MarkdownSection.jsx'
import md from './portfolio.md?raw'
import moonImg from './assets/moon.png'
import starImg from './assets/star.png'
import catImg from './assets/cat.png'

const FRAMES = 96, BRIDGES = 4, BG_COUNT = 5, SPACE6_START = 4
const SPACE6_SKY_END = 0.4, REDUCED_MOTION_SNAP = 0.5
const TRACKED_SECTION_INDICES = { about: 1, projects: 2, skills: 3, achievements: 4 }
const SECTION_ACTIVE_ENTER = 0.58, SECTION_ACTIVE_EXIT = 0.92
const LEAVE = 2.5, ENTER = 0.4, SMOOTH = 14, FADE = 0.06, SNAP_EDGE = 0.18, SNAP_DELAY = 120, EPS = 5e-4
const clamp = (v, min, max) => Math.max(min, Math.min(max, v))
const ease = (t) => t * t * (3 - 2 * t)
const easeOut = (t) => 1 - Math.pow(1 - clamp(t, 0, 1), 3)
const stageProgress = (t, start, end) => easeOut((t - start) / (end - start))
const resolveSpace6Progress = (t, reducedMotion) => (reducedMotion ? (t >= REDUCED_MOTION_SNAP ? 1 : 0) : t)
const resolveSectionActive = (progress, index, wasActive) => {
  const dist = Math.abs(progress - index)
  return wasActive ? dist < SECTION_ACTIVE_EXIT : dist < SECTION_ACTIVE_ENTER
}

const RIM_POINTS =
  '-9.2,428.3 1.3,375.7 31.4,281.5 90.3,191.3 160.2,109.1 250.8,50.4 348.8,5.6 455.3,-11.0 553.9,-13.2 658.8,11.2 759.0,51.4 843.9,118.0 918.3,196.1 964.9,283.2 1000.7,375.2 1010.0,428.3'

const SPACE6_STARS = [
  { id: 'a', left: '30%', top: '21%', width: '7.5%', tilt: -10, fromX: -48, fromY: -36, spin: -45, start: 0.42, end: 0.78 },
  { id: 'b', left: '81.5%', top: '41%', width: '13%', tilt: 12, fromX: 36, fromY: -8, spin: 34, start: 0.48, end: 0.82 },
  { id: 'c', left: '57%', top: '76.5%', width: '7.5%', tilt: -15, fromX: 58, fromY: 38, spin: 55, start: 0.54, end: 0.85 },
]

const sections = md.split(/^## /m).map((block, i) => {
  const title = block.split('\n', 1)[0].replace(/^# /, '').trim()
  return {
    id: i ? title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') : 'home',
    label: i ? title : 'Home',
    title,
    raw: block,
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

function applyAchievementsExit(el, skyU) {
  const visible = skyU < 1
  el.style.visibility = visible ? 'visible' : 'hidden'
  if (!visible) {
    el.style.pointerEvents = 'none'
    return
  }
  const offsetX = skyU > 0 ? (-skyU * 100).toFixed(3) : '0.000'
  Object.assign(el.style, {
    opacity: 1,
    transform: `translate3d(${offsetX}%, 0, 0)`,
    pointerEvents: skyU < 0.5 ? 'auto' : 'none',
  })
}

function paintSpace6(sceneEl, progress, skyU) {
  const [skyEl, domeEl, starA, starB, starC, catEl] = sceneEl.children
  const starEls = [starA, starB, starC]

  // Stage 1 (0% -> 40%): Starry sky wipes horizontally from right to left (no opacity fade)
  skyEl.style.transform = `translate3d(${((1 - skyU) * 100).toFixed(3)}%, 0, 0)`

  // Stage 2 (18% -> 68%): Rotating moon + stationary white polygonal rim glide together from bottom-right
  const domeU = stageProgress(progress, 0.18, 0.68)
  const domeX = -50 + (1 - domeU) * 45
  const domeY = (1 - domeU) * 65
  domeEl.style.transform = `translate3d(${domeX.toFixed(3)}%, ${domeY.toFixed(3)}%, 0)`

  // Stage 3 (42% -> 85%): Three painted yellow stars enter staggered from different off-screen edges
  SPACE6_STARS.forEach((star, i) => {
    const u = stageProgress(progress, star.start, star.end)
    const dx = (1 - u) * star.fromX
    const dy = (1 - u) * star.fromY
    const deg = star.tilt + (1 - u) * star.spin
    starEls[i].style.transform =
      `translate3d(calc(-50% + ${dx.toFixed(2)}vw), calc(-50% + ${dy.toFixed(2)}vh), 0) rotate(${deg.toFixed(2)}deg)`
  })

  // Stage 4 (62% -> 100%): Black cat glides along the bottom edge from the right, staying flush with bottom: 0
  const catU = stageProgress(progress, 0.62, 1)
  catEl.style.transform = `translate3d(calc(-50% + ${((1 - catU) * 85).toFixed(2)}vw), 0, 0)`
}

loadBridge(0)
setTimeout(() => { for (let bi = 1; bi < BRIDGES; bi += 1) loadBridge(bi) }, 150)

export default function App() {
  const stage = useRef(null)
  const heroScrollRef = useRef(0)
  const [activeSections, setActiveSections] = useState({
    about: false,
    projects: false,
    skills: false,
    achievements: false,
  })

  useEffect(() => {
    const children = [...stage.current.children]
    const bgEls = children.slice(0, BG_COUNT)
    const canvas = children[BG_COUNT]
    const space6El = children[BG_COUNT + 1]
    const sectionEls = children.slice(BG_COUNT + 2)
    const ctx = canvas.getContext('2d')
    const reducedQuery = matchMedia('(prefers-reduced-motion: reduce)')
    let reducedMotion = reducedQuery.matches
    let raf = 0, prev = 0, snapTimer = 0, drawn = -1, cur = scrollY / innerHeight
    const prevActive = { about: false, projects: false, skills: false, achievements: false }

    const paint = (rawP) => {
      const p = clamp(rawP, 0, sections.length - 1)
      heroScrollRef.current = clamp(p, 0, 1)

      let activeChanged = false
      for (const [key, idx] of Object.entries(TRACKED_SECTION_INDICES)) {
        const next = resolveSectionActive(p, idx, prevActive[key])
        if (next !== prevActive[key]) {
          prevActive[key] = next
          activeChanged = true
        }
      }
      if (activeChanged) setActiveSections({ ...prevActive })
      const bi = Math.floor(p), frac = p - bi
      let showCanvas = false
      if (bi < BRIDGES && frac > 0) {
        const idx = clamp(Math.round(frac * (FRAMES - 1)), 0, FRAMES - 1)
        const img = loadBridge(bi)[idx], key = bi * FRAMES + idx
        if (img.complete && img.naturalWidth && key !== drawn) {
          ctx.drawImage(img, 0, 0)
          drawn = key
        }
        showCanvas = drawn >= bi * FRAMES && drawn < (bi + 1) * FRAMES
      }
      canvas.style.visibility = showCanvas ? 'visible' : 'hidden'
      if (showCanvas) canvas.style.opacity = Math.min(1, frac / FADE, (1 - frac) / FADE)

      const space6T = clamp(p - SPACE6_START, 0, 1)
      const space6Progress = resolveSpace6Progress(space6T, reducedMotion)
      const space6SkyU = stageProgress(space6Progress, 0, SPACE6_SKY_END)
      const space6Visible = space6T > 0
      space6El.style.visibility = space6Visible ? 'visible' : 'hidden'
      if (space6Visible) paintSpace6(space6El, space6Progress, space6SkyU)

      bgEls.forEach((bg, j) => {
        const d = p - j
        if (j === SPACE6_START && d >= 0) {
          // Keep Achievements (space5) 100% opaque & stationary until space6bg fully wipes over it (40%)
          const underWipe = space6SkyU < 1
          bg.style.visibility = underWipe ? 'visible' : 'hidden'
          if (underWipe) Object.assign(bg.style, { opacity: 1, transform: 'none' })
          return
        }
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
        if (i === SPACE6_START && d >= 0) {
          applyAchievementsExit(el, space6SkyU)
          return
        }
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

    const onMotionChange = (e) => { reducedMotion = e.matches; paint(cur) }
    paint(cur)
    addEventListener('scroll', sync, { passive: true })
    addEventListener('resize', sync)
    reducedQuery.addEventListener('change', onMotionChange)
    return () => {
      clearTimeout(snapTimer)
      cancelAnimationFrame(raf)
      removeEventListener('scroll', sync)
      removeEventListener('resize', sync)
      reducedQuery.removeEventListener('change', onMotionChange)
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
              {/* Optional mineral color match (cool-blue & warm-gold tones matching newfinal.png); remove to keep pure grayscale */}
              <div className="s6-moon-tint" />
            </div>
            <svg className="s6-rim" viewBox="-24 -24 1048 1048" fill="none">
              <polyline points={RIM_POINTS} stroke="#ffffff" strokeWidth="1.8" strokeLinejoin="miter" vectorEffect="non-scaling-stroke" />
            </svg>
          </div>
          {SPACE6_STARS.map((star) => (
            <img
              key={star.id}
              className="s6-star"
              src={starImg}
              alt=""
              draggable="false"
              style={{ left: star.left, top: star.top, width: star.width }}
            />
          ))}
          <img className="s6-cat" src={catImg} alt="" draggable="false" />
        </div>
        {sections.map((s, i) => (
          <section key={s.id} style={{ zIndex: sections.length - i + 3 }}>
            {i === 0 ? (
              <ChromeHeroText title={s.title} scrollProgressRef={heroScrollRef} />
            ) : s.id === 'about-and-education' ? (
              <AboutSection title={s.title} markdown={s.raw} active={activeSections.about} />
            ) : (
              <MarkdownSection
                id={s.id}
                title={s.title}
                markdown={s.raw}
                active={activeSections[s.id] ?? true}
              />
            )}
          </section>
        ))}
      </main>
      {sections.map((s) => <div key={s.id} id={s.id} className="stop" />)}
    </>
  )
}
