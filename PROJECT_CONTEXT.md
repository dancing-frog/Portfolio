# Project Context — Vaibhav Kalani Portfolio

> **Maintenance Rule (for developers & AI agents):** Every time any change is made to this project (files added, edited, renamed, or deleted), update this file so it **only reflects the latest version of the current files** — remove references to deleted or obsolete files/behavior and update details in place rather than appending historical changelogs.

---

## 1. Overview

- **Project:** Personal portfolio website for **Vaibhav Kalani** (B.Tech. Computer and Communication Engineering, Class of 2027, LNMIIT Rajasthan).
- **Repository:** `https://github.com/dancing-frog/Portfolio.git` (`main` branch).
- **Stack:** React 19 + Vite 8, plain JavaScript/JSX (`"type": "module"`), vanilla CSS, Oxlint, Node built-in test runner (`node --test`).
- **Content Source of Truth:** All resume/portfolio copy lives in `src/portfolio.md` (populated from `Resume_Vaibhav_Kalani.pdf`, including extracted hyperlinks).

---

## 2. Current File Structure (Latest Files Only)

```text
.
├── .gitignore
├── .oxlintrc.json
├── index.html
├── package.json
├── package-lock.json
├── PROJECT_CONTEXT.md
├── vite.config.js
├── public/
│   └── frames/
│       ├── 0/   (00.webp … 95.webp — Hero ↔ About 1280×720 frames)
│       ├── 1/   (00.webp … 95.webp — About ↔ Projects 1280×720 frames)
│       ├── 2/   (00.webp … 95.webp — Projects ↔ Skills 1280×720 frames)
│       └── 3/   (00.webp … 95.webp — Skills ↔ Achievements 1280×720 frames)
├── src/
│   ├── App.jsx
│   ├── BlackHoleCursor.jsx
│   ├── index.css
│   ├── main.jsx
│   ├── portfolio.md
│   └── assets/
│       ├── about.jpg
│       ├── achievements.jpg
│       ├── projects.jpg
│       ├── skills.jpg
│       └── space1.jpg
└── test/
    └── app.test.mjs
```

---

## 3. Tech Stack, Dependencies & Commands (`package.json`)

- **Dependencies (2):** `react` (`^19.3.1`), `react-dom` (`^19.3.1`)
- **Dev Dependencies (3):** `vite` (`^8.4.5`), `@vitejs/plugin-react` (`^6.3.1`), `oxlint` (`^1.98.0`)
- **Scripts:**
  - `npm run dev` — Start Vite dev server.
  - `npm run build` — Production build to `dist/`.
  - `npm run lint` — Run Oxlint (`.oxlintrc.json`: `react` + `oxc` plugins).
  - `npm test` — Run zero-dependency characterization suite (`node --test`).
  - `npm run preview` — Preview production build.

---

## 4. Product Requirements & Architecture

### Seven Full-Viewport Sections
Each section occupies one viewport (`100vh`) with **no intra-section scrolling**:

| # | Anchor ID | Nav Label | Heading / Focus |
| --- | --- | --- | --- |
| 1 | `#home` | Home | `Vaibhav Kalani, Kalani Vaibhav` (`src/assets/space1.jpg`) |
| 2 | `#about-and-education` | About and Education | Professional summary & B.Tech. at LNMIIT (`src/assets/about.jpg`) |
| 3 | `#projects` | Projects | ZeroWaste, Dayflow, Raseed, Phanes (`src/assets/projects.jpg`) |
| 4 | `#skills` | Skills | Languages, CS fundamentals, backend, frontend, databases, AWS, tools (`src/assets/skills.jpg`) |
| 5 | `#achievements` | Achievements | Codeforces 1635 peak / 800+ DSA, Google Agentic AI Day, contest problem authoring (`src/assets/achievements.jpg`) |
| 6 | `#community` | Community | Coordinator, Cybros (Competitive Programming Club, LNMIIT) |
| 7 | `#get-in-touch` | Get in Touch | Email, phone, LinkedIn, GitHub |

### Latest Implementation Details by File

