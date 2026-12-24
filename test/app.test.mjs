import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import React, { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { transformWithOxc } from 'vite'

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const PORTFOLIO_MD = readFileSync(path.join(ROOT_DIR, 'src', 'portfolio.md'), 'utf8')
let moduleSeq = 0

async function loadComponent(relPath, reactImpl = React) {
  const fullPath = path.join(ROOT_DIR, relPath)
  const raw = readFileSync(fullPath, 'utf8')
  const { code } = await transformWithOxc(raw, fullPath, { lang: 'jsx' })

  const rewritten = code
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
  globalThis.Element = class MockElement {}
  globalThis.Node = class MockNode {}
  globalThis.Image = class MockImage {
    constructor() {
      this.complete = true
      this.naturalWidth = 1280
    }
    decode() { return Promise.resolve() }
  }
  globalThis.matchMedia = (query) => ({
    matches: query.includes('pointer: fine') ? finePointer : query.includes('reduce') ? reducedMotion : false,
    addEventListener: () => {},
    removeEventListener: () => {},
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
    useState: (init) => [typeof init === 'function' ? init() : init, () => {}],
    useMemo: (fn) => fn(),
    useRef: (init) => {
      const r = { current: refIdx < refNodes.length ? refNodes[refIdx] : init }
      refIdx += 1
      refs.push(r)
      return r
    },
    useEffect: (fn) => { effects.push(fn) },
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

  // Scroll into space5 -> space6 transition at 20% (Stage 1 sky wipe active, Achievements stays 100% opaque)
  env.setScrollY(4200)
  env.emitWindow('scroll')
  for (let i = 0; i < 50; i += 1) env.advanceFrame(16.67)
  assert.equal(canvas.style.visibility, 'hidden')
  assert.equal(space6Node.style.visibility, 'visible')
  assert.equal(space6Node.style.opacity, undefined, 'space6 must never use opacity fading')
  assert.equal(bgs[4].style.visibility, 'visible')
  assert.equal(bgs[4].style.opacity, 1, 'Achievements (space5) must stay 100% opaque under sky wipe')
  assert.match(s6Layers[0].style.transform, /translate3d\(/)

  // Scroll to settled Get in Touch (p = 5.0): all 4 stages landed at exact final positions
  env.setScrollY(5000)
  env.emitWindow('scroll')
  for (let i = 0; i < 60; i += 1) env.advanceFrame(16.67)
  assert.equal(bgs[4].style.visibility, 'hidden')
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

  harness.unmount()
  assert.equal(env.listeners.get('scroll')?.size ?? 0, 0)
  assert.equal(env.listeners.get('resize')?.size ?? 0, 0)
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
  const interactives = [navLink]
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

  // Unmount strips global cursor-hiding class and removes all window listeners
  harness.unmount()
  assert.ok(!env.rootClasses.has('bh-cursor-active'))
  assert.equal(env.listeners.get('pointermove')?.size ?? 0, 0)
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

