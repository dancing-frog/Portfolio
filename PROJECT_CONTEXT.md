# Project Context — Vaibhav Kalani Portfolio

> **Maintenance Rule (for developers & AI agents):** Every time any change is made to this project (files added, edited, renamed, or deleted), update this file so it **only reflects the latest version of the current files** — remove references to deleted or obsolete files/behavior and update details in place rather than appending historical changelogs.

---

## 1. Overview

- **Project:** Personal portfolio website for **Vaibhav Kalani** (B.Tech. Computer and Communication Engineering, Class of 2027, LNMIIT Rajasthan).
- **Repository:** `https://github.com/dancing-frog/Portfolio.git` (`main` branch).
- **Stack:** React 19 + Vite 8 + Three.js + React Three Fiber + Drei + `three-custom-shader-material` + `maath`, plain JavaScript/JSX (`"type": "module"`), vanilla CSS, Oxlint, Node built-in test runner (`node --test`).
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
│   ├── fonts/
│   │   └── Sterion.ttf              (SterionRegular TTF display font for 3D chrome hero)
│   ├── hdri/
│   │   └── studio_small_03_1k.hdr   (CC0 Poly Haven high-contrast studio HDRI)
│   └── frames/
│       ├── 0/   (00.webp … 95.webp — Hero ↔ About 1280×720 frames)
│       ├── 1/   (00.webp … 95.webp — About ↔ Projects 1280×720 frames)
│       ├── 2/   (00.webp … 95.webp — Projects ↔ Skills 1280×720 frames)
│       └── 3/   (00.webp … 95.webp — Skills ↔ Achievements 1280×720 frames)
├── src/
│   ├── AboutSection.jsx
│   ├── App.jsx
│   ├── BlackHoleCursor.jsx
│   ├── ChromeFrameBorder.jsx
│   ├── ChromeHeroText.jsx
│   ├── ChromePanelStage.jsx
│   ├── ChromeSectionHeading.jsx
│   ├── MarkdownSection.jsx
│   ├── ProjectsMeteors.jsx
│   ├── SkillsDiagram.jsx
│   ├── StudioChromeEnvironment.jsx
│   ├── aboutSection.js
│   ├── heroChromeConfig.js
│   ├── index.css
│   ├── main.jsx
│   ├── markdownSection.js
│   ├── portfolio.md
│   ├── projectMeteors.js
│   ├── skillsDiagram.js
│   └── assets/
│       ├── about.jpg
│       ├── achievements.jpg
│       ├── cat.png
│       ├── meteor.png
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

