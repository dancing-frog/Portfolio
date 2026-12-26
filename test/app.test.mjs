import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath, pathToFileURL } from 'node:url'
import React, { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { transformWithOxc } from 'vite'

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const PORTFOLIO_MD = readFileSync(path.join(ROOT_DIR, 'src', 'portfolio.md'), 'utf8')
let moduleSeq = 0

function resolvePackageUrl(specifier) {
  return import.meta.resolve(specifier)
}

async function loadComponent(relPath, reactImpl = React) {
  const fullPath = path.join(ROOT_DIR, relPath)
  const dirPath = path.dirname(fullPath)
  const raw = readFileSync(fullPath, 'utf8')
  const { code } = await transformWithOxc(raw, fullPath, { lang: 'jsx' })

  const localJsxImports = []
  let rewritten = code
    .replace(/import\.meta\.env\.BASE_URL/g, '"/"')
    .replace(/import\s+['"][^'"]+\.css['"];?/g, '')
    .replace(
      /import\s+(\w+)\s+from\s+['"]\.\/assets\/([^'"]+)['"];?/g,
      (_, id, file) => `const ${id} = "/assets/${file}";`,
    )
    .replace(
      /import\s+(\w+)\s+from\s+['"]\.\/portfolio\.md\?raw['"];?/g,
      (_, id) => `const ${id} = ${JSON.stringify(PORTFOLIO_MD)};`,
    )
    .replace(
      /import\s+(\w+)\s+from\s+['"](\.[^'"]+\.jsx)['"];?/g,
      (_, id, localRel) => {
        const key = `local_${moduleSeq++}`
        localJsxImports.push({ key, target: path.relative(ROOT_DIR, path.resolve(dirPath, localRel)) })
        return `const ${id} = globalThis.__TEST_LOCAL__[${JSON.stringify(key)}];`
      },
    )
    .replace(
      /from\s+['"](\.[^'"]+\.js)['"]/g,
      (_, localRel) => `from ${JSON.stringify(pathToFileURL(path.resolve(dirPath, localRel)).href)}`,
    )
    .replace(
      /import\s+\{([^}]+)\}\s+from\s+['"]react['"];?/g,
      (_, names) => `const {${names.replace(/\bas\b/g, ':')}} = globalThis.__TEST_REACT__;`,
    )
    .replace(
      /import\s+(\w+)\s+from\s+['"]react\/jsx-runtime['"];?/g,
      (_, id) => `const ${id} = globalThis.__TEST_JSX__;`,
    )
    .replace(
      /import\s+\{([^}]+)\}\s+from\s+['"]react\/jsx-runtime['"];?/g,
      (_, names) => `const {${names.replace(/\bas\b/g, ':')}} = globalThis.__TEST_JSX__;`,
    )
    .replace(
      /from\s+['"](three|@react-three\/fiber|@react-three\/drei|three-custom-shader-material|maath)['"]/g,
      (_, pkg) => `from ${JSON.stringify(resolvePackageUrl(pkg))}`,
    )

  globalThis.__TEST_LOCAL__ ??= {}
  for (const dep of localJsxImports) {
    globalThis.__TEST_LOCAL__[dep.key] = await loadComponent(dep.target, reactImpl)
  }

  const jsxRuntime = await import('react/jsx-runtime')
  globalThis.__TEST_REACT__ = reactImpl
  globalThis.__TEST_JSX__ = jsxRuntime
  const encoded = Buffer.from(`${rewritten}\n// instance=${moduleSeq++}`, 'utf8').toString('base64')
  const mod = await import(`data:text/javascript;base64,${encoded}`)
  return mod.default
}

function makeStyleElement(tag = 'div', extra = {}) {
  return {
    tagName: tag.toUpperCase(),
    style: {},
    dataset: {},
    isConnected: true,
    setAttribute: () => { },
    ...extra,
  }
}

function installBrowserEnv({ finePointer = true, chromium = true, reducedMotion = false, interactives = [] } = {}) {
  const listeners = new Map()
  const rootListeners = new Map()
  const rafQueue = new Map()
  let nextRafId = 1
  let lastImageData = null
  let scrollTop = 0

  const addL = (map) => (type, fn) => {
    if (!map.has(type)) map.set(type, new Set())
    map.get(type).add(fn)
  }
  const remL = (map) => (type, fn) => { map.get(type)?.delete(fn) }
  const fire = (map, type, event = {}) => {
    for (const fn of [...(map.get(type) ?? [])]) fn(event)
  }

  const rootClasses = new Set()
  const documentElement = {
    classList: {
      add: (c) => rootClasses.add(c),
      remove: (c) => rootClasses.delete(c),
      contains: (c) => rootClasses.has(c),
    },
    addEventListener: addL(rootListeners),
    removeEventListener: remL(rootListeners),
  }

  globalThis.window = globalThis
  globalThis.location = { protocol: 'http:', href: 'http://localhost/' }
  globalThis.innerWidth = 1440
  globalThis.innerHeight = 1000
  Object.defineProperty(globalThis, 'scrollY', { get: () => scrollTop, configurable: true })
  globalThis.scrollTo = ({ top }) => { scrollTop = top }
  globalThis.performance = { now: () => currentTime }
  let currentTime = 1000

  Object.defineProperty(globalThis, 'navigator', {
    value: { userAgent: chromium ? 'Mozilla/5.0 Chrome/130.0.0.0 Safari/537.36' : 'Mozilla/5.0 Firefox/132.0' },
    configurable: true,
  })
  globalThis.CSS = {
    supports: (prop, val) => chromium && prop === 'backdrop-filter' && val.startsWith('url('),
  }
  globalThis.Element = class MockElement { }
  globalThis.Node = class MockNode { }
  globalThis.Image = class MockImage {
    constructor() {
      this.complete = true
      this.naturalWidth = 1280
    }
    decode() { return Promise.resolve() }
  }
  globalThis.matchMedia = (query) => ({
    matches: query.includes('pointer: fine') ? finePointer : query.includes('reduce') ? reducedMotion : false,
    addEventListener: () => { },
    removeEventListener: () => { },
  })
  globalThis.getComputedStyle = (el) => ({
    borderRadius: el._borderRadius ?? '0px',
    visibility: el._visibility ?? 'visible',
    pointerEvents: el._pointerEvents ?? 'auto',
    opacity: el._opacity ?? '1',
  })
  globalThis.document = {
    documentElement,
    querySelectorAll: () => interactives,
    elementFromPoint: () => interactives[0] ?? null,
    createElement: (tag) => {
      if (tag === 'canvas') {
        return {
          width: 0,
          height: 0,
          getContext: () => ({
            createImageData: (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }),
            putImageData: (img) => { lastImageData = img },
          }),
          toDataURL: () => 'data:image/png;base64,MOCKMAP',
        }
      }
      return makeStyleElement(tag)
    },
  }
  globalThis.addEventListener = addL(listeners)
  globalThis.removeEventListener = remL(listeners)
  globalThis.requestAnimationFrame = (cb) => {
    const id = nextRafId++
    rafQueue.set(id, cb)
    return id
  }
  globalThis.cancelAnimationFrame = (id) => { rafQueue.delete(id) }
  globalThis.setTimeout = setTimeout
  globalThis.clearTimeout = clearTimeout

  return {
    rootClasses,
    listeners,
    rootListeners,
    getLastImageData: () => lastImageData,
    setScrollY: (y) => { scrollTop = y },
    getScrollY: () => scrollTop,
    advanceFrame: (dtMs = 16.67) => {
      currentTime += dtMs
      const pending = [...rafQueue.entries()]
      rafQueue.clear()
      for (const [, cb] of pending) cb(currentTime)
    },
    emitWindow: (type, ev) => fire(listeners, type, ev),
    emitRoot: (type, ev) => fire(rootListeners, type, ev),
    makeInteractive: ({ left, top, width, height, borderRadius = '0px' }) => {
      const el = Object.assign(new globalThis.Element(), {
        isConnected: true,
        _borderRadius: borderRadius,
        clicked: 0,
        click() { this.clicked += 1 },
        contains(node) { return node === this },
        getBoundingClientRect: () => ({ left, top, width, height, right: left + width, bottom: top + height }),
      })
      return el
    },
  }
}

function mountWithEffects(Component, refNodes) {
  const refs = []
  const cleanups = []
  const effects = []
  let refIdx = 0

  const fakeReact = {
    ...React,
    useState: (init) => [typeof init === 'function' ? init() : init, () => { }],
    useMemo: (fn) => fn(),
    useCallback: (fn) => fn,
    useRef: (init) => {
      const r = { current: refIdx < refNodes.length ? refNodes[refIdx] : init }
      refIdx += 1
      refs.push(r)
      return r
    },
    useEffect: (fn) => { effects.push(fn) },
    useLayoutEffect: (fn) => { effects.push(fn) },
  }

  return {
    fakeReact,
    runEffects: () => {
      for (const fn of effects) {
        const cleanup = fn()
        if (typeof cleanup === 'function') cleanups.push(cleanup)
      }
    },
    unmount: () => {
      for (const cleanup of cleanups) cleanup()
    },
  }
}

test('App static markup renders 6 portfolio sections, 5 backgrounds, canvas, and 6 scroll stops', async () => {
  installBrowserEnv()
  const App = await loadComponent('src/App.jsx')
  const html = renderToStaticMarkup(createElement(App))

  const expectedLinks = [
    ['#home', 'Home'],
    ['#about-and-education', 'About and Education'],
    ['#projects', 'Projects'],
    ['#skills', 'Skills'],
    ['#achievements', 'Achievements'],
    ['#get-in-touch', 'Get in Touch'],
  ]
  for (const [href, label] of expectedLinks) {
    assert.ok(html.includes(`href="${href}">${label}</a>`), `Missing nav link ${href}`)
    assert.ok(html.includes(`id="${href.slice(1)}" class="stop"`), `Missing scroll stop ${href}`)
  }
  assert.ok(!html.includes('#community'), 'Removed Community section should not render')
  for (let i = 0; i < 5; i += 1) {
    assert.ok(html.includes(`class="bg s${i}"`), `Missing background layer s${i}`)
  }
  assert.ok(html.includes('<canvas class="bg" width="1280" height="720"></canvas>'))
  assert.ok(html.includes('<h1>Vaibhav Kalani, Kalani Vaibhav</h1>'))
  assert.ok(html.includes('about-stage'))
  assert.ok(html.includes('about-chrome-shell'))
  assert.ok(html.includes('section-panel--about'))
  assert.ok(html.includes('<h2>About</h2>'))
  assert.ok(html.includes('projects-meteors-stage'))
  assert.ok(html.includes('<h2>Projects</h2>'))
  assert.ok(html.includes('/assets/meteor.png'))
  assert.equal((html.match(/class="project-meteor"/g) ?? []).length, 4)
  assert.ok(html.includes('skills-diagram'))
  assert.ok(html.includes('chrome-heading'))
  assert.ok(html.includes('<h2>Skills</h2>'))
  assert.ok(html.includes('skills-leader-svg'))
  assert.ok(html.includes('achievements-stage'))
  assert.ok(html.includes('achievements-chrome-shell'))
  assert.ok(html.includes('section-panel--achievements'))
  assert.ok(html.includes('<h2>Achievements</h2>'))
  assert.ok(html.includes('section-panel--contact'))
  assert.ok(html.includes('Computer and Communication Engineering undergraduate (2027)'))
  assert.ok(html.includes('B.Tech. in Computer and Communication Engineering'))
  assert.ok(html.includes('LNMIIT, Rajasthan'))
  assert.ok(html.includes('Cybros — Competitive Programming Club, LNMIIT.'))
  assert.ok(html.includes('ZeroWaste — Stopping food wastage'))
  assert.ok(html.includes('https://github.com/dancing-frog/zerowaste'))
  assert.ok(html.includes('Dayflow — HR Management and Analytics'))
  assert.ok(html.includes('Raseed — AI Receipt Manager and Financial Advisor'))
  assert.ok(html.includes('Phanes — Custom OS for Humanoid Robots'))
  assert.ok(html.includes('Programming Languages</h3>'))
  assert.ok(html.includes('Google Agentic AI Day'))
  assert.ok(html.includes('https://codeforces.com/profile/TunTunMausii'))
  assert.ok(html.includes('mailto:23ucc609@lnmiit.ac.in'))
  assert.ok(html.includes('+91 9350498106'))
  assert.ok(html.includes('contact-copy-trigger'))
  assert.ok(html.includes('contact-copy-toast'))
  assert.ok(html.includes('role="status"'))
  assert.ok(html.includes('https://www.linkedin.com/in/vaibhav-kalani-53b4a4376/'))
  assert.ok(html.includes('class="s6"'))
  assert.ok(html.includes('class="s6-moon"'))
  assert.ok(html.includes('class="s6-rim"'))
  assert.equal((html.match(/class="s6-star"/g) ?? []).length, 3)
  assert.ok(html.includes('class="s6-cat"'))
})

test('App scroll stage drives canvas bridge crossfade, transform-only space6 choreography, and cleanup', async () => {
  const env = installBrowserEnv()
  const bgs = Array.from({ length: 5 }, () => makeStyleElement('div'))
  let drawnCount = 0
  const canvas = makeStyleElement('canvas', {
    getContext: () => ({ drawImage: () => { drawnCount += 1 } }),
  })
  const s6Layers = Array.from({ length: 6 }, () => makeStyleElement('div'))
  const space6Node = makeStyleElement('div', { children: s6Layers })
  const secs = Array.from({ length: 6 }, () => makeStyleElement('section'))
  const stageNode = { children: [...bgs, canvas, space6Node, ...secs] }

  const harness = mountWithEffects(null, [stageNode])
  const App = await loadComponent('src/App.jsx', harness.fakeReact)
  App()
  harness.runEffects()

  // Initial rest on section 0 (Hero)
  assert.equal(canvas.style.visibility, 'hidden')
  assert.equal(space6Node.style.visibility, 'hidden')
  assert.equal(bgs[0].style.visibility, 'visible')
  assert.equal(secs[0].style.visibility, 'visible')
  assert.equal(secs[1].style.visibility, 'hidden')

  // Scroll into bridge 0 (Hero -> About)
  env.setScrollY(500)
  env.emitWindow('scroll')
  for (let i = 0; i < 30; i += 1) env.advanceFrame(16.67)
  assert.equal(canvas.style.visibility, 'visible')
  assert.ok(drawnCount > 0, 'Expected canvas frame blit during bridge')

  // Scroll into space5 -> space6 transition at 20% (Stage 1 sky wipe active, Achievements slides left in lockstep)
  env.setScrollY(4200)
  env.emitWindow('scroll')
  for (let i = 0; i < 50; i += 1) env.advanceFrame(16.67)
  assert.equal(canvas.style.visibility, 'hidden')
  assert.equal(space6Node.style.visibility, 'visible')
  assert.equal(space6Node.style.opacity, undefined, 'space6 must never use opacity fading')
  assert.equal(bgs[4].style.visibility, 'visible')
  assert.equal(bgs[4].style.opacity, 1, 'Achievements (space5) must stay 100% opaque under sky wipe')
  const skyMatch = s6Layers[0].style.transform.match(/^translate3d\(([-\d.]+)%, 0, 0\)$/)
  const achMatch = secs[4].style.transform.match(/^translate3d\(([-\d.]+)%, 0, 0\)$/)
  assert.ok(skyMatch, `Expected horizontal sky wipe transform, got ${s6Layers[0].style.transform}`)
  assert.ok(achMatch, `Expected horizontal Achievements exit transform, got ${secs[4].style.transform}`)
  const skyX = Number(skyMatch[1])
  const achX = Number(achMatch[1])
  assert.equal(secs[4].style.visibility, 'visible')
  assert.equal(secs[4].style.opacity, 1, 'Achievements must slide cleanly left without opacity fading')
  assert.ok(achX < 0, `Expected Achievements to slide left (x < 0), got ${achX}%`)
  assert.ok(Math.abs((skyX - achX) - 100) < 0.01, `Expected Achievements (${achX}%) to track sky edge (${skyX}%)`)

  // Scroll to settled Get in Touch (p = 5.0): all 4 stages landed at exact final positions
  env.setScrollY(5000)
  env.emitWindow('scroll')
  for (let i = 0; i < 60; i += 1) env.advanceFrame(16.67)
  assert.equal(bgs[4].style.visibility, 'hidden')
  assert.equal(secs[4].style.visibility, 'hidden')
  assert.equal(secs[4].style.pointerEvents, 'none')
  assert.equal(s6Layers[0].style.transform, 'translate3d(0.000%, 0, 0)')
  assert.equal(s6Layers[1].style.transform, 'translate3d(-50.000%, 0.000%, 0)')
  assert.equal(s6Layers[5].style.transform, 'translate3d(calc(-50% + 0.00vw), 0, 0)')
  for (const layer of s6Layers) {
    assert.equal(layer.style.opacity, undefined, 'No space6 child layer may fade opacity')
  }

  // Reverse scroll back to Achievements (p = 4.0): cleanly restores Achievements and hides space6
  env.setScrollY(4000)
  env.emitWindow('scroll')
  for (let i = 0; i < 60; i += 1) env.advanceFrame(16.67)
  assert.equal(space6Node.style.visibility, 'hidden')
  assert.equal(bgs[4].style.visibility, 'visible')
  assert.equal(bgs[4].style.opacity, 1)
  assert.equal(secs[4].style.visibility, 'visible')
  assert.equal(secs[4].style.opacity, 1)
  assert.equal(secs[4].style.transform, 'translate3d(0.000%, 0, 0)')
  assert.equal(secs[4].style.pointerEvents, 'auto')

  // Reverse scroll into Skills <-> Achievements bridge (p = 3.5): retains depth zoom for incoming transition
  env.setScrollY(3500)
  env.emitWindow('scroll')
  for (let i = 0; i < 60; i += 1) env.advanceFrame(16.67)
  assert.equal(secs[4].style.visibility, 'visible')
  assert.match(secs[4].style.transform, /^scale3d\(/)

  harness.unmount()
  assert.equal(env.listeners.get('scroll')?.size ?? 0, 0)
  assert.equal(env.listeners.get('resize')?.size ?? 0, 0)
})

test('App reduced-motion snaps Achievements and space6 cleanly at the midpoint without black-frame gap', async () => {
  const env = installBrowserEnv({ reducedMotion: true })
  const bgs = Array.from({ length: 5 }, () => makeStyleElement('div'))
  const canvas = makeStyleElement('canvas', { getContext: () => ({ drawImage: () => {} }) })
  const s6Layers = Array.from({ length: 6 }, () => makeStyleElement('div'))
  const space6Node = makeStyleElement('div', { children: s6Layers })
  const secs = Array.from({ length: 6 }, () => makeStyleElement('section'))
  const stageNode = { children: [...bgs, canvas, space6Node, ...secs] }

  const harness = mountWithEffects(null, [stageNode])
  const App = await loadComponent('src/App.jsx', harness.fakeReact)
  App()
  harness.runEffects()

  // Just below midpoint (p = 4.45): Achievements stays visible and centered before the reduced-motion snap
  env.setScrollY(4450)
  env.emitWindow('scroll')
  for (let i = 0; i < 60; i += 1) env.advanceFrame(16.67)
  assert.equal(bgs[4].style.visibility, 'visible')
  assert.equal(secs[4].style.visibility, 'visible')
  assert.equal(secs[4].style.transform, 'translate3d(0.000%, 0, 0)')
  assert.equal(s6Layers[0].style.transform, 'translate3d(100.000%, 0, 0)')

  // At midpoint (p = 4.50): Achievements and space5 hide in unison as space6 snaps into place
  env.setScrollY(4500)
  env.emitWindow('scroll')
  for (let i = 0; i < 60; i += 1) env.advanceFrame(16.67)
  assert.equal(bgs[4].style.visibility, 'hidden')
  assert.equal(secs[4].style.visibility, 'hidden')
  assert.equal(secs[4].style.pointerEvents, 'none')
  assert.equal(s6Layers[0].style.transform, 'translate3d(0.000%, 0, 0)')

  harness.unmount()
})

test('BlackHoleCursor disables completely on touch/coarse pointer and enables SVG displacement map on Chromium', async () => {
  installBrowserEnv({ finePointer: false })
  const CursorTouch = await loadComponent('src/BlackHoleCursor.jsx')
  assert.equal(renderToStaticMarkup(createElement(CursorTouch)), '')

  const env = installBrowserEnv({ finePointer: true, chromium: true })
  const CursorDesktop = await loadComponent('src/BlackHoleCursor.jsx')
  const html = renderToStaticMarkup(createElement(CursorDesktop))
  assert.ok(html.includes('id="blackhole-lens"'))
  assert.ok(html.includes('bh-lens--svg'))

  const map = env.getLastImageData()
  assert.ok(map, 'Expected 184x184 displacement map to be computed')
  assert.equal(map.width, 184)
  assert.equal(map.height, 184)

  const pixelAt = (x, y) => {
    const idx = (y * 184 + x) * 4
    return [map.data[idx], map.data[idx + 1], map.data[idx + 2], map.data[idx + 3]]
  }

  // Zone 1 (+x axis at r ~ 22px => x = 92 + 22 = 114, y = 92): strong negative R (< 128)
  const [rZ1] = pixelAt(114, 92)
  assert.ok(rZ1 < 80, `Expected strong negative displacement in Zone 1, got R=${rZ1}`)

  // Zone 2 (+x axis at u ~ 0.60 => r ~ 55px => x = 92 + 55 = 147, y = 92): positive R (> 170)
  const [rZ2] = pixelAt(147, 92)
  assert.ok(rZ2 > 170, `Expected positive inward-pull displacement in Zone 2, got R=${rZ2}`)

  // Edge safety: every pixel with u >= 0.94 must be exact neutral (128, 128, 128, 255)
  for (let y = 0; y < 184; y += 1) {
    for (let x = 0; x < 184; x += 1) {
      const r = Math.hypot(x + 0.5 - 92, y + 0.5 - 92)
      if (r / 92 >= 0.94) {
        assert.deepEqual(pixelAt(x, y), [128, 128, 128, 255])
      }
    }
  }

  // Firefox/Safari fallback omits SVG defs and renders fallback class
  installBrowserEnv({ finePointer: true, chromium: false })
  const CursorFallback = await loadComponent('src/BlackHoleCursor.jsx')
  const fbHtml = renderToStaticMarkup(createElement(CursorFallback))
  assert.ok(!fbHtml.includes('id="blackhole-lens"'))
  assert.ok(fbHtml.includes('bh-lens--fallback'))
})

test('BlackHoleCursor proximity snap halts distortion, keeps highlight horizontal, pulses on click, and cleans up', async () => {
  const env = installBrowserEnv({ finePointer: true, chromium: true })
  const navLink = env.makeInteractive({ left: 300, top: 20, width: 80, height: 24 })
  const meteorZone = Object.assign(env.makeInteractive({ left: 600, top: 400, width: 180, height: 180 }), {
    dataset: { cursor: 'no-lens' },
  })
  const interactives = [navLink, meteorZone]
  globalThis.document.querySelectorAll = () => interactives

  const lens = makeStyleElement('div')
  const rim = makeStyleElement('div')
  const shock = makeStyleElement('div')
  const core = makeStyleElement('div')
  const dot = makeStyleElement('div')
  const disp = { scale: { baseVal: 56 } }

  const harness = mountWithEffects(null, [lens, rim, shock, core, dot, disp])
  const Cursor = await loadComponent('src/BlackHoleCursor.jsx', harness.fakeReact)
  Cursor()
  harness.runEffects()

  assert.ok(env.rootClasses.has('bh-cursor-active'))

  // Free space move: optical lens visible, active scale = 56
  env.emitWindow('pointermove', { clientX: 100, clientY: 300, pointerType: 'mouse' })
  env.advanceFrame(16.67)
  assert.equal(lens.style.visibility, 'visible')
  assert.equal(disp.scale.baseVal, 56)
  assert.match(dot.style.transform, /translate3d\(100\.00px, 300\.00px, 0\)/)

  // Move within 20px below navLink (inside 26px proximity capture!):
  // distortion immediately stops (hidden + scale 0) and core stays strictly horizontal (no rotate)
  env.emitWindow('pointermove', { clientX: 340, clientY: 62, pointerType: 'mouse' })
  env.advanceFrame(16.67)
  assert.equal(lens.style.visibility, 'hidden')
  assert.equal(rim.style.visibility, 'hidden')
  assert.equal(disp.scale.baseVal, 0)
  assert.equal(core.dataset.snap, '1')
  assert.ok(!core.style.transform.includes('rotate('), `Expected horizontal snapped core, got ${core.style.transform}`)

  // Clicking in the magnetic margin triggers pulse shockwave and forwards click to navLink
  const outsideTarget = new globalThis.Node()
  env.emitWindow('pointerdown', { clientX: 340, clientY: 62, pointerType: 'mouse' })
  env.emitWindow('click', { button: 0, clientX: 340, clientY: 62, target: outsideTarget })
  env.advanceFrame(40)
  assert.equal(navLink.clicked, 1)
  assert.ok(parseFloat(shock.style.opacity) > 0.3, 'Expected visible click shockwave ring')
  assert.equal(disp.scale.baseVal, 0, 'Distortion must remain 0 during snapped click')

  // Hovering a large data-cursor="no-lens" meteor stops black-hole lensing without snapping
  env.emitWindow('pointermove', { clientX: 690, clientY: 490, pointerType: 'mouse' })
  env.advanceFrame(16.67)
  assert.equal(lens.style.visibility, 'hidden')
  assert.equal(rim.style.visibility, 'hidden')
  assert.equal(disp.scale.baseVal, 0)
  assert.equal(core.dataset.snap, '')

  // Moving back into open space after pulse settles restores resting optical lensing scale
  env.emitWindow('pointermove', { clientX: 120, clientY: 320, pointerType: 'mouse' })
  env.advanceFrame(420)
  assert.equal(lens.style.visibility, 'visible')
  assert.equal(disp.scale.baseVal, 56)

  // Unmount strips global cursor-hiding class and removes all window listeners
  harness.unmount()
  assert.ok(!env.rootClasses.has('bh-cursor-active'))
  assert.equal(env.listeners.get('pointermove')?.size ?? 0, 0)
  assert.equal(env.listeners.get('pointerover')?.size ?? 0, 0)
  assert.equal(env.listeners.get('pointerout')?.size ?? 0, 0)
  assert.equal(env.listeners.get('pointerdown')?.size ?? 0, 0)
  assert.equal(env.listeners.get('click')?.size ?? 0, 0)
})

test('BlackHoleCursor respects prefers-reduced-motion, touch fallback on hybrid devices, and viewport exit', async () => {
  const env = installBrowserEnv({ finePointer: true, chromium: true, reducedMotion: true })
  const lens = makeStyleElement('div'), rim = makeStyleElement('div'), shock = makeStyleElement('div')
  const core = makeStyleElement('div'), dot = makeStyleElement('div'), disp = { scale: { baseVal: 56 } }

  const harness = mountWithEffects(null, [lens, rim, shock, core, dot, disp])
  const Cursor = await loadComponent('src/BlackHoleCursor.jsx', harness.fakeReact)
  Cursor()
  harness.runEffects()

  // Reduced motion snaps body immediately without velocity stretch or click pulse
  env.emitWindow('pointermove', { clientX: 50, clientY: 50, pointerType: 'mouse' })
  env.advanceFrame(16.67)
  env.emitWindow('pointermove', { clientX: 400, clientY: 250, pointerType: 'mouse' })
  env.emitWindow('pointerdown', { clientX: 400, clientY: 250, pointerType: 'mouse' })
  env.advanceFrame(16.67)
  assert.match(core.style.transform, /translate3d\(400\.00px, 250\.00px, 0\)/)
  assert.ok(!core.style.transform.includes('rotate('))
  assert.equal(shock.style.opacity, '0')

  // Hybrid touch event hides cursor; mouseleave/blur also hides cursor cleanly
  env.emitWindow('pointermove', { clientX: 410, clientY: 250, pointerType: 'touch' })
  assert.equal(core.style.opacity, '0')
  env.emitRoot('mouseenter', { clientX: 410, clientY: 250 })
  assert.equal(core.style.opacity, '1')
  env.emitRoot('mouseleave')
  assert.equal(core.style.opacity, '0')
  harness.unmount()
})

test('Sterion TTF parses cleanly with all hero glyphs, finite beveled normals, and exact hanging-comma centering', async () => {
  const THREE = await import('three')
  const { TextGeometry } = await import('three-stdlib')
  const {
    HERO_COMMA,
    HERO_LINE_1,
    HERO_LINE_2,
    HERO_REQUIRED_GLYPHS,
    STERION_TEXT_OPTIONS,
    computeLockupLayout,
    computeResponsiveScale,
    parseSterionFont,
    smoothBevelNormals,
  } = await import('../src/heroChromeConfig.js')

  const buf = readFileSync(path.join(ROOT_DIR, 'public', 'fonts', 'Sterion.ttf'))
  const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength)
  const { fontData, font } = parseSterionFont(ab)

  assert.equal(fontData.familyName, 'Sterion')
  for (const ch of HERO_REQUIRED_GLYPHS) {
    assert.ok(fontData.glyphs[ch], `Missing Sterion glyph ${JSON.stringify(ch)}`)
  }

  const layout = computeLockupLayout(fontData)
  const geomOpts = { ...STERION_TEXT_OPTIONS, font }
  const g1 = new TextGeometry(HERO_LINE_1, geomOpts)
  const gc = new TextGeometry(HERO_COMMA, geomOpts)
  const g2 = new TextGeometry(HERO_LINE_2, geomOpts)

  for (const [name, g] of [['line1', g1], ['comma', gc], ['line2', g2]]) {
    g.computeBoundingBox()
    g.computeVertexNormals()
    const pos = g.attributes.position
    const norm = g.attributes.normal
    assert.ok(pos.count > 0, `Expected vertices for ${name}`)
    for (let i = 0; i < pos.count; i += 1) {
      assert.ok(Number.isFinite(pos.getX(i)) && Number.isFinite(pos.getY(i)) && Number.isFinite(pos.getZ(i)))
      assert.ok(Number.isFinite(norm.getX(i)) && Number.isFinite(norm.getY(i)) && Number.isFinite(norm.getZ(i)))
    }
    // Verify front & back cap normals are not inverted
    const maxZ = g.boundingBox.max.z
    const minZ = g.boundingBox.min.z
    const vA = new THREE.Vector3(), vB = new THREE.Vector3(), vC = new THREE.Vector3()
    const abV = new THREE.Vector3(), acV = new THREE.Vector3(), faceN = new THREE.Vector3()
    for (let i = 0; i < pos.count; i += 3) {
      vA.fromBufferAttribute(pos, i)
      vB.fromBufferAttribute(pos, i + 1)
      vC.fromBufferAttribute(pos, i + 2)
      abV.subVectors(vB, vA)
      acV.subVectors(vC, vA)
      faceN.crossVectors(abV, acV)
      if (faceN.lengthSq() > 1e-12) {
        if (Math.abs(vA.z - maxZ) < 1e-4 && Math.abs(vB.z - maxZ) < 1e-4 && Math.abs(vC.z - maxZ) < 1e-4) {
          assert.ok(faceN.z > 0, `Inverted front face in ${name}`)
        }
        if (Math.abs(vA.z - minZ) < 1e-4 && Math.abs(vB.z - minZ) < 1e-4 && Math.abs(vC.z - minZ) < 1e-4) {
          assert.ok(faceN.z < 0, `Inverted back face in ${name}`)
        }
      }
    }
  }

  // Hanging-comma optical centering: both names centered dead-on x = 0, comma hangs right of Line 1
  const line1Center = (g1.boundingBox.min.x + g1.boundingBox.max.x) / 2 + layout.line1OffsetX
  const line2Center = (g2.boundingBox.min.x + g2.boundingBox.max.x) / 2 + layout.line2OffsetX
  assert.ok(Math.abs(line1Center) < 1e-5, `Line 1 must center on x=0, got ${line1Center}`)
  assert.ok(Math.abs(line2Center) < 1e-5, `Line 2 must center on x=0, got ${line2Center}`)

  const line1RightEdge = g1.boundingBox.max.x + layout.line1OffsetX
  const commaLeftEdge = gc.boundingBox.min.x + layout.commaOffsetX
  assert.ok(commaLeftEdge > line1RightEdge, 'Comma must sit strictly right of Line 1 without overlapping')
  assert.ok(layout.line1BaselineY > layout.line2BaselineY, 'Line 1 must sit above Line 2')

  // Responsive viewport fit keeps full lockup (including hanging comma) inside both desktop & mobile viewports
  const desktopScale = computeResponsiveScale(11.0, 6.88, layout)
  const mobileScale = computeResponsiveScale(3.18, 6.88, layout)
  assert.ok(desktopScale * layout.lockupWidth < 11.0, 'Desktop scale must prevent horizontal clipping')
  assert.ok(mobileScale * layout.lockupWidth < 3.18, 'Mobile scale must prevent horizontal clipping')
  assert.ok(desktopScale > mobileScale, 'Desktop scale should exceed narrow mobile scale')

  // smoothBevelNormals smooths curved bevel rings while preserving finite normals and zero cap distortion
  const smoothedComma = smoothBevelNormals(gc)
  assert.equal(smoothedComma.userData.creasedNormalsApplied, true)
  const smNorm = smoothedComma.attributes.normal
  for (let i = 0; i < smNorm.count; i += 1) {
    assert.ok(Number.isFinite(smNorm.getX(i)) && Number.isFinite(smNorm.getY(i)) && Number.isFinite(smNorm.getZ(i)))
  }
  smoothedComma.dispose()

  g1.dispose()
  gc.dispose()
  g2.dispose()
})

test('CustomShaderMaterial liquid-chrome configuration extends MeshPhysicalMaterial with zero glow and clean fallback', async () => {
  const THREE = await import('three')
  const { default: VanillaCSM } = await import('three-custom-shader-material/vanilla')
  const {
    CANVAS_RESIZE_CONFIG,
    CHROME_MATERIAL_PARAMS,
    CHROME_SWEEP_FRAGMENT_SHADER,
    CHROME_SWEEP_PATCH_MAP,
    CHROME_SWEEP_VERTEX_SHADER,
    computeSingleLineLayout,
    createChromeBorderGeometry,
    createChromeSweepUniforms,
    parseSterionFont,
  } = await import('../src/heroChromeConfig.js')

  assert.equal(CHROME_MATERIAL_PARAMS.color, '#ffffff')
  assert.equal(CHROME_MATERIAL_PARAMS.metalness, 1.0)
  assert.equal(CHROME_MATERIAL_PARAMS.roughness, 0.035)
  assert.equal(CHROME_MATERIAL_PARAMS.clearcoat, 1.0)
  assert.equal(CHROME_MATERIAL_PARAMS.clearcoatRoughness, 0.02)
  assert.equal(CHROME_MATERIAL_PARAMS.envMapIntensity, 2.4)

  const uniforms = createChromeSweepUniforms()
  const mat = new VanillaCSM({
    baseMaterial: THREE.MeshPhysicalMaterial,
    vertexShader: CHROME_SWEEP_VERTEX_SHADER,
    fragmentShader: CHROME_SWEEP_FRAGMENT_SHADER,
    patchMap: CHROME_SWEEP_PATCH_MAP,
    uniforms,
    ...CHROME_MATERIAL_PARAMS,
  })
  assert.equal(mat.type, 'MeshPhysicalMaterial')
  assert.equal(mat.metalness, 1.0)
  assert.equal(mat.clearcoat, 1.0)
  assert.ok(CHROME_SWEEP_FRAGMENT_SHADER.includes('#38f2ff'))
  assert.ok(CHROME_SWEEP_FRAGMENT_SHADER.includes('#6e8bff'))
  assert.ok(CHROME_SWEEP_FRAGMENT_SHADER.includes('#ffffff'))
  assert.ok(CHROME_SWEEP_FRAGMENT_SHADER.includes('#d66bff'))
  assert.ok(CHROME_SWEEP_FRAGMENT_SHADER.includes('#ff5ec4'))
  assert.ok(CHROME_SWEEP_FRAGMENT_SHADER.includes('heroDarkCore'), 'Expected periodic dark liquid-chrome streak pass')
  assert.ok(CHROME_SWEEP_FRAGMENT_SHADER.includes('heroDarkRainbowEdge'), 'Expected subtle rainbow fringe on dark streak')
  assert.ok(CHROME_SWEEP_FRAGMENT_SHADER.includes('csm_SweepGain'), 'Expected specular attenuation multiplier for dark streak contrast')

  // Guard against GLSL identifier collisions with Three.js's expanded physical vertex/fragment main()
  const expandIncludes = (src) => {
    let out = src
    for (let pass = 0; pass < 8; pass += 1) {
      const next = out.replace(/#include\s+<([\w\d_]+)>/g, (_, name) => THREE.ShaderChunk[name] ?? '')
      if (next === out) break
      out = next
    }
    return out
  }
  const baseVert = expandIncludes(THREE.ShaderLib.physical.vertexShader)
  const baseFrag = expandIncludes(THREE.ShaderLib.physical.fragmentShader)
  const extractMainAndTopLevelDecls = (glsl) => {
    const mainStart = glsl.search(/void\s+main\s*\(\s*\)\s*\{/)
    const mainBody = mainStart >= 0 ? glsl.slice(mainStart) : glsl
    const topDecls = [...glsl.slice(0, Math.max(0, mainStart)).matchAll(/^\s*(?:uniform|varying)\s+\w+\s+([A-Za-z_]\w*)\b/gm)].map((m) => m[1])
    const mainDecls = [...mainBody.matchAll(/\b(?:float|int|bool|vec[234]|mat[234])\s+([A-Za-z_]\w*)\b/g)].map((m) => m[1])
    return [...topDecls, ...mainDecls].filter((name) => !name.startsWith('csm_'))
  }
  for (const name of extractMainAndTopLevelDecls(CHROME_SWEEP_VERTEX_SHADER)) {
    assert.ok(!new RegExp(`\\b${name}\\b`).test(baseVert), `Vertex shader identifier collides with Three.js: ${name}`)
  }
  for (const name of extractMainAndTopLevelDecls(CHROME_SWEEP_FRAGMENT_SHADER)) {
    assert.ok(!new RegExp(`\\b${name}\\b`).test(baseFrag), `Fragment shader identifier collides with Three.js: ${name}`)
  }
  mat.dispose()

  // Headless / no-WebGL fallback renders accessible sr-only h1 + stacked hanging-comma fallback
  installBrowserEnv()
  const ChromeHeroText = await loadComponent('src/ChromeHeroText.jsx')
  assert.equal(CANVAS_RESIZE_CONFIG.scroll, false, 'Canvas resize must disable scroll re-measuring under CSS scale3d zoom')
  assert.equal(CANVAS_RESIZE_CONFIG.offsetSize, true, 'Canvas resize must use untransformed offsetSize under CSS scale3d zoom')
  const heroSrc = readFileSync(path.join(ROOT_DIR, 'src', 'ChromeHeroText.jsx'), 'utf8')
  const headingSrc = readFileSync(path.join(ROOT_DIR, 'src', 'ChromeSectionHeading.jsx'), 'utf8')
  const borderSrc = readFileSync(path.join(ROOT_DIR, 'src', 'ChromeFrameBorder.jsx'), 'utf8')
  assert.match(heroSrc, /resize=\{CANVAS_RESIZE_CONFIG\}/)
  assert.match(headingSrc, /resize=\{CANVAS_RESIZE_CONFIG\}/)
  assert.match(borderSrc, /resize=\{CANVAS_RESIZE_CONFIG\}/)
  const html = renderToStaticMarkup(createElement(ChromeHeroText, { title: 'Vaibhav Kalani, Kalani Vaibhav' }))

  // Single-line 3D chrome heading layout & fallback for About, Skills, and Achievements (zero pill)
  const sterionBuf = readFileSync(path.join(ROOT_DIR, 'public', 'fonts', 'Sterion.ttf'))
  const { fontData } = parseSterionFont(sterionBuf.buffer.slice(sterionBuf.byteOffset, sterionBuf.byteOffset + sterionBuf.byteLength))
  const skillsHeadingLayout = computeSingleLineLayout(fontData, 'Skills')
  const aboutHeadingLayout = computeSingleLineLayout(fontData, 'About')
  const achievementsHeadingLayout = computeSingleLineLayout(fontData, 'Achievements')
  assert.ok(skillsHeadingLayout.width > 5 && skillsHeadingLayout.height > 0.9)
  assert.ok(aboutHeadingLayout.width > 5 && aboutHeadingLayout.height > 0.9)
  assert.ok(achievementsHeadingLayout.width > 12 && achievementsHeadingLayout.height > 0.9)
  const ChromeSectionHeading = await loadComponent('src/ChromeSectionHeading.jsx')
  const headingHtml = renderToStaticMarkup(createElement(ChromeSectionHeading, { title: 'Skills', active: true }))
  assert.ok(headingHtml.includes('<h2>Skills</h2>'))
  assert.ok(headingHtml.includes('chrome-heading-fallback'))
  assert.ok(!headingHtml.includes('skills-diagram-heading'))
  const achHeadingHtml = renderToStaticMarkup(createElement(ChromeSectionHeading, { title: 'Achievements', active: true }))
  assert.ok(achHeadingHtml.includes('<h2>Achievements</h2>'))
  assert.ok(achHeadingHtml.includes('chrome-heading-fallback'))

  // 3D beveled metallic border geometry for About panel has finite normals and exact dimensions
  const borderGeom = createChromeBorderGeometry(800, 320, 14)
  borderGeom.computeBoundingBox()
  const bb = borderGeom.boundingBox
  assert.ok(bb.max.x - bb.min.x > 808 && bb.max.x - bb.min.x < 814)
  assert.ok(bb.max.y - bb.min.y > 328 && bb.max.y - bb.min.y < 334)
  const bPos = borderGeom.attributes.position
  const bNorm = borderGeom.attributes.normal
  assert.ok(bPos.count > 1000)
  for (let i = 0; i < bPos.count; i += 1) {
    assert.ok(Number.isFinite(bPos.getX(i)) && Number.isFinite(bPos.getY(i)) && Number.isFinite(bPos.getZ(i)))
    assert.ok(Number.isFinite(bNorm.getX(i)) && Number.isFinite(bNorm.getY(i)) && Number.isFinite(bNorm.getZ(i)))
  }
  borderGeom.dispose()
  assert.ok(html.includes('class="sr-only"'))
  assert.ok(html.includes('<h1>Vaibhav Kalani, Kalani Vaibhav</h1>'))
  assert.ok(html.includes('class="hero-fallback"'))
  assert.ok(html.includes('Vaibhav Kalani<span class="hero-fallback-comma">,</span>'))
  assert.ok(html.includes('>Kalani Vaibhav</span>'))

  // Pointer parallax listener registers when WebGL is present and cleans up cleanly on unmount
  const envWebGL = installBrowserEnv({ reducedMotion: false })
  const origCreateEl = globalThis.document.createElement
  globalThis.document.createElement = (tag) => {
    if (tag === 'canvas') {
      return {
        width: 0,
        height: 0,
        getContext: (kind) => (kind === 'webgl2' || kind === 'webgl' ? { getParameter: () => 'WebGL 2.0' } : null),
      }
    }
    return origCreateEl(tag)
  }
  const origFetch = globalThis.fetch
  globalThis.fetch = () => new Promise(() => { })
  try {
    const harness = mountWithEffects(null, [])
    const HeroWithEffects = await loadComponent('src/ChromeHeroText.jsx', harness.fakeReact)
    HeroWithEffects({ title: 'Vaibhav Kalani, Kalani Vaibhav', scrollProgressRef: { current: 0 } })
    harness.runEffects()
    assert.equal(envWebGL.listeners.get('pointermove')?.size ?? 0, 1)
    assert.equal(envWebGL.listeners.get('blur')?.size ?? 0, 1)
    assert.equal(envWebGL.rootListeners.get('mouseleave')?.size ?? 0, 1)
    harness.unmount()
    assert.equal(envWebGL.listeners.get('pointermove')?.size ?? 0, 0)
    assert.equal(envWebGL.listeners.get('blur')?.size ?? 0, 0)
    assert.equal(envWebGL.rootListeners.get('mouseleave')?.size ?? 0, 0)
  } finally {
    globalThis.fetch = origFetch
  }
})

test('parseAboutSection extracts summary, highlights, education, and leadership cleanly from portfolio.md', async () => {
  const { parseAboutSection, parseInlineSegments } = await import('../src/aboutSection.js')

  assert.deepEqual(parseInlineSegments(''), [])
  assert.deepEqual(parseInlineSegments('Plain **Bold** tail'), [
    { text: 'Plain ', bold: false },
    { text: 'Bold', bold: true },
    { text: ' tail', bold: false },
  ])
  assert.deepEqual(parseAboutSection(''), { title: '', summary: [], highlights: [], subsections: [] })

  const aboutRaw = PORTFOLIO_MD.split(/^## /m)[1]
  const parsed = parseAboutSection(aboutRaw)

  assert.equal(parsed.title, 'About and Education')
  assert.equal(parsed.summary.length, 1)
  assert.match(parsed.summary[0], /Computer and Communication Engineering undergraduate \(2027\)/)
  assert.deepEqual(parsed.highlights, [
    { value: '800+', label: 'DSA Problems Solved' },
    { value: '1635', label: 'Peak Codeforces Rating' },
  ])
  assert.deepEqual(parsed.subsections.map((s) => s.heading), ['Education', 'Leadership'])

  const eduItem = parsed.subsections[0].items[0]
  assert.equal(eduItem.type, 'paragraph')
  assert.equal(eduItem.lines.length, 2)
  assert.deepEqual(eduItem.lines[0][0], { text: 'B.Tech. in Computer and Communication Engineering', bold: true })
  assert.equal(eduItem.lines[0][1].text, ' — Expected 2027')
  assert.equal(eduItem.lines[1][0].text, 'LNMIIT, Rajasthan')

  const leadItem = parsed.subsections[1].items[0]
  assert.equal(leadItem.type, 'bullet')
  assert.deepEqual(leadItem.lines[0][0], { text: 'Coordinator', bold: true })
  assert.equal(leadItem.lines[0][1].text, ', Cybros — Competitive Programming Club, LNMIIT.')
})

test('parseMarkdownSection parses headings, lists, bold, italic, and links across Projects, Skills, Achievements, and Get in Touch', async () => {
  const {
    copyTextToClipboard,
    extractCopyableContact,
    parseInlineNodes,
    parseKeyValueList,
    parseMarkdownSection,
    parseProjectsSection,
  } = await import('../src/markdownSection.js')

  assert.deepEqual(parseInlineNodes(''), [])
  assert.deepEqual(parseMarkdownSection(''), { title: '', blocks: [] })
  assert.deepEqual(parseProjectsSection(''), { title: '', projects: [] })
  assert.deepEqual(parseKeyValueList(''), { title: '', rows: [] })
  assert.deepEqual(parseInlineNodes('See **bold**, *em*, and [Link](https://example.com).'), [
    { type: 'text', value: 'See ' },
    { type: 'strong', value: 'bold' },
    { type: 'text', value: ', ' },
    { type: 'em', value: 'em' },
    { type: 'text', value: ', and ' },
    { type: 'link', label: 'Link', href: 'https://example.com' },
    { type: 'text', value: '.' },
  ])

  const rawSections = PORTFOLIO_MD.split(/^## /m)
  const projects = parseMarkdownSection(rawSections[2])
  assert.equal(projects.title, 'Projects')
  assert.equal(projects.blocks.filter((b) => b.type === 'heading').length, 4)
  assert.equal(projects.blocks.filter((b) => b.type === 'list').length, 4)

  const structuredProjects = parseProjectsSection(rawSections[2])
  assert.deepEqual(
    structuredProjects.projects.map((p) => p.shortName),
    ['ZeroWaste', 'Dayflow', 'Raseed', 'Phanes'],
  )
  assert.equal(structuredProjects.projects[0].links.length, 3)
  assert.equal(structuredProjects.projects[0].bullets.length, 3)
  assert.equal(structuredProjects.projects[0].technologies?.label, 'Technologies:')
  assert.equal(structuredProjects.projects[1].bullets.length, 5)

  const skills = parseMarkdownSection(rawSections[3])
  assert.equal(skills.title, 'Skills')
  assert.equal(skills.blocks.length, 1)
  assert.equal(skills.blocks[0].type, 'list')
  assert.equal(skills.blocks[0].items.length, 7)

  const structuredSkills = parseKeyValueList(rawSections[3])
  assert.equal(structuredSkills.rows.length, 7)
  assert.equal(structuredSkills.rows[0].label, 'Programming Languages:')

  const achievements = parseMarkdownSection(rawSections[4])
  assert.equal(achievements.title, 'Achievements')
  assert.equal(achievements.blocks[0].items.length, 3)

  const contact = parseMarkdownSection(rawSections[5])
  assert.equal(contact.title, 'Get in Touch')
  assert.equal(contact.blocks[0].items.length, 4)

  const structuredContact = parseKeyValueList(rawSections[5])
  assert.equal(structuredContact.rows.filter((r) => r.label).length, 2)
  assert.equal(structuredContact.rows.filter((r) => !r.label).length, 2)

  // Contact click-to-copy extraction & clipboard helper
  const emailContact = extractCopyableContact(structuredContact.rows[0])
  const phoneContact = extractCopyableContact(structuredContact.rows[1])
  assert.deepEqual(emailContact, {
    kind: 'email',
    toastMessage: 'Email copied to clipboard',
    title: 'Click to copy email',
    displayText: '23ucc609@lnmiit.ac.in',
    copyText: '23ucc609@lnmiit.ac.in',
    href: 'mailto:23ucc609@lnmiit.ac.in',
  })
  assert.deepEqual(phoneContact, {
    kind: 'phone',
    toastMessage: 'Phone number copied to clipboard',
    title: 'Click to copy phone number',
    displayText: '+91 9350498106',
    copyText: '+91 9350498106',
    href: null,
  })
  assert.equal(extractCopyableContact(structuredContact.rows[2]), null)
  assert.equal(extractCopyableContact({ label: 'Location:', nodes: [{ type: 'text', value: 'Jaipur' }] }), null)
  assert.equal(extractCopyableContact({ label: 'Email:', nodes: [] }), null)

  assert.equal(await copyTextToClipboard(''), false)
  let writtenText = ''
  const prevNavDesc = Object.getOwnPropertyDescriptor(globalThis, 'navigator')
  Object.defineProperty(globalThis, 'navigator', {
    value: { clipboard: { writeText: async (text) => { writtenText = text } } },
    configurable: true,
  })
  try {
    assert.equal(await copyTextToClipboard('23ucc609@lnmiit.ac.in'), true)
    assert.equal(writtenText, '23ucc609@lnmiit.ac.in')
  } finally {
    if (prevNavDesc) Object.defineProperty(globalThis, 'navigator', prevNavDesc)
  }

  // Fallback execCommand('copy') when navigator.clipboard is unavailable
  let appended = null
  let removed = null
  let selected = false
  const prevDoc = globalThis.document
  Object.defineProperty(globalThis, 'navigator', { value: {}, configurable: true })
  globalThis.document = {
    body: {
      appendChild: (node) => { appended = node },
      removeChild: (node) => { removed = node },
    },
    createElement: () => ({
      value: '',
      style: {},
      setAttribute: () => { },
      select: () => { selected = true },
    }),
    execCommand: (cmd) => cmd === 'copy',
  }
  try {
    assert.equal(await copyTextToClipboard('+91 9350498106'), true)
    assert.equal(appended?.value, '+91 9350498106')
    assert.equal(selected, true)
    assert.equal(removed, appended)
  } finally {
    globalThis.document = prevDoc
    if (prevNavDesc) Object.defineProperty(globalThis, 'navigator', prevNavDesc)
  }
})

test('skillsDiagram projects cover anchors accurately and computes non-overlapping bent leader lines', async () => {
  const { parseKeyValueList } = await import('../src/markdownSection.js')
  const { buildSkillsDiagramLayout, projectCoverPoint, stripTrailingColon } = await import('../src/skillsDiagram.js')

  assert.equal(stripTrailingColon('Cloud and AWS:'), 'Cloud and AWS')
  assert.deepEqual(buildSkillsDiagramLayout([], 1440, 900).callouts, [])

  // Exact CSS background-size: cover mapping across 16:9, 16:10, and 21:9
  const p16x9 = projectCoverPoint(0.5, 0.5, 1920, 1080)
  assert.deepEqual(p16x9, { x: 960, y: 540 })
  const p16x10 = projectCoverPoint(0.618, 0.255, 1440, 900)
  assert.ok(Math.abs(p16x10.x - (-80 + 0.618 * 1600)) < 1e-6)
  assert.ok(Math.abs(p16x10.y - 0.255 * 900) < 1e-6)
  const p21x9 = projectCoverPoint(0.5, 0.25, 2560, 1080)
  assert.ok(Math.abs(p21x9.x - 1280) < 1e-6)
  assert.ok(Math.abs(p21x9.y - (-180 + 0.25 * 1440)) < 1e-6)

  const skillsRaw = PORTFOLIO_MD.split(/^## /m)[3]
  const { rows } = parseKeyValueList(skillsRaw)

  for (const [vw, vh] of [[1440, 900], [1280, 720]]) {
    const layout = buildSkillsDiagramLayout(rows, vw, vh)
    assert.equal(layout.mode, 'diagram')
    assert.equal(layout.callouts.length, 7)

    const lefts = layout.callouts.filter((c) => c.side === 'left')
    const rights = layout.callouts.filter((c) => c.side === 'right')
    assert.equal(lefts.length, 3)
    assert.equal(rights.length, 4)

    const revealIndices = layout.callouts.map((c) => c.revealIndex).sort((a, b) => a - b)
    assert.deepEqual(revealIndices, [0, 1, 2, 3, 4, 5, 6], 'Every callout must have a unique sequential stagger index')

    for (const c of layout.callouts) {
      assert.equal(c.points.length, 3, 'Each bent leader line must have 3 points')
      const [p0, p1, p2] = c.points
      assert.equal(p1.y, p2.y, 'Outer leader leg must be strictly horizontal')
      assert.notEqual(p0.y, p1.y, 'Inner leader leg must angle away from anchor')
      assert.ok(c.labelX >= 0 && c.labelX + layout.labelWidth <= vw, 'Label must stay within viewport X')
      assert.ok(c.labelY > 100 && c.labelY < vh - 20, 'Label must stay below nav/heading and inside viewport Y')
      if (c.side === 'left') {
        assert.ok(c.labelX + layout.labelWidth < c.anchor.x, 'Left label must stay clear of spacecraft anchor')
      } else {
        assert.ok(c.labelX > c.anchor.x, 'Right label must stay clear of spacecraft anchor')
      }
    }

    // Verify vertical spacing & strict monotonicity on both sides (zero crossings / overlap)
    for (const group of [lefts, rights]) {
      for (let i = 1; i < group.length; i += 1) {
        assert.ok(group[i].anchor.y > group[i - 1].anchor.y, 'Anchors must remain strictly top-to-bottom')
        assert.ok(group[i].labelY - group[i - 1].labelY >= 120, 'Adjacent labels must maintain clear vertical gap')
      }
    }
  }

  // Narrow mobile viewport cleanly switches to compact single-viewport layout
  const mobile = buildSkillsDiagramLayout(rows, 390, 844)
  assert.equal(mobile.mode, 'compact')
  assert.equal(mobile.callouts.length, 7)
})

test('projectMeteors elastic physics preserves kinetic energy, prevents overlap, respects stopped meteor and clamped card', async () => {
  const {
    computeArenaBounds,
    computeDetailCardRect,
    createInitialMeteors,
    repositionMeteorsOnResize,
    stepMeteors,
  } = await import('../src/projectMeteors.js')

  // Verify transparent meteor.png asset exists and has valid PNG signature
  const meteorBytes = readFileSync(path.join(ROOT_DIR, 'src', 'assets', 'meteor.png'))
  assert.deepEqual([...meteorBytes.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10])

  const vw = 1440
  const vh = 900
  const bounds = computeArenaBounds(vw, vh)
  const meteors = createInitialMeteors(4, vw, vh)
  assert.equal(meteors.length, 4)

  const totalEnergy = (arr, skipIdx = -1) =>
    arr.reduce((sum, m, idx) => (idx === skipIdx ? sum : sum + m.vx * m.vx + m.vy * m.vy), 0)

  const initialE = totalEnergy(meteors)
  assert.ok(initialE > 0)

  // Simulate 600 frames (10 seconds) of free elastic bouncing
  for (let frame = 0; frame < 600; frame += 1) {
    stepMeteors(meteors, 1 / 60, bounds)
    for (const m of meteors) {
      assert.ok(m.x - m.r >= bounds.left - 0.1 && m.x + m.r <= bounds.right + 0.1, 'Meteor breached X walls')
      assert.ok(m.y - m.r >= bounds.top - 0.1 && m.y + m.r <= bounds.bottom + 0.1, 'Meteor breached Y walls')
    }
    for (let i = 0; i < meteors.length; i += 1) {
      for (let j = i + 1; j < meteors.length; j += 1) {
        const dist = Math.hypot(meteors[j].x - meteors[i].x, meteors[j].y - meteors[i].y)
        assert.ok(dist >= meteors[i].r + meteors[j].r - 0.5, `Meteors ${i} and ${j} overlapped (dist=${dist})`)
      }
    }
  }
  const afterFreeE = totalEnergy(meteors)
  assert.ok(Math.abs(afterFreeE - initialE) / initialE < 1e-6, 'Elastic bouncing must not lose momentum/energy')

  // Hover-stop meteor 0 with an open detail screen directly over it: meteor 0 freezes, others bounce clear
  const frozenX = meteors[0].x
  const frozenY = meteors[0].y
  const cardRect = computeDetailCardRect(frozenX, frozenY, 450, 310, vw, vh)
  const movingEBefore = totalEnergy(meteors, 0)
  for (let frame = 0; frame < 300; frame += 1) {
    stepMeteors(meteors, 1 / 60, bounds, { pausedIndex: 0, obstacleRect: cardRect })
    assert.equal(meteors[0].x, frozenX, 'Stopped meteor X must remain fixed')
    assert.equal(meteors[0].y, frozenY, 'Stopped meteor Y must remain fixed')
    for (let i = 1; i < meteors.length; i += 1) {
      const m = meteors[i]
      const distToStopped = Math.hypot(m.x - frozenX, m.y - frozenY)
      assert.ok(distToStopped >= m.r + meteors[0].r - 0.5, 'Moving meteor overlapped stopped meteor')
      const cx = Math.max(cardRect.left, Math.min(cardRect.right, m.x))
      const cy = Math.max(cardRect.top, Math.min(cardRect.bottom, m.y))
      assert.ok(Math.hypot(m.x - cx, m.y - cy) >= m.r - 1, 'Moving meteor overlapped open detail card')
    }
  }
  const movingEAfter = totalEnergy(meteors, 0)
  assert.ok(Math.abs(movingEAfter - movingEBefore) / movingEBefore < 1e-6, 'Remaining meteors must preserve kinetic energy')

  // Card clamping keeps detail overlay strictly inside viewport from every extreme corner
  for (const [cx, cy] of [[0, 0], [vw, 0], [0, vh], [vw, vh]]) {
    const clamped = computeDetailCardRect(cx, cy, 450, 320, vw, vh)
    assert.ok(clamped.left >= 16 && clamped.right <= vw - 16)
    assert.ok(clamped.top >= bounds.top - 12 && clamped.bottom <= vh - 16)
  }

  // Resize from desktop to mobile keeps zero overlaps
  const mobileBounds = repositionMeteorsOnResize(meteors, 390, 844)
  for (let i = 0; i < meteors.length; i += 1) {
    assert.ok(meteors[i].x - meteors[i].r >= mobileBounds.left - 0.1)
    assert.ok(meteors[i].x + meteors[i].r <= mobileBounds.right + 0.1)
    for (let j = i + 1; j < meteors.length; j += 1) {
      assert.ok(Math.hypot(meteors[j].x - meteors[i].x, meteors[j].y - meteors[i].y) >= meteors[i].r + meteors[j].r - 0.5)
    }
  }
})

