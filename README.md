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

- **Node.js:** `>= 20.0.0` (official logs recorded on **Node.js `v25.0.0`**)
- **OS:** Windows, macOS, or Linux capable of running Playwright's bundled Chromium
- **Before measuring:** close other applications (browser tabs, IDEs, video calls), plug in AC power, and do not touch the machine while it runs (~8–10 minutes; the ablation takes ~12). INP depends on background CPU load (see *Expected variance*).

### 2. Install

```bash
git clone https://github.com/dorayakiiiiz/AWAD-Seminar.git
cd AWAD-Seminar
npm ci
npx playwright install chromium
```

*(Linux/WSL: if headless Chromium libraries are missing, run `npx playwright install --with-deps chromium`.)*

### 3. Run the single measurement command

```bash
npm run measure
```

It performs the whole pipeline in one step and prints the numbers:

1. Builds production bundles for **`baseline`** (`dist/baseline`) and **`change`** (`dist/change`) with Vite.
2. Computes shipped asset sizes (raw minified, gzip, brotli; decimal `KB = 1000 B`, plus `KiB` and exact bytes) → [`results/bundle-size.json`](./results/bundle-size.json).
3. Starts isolated static servers (`Cache-Control: no-store`) for both builds.
4. Runs **12 rotating Playwright Chromium runs**. Each run measures three variants in a rotating order: **Baseline**, **Change** and **A/A control** (the Baseline build measured a second time, so `A/A − Baseline` is pure measurement noise). Every measurement uses a brand-new browser context, `Network.setCacheDisabled(true)` and `4x` CPU throttling.
5. Performs **60 deterministic interactions per variant per run** (open, switch, `Flag Priority` checkbox, scroll, `Escape`, click-outside), tagged by type, and captures latency with the W3C Event Timing API (`PerformanceObserver` grouped by `interactionId`).
6. Writes raw logs [`results/run-1.json`](./results/run-1.json) … [`results/run-12.json`](./results/run-12.json), and [`results/summary.json`](./results/summary.json) containing per-run median/min–max/IQR, pooled p95 with a 95% cluster-bootstrap CI (5000 resamples of whole runs, seed `20261209`), the A/A noise floor, and a per-interaction-type breakdown.

### Other commands

| Command | What it does |
| :--- | :--- |
| `npm run measure:replay` | Recomputes **all statistics from `results/run-*.json`** without a browser or a build (fast; lets you verify every number in `REPORT.md` and the slides against the committed raw logs). Add `-- --write-summary` to rewrite `results/summary.json`. |
| `node scripts/measure.js --no-write` | Full re-measurement without overwriting `results/`. |
| `node scripts/measure.js --runs=6 --cpu-throttle=4` | Fewer runs (use a multiple of 3 to keep the rotation balanced). |
| `npm run measure:ablation` | **Ablation** (~12 min): builds `change-nosq` (Change without Container Style Queries) and `change-noanchor` (Change without Anchor Positioning, a cost probe), then runs 12 rotating runs × 4 variants (Baseline, Change, noSQ, noAnchor) → `results/ablation/`. Add `-- --replay` to recompute from the committed logs without a browser. |
| `npm run parity` | Opens the same popover in both builds, prints panel/trigger bounding boxes and writes screenshots to `results/screenshots/` (visual parity check). Needs `npm run build` first. |
| `npm run build` then `npm run preview:baseline` / `npm run preview:change` | Inspect both apps (ports `4173` / `4174`). |

---

## What Is Held Fixed vs. What Changes

| Dimension | Baseline (`apps/baseline/`) | Change (`apps/change/`) |
| :--- | :--- | :--- |
| **DOM & Data** | Pre-rendered 200 identical service cards (`apps/shared/generateMarkup.js`) | Same 200 cards (only `popover`/`popovertarget` and `--anchor-*` attributes added) |
| **Base design & layout** | Shared `apps/shared/base.css` | Exact same `apps/shared/base.css` |
| **Toggle & light-dismiss** | JS `click` / `keydown` (`Escape`) / click-outside listeners (`main.js`) | Native **Popover API** (`popover="auto"`, `popovertarget`) |
| **Positioning & flipping** | `@floating-ui/dom` `1.8.0` (`offset(8)`, `flip()`, `shift({ padding: 12 })`) | **CSS Anchor Positioning** (`anchor-name`, `position-area: block-end span-all`, `margin-block: 8px`, `position-try-fallbacks: flip-block, flip-inline`) |
| **State styling** | JS `classList.toggle` (`.is-open`, `.is-priority`) | `:has(:popover-open)`, `:has(:checked)` + `@container service-card style(...)` |
| **Inherent platform differences** | `position: fixed; z-index: 1000`, `hidden`, manual `role="dialog"` / `aria-expanded` | Browser **Top Layer** promotion, built-in `popovertarget` semantics; no equivalent of Floating UI `shift({padding:12})` (measured **12 px** horizontal offset in the right column, see `npm run parity`) |
| **Shipped client JS** | `17.89 KB` raw (`7.21 KB` gzip) | **`0.00 KB`** |
| **Minimum browsers** | Modern ES modules | Chrome/Edge `129+`, Safari/iOS `26.0+`, Firefox `151+` (≈`87.8%` global usage per Can I use) |