- **Dependencies (7):** `react` (`^19.3.1`), `react-dom` (`^19.3.1`), `three` (`^0.188.0`), `@react-three/fiber` (`^9.8.2`), `@react-three/drei` (`^10.7.9`), `three-custom-shader-material` (`^6.4.0`), `maath` (`^0.10.8`)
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
Each section occupies one dynamic viewport (`100dvh`) with **no intra-section scrolling**:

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
- **`src/heroChromeConfig.js`, `src/StudioChromeEnvironment.jsx`, `src/ChromeHeroText.jsx`, `src/ChromeSectionHeading.jsx`, `src/ChromeFrameBorder.jsx`, & `src/ChromePanelStage.jsx`** — Shared real 3D extruded Sterion liquid-chrome engine built with Three.js + React Three Fiber + Drei + `three-custom-shader-material` + `maath`, loading `public/fonts/Sterion.ttf` once via `loadSterionFontData`:
  - Parses `public/fonts/Sterion.ttf` via `TTFLoader.parse()` + `FontLoader.parse()` (`three-stdlib`, local bundled `opentype.js`) and renders with `@react-three/drei` `<Text3D>` (`bevelEnabled: true`, `bevelThickness: 0.14`, `bevelSize: 0.028`, `bevelSegments: 10`, `curveSegments: 20`, `height: 0.16`, `letterSpacing: 0.065`) plus `toCreasedNormals` (`20°`) bevel smoothing so all curved bevels roll smoothly while flat mirror caps stay distortion-free and Sterion's `l → a` join has clean air clearance.
  - Hero lockup (`ChromeHeroText`) renders `"Vaibhav Kalani"`, `","`, and `"Kalani Vaibhav"` as separate `<Text3D>` meshes so both names center dead-on `x = 0` with the comma hanging optically right of Line 1 at Sterion's exact advance width; single-line section headings (`ChromeSectionHeading`, used for `About`, `Projects`, `Skills`, and `Achievements`) reuse the exact same beveled 3D chrome shader, environment, and normalized sweep span with no background pill and idle `frameloop="demand"` pausing when off-section; `ChromeFrameBorder` extrudes a pixel-exact `10.4px` convex tubular 3D beveled hollow rounded-rectangle liquid-chrome bezel (`createChromeBorderGeometry`) inside an orthographic `<Canvas>` with pitched reflection rotation (`scene.environmentRotation`) and clock-synced two-pass sweep shader; `ChromePanelStage` composes `<ChromeSectionHeading>`, a `maath`-damped 3D parallax shell (`data-cursor="no-lens"`), and `<ChromeFrameBorder>` for both `About` and `Achievements`.
  - Uses `<CustomShaderMaterial baseMaterial={THREE.MeshPhysicalMaterial}>` (`#ffffff`, `metalness: 1.0`, `roughness: 0.035`, `clearcoat: 1.0`, `clearcoatRoughness: 0.02`, `envMapIntensity: 2.4`) lit by shared `<StudioChromeEnvironment />` (`<Environment files="/hdri/studio_small_03_1k.hdr">` augmented with high-intensity white `<Lightformer>` softbox strips and stark black negative-fill ribbons) on a transparent `ACESFilmicToneMapping` `<Canvas dpr={[1, 2]} resize={{ scroll: false, offsetSize: true }}>` (immune to `App.jsx`'s CSS `scale3d` depth zoom) with strictly zero bloom/glow and `pointer-events: none`.
  - Injects a two-pass world-space normal-warped `120deg` sweep across the 3D chrome (`csm_DiffuseColor` + `patchMap` specular gain/sheen at `#include <lights_fragment_end>`): Pass 1 sweeps a vivid iridescent rainbow ribbon (`#38f2ff -> #6e8bff -> #ffffff -> #d66bff -> #ff5ec4`) left-to-right, followed after a pure-chrome rest beat by Pass 2—a glossy dark liquid-mercury streak kissed with a subtle rainbow edge.
  - Drives autonomous gentle chrome breathing tilt/float layered smoothly with responsive pointer tilt (`±0.18 rad` Y / `±0.14 rad` X on Hero, `±0.13 rad` Y with telephoto `z = 24, fov = 16.5°` perspective on wide section headings), layered Z-depth line translation (`z = ±0.26`), and scroll parallax (`heroScrollRef`) inside `useFrame` via `maath` `easing.dampE` / `easing.damp3`, with dynamic `useThree().viewport` scaling, accessible `.sr-only` headings, clean no-WebGL fallbacks, and `prefers-reduced-motion: reduce` freezing (`frameloop="demand"` after env bake).
- **`src/aboutSection.js` & `src/AboutSection.jsx`** — Data-driven Section 2 (`About and Education`) parsed directly from `src/portfolio.md` (`parseAboutSection` + `parseInlineSegments`), rendered inside `<ChromePanelStage>` with a frameless 3D Sterion liquid-chrome `"About"` heading above the neutral frosted bio + 2-column `Education`/`Leadership` panel, `maath`-damped 3D parallax (`data-cursor="no-lens"`), and `10.4px` 3D liquid-chrome border (paused off-section via `activeSections.about` hysteresis in `App.jsx` and frozen under `prefers-reduced-motion: reduce`).
- **`src/projectMeteors.js` & `src/ProjectsMeteors.jsx`** — Interactive bouncing-meteor physics stage for Section 3 (`Projects`), pairing a frameless 3D Sterion liquid-chrome `<ChromeSectionHeading>` with 4 crisp transparent pixel-art meteors (`src/assets/meteor.png`, `450×450`, exterior-flood-filled with interior cream preserved) — one per project parsed dynamically from `src/portfolio.md` (`ZeroWaste`, `Dayflow`, `Raseed`, `Phanes`). Drives 4-substep zero-energy-loss elastic wall and meteor-to-meteor collisions inside `100dvh` (`stepMeteors`), pausing when off-section (`activeSections.projects` hysteresis in `App.jsx`) or under `prefers-reduced-motion: reduce`. Hovering (or tapping/focusing) any meteor stops only that meteor and opens a viewport-clamped high-contrast frosted detail screen (`computeDetailCardRect`) directly over it while remaining meteors bounce elastically off both the stopped meteor and the open detail card without overlapping or obscuring it.
- **`src/skillsDiagram.js` & `src/SkillsDiagram.jsx`** — Textbook anatomy callout diagram for Section 4 (`Skills`), pairing a frameless 3D Sterion liquid-chrome `<ChromeSectionHeading>` with all 7 skill categories parsed dynamically from `src/portfolio.md`. Pins dual-stroke bent SVG leader lines (`anchor → elbow → horizontal leg`) directly to pixel-verified spacecraft regions of `src/assets/skills.jpg` (`2000×1125`) via exact CSS `background-size: cover` projection (`projectCoverPoint`, reading untransformed `offsetWidth`/`offsetHeight` so it scales cleanly under `applyDepthZoom` `scale3d`). Arranges 3 left and 4 right callouts with compact localized translucent scrims that rapidly draw and reveal one-by-one (`65ms` stagger from nose to engines) when spanning into `#skills` (hysteresis-gated in `App.jsx`, instant under `prefers-reduced-motion: reduce`), and automatically switches to a clean single-viewport compact grid on narrow/mobile screens.
- **`src/markdownSection.js` & `src/MarkdownSection.jsx`** — Structured markdown parsers (`parseMarkdownSection`, `parseInlineNodes`, `parseProjectsSection`, `parseKeyValueList`, `extractCopyableContact`, `copyTextToClipboard`) and minimal neutral frosted single-viewport (`100dvh`) section panels for Sections 5 and 6 (routing Section 3 to `<ProjectsMeteors />` and Section 4 to `<SkillsDiagram />`):
  - `Projects`: delegated to `<ProjectsMeteors />` (4 bouncing pixel-art meteors with hover-to-stop frosted detail overlay).
  - `Skills`: delegated to `<SkillsDiagram />` (diagram-style callout labels pointing to `skills.jpg`).
  - `Achievements`: rendered inside `<ChromePanelStage>` with a frameless 3D Sterion liquid-chrome `"Achievements"` heading above the 3-row structured list with high-contrast inline links, `maath`-damped 3D parallax (`data-cursor="no-lens"`), and `10.4px` 3D liquid-chrome border (paused off-section via `activeSections.achievements` hysteresis in `App.jsx`).
  - `Get in Touch`: compact contact card positioned above the `space6` moon/cat foreground with click-to-copy Email and Phone triggers (Clipboard API with textarea fallback) that display an auto-dismissing (`2200ms`) accessible `role="status"` frosted toast notification, plus LinkedIn/GitHub profile links.
- **`src/App.jsx`** — Free-scrolling cosmic stage (`BG_COUNT = 5`, `BRIDGES = 4`, `FRAMES = 96`, `SPACE6_START = 4`):
  - **Bridged intervals (`0 < p < 4`):** Preloads bridge `0` immediately and bridges `1`–`3` after `150ms` (or on demand), blitting pre-decoded WebP frames onto `<canvas width={1280} height={720}>` with a `6%` (`FADE = 0.06`) crossfade into static backgrounds (`space1.jpg` ↔ `about.jpg` ↔ `projects.jpg` ↔ `skills.jpg` ↔ `achievements.jpg`).
  - **Choreographed `Achievements` → `Get in Touch` transition (`4 < p <= 5`, strictly transform-only, ZERO opacity fading):**
    - Keeps `achievements.jpg` 100% opaque and stationary until covered at `40%`, while sliding the `Achievements` content section horizontally to the left (`translate3d(0% → -100%, 0, 0)`, `opacity: 1`) in exact 1:1 lockstep with the approaching `.s6-bg` starry sky frame before hiding at `40%`.
    - **Stage 1 (`0% → 40%`):** `.s6-bg` (`space6bg.jpg`) wipes horizontally from right (`translate3d(100%, 0, 0) → translate3d(0%, 0, 0)`).
    - **Stage 2 (`18% → 68%`):** `.s6-dome` (continuously rotating `moon.png` on a `140s linear infinite` loop + toggleable `.s6-moon-tint` mineral color overlay + stationary inline SVG white polygonal rim) glides in together from bottom-right (`translate3d(45%, 65%, 0)` offset → centered dome at `top: 37.4%`, `width: 106.4%`).
    - **Stage 3 (`42% → 85%`):** Three painted yellow stars (`star.png`) glide staggered with subtle rotation from top-left (`30%, 21%`), right (`81.5%, 41%`), and bottom-right (`57%, 76.5%`).
    - **Stage 4 (`62% → 100%`):** Black cat (`cat.png`, `height: 37%`, `left: 30.5%`, flush to `bottom: 0`) glides smoothly along the bottom edge from the right in front of the moon.
    - Cleanly reverses on scroll-up and respects `prefers-reduced-motion: reduce` (pauses moon rotation and snaps layers cleanly).
  - **Section content integration (`Sections 1–6`):** Feeds clamped hero scroll progress (`0..1`) via `heroScrollRef` directly into `<ChromeHeroText />` with zero React re-renders, renders `<AboutSection />` for Section 2 (`About and Education`), and renders `<MarkdownSection />` for Sections 3–6 (`Projects`, `Skills`, `Achievements`, `Get in Touch`).
  - **Section headings & subtle edge-only snap:** Shared `applyDepthZoom` scales headings `1 → 2.5` outward / `0.4 → 1` inward (`SMOOTH = 14`, `EPS = 5e-4`); settles gently (`SNAP_DELAY = 120ms`) only when scrolling stops within `SNAP_EDGE = 0.18` of a section boundary.
- **`src/BlackHoleCursor.jsx`** — Global single-unified-pixel-layer Black Hole Cursor (`184×184` precomputed two-zone SVG `<feDisplacementMap>` on Chromium, radial-masked CSS fallback on Safari/Firefox, `26px`/`34px` proximity magnetic snap with horizontal lock & immediate distortion cutoff, explicit `[data-cursor="no-lens"]` optical distortion suppression over project meteors, open detail cards, skill callouts, and About/Achievements chrome panels, `400ms` cold/glassy prismatic click pulse, touch & reduced-motion guards).
- **`src/index.css`** — Unified global stylesheet for the `100dvh` viewport stage, `@font-face` (`Sterion` pointing to `/fonts/Sterion.ttf` for no-WebGL chrome fallbacks), `.sr-only`, `.hero-*`, `.chrome-heading*`, & `.chrome-panel-*` / `.chrome-border-wrap` rules, shared minimal high-contrast neutral frosted `.section-frame` / `.section-panel` rules (`.about-*`, `.achievements-*`, `.contact-*`), bouncing-meteor `.projects-meteors-*` / `.project-meteor*` rules, diagram-style `.skills-diagram` / `.skills-leader-*` / `.skills-callout` rules, `.s0`–`.s4` backgrounds, `.s6*` Get in Touch layered scene (including toggleable `.s6-moon-tint`, `@keyframes s6-spin`, and reduced-motion rules), and `.bh-*` cursor layers.
- **`test/app.test.mjs`** — Characterization test suite (`node:test` + Vite `transformWithOxc`) verifying 6-section parsing, `About and Education` markdown parsing & rendered markup, `MarkdownSection` structured parsers (`parseProjectsSection`, `parseKeyValueList`, `parseMarkdownSection`), `ProjectsMeteors` transparent `meteor.png` & zero-loss elastic physics / hover-stop obstacle avoidance / card clamping, `SkillsDiagram` exact `background-size: cover` projection & non-overlapping bent leader-line geometry across desktop and mobile viewports, real `Sterion.ttf` 3D `TextGeometry` hanging-comma centering, finite normals, `toCreasedNormals` bevel smoothing, responsive viewport scaling, `CustomShaderMaterial` (`MeshPhysicalMaterial`) sweep configuration, `ChromeHeroText` & `ChromeSectionHeading` fallbacks, scroll bridges, transform-only 4-stage `space6` transition & reversal, displacement map pixel zones, proximity snap distortion cutoff, click pulse, reduced motion, and cleanup.

---

## 5. Current State & Notes

- **Implemented:** Complete 6-section cosmic journey with watermark-free backgrounds & transitions across all 6 sections (Hero → About → Projects → Skills → Achievements → Get in Touch), 3D Sterion liquid-chrome Hero lockup and `About` / `Projects` / `Skills` / `Achievements` headings, shared `ChromePanelStage` 3D liquid-chrome beveled border + parallax panel for `About` and `Achievements`, elastic bouncing pixel-art meteor showcase for `Projects`, diagram-style spacecraft callout layout for `Skills`, horizontal lockstep exit of `Achievements` with the incoming `space6` starry-sky wipe, compact high-contrast neutral frosted `100dvh` layout for `Get in Touch`, global `BlackHoleCursor`, and automated characterization tests.
- **Privacy Note:** `src/portfolio.md` includes phone number `+91 9350498106` under `Get in Touch` — confirm before publishing publicly.
