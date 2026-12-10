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
- **Before measuring:** close other applications (browser tabs, IDEs, video calls), plug in AC power, and do not touch the machine while it runs (~12 minutes for `npm run measure`; the ablation takes ~15). INP depends on background CPU load (see *Expected variance* and *How to read a `NOISY` warning*).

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
4. Runs **1 discarded warm-up pass** of every variant (so a freshly cloned folder does not pay first-time file reads / antivirus scans), then **12 recorded, rotating Playwright Chromium runs**. Each run measures three variants in a rotating order: **Baseline**, **Change** and **A/A control** (the Baseline build measured a second time, so `A/A − Baseline` is pure measurement noise). Every measurement uses a brand-new browser context, `Network.setCacheDisabled(true)` and `4x` CPU throttling.
5. Performs **60 deterministic interactions per variant per run** (open, switch, `Flag Priority` checkbox, scroll, `Escape`, click-outside), tagged by type, and captures latency with the W3C Event Timing API (`PerformanceObserver` grouped by `interactionId`).
6. Writes raw logs [`results/run-1.json`](./results/run-1.json) … [`results/run-12.json`](./results/run-12.json), and [`results/summary.json`](./results/summary.json) containing per-run median/min–max/IQR, pooled p95 with a 95% cluster-bootstrap CI (5000 resamples of whole runs, seed `20261209`), the A/A noise floor, a per-interaction-type breakdown, the engine cost of the workload (JS heap, script, style recalc, layout via CDP `Performance`), and a **measurement-quality verdict (`GOOD` / `NOISY`)** that is also printed at the end.
7. Then run `npm run verify` to check *your* numbers against the claims of `REPORT.md` that do not depend on how fast your machine is.

### Other commands

| Command | What it does |
| :--- | :--- |
| `npm run verify` | Checks **your last `npm run measure`** (`results/summary.json`) against the machine-independent claims of `REPORT.md`: Change ships `0` JS bytes; total gzip drops by ~25%; the session is `GOOD`; the A/A control agrees with Baseline (`|mean diff| ≤ 1.5 ms`); Change is not measurably faster at p95 and not dramatically slower; mean INP within ±15% of Baseline; the committed ablation (Style Queries free, Anchor Positioning costly). Prints `PASS` / `WARN` / `FAIL`; on a `NOISY` session INP checks become `WARN` (inconclusive), never a false `FAIL`. Exit code 1 only on `FAIL`. |
| `npm run measure:variance` | Aggregates the independent sessions in `results/variance/session-N/` into `results/variance/summary.json` (the spread to expect when somebody else re-runs). Each session is `npm run measure -- --out-dir=results/variance/session-N` (add `--warmup=0` to disable the warm-up). |
| `npm run measure:replay` | Recomputes **all statistics from `results/run-*.json`** without a browser or a build (fast; lets you verify every number in `REPORT.md` and the slides against the committed raw logs). Add `-- --write-summary` to rewrite `results/summary.json`. |
| `node scripts/measure.js --no-write` | Full re-measurement without overwriting `results/`. |
| `node scripts/measure.js --runs=6 --cpu-throttle=4` | Fewer runs (use a multiple of 3 to keep the rotation balanced). |
| `npm run measure:ablation` | **Ablation** (~12 min): builds `change-nosq` (Change without Container Style Queries) and `change-noanchor` (Change without Anchor Positioning, a cost probe), then runs 12 rotating runs × 4 variants (Baseline, Change, noSQ, noAnchor) → `results/ablation/`. Add `-- --replay` to recompute from the committed logs without a browser. |
| `npm run measure:loc` | Counts the **lines of JavaScript removed** (`apps/baseline/main.js`: `89` lines, `70` code lines → `0`) and the CSS lines that replace them (`baseline.css` `45` → `change.css` `56`, `+11`) → `results/loc.json`. Instant, no browser. |
| `npm run parity` | Opens the same popover in both builds, prints panel/trigger bounding boxes and writes screenshots to `results/screenshots/` (visual parity check). Needs `npm run build` first. |
| `npm run build` then `npm run preview:baseline` / `npm run preview:change` | Inspect both apps (ports `4173` / `4174`). |

---

## What Is Held Fixed vs. What Changes

