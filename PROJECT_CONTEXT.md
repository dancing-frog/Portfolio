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
│       ├── cat.png
│       ├── moon.png
│       ├── projects.jpg
│       ├── skills.jpg
│       ├── space1.jpg
│       ├── space6bg.jpg
│       └── star.png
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

### Six Full-Viewport Sections
Each section occupies one viewport (`100vh`) with **no intra-section scrolling**:

| # | Anchor ID | Nav Label | Heading / Visual Scene |
| --- | --- | --- | --- |
| 1 | `#home` | Home | `Vaibhav Kalani, Kalani Vaibhav` (`src/assets/space1.jpg`) |
| 2 | `#about-and-education` | About and Education | Summary, B.Tech. at LNMIIT, & Coordinator, Cybros (`src/assets/about.jpg`) |
| 3 | `#projects` | Projects | ZeroWaste, Dayflow, Raseed, Phanes (`src/assets/projects.jpg` — watermark cleaned) |
| 4 | `#skills` | Skills | Languages, CS fundamentals, backend, frontend, databases, AWS, tools (`src/assets/skills.jpg`) |
| 5 | `#achievements` | Achievements | Codeforces 1635 peak / 800+ DSA, Google Agentic AI Day, contest problem authoring (`src/assets/achievements.jpg`) |
| 6 | `#get-in-touch` | Get in Touch | Layered interactive cosmic moon & cat scene (`space6bg.jpg`, rotating `moon.png` + toggleable `.s6-moon-tint`, stationary SVG polygonal rim, 3 `star.png` layers, bottom-flush `cat.png`) |

### Latest Implementation Details by File

- **`index.html` & `vite.config.js`** — Minimal HTML5 entry (`Vaibhav Kalani`) and Vite React config.
- **`src/main.jsx`** — Loads `./index.css` once and mounts `<App />` + `<BlackHoleCursor />` inside `StrictMode`.
- **`src/portfolio.md`** — `# Vaibhav Kalani, Kalani Vaibhav` followed by five `## ` sections (`About and Education` including Cybros coordinator role, `Projects`, `Skills`, `Achievements`, `Get in Touch`) with full copy, tech stacks, and URLs.
- **`src/App.jsx`** — Free-scrolling cosmic stage (`BG_COUNT = 5`, `BRIDGES = 4`, `FRAMES = 96`, `SPACE6_START = 4`):
  - **Bridged intervals (`0 < p < 4`):** Preloads bridge `0` immediately and bridges `1`–`3` after `150ms` (or on demand), blitting pre-decoded WebP frames onto `<canvas width={1280} height={720}>` with a `6%` (`FADE = 0.06`) crossfade into static backgrounds (`space1.jpg` ↔ `about.jpg` ↔ `projects.jpg` ↔ `skills.jpg` ↔ `achievements.jpg`).
  - **Choreographed `Achievements` → `Get in Touch` transition (`4 < p <= 5`, strictly transform-only, ZERO opacity fading):**
    - Keeps `achievements.jpg` 100% opaque and stationary until covered at `40%`.
    - **Stage 1 (`0% → 40%`):** `.s6-bg` (`space6bg.jpg`) wipes horizontally from right (`translate3d(100%, 0, 0) → translate3d(0%, 0, 0)`).
    - **Stage 2 (`18% → 68%`):** `.s6-dome` (continuously rotating `moon.png` on a `140s linear infinite` loop + toggleable `.s6-moon-tint` mineral color overlay + stationary inline SVG white polygonal rim) glides in together from bottom-right (`translate3d(45%, 65%, 0)` offset → centered dome at `top: 37.4%`, `width: 106.4%`).
    - **Stage 3 (`42% → 85%`):** Three painted yellow stars (`star.png`) glide staggered with subtle rotation from top-left (`30%, 21%`), right (`81.5%, 41%`), and bottom-right (`57%, 76.5%`).
    - **Stage 4 (`62% → 100%`):** Black cat (`cat.png`, `height: 37%`, `left: 30.5%`, flush to `bottom: 0`) glides smoothly along the bottom edge from the right in front of the moon.
    - Cleanly reverses on scroll-up and respects `prefers-reduced-motion: reduce` (pauses moon rotation and snaps layers cleanly).
  - **Section headings & subtle edge-only snap:** Shared `applyDepthZoom` scales headings `1 → 2.5` outward / `0.4 → 1` inward (`SMOOTH = 14`, `EPS = 5e-4`); settles gently (`SNAP_DELAY = 120ms`) only when scrolling stops within `SNAP_EDGE = 0.18` of a section boundary.
- **`src/BlackHoleCursor.jsx`** — Global single-unified-pixel-layer Black Hole Cursor (`184×184` precomputed two-zone SVG `<feDisplacementMap>` on Chromium, radial-masked CSS fallback on Safari/Firefox, `26px`/`34px` proximity magnetic snap with horizontal lock & immediate distortion cutoff, `400ms` cold/glassy prismatic click pulse, touch & reduced-motion guards).
- **`src/index.css`** — Unified global stylesheet for the viewport stage, `.s0`–`.s4` backgrounds, `.s6*` Get in Touch layered scene (including toggleable `.s6-moon-tint`, `@keyframes s6-spin`, and reduced-motion pause), and `.bh-*` cursor layers.
- **`test/app.test.mjs`** — Zero-dependency characterization test suite (`node:test` + Vite `transformWithOxc`) verifying 6-section parsing, scroll bridges, transform-only 4-stage `space6` transition & reversal, displacement map pixel zones, proximity snap distortion cutoff, click pulse, reduced motion, and cleanup.

---

## 5. Current State & Notes

- **Implemented:** Complete 6-section cosmic journey with watermark-free backgrounds & transitions across all 6 sections (Hero → About → Projects → Skills → Achievements → Get in Touch), global `BlackHoleCursor`, and automated characterization tests.
- **Not Yet Implemented (Intentional):** Rendering markdown section bodies from `src/portfolio.md` inside Sections 2–6.
- **Privacy Note:** `src/portfolio.md` includes phone number `+91 9350498106` under `Get in Touch` — confirm before publishing publicly.