- **`index.html` & `vite.config.js`** — Minimal HTML5 entry (`Vaibhav Kalani`) and Vite React config.
- **`src/main.jsx`** — Loads `./index.css` once and mounts `<App />` + `<BlackHoleCursor />` inside `StrictMode`.
- **`src/portfolio.md`** — `# Vaibhav Kalani, Kalani Vaibhav` followed by six `## ` sections with full copy, tech stacks, and URLs.
- **`src/App.jsx`** — Generalized free-scrolling depth-zoom stage (`BG_COUNT = 5`, `BRIDGES = 4`, `FRAMES = 96`):
  - Preloads bridge `0` immediately and bridges `1`–`3` after `150ms` (or on demand) from `public/frames/{bi}/00.webp`…`95.webp`.
  - **Bridged intervals (`0 < p < 4`):** Blits pre-decoded WebP frames onto `<canvas width={1280} height={720}>` with a `6%` (`FADE = 0.06`) crossfade into static backgrounds (`space1.jpg` ↔ `about.jpg` ↔ `projects.jpg` ↔ `skills.jpg` ↔ `achievements.jpg`).
  - **Unbridged transitions & section layers:** Shared `applyDepthZoom(el, distance)` scales outgoing layers `1 → LEAVE` (`2.5`) and incoming layers `ENTER` (`0.4`) `→ 1` with smoothstep easing and exponential damping (`SMOOTH = 14`, `EPS = 5e-4`).
  - **Subtle edge-only snap:** Settles gently (`SNAP_DELAY = 120ms`) only when scrolling stops within `SNAP_EDGE = 0.18` (18%) of a section boundary.
- **`src/BlackHoleCursor.jsx`** — Global single-unified-pixel-layer Black Hole Cursor:
  - **Chromium optical lensing:** Caches a `184×184` (`Rmax = 92px`) two-zone radial displacement PNG Data URI once on first fine-pointer mount for `<filter id="blackhole-lens">` (`backdrop-filter: url(#blackhole-lens)`, base `scale = 56`). Zone 1 (`u ≤ 0.44`) wraps covered pixels around the `32px` `#000` event horizon; Zone 2 (`0.44 < u < 0.94`) pulls nearby content gently inward (`+0.42` peak) and decays to exact `0` at `u = 0.94`.
  - **Safari / Firefox fallback:** Switches `.bh-lens` to a radial-masked CSS `backdrop-filter` halo while keeping identical core, `.bh-rim` photon edge, `.bh-shock` ring, zero-lag `3px` `.bh-dot`, and physics.
  - **Physics & guards:** Snappy frame-rate-independent lerp (`0.45` free, `0.65` snapped, `0.58` morph), velocity stretch (cleared immediately on snap so highlights stay level horizontal), `26px`/`34px` proximity magnetic capture onto visible interactive elements (`≤ 320×96px`) as a borderless `8px`-radius translucent surface with distortion immediately disabled (`visibility: hidden`, `scale = 0`), magnetic margin click forwarding, `400ms` double-beat inward compression + `2px` cold/glassy prismatic `.bh-shock` glow ring, touch/coarse-pointer disablement, and `prefers-reduced-motion` support.
- **`src/index.css`** — Unified global stylesheet for the viewport stage, `.s0`–`.s4` section backgrounds, and `.bh-*` cursor layers (including Safari `-webkit-` mask/backdrop-filter prefixes).
- **`test/app.test.mjs`** — Zero-dependency characterization test suite (`node:test` + Vite `transformWithOxc`) verifying section parsing, scroll bridge/zoom transitions, displacement map pixel zones, proximity snap distortion cutoff, click pulse, reduced motion, and listener cleanup.

---

## 5. Current State & Notes

- **Implemented:** Compact refactored codebase (`src/App.jsx`, `src/BlackHoleCursor.jsx`, `src/index.css`, `src/main.jsx`), `src/portfolio.md`, 7-section viewport layout, backgrounds & watermark-free 96-frame bridges for Sections 1–5, subtle 18% edge-only snap, global `BlackHoleCursor`, and automated characterization tests.
- **Not Yet Implemented (Intentional):** Backgrounds/bridges for Sections 6–7 (if planned) and rendering markdown section bodies for Sections 2–7.
- **Privacy Note:** `src/portfolio.md` includes phone number `+91 9350498106` under `Get in Touch` — confirm before publishing publicly.