| Dimension | Baseline (`apps/baseline/`) | Change (`apps/change/`) |
| :--- | :--- | :--- |
| **DOM & Data** | Pre-rendered 200 identical service cards (`apps/shared/generateMarkup.js`) | Same 200 cards (only `popover`/`popovertarget` and `--anchor-*` attributes added) |
| **Base design & layout** | Shared `apps/shared/base.css` | Exact same `apps/shared/base.css` |
| **Toggle & light-dismiss** | JS `click` / `keydown` (`Escape`) / click-outside listeners (`main.js`) | Native **Popover API** (`popover="auto"`, `popovertarget`) |
| **Positioning & flipping** | `@floating-ui/dom` `1.8.0` (`offset(8)`, `flip()`, `shift({ padding: 0 })`) | **CSS Anchor Positioning** (`anchor-name`, `position-area: block-end span-all`, `margin-block: 8px`, `position-try-fallbacks: flip-block, flip-inline`) |
| **State styling** | JS `classList.toggle` (`.is-open`, `.is-priority`) | `:has(:popover-open)`, `:has(:checked)` + `@container service-card style(...)` |
| **Inherent platform differences** | `position: fixed; z-index: 1000`, `hidden`, manual `role="dialog"` / `aria-expanded` | Browser **Top Layer** promotion, built-in `popovertarget` semantics; panel positions are identical to Baseline: `npm run parity` (`results/parity.json`) measures **`0 px`** horizontal and vertical offset for card 5 (opens below) and card 200 (flips above) |
| **Shipped client JS** | `17.89 KB` raw (`7.21 KB` gzip) | **`0.00 KB`** |
| **Minimum browsers** | Modern ES modules | Chrome/Edge `129+`, Safari/iOS `26.0+`, Firefox `151+` (≈`87.8%` global usage per Can I use) |

---

## Reference Numbers Recorded in `results/`

Machine: `12th Gen Intel(R) Core(TM) i5-12500H` (16 threads, 15.73 GB RAM), Windows `10.0.26300` x64, Node `v25.0.0`, Chromium `159.0.8154.6`, Vite `6.4.6`, `@floating-ui/dom` `1.8.0`, `4x` CPU throttle, 12 runs × 60 interactions per variant.

| Metric | Baseline | Change | A/A copy (noise) |
| :--- | :---: | :---: | :---: |
| Shipped JS (raw / gzip) | `17.89 KB` / `7.21 KB` | `0.00 KB` / `0.00 KB` | — |
| Total HTML+CSS+JS (gzip) | `22.99 KB` | `17.19 KB` (`-25.24%`) | — |
| JS source lines (`apps/baseline/main.js`) | `89` (`70` code) | `0` | — |
| p95 INP per run: median (min–max) | `32 ms` (`32–32`) | `32 ms` (`32–40`) | `32 ms` (`32–32`) |
| p95 INP pooled over 720 interactions [95% CI] | `32 ms` [`32, 32`] | `32 ms` [`32, 40`] | `32 ms` [`32, 32`] |
| Mean INP pooled | `24.99 ms` | `26.08 ms` | `25.01 ms` |
| Change − Baseline, mean INP [95% CI] | | `+1.09 ms` [`+0.60, +1.52`] | A/A: `+0.02 ms` [`-0.34, +0.37`] |
| JS heap after the workload | `2.37 MB` | `2.06 MB` | `2.38 MB` |
| Layout count / time (60 interactions, 4x throttle) | `88` / `112.08 ms` | `167` / `208.85 ms` | `88` / `113.00 ms` |

**Ablation (`results/ablation/`, mean INP, 12 runs):** Baseline `25.12 ms` · Change `26.03` · noSQ `26.01` · noAnchor `24.10`. Container Style Queries cost `+0.02 ms` [`-0.33, +0.43`] (not significant); **Anchor Positioning costs `+1.93 ms` [`+1.48, +2.41`]** (`+2.69 ms` on *switch*). noAnchor is a cost probe (panel pinned to a corner, not behaviour-equivalent).

**Reading it:** p95 INP shows **no measurable difference** (pooled gap `0 ms`, CI `[0, +8]` includes 0). The mean is about `1.1 ms` higher for Change, detectable because the A/A control stays within `±0.4 ms`, but far below the `200 ms` *Good INP* threshold and below one `8 ms` quantization step. The JS saving (`-7.21 KB` gzip, `-0.31 MB` heap) is the only large, certain effect; the engine moves work from script to layout (`88 → 167` layouts).

