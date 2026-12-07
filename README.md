# AWAD Seminar (D2) — Native CSS vs. JavaScript UI Positioning & State

**Course:** CSC13114 — Advanced Web Application Development (CQ2023/3)  
**Team:** `23120197-23120199-23120228` (Trà Văn Sỹ · Huỳnh Đức Thịnh · Lê Trung Thành Đạt)  
**Topic (`D2`):** *CSS replacing JavaScript: anchor positioning, popover, container style queries*  
**Repository:** [`https://github.com/dorayakiiiiz/AWAD-Seminar`](https://github.com/dorayakiiiiz/AWAD-Seminar)

## Research Question

> *"Does replacing JavaScript UI positioning and state logic (Floating UI and event listeners) with native CSS (Popover API, Anchor Positioning, and Container Style Queries) across 200 interactive components reduce shipped JS bundle size (KB) and p95 Interaction to Next Paint latency (ms), and what browser coverage (%) does it sacrifice?"*

---

## Quick Start: From a Fresh Clone to Re-running the Measurement

### 1. Prerequisites

- **Node.js:** `>= 20.0.0` (official logs recorded on **Node.js `v25.0.0`**, npm `11.6.2`)
- **OS:** Windows, macOS, or Linux capable of running Playwright's bundled Chromium

### 2. Install & Run in 4 Commands

```bash
git clone https://github.com/dorayakiiiiz/AWAD-Seminar.git
cd AWAD-Seminar
npm ci
npx playwright install chromium
```

*(Note on Linux/WSL: if system shared libraries for headless Chromium are missing, run `npx playwright install --with-deps chromium`.)*

### 3. Execute the Single Measurement Command

```bash
npm run measure
```

Running `npm run measure` automatically performs the entire measurement pipeline in one step:

1. Builds production bundles for both **`baseline`** (`dist/baseline`) and **`change`** (`dist/change`) via Vite (`esbuild` minification, sourcemaps disabled).
2. Computes exact shipped asset sizes (**raw minified**, **gzip**, and **brotli**, reported in both decimal `KB = 1000 B` matching Vite/Chrome DevTools and binary `KiB = 1024 B`, plus exact byte counts) and writes [`results/bundle-size.json`](./results/bundle-size.json).
3. Starts isolated local static HTTP servers (`Cache-Control: no-store`) for `dist/baseline` and `dist/change`.
4. Executes **5 interleaved Playwright Chromium runs** (`Run 1: baseline -> change`, `Run 2: change -> baseline`, ...) using a **brand-new browser context per run**, CDP `Network.setCacheDisabled(true)`, and fixed **4x CPU throttling** (`Emulation.setCPUThrottlingRate({ rate: 4 })`).
5. Performs **60 deterministic discrete user interactions per run** across the 200 components (popover open, direct popover-to-popover switching, `Flag Priority` state checkbox toggles, scroll while open, `Escape` key light-dismiss, and click-outside light-dismiss), capturing interaction latencies via the W3C **Event Timing API** (`PerformanceObserver` grouped by `interactionId`).
6. Writes raw per-run logs to [`results/run-1.json`](./results/run-1.json) … [`results/run-5.json`](./results/run-5.json), writes aggregated statistics (median, min–max range, IQR, and phase breakdown) + machine metadata to [`results/summary.json`](./results/summary.json), and prints the summary table to the terminal.

### Optional Flags & Visual Inspection

- Dry-run without overwriting committed files in `results/`:
  ```bash
  node scripts/measure.js --no-write
  ```
- Customize run count or CPU throttle factor:
  ```bash
  node scripts/measure.js --runs=5 --cpu-throttle=4
  ```
- Inspect both production apps side-by-side in a browser:
  ```bash
  npm run build
  npm run preview:baseline   # http://localhost:4173
  npm run preview:change     # http://localhost:4174
  ```

---

## What Is Held Fixed vs. What Changes

| Dimension | Baseline (`apps/baseline/`) | Change (`apps/change/`) |
| :--- | :--- | :--- |
| **DOM & Data** | Pre-rendered static HTML of 200 identical service cards (`apps/shared/generateMarkup.js`) | Identical 200 pre-rendered service cards (only native `popover`/`popovertarget` and `anchor-name` attributes added) |
| **Base Design & Layout** | Shared `apps/shared/base.css` (CSS Grid, colors, typography, transitions) | Exact same `apps/shared/base.css` |
| **Popover Toggle & Light-Dismiss** | JS `click` / `keydown` (`Escape`) / document click-outside listeners (`apps/baseline/main.js`) | Native HTML **Popover API** (`popover="auto"`, `popovertarget`) |
| **Anchor Positioning & Flipping** | `@floating-ui/dom` (`computePosition`, `autoUpdate`, `offset(8)`, `flip()`, `shift({ padding: 12 })`) | Native **CSS Anchor Positioning** (`anchor-name`, `position-anchor`, `position-area`, `position-try-fallbacks`) |
| **Component State Styling** | JS `classList.add/remove/toggle` (`.is-open`, `.is-priority`) | Native `:has(:popover-open)` / `:has(:checked)` + **CSS Container Style Queries** (`@container service-card style(...)`) |
| **Shipped Client JS** | `17.89 KB` raw (`7.21 KB` gzip) | **`0.00 KB`** (`0 bytes`) |

---

## Reference Numbers Recorded in `results/`

Recorded on `12th Gen Intel(R) Core(TM) i5-12500H` (16 threads, 15.73 GB RAM, Windows `10.0.26300` x64, Node `v25.0.0`, Chromium `159.0.8154.6`, Vite `6.4.6`, `@floating-ui/dom` `1.8.0`, 4x CPU throttle, 5 runs × 60 interactions):

| Metric | Baseline (Floating UI + JS) | Change (Native CSS) | Delta |
| :--- | :---: | :---: | :---: |
| **Shipped JS (Minified Raw)** | `17.89 KB` (`17,887 B` / `17.47 KiB`) | `0.00 KB` (`0 B`) | **`-17.89 KB` (`-100%`)** |
| **Shipped JS (Gzip)** | `7.21 KB` (`7,210 B` / `7.04 KiB`) | `0.00 KB` (`0 B`) | **`-7.21 KB` (`-100%`)** |
| **Total Payload HTML+CSS+JS (Gzip)** | `23.00 KB` (`22,996 B`) | `17.19 KB` (`17,188 B`) | **`-5.81 KB` (`-25.26%`)** |
| **p95 INP — Median (5 runs)** | **`32 ms`** | **`40 ms`** | **`+8 ms` (`+25%`)** |
| **p95 INP — Spread (Min–Max / IQR)** | `32–48 ms` (spread `16 ms`, IQR `8 ms`) | `40–48 ms` (spread `8 ms`, IQR `0 ms`) | Overlapping range (`<= 200 ms` Good INP) |
| **p50 INP — Median (5 runs)** | `24 ms` (`24–24 ms`) | `24 ms` (`24–32 ms`) | `0 ms` (`0%`) |

> **Re-running note:** Bundle sizes (`results/bundle-size.json`) are 100% deterministic across machines. Absolute `p95 INP (ms)` values depend on host CPU single-core speed (and Chromium quantizes Event Timing durations to `8 ms` steps per W3C specification), so faster/slower machines may shift both Baseline and Change by ±1–2 quantization steps (`8–16 ms`) while preserving comparable relative behavior.

---

## Repository & `results/` Layout

```text
├── apps/
│   ├── shared/                 # Shared base.css & deterministic 200-card HTML generator
│   ├── baseline/               # Baseline variant (@floating-ui/dom + JS event listeners)
│   └── change/                 # Change variant (Popover API + Anchor Positioning + Style Queries)
├── scripts/
│   ├── measure-bundle.js       # Production build & raw/gzip/brotli asset size analyzer
│   ├── measure-inp.js          # Playwright + W3C Event Timing API p95 INP harness
│   └── measure.js              # Unified orchestrator (`npm run measure`)
├── results/
│   ├── bundle-size.json        # Exact raw, gzip, and brotli byte/KB/KiB breakdown
│   ├── run-1.json .. run-5.json# Raw per-run interaction logs (all 60 interactions & phases)
│   └── summary.json            # Environment metadata + 5-run median, min-max, IQR summary
├── REPORT.md                   # Study report (<= 3 pages)
├── slides.pdf                  # Recorded presentation slides
├── TALK.md                     # Link & timestamps for the <= 8-minute recorded talk
├── AI-LOG.md                   # AI assistant audit log (Observed / Changed / Rejected)
└── SELF_ASSESSMENT_REPORT.md   # Rubric self-assessment with file/log evidence
```
