# Recorded Presentation — AWAD Seminar (`D2`)

- **Course:** CSC13114 — Advanced Web Application Development (CQ2023/3 · 2026–2027)
- **Team:** `23120197-23120199-23120228` (Trà Văn Sỹ · Huỳnh Đức Thịnh · Lê Trung Thành Đạt)
- **Topic (`D2`):** *CSS replacing JavaScript: anchor positioning, popover, container style queries*
- **Repository:** https://github.com/dorayakiiiiz/AWAD-Seminar
- **Slides:** [`slides.pdf`](./slides.pdf) (13 slides)

---

## Video Links

- **Primary (YouTube — Unlisted, viewable by anyone with the link):**  
  https://youtu.be/7R1082abYjg
- **Backup Mirror (Google Drive — Anyone with the link, Viewer):**  
  https://drive.google.com/file/d/1fhXGYk18VyPxpYjJ_aspHe_T9mcAqM9j/view?usp=drivesdk
- **Total Duration:** **`07:45`** *(within the ≤ 8-minute limit)*

---

## Presenter Timestamps

| Part | Timestamp | Duration | Presenter | Topics Covered |
| :--- | :---: | :---: | :--- | :--- |
| **Part 1** | `00:00 – 02:10` | `02:10` | **Trà Văn Sỹ** (`23120197`) | Slides `1–3` + VS Code: Opening with the one-sentence research question and 3 metrics (`KB`, `ms`, `%`), controlled 200-card Baseline (`@floating-ui/dom` `1.8.0` + JS listeners) vs. Change (Popover API + CSS Anchor Positioning + Container Style Queries) setup, `0 px` visual parity check (`npm run parity` on cards 5 & 200), and code walkthrough (`apps/baseline/main.js` `89` lines vs. `apps/change/change.css` `56` lines, `0` JS). |
| **Part 2** | `02:10 – 05:30` | `03:20` | **Huỳnh Đức Thịnh** (`23120199`) | Slides `4–9` + PowerShell & Raw Logs: Reproducible `npm run measure` methodology (1 discarded warm-up + 12 rotating fresh-context runs × 60 interactions, A/A noise control, `4x` CPU throttle, 95% cluster bootstrap CI, `GOOD`/`NOISY` gate), terminal demo of `npm run measure` & `npm run verify` (`11 PASS, 0 FAIL`) + `results/summary.json`, bundle & LOC results (`17.89 KB` raw / `7.21 KB` gzip `-> 0.00 KB`, `-100%`, `-89` JS lines, `-25.24%` total gzip), `p95 INP` (`32 ms` vs. `32 ms`, pooled diff `0 ms` CI `[0, +8]`, mean `+1.09 ms` `[+0.60, +1.52]` vs. A/A `+0.02 ms`), per-interaction breakdown (`open +1.26 ms`, `switch +1.83 ms`), 4-variant ablation (Style Queries `+0.02 ms` vs. Anchor Positioning `+1.93 ms`), and Blink engine cost (`heap 2.37 -> 2.06 MB`, `script -64.39 ms`, `layouts 88 -> 167`). |
| **Part 3** | `05:30 – 07:45` | `02:15` | **Lê Trung Thành Đạt** (`23120228`) | Slides `10–13` + `AI-LOG.md` & `REPORT.md`: 4-session re-run variance (`results/variance/summary.json`, 3 `GOOD` sessions `32–40 ms` vs. busy-machine `NOISY` `120 ms`), browser coverage sacrificed (`~12.2%` global for Chrome/Edge `129+`, Safari/iOS `26.0+`, Firefox `151+`; Firefox `147+` ships Anchor Positioning by default — verified `2026-12-09`), practical decision guide (when to use and when **not** to use native CSS) & measurement limitations, `AI-LOG.md` (`S01`–`S07`) / `REPORT.md` walkthrough, and key takeaway with official sources. |

> **Note on two minor verbal slips in live voiceover:** At `01:51` the presenter says *"bản Baseline"* while pointing to `change.css` (`0 KB` JS; slide & caption read *"bản Change"*), and at `07:25` misreads the acronym `W3C` aloud as *"W3Schools"* (Slide 13, caption, and `REPORT.md` §6 cite the official **W3C Event Timing API** specification `w3c.github.io/event-timing/`, not W3Schools).
