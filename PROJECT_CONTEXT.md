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
├── public/
│   └── frames/
│       └── 00.webp … 95.webp   (96 watermark-free 1280×720 transition frames)
└── src/
    ├── App.jsx
    ├── index.css
    ├── main.jsx
    ├── portfolio.md
    └── assets/
        ├── about.jpg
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
Each section occupies one viewport (`100vh`) with **no intra-section scrolling**:

| # | Anchor ID | Nav Label | Heading / Focus |
| --- | --- | --- | --- |
| 1 | `#home` | Home | `Vaibhav Kalani, Kalani Vaibhav` (`src/assets/space1.jpg` background) |
| 2 | `#about-and-education` | About and Education | Professional summary & B.Tech. at LNMIIT (Expected 2027) (`src/assets/about.jpg` background) |
| 3 | `#projects` | Projects | ZeroWaste, Dayflow, Raseed, Phanes |
| 4 | `#skills` | Skills | Languages, CS fundamentals, backend, frontend, databases, AWS, tools |
| 5 | `#achievements` | Achievements | Codeforces 1635 peak / 800+ DSA, Google Agentic AI Day, Codeforces problem authoring |
| 6 | `#community` | Community | Coordinator, Cybros (Competitive Programming Club, LNMIIT) |
| 7 | `#get-in-touch` | Get in Touch | Email, phone, LinkedIn, GitHub |

### Latest Implementation Details by File

- **`index.html`** — Minimal HTML5 entry point (`Vaibhav Kalani`) mounting `/src/main.jsx` into `#root`.
- **`vite.config.js`** — Minimal Vite config using `@vitejs/plugin-react`.
- **`src/main.jsx`** — 4-line React entry mounting `<App />` in `StrictMode`.
- **`src/portfolio.md`** — Markdown file containing `# Vaibhav Kalani, Kalani Vaibhav` followed by six `## ` sections (`About and Education`, `Projects`, `Skills`, `Achievements`, `Community`, `Get in Touch`) with full descriptions, tech stacks, and links.
- **`src/App.jsx`** — Free-scrolling depth-zoom stage with pre-decoded `<canvas>` frame playback and subtle edge-only snap:
  - Parses `src/portfolio.md?raw` on `/^## /m` into `sections` (`id`, `label`, `title`).
  - Preloads and async-decodes all 96 WebP frames from `public/frames/00.webp`…`95.webp` via `new Image()` + `img.decode()`.
  - Renders `<nav>` anchor links, `<main ref={stage}>` containing `.bg.hero`, `.bg.about`, `<canvas className="bg" width={1280} height={720}>`, and the seven `<section>` layers (`zIndex: sections.length - i + 2`), plus seven `100vh` `.stop` divs.
  - **Hero ↔ About (`0 < p < 1`):** Draws the matching pre-decoded WebP frame onto `<canvas>` (`ctx.drawImage`, zero video seeking) with a 6% (`FADE = 0.06`) crossfade into static `space1.jpg` (`p = 0`) and `about.jpg` (`p = 1`).
  - **About → Projects (`1 < p < 2`):** `.bg.about` scales outward (`1 → LEAVE = 2.5`) and fades in lockstep with Section 2's heading.
  - **All 7 `<section>` layers:** Outgoing layers scale `1 → 2.5` and fade `1 → 0`; incoming layers scale `ENTER = 0.4 → 1` and fade `0 → 1` with smoothstep easing (`ease`) and exponential damping (`SMOOTH = 14`, `EPS = 5e-4`).
  - **Subtle edge-only snap:** No CSS `scroll-snap-type`. Users can scroll and stop freely anywhere mid-transition; only if scrolling stops within `SNAP_EDGE = 0.18` (18%) of a section boundary, a `120ms` idle timer (`SNAP_DELAY`) gently scrolls to rest on that section.
- **`src/index.css`** — 13-line stylesheet covering smooth anchor scrolling, fixed centered `nav`, full-bleed `.bg` / `.hero` (`space1.jpg`) / `.about` (`about.jpg`) / `canvas.bg` (`object-fit: cover`), centered `main > section` grid layers, responsive `h1`, and `100vh` `.stop` markers.
- **Media Assets:**
  - `src/assets/space1.jpg` — Hero background (16:9, ~235 KB).
  - `src/assets/about.jpg` — About and Education background (16:9, ~129 KB).
  - `public/frames/00.webp` … `95.webp` — 96 watermark-free 1280×720 WebP frames (~5.37 MB total) extracted directly from the Hero → About wormhole transition video using silhouette-masked `removelogo` inpainting.

---

## 5. Current State & Notes

- **Implemented:** Compact React + Vite setup, `src/portfolio.md`, 7-section viewport layout, top-centered nav bar, Section 1 hero (`space1.jpg`), Section 2 background (`about.jpg`), stutter-free `<canvas>` WebP frame sequence transition between Hero and About, free smooth scrolling with subtle 18% edge-only snap, and depth-zoom transitions across all sections.
- **Not Yet Implemented (Intentional):** Sections 2–7 currently display only their heading placeholders while visual backgrounds and transitions are finalized; markdown bodies in `src/portfolio.md` are ready to wire in next.
- **Privacy Note:** `src/portfolio.md` includes phone number `+91 9350498106` under `Get in Touch` — confirm before publishing that section publicly.