### Expected variance when re-running (measured over 4 independent sessions, `results/variance/`)

| Session | Quality | Baseline p95/run median (min–max) | Change − Baseline, mean INP |
| :--- | :---: | :---: | :---: |
| `session-1` (machine busy with other work) | **`NOISY`** | `72 ms` (`32–120`) | `-4.08 ms` [`-12.7, +3.33`] |
| `session-2` (official run in `results/`) | `GOOD` | `32 ms` (`32–32`) | `+1.09 ms` [`+0.60, +1.52`] |
| `session-3` (clean copy right after `npm ci`) | `GOOD` | `32 ms` (`32–32`) | `+1.01 ms` [`+0.54, +1.54`] |
| `session-4` (clean copy right after `npm ci`) | `GOOD` | `32 ms` (`32–32`) | `+0.82 ms` [`+0.43, +1.22`] |

* **Bundle sizes are deterministic** (the gzip bytes can differ by a couple of bytes if dependency versions differ; `package-lock.json` pins them).
* **On a quiet machine like ours** expect per-run p95 of `32–40 ms` for all three variants and a mean difference of about `+0.8` to `+1.1 ms` (Change slightly higher). On a **slower or busier machine** absolute milliseconds go up (we saw per-run p95 median `72 ms`, up to `120 ms`) and the sign of the small mean difference can flip, because Chromium quantizes durations to `8 ms` and a disturbed run inflates both variants. That is why the study uses a warm-up pass, a rotating order, an A/A control and bootstrap CIs.
* **The conclusions that survived all four sessions:** Change ships `0` JS; p95 INP is **not** improved; Change is never dramatically slower. "About `+1 ms` slower on average" holds only in stable sessions.
* `npm run measure:replay` should reproduce `results/summary.json` exactly from the committed logs.

### How to read a `NOISY` warning

`npm run measure` ends with `MEASUREMENT QUALITY: GOOD` or `NOISY`. It is `NOISY` when the A/A control (the *same* build measured twice) disagrees (`|mean diff| > 1.5 ms`, or its 95% CI excludes 0) or when the Baseline per-run p95 spread exceeds `24 ms`. That means the machine was disturbed (background apps, power saving, thermal throttling, first-run antivirus scan), so comparisons between Baseline and Change are **inconclusive** — not evidence against the report. Close other applications, plug in AC power, do not touch the machine, and run again; `npm run verify` marks INP checks as `WARN` instead of `FAIL` in that case. A note such as "this machine is slower than the reference" is informational: compare the differences and the A/A control, not the absolute milliseconds.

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
│   ├── measure.js              # Orchestrator (`npm run measure`, `--replay`, `--out-dir`, `--warmup`)
│   ├── verify-claims.js        # `npm run verify` — machine-independent claims check
│   ├── summarize-variance.js   # `npm run measure:variance` — spread across independent sessions
│   ├── measure-ablation.js     # Ablation study (`npm run measure:ablation`, `--replay`)
│   ├── measure-loc.js          # Lines of JS removed (`npm run measure:loc`)
│   └── screenshot-parity.js    # Visual / bounding-box parity check (`npm run parity`)
├── results/
│   ├── bundle-size.json        # Exact raw, gzip and brotli sizes
│   ├── run-1.json .. run-12.json  # Raw per-run logs (every interaction, with phases and type)
│   ├── summary.json            # Environment + per-run stats + bootstrap analysis
│   ├── ablation/               # run-1..12.json + summary.json of the ablation study
│   ├── variance/               # session-1..4 (12 runs each) + summary.json: spread across independent sessions
│   ├── parity.json             # Panel bounding boxes: Baseline vs Change offset (0 px)
│   ├── loc.json                # Lines of JS removed / CSS added (`npm run measure:loc`)
│   └── screenshots/            # Parity screenshots (cards 5 and 200, both builds)
├── REPORT.md                   # Study report (<= 3 pages)
├── slides.pdf                  # Slides
├── TALK.md                     # Recorded talk link, timestamps, corrections since recording
├── AI-LOG.md                   # AI assistant log (Observed / Changed / Rejected)
└── SELF_ASSESSMENT_REPORT.md   # Rubric self-assessment with evidence
```
