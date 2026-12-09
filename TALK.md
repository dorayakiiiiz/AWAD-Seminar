# Recorded Presentation — AWAD Seminar (`D2`)

- **Course:** CSC13114 — Advanced Web Application Development (CQ2023/3 · 2026–2027)
- **Team:** `23120197-23120199-23120228` (Trà Văn Sỹ · Huỳnh Đức Thịnh · Lê Trung Thành Đạt)
- **Topic (`D2`):** *CSS replacing JavaScript: anchor positioning, popover, container style queries*
- **Repository:** https://github.com/dorayakiiiiz/AWAD-Seminar
- **Slides:** [`slides.pdf`](./slides.pdf)

---

## Video Links

- **Primary (YouTube — Unlisted, viewable by anyone with the link):**  
  https://youtu.be/B8y-US11BUA
- **Backup Mirror (Google Drive — Anyone with the link, Viewer):**  
  https://drive.google.com/file/d/1fhXGYk18VyPxpYjJ_aspHe_T9mcAqM9j/view?usp=drivesdk
- **Total Duration:** **`07:59`** *(YouTube player rounds display to `8:00`, within the ≤ 8-minute limit)*

---

## Presenter Timestamps

| Part | Timestamp | Duration | Presenter | Topics Covered |
| :--- | :---: | :---: | :--- | :--- |
| **Part 1** | `00:00 – 02:35` | `02:35` | **Trà Văn Sỹ** (`23120197`) | Opening with the one-line research question, controlled 200-component Baseline (`@floating-ui/dom` + JS listeners) vs. Change (Popover API + CSS Anchor Positioning + Container Style Queries) setup, and source code walkthrough (`apps/baseline/main.js`, `apps/change/change.css`). |
| **Part 2** | `02:35 – 05:25` | `02:50` | **Huỳnh Đức Thịnh** (`23120199`) | Reproducible `npm run measure` methodology (5 interleaved fresh-context runs × 60 interactions, 4x CPU throttle, W3C Event Timing API), live terminal & `results/summary.json` raw log walkthrough, and headline results: Shipped JS `17.89 KB -> 0.00 KB` raw / `7.21 KB -> 0.00 KB` gzip (`-100%`, `-25.26%` total gzip payload) and `p95 INP` median `32 ms` (`32–48 ms`, IQR `8 ms`) vs. `40 ms` (`40–48 ms`, IQR `0 ms`) with `Presentation Delay` breakdown (`31.2 ms` vs. `36.8 ms`). |
| **Part 3** | `05:25 – 07:59` | `02:34` | **Lê Trung Thành Đạt** (`23120228`) | Browser coverage sacrificed (`~12.05%` global bottlenecked by CSS Anchor Positioning `~87.95%`, Can I Use read `2026-12-07`), practical recommendations (when to use and when **not** to use native CSS), measurement limits, `REPORT.md` / `AI-LOG.md` verification, and official references. |