---

## Reference Numbers Recorded in `results/`

Machine: `12th Gen Intel(R) Core(TM) i5-12500H` (16 threads, 15.73 GB RAM), Windows `10.0.26300` x64, Node `v25.0.0`, Chromium `159.0.8154.6`, Vite `6.4.6`, `@floating-ui/dom` `1.8.0`, `4x` CPU throttle, 12 runs × 60 interactions per variant.

| Metric | Baseline | Change | A/A copy (noise) |
| :--- | :---: | :---: | :---: |
| Shipped JS (raw / gzip) | `17.89 KB` / `7.21 KB` | `0.00 KB` / `0.00 KB` | — |
| Total HTML+CSS+JS (gzip) | `23.00 KB` | `17.19 KB` (`-25.26%`) | — |
| p95 INP per run: median (min–max) | `32 ms` (`32–40`) | `32 ms` (`32–40`) | `32 ms` (`32–40`) |
| p95 INP pooled over 720 interactions [95% CI] | `32 ms` [`32, 32`] | `40 ms` [`32, 40`] | `32 ms` [`32, 32`] |
| Mean INP pooled | `25.43 ms` | `26.62 ms` | `25.50 ms` |
| Change − Baseline, mean INP [95% CI] | | `+1.19 ms` [`+0.63, +1.71`] | A/A: `+0.07 ms` [`-0.32, +0.47`] |

**Ablation (`results/ablation/`, mean INP, 12 runs):** Baseline `25.83 ms` · Change `26.78` · noSQ `26.56` · noAnchor `24.66`. Container Style Queries cost `+0.22 ms` [`-0.10, +0.54`] (not significant); **Anchor Positioning costs `+2.12 ms` [`+1.77, +2.53`]** (`+2.97 ms` on *switch*). noAnchor is a cost probe (panel pinned to a corner, not behaviour-equivalent).

**Reading it:** p95 INP shows **no measurable difference** (the pooled `8 ms` gap equals one Event Timing quantization step and its CI includes 0). The mean is about `1.2 ms` higher for Change, detectable because the A/A control stays within `±0.5 ms`, but far below the `200 ms` *Good INP* threshold. The JS saving (`-7.21 KB` gzip) is the only large, certain effect.

> **Expected variance when re-running.** Bundle sizes are deterministic. INP depends on host CPU speed and *background load*: Chromium quantizes durations to `8 ms`, so p95 moves in `8 ms` steps, and a run done while the machine is busy shifts both variants up and can flip the sign of a small difference. That is why the study uses a rotating order, an A/A control and bootstrap CIs. When you re-run on a quiet machine, expect per-run p95 of `32–40 ms` for all three variants and a mean difference of about `+1 ms` (Change slightly higher); `npm run measure:replay` should reproduce `results/summary.json` exactly.

---

## Repository & `results/` Layout

```text
├── apps/
│   ├── shared/                 # Shared base.css & deterministic 200-card HTML generator
│   ├── baseline/               # @floating-ui/dom + JS event listeners
│   ├── change/                 # Popover API + Anchor Positioning + Style Queries
│   ├── change-nosq/            # Ablation: Change without Container Style Queries
│   └── change-noanchor/        # Ablation: Change without Anchor Positioning (cost probe)
├── scripts/
│   ├── measure-bundle.js       # Production build & raw/gzip/brotli size analyzer
│   ├── measure-inp.js          # Playwright + Event Timing INP harness (3 variants, typed interactions)
│   ├── analyze.js              # Pooled p95, cluster bootstrap CI, A/A noise floor, per-type breakdown
│   ├── measure.js              # Orchestrator (`npm run measure`, `--replay`)
│   ├── measure-ablation.js     # Ablation study (`npm run measure:ablation`, `--replay`)
│   └── screenshot-parity.js    # Visual / bounding-box parity check (`npm run parity`)
├── results/
│   ├── bundle-size.json        # Exact raw, gzip and brotli sizes
│   ├── run-1.json .. run-12.json  # Raw per-run logs (every interaction, with phases and type)
│   ├── summary.json            # Environment + per-run stats + bootstrap analysis
│   ├── ablation/               # run-1..12.json + summary.json of the ablation study
│   └── screenshots/            # Parity screenshots (cards 5 and 200, both builds)
├── REPORT.md                   # Study report (<= 3 pages)
├── slides.pdf                  # Slides
├── TALK.md                     # Recorded talk link, timestamps, corrections since recording
├── AI-LOG.md                   # AI assistant log (Observed / Changed / Rejected)
└── SELF_ASSESSMENT_REPORT.md   # Rubric self-assessment with evidence
```
