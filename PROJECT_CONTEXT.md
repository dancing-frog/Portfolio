# Project Context — Vaibhav Kalani Portfolio

> **Maintenance Rule (for developers & AI agents):** Every time any change is made to this project (files added, edited, renamed, or deleted), update this file so it **only reflects the latest version of the current files** — remove references to deleted or obsolete files/behavior and update details in place rather than appending historical changelogs.

---

## 1. Overview

- **Project:** Personal portfolio website for **Vaibhav Kalani** (B.Tech. Computer and Communication Engineering, Class of 2027, LNMIIT Rajasthan).
- **Repository:** `https://github.com/dancing-frog/Portfolio.git` (`main` branch).
- **Stack:** React 19 + Vite 8, plain JavaScript/JSX (`"type": "module"`), vanilla CSS, Oxlint.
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
└── src/
    ├── App.jsx
    ├── index.css
    ├── main.jsx
    ├── portfolio.md
    └── assets/
        └── space1.jpg
```

---

## 3. Tech Stack, Dependencies & Commands (`package.json`)

- **Dependencies:**
  - `react` (`^19.3.1`), `react-dom` (`^19.3.1`)
  - `react-markdown` (`^10.1.0`) — installed for rendering markdown section bodies once Sections 2–7 are built out; not currently imported in `src/App.jsx`.
- **Dev Dependencies:**
  - `vite` (`^8.4.5`), `@vitejs/plugin-react` (`^6.3.1`)
  - `oxlint` (`^1.98.0`) — configured in `.oxlintrc.json` with `react` and `oxc` plugins (`react/rules-of-hooks: error`, `react/only-export-components: warn`).
  - `@types/react` (`^19.3.4`), `@types/react-dom` (`^19.3.0`)
- **Scripts:**
  - `npm run dev` — Start Vite dev server.
  - `npm run build` — Production build to `dist/`.
  - `npm run lint` — Run Oxlint.
  - `npm run preview` — Preview production build.

---

## 4. Product Requirements & Architecture

### Seven Full-Viewport Sections
Each section acts as a single `100vh` window with **no intra-section scrolling**:

| # | Anchor ID | Nav Label | Heading / Focus |
| --- | --- | --- | --- |
| 1 | `#home` | Home | `Vaibhav Kalani, Kalani Vaibhav` (full-bleed `src/assets/space1.jpg` background) |
| 2 | `#about-and-education` | About and Education | Professional summary & B.Tech. at LNMIIT (Expected 2027) |
| 3 | `#projects` | Projects | ZeroWaste, Dayflow, Raseed, Phanes |
| 4 | `#skills` | Skills | Languages, CS fundamentals, backend, frontend, databases, AWS, tools |
| 5 | `#achievements` | Achievements | Codeforces 1635 peak / 800+ DSA, Google Agentic AI Day, Codeforces problem authoring |
| 6 | `#community` | Community | Coordinator, Cybros (Competitive Programming Club, LNMIIT) |
| 7 | `#get-in-touch` | Get in Touch | Email, phone, LinkedIn, GitHub |

### Latest Implementation Details by File

- **`index.html`** — Minimal HTML5 entry point (`Vaibhav Kalani`) mounting `/src/main.jsx` into `#root`.
- **`vite.config.js`** — Minimal Vite config using `@vitejs/plugin-react`.
- **`src/main.jsx`** — 5-line React entry mounting `<App />` in `StrictMode`.
- **`src/portfolio.md`** — Markdown file containing `# Vaibhav Kalani, Kalani Vaibhav` followed by six `## ` sections (`About and Education`, `Projects`, `Skills`, `Achievements`, `Community`, `Get in Touch`) with full descriptions, tech stacks, and links.
- **`src/App.jsx`** — Compact single-component app:
  - Imports `src/portfolio.md?raw` and splits on `/^## /m` to build `sections` (`id`, `label`, `title`), labeling index `0` as `Home` (`#home`) and slugifying all `## ` headings.
  - Renders `<nav>` with anchor links, `<main ref={stage}>` holding all seven `<section>` layers stacked with `zIndex: sections.length - i` (`<h1>` for hero, `<h2>` placeholders for Sections 2–7), and seven `<div className="stop" />` scroll-snap targets.
  - Runs a `useEffect` scroll loop over `stage.current.children`:
    - Outgoing layer (`d >= 0`) scales `1 → LEAVE` (`2.5`) and fades `1 → 0`; incoming layer (`d < 0`) scales `ENTER → 1` (`0.4 → 1`) and fades `0 → 1` using smoothstep easing `a * a * (3 - 2 * a)` and `scale3d(...)`.
    - Layers with `Math.abs(d) >= 1` are hidden; only the active layer (`Math.abs(d) < 0.5`) receives pointer events.
    - Exponential `requestAnimationFrame` damper (`SMOOTH = 6`, `EPS = 5e-4`) glides `cur` toward `scrollY / innerHeight` and sleeps once settled.
- **`src/index.css`** — Compact 10-line stylesheet:
  - `html`: `scroll-snap-type: y mandatory; scroll-behavior: smooth;`.
  - `body`: black background, white text, `system-ui, sans-serif`.
  - `nav`: fixed top-centered flex bar (`z-index: 99`, `gap: 1.5rem`, `padding: 1.25rem`).
  - `main` & `main > section`: fixed full-viewport stage with centered grid layers (`will-change: transform, opacity`); `main > section:first-child` sets the full-bleed `url(./assets/space1.jpg)` hero background directly in CSS.
  - `h1`: responsive `clamp(2rem, 6vw, 5rem)` hero heading.
  - `.stop`: `height: 100vh; scroll-snap-align: start;`.
- **`src/assets/space1.jpg`** — Full-bleed space/nebula hero background image (~235 KB).

---

## 5. Current State & Notes

- **Implemented:** Ultra-compact React + Vite setup (`src/App.jsx`, `src/index.css`, `src/main.jsx`), `src/portfolio.md`, 7-section viewport layout, top-centered nav bar, Section 1 hero with space background, and smoothed depth-zoom scroll transition.
- **Not Yet Implemented (Intentional):** Sections 2–7 intentionally show only their headings for now while focus stays on Section 1 and section placement; content bodies from `src/portfolio.md` are ready to be wired in next.
- **Privacy Note:** `src/portfolio.md` includes phone number `+91 9350498106` under `Get in Touch` — confirm before publishing that section publicly.
