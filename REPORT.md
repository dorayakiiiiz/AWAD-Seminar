https://github.com/dorayakiiiiz/AWAD-Seminar

# AWAD Seminar (D2): CSS Replacing JavaScript — Popover API, Anchor Positioning & Container Style Queries

**Nhóm:** `23120197-23120199-23120228` (Trà Văn Sỹ · Huỳnh Đức Thịnh · Lê Trung Thành Đạt) · **Môn học:** CSC13114 (CQ2023/3)

---

## 1. Câu hỏi nghiên cứu

> *"Does replacing JavaScript UI positioning and state logic (Floating UI and event listeners) with native CSS (Popover API, Anchor Positioning, and Container Style Queries) across 200 interactive components reduce shipped JS bundle size (KB) and p95 Interaction to Next Paint latency (ms), and what browser coverage (%) does it sacrifice?"*

**Tóm tắt trả lời (số liệu ở §3–§4):** JS giảm chắc chắn `-17.89 KB` raw / `-7.21 KB` gzip (`-100%`; `89 → 0` dòng JS), tổng tải gzip giảm `25.24%`. **p95 INP không cải thiện** (chênh gộp `0 ms`, CI `[0, +8]`); INP trung bình của Change cao hơn `+1.09 ms` (`~4.4%`), phần này đến từ Anchor Positioning (`+1.93 ms`), không phải Style Queries (`+0.02 ms`) (§3.3). Change tốn ít JS heap hơn (`2.37 → 2.06 MB`) nhưng layout nhiều hơn (`88 → 167` lần) (§3.4). Chi phí: mất `~12%` độ phủ trình duyệt toàn cầu.

---

## 2. Thiết lập (Setup) và các biến giữ cố định

**Giữ cố định:** cùng máy, cùng build tool (Vite `6.4.6`, `esbuild` minify, không sourcemap), cùng bộ sinh 200 service cards (`apps/shared/generateMarkup.js`), cùng `apps/shared/base.css`, cùng viewport `1440×900`, cùng kịch bản 60 tương tác, cùng `4x CPU throttle`, cache tắt, mỗi lượt đo dùng `BrowserContext` mới. **Chỉ khác cơ chế UI:**

| Thành phần | Baseline (`apps/baseline/`) | Change (`apps/change/`) |
| :--- | :--- | :--- |
| Toggle & light-dismiss | JS `click` / `Escape` / click-outside (`main.js`) | **Popover API** (`popover="auto"`, `popovertarget`) |
| Định vị & lật vị trí | `@floating-ui/dom` `1.8.0` (`offset(8)`, `flip()`, `shift({padding:0})`) | **CSS Anchor Positioning** (`anchor-name`, `position-area: block-end span-all`, `position-try-fallbacks: flip-block, flip-inline`) |
| Style theo trạng thái | JS `classList.toggle` (`.is-open`, `.is-priority`) | `:has(:popover-open)`, `:has(:checked)` + `@container style(...)` |

**Khác biệt kéo theo, không tránh được:** (1) Change gộp 3 tính năng vì đề D2 hỏi về cả tổ hợp (ablation ở §3.3); (2) `[popover]` đưa panel lên **Top Layer**, Baseline dùng `position: fixed; z-index: 1000` + `hidden`; (3) Baseline gán `role="dialog"`/`aria-expanded` bằng tay. **Về vị trí:** Floating UI được cấu hình `shift({padding:0})` để tương đương hành vi CSS (panel không tràn ra ngoài viewport nhưng không chừa lề), và `npm run parity` (`results/parity.json`) đo độ lệch giữa hai bản là **`0 px`** ngang và `0 px` dọc ở cả card 5 (mở xuống) lẫn card 200 (lật lên).

<p align="center"><img src="results/screenshots/baseline-card200.png" width="300" alt="Baseline, card 200 (lật lên)" /> <img src="results/screenshots/change-card200.png" width="300" alt="Change, card 200 (lật lên)" /><br /><sub>Trái: Baseline · Phải: Change — cùng popover của card #200 (lật lên trên), độ lệch vị trí 0 px.</sub></p>

**Môi trường (`results/summary.json`):** Windows `10.0.26300` x64, `12th Gen Intel(R) Core(TM) i5-12500H` (16 logical cores, `15.73 GB` RAM), Node `v25.0.0`, Playwright `1.65.2`, headless Chromium `159.0.8154.6`.

**Phương pháp đo INP:** `npm run measure` chạy **1 lượt làm nóng bị bỏ** (cho cả 3 biến thể, tránh hiệu ứng clone mới chạy lần đầu) rồi **12 run ghi nhận**; mỗi run đo **3 biến thể** xoay vòng thứ tự: **Baseline**, **Change**, **Baseline copy (A/A control)**; mỗi biến thể 60 tương tác (mở, chuyển, `Flag Priority`, `Escape`, click ngoài) qua W3C Event Timing API, tổng `720`/biến thể. Khoảng tin cậy 95%: cluster bootstrap theo run (`5000` lần, seed `20261209`). `npm run measure:replay` tính lại mọi thống kê từ `results/run-*.json` không cần trình duyệt; `npm run verify` kiểm tra kết quả đo của chính người chạy với các kết luận không phụ thuộc tốc độ máy và cảnh báo `NOISY` khi phiên đo không ổn định.

---

## 3. Kết quả

### 3.1. Kích thước và số dòng (`results/bundle-size.json`, `results/loc.json`, `1 KB = 1000 B`, tất định)

| Tài nguyên | Baseline | Change | Chênh lệch |
| :--- | :---: | :---: | :---: |
| Shipped JS (minified raw) | `17.89 KB` (`17,886 B`) | `0.00 KB` | **`-17.89 KB` (`-100%`)** |
| Shipped JS (gzip) | `7.21 KB` (`7,208 B`) | `0.00 KB` | **`-7.21 KB` (`-100%`)** |
| CSS (gzip) | `1.30 KB` | `1.41 KB` | `+0.10 KB` |
| HTML 200 cards (gzip) | `14.48 KB` | `15.78 KB` | `+1.30 KB` |
| **Tổng HTML+CSS+JS (gzip)** | `22.99 KB` | `17.19 KB` | **`-5.80 KB` (`-25.24%`)** |
| Số dòng JS (`apps/baseline/main.js`) | `89` (`70` dòng code) | `0` | **`-89`** |
| Số dòng CSS khác nhau (`baseline.css` → `change.css`) | `45` (`34` code) | `56` (`44` code) | `+11` (`+10` code); ròng `-60` dòng code |

### 3.2. INP (12 run × 60 tương tác, `4x CPU throttle`; `results/summary.json`; phiên đo `GOOD`)

| Chỉ số (ms; bước lượng tử `8 ms`) | Baseline | Change | A/A copy (nhiễu) |
| :--- | :---: | :---: | :---: |
| p95 INP theo từng run: median (min–max) | `32` (`32–32`) | `32` (`32–40`) | `32` (`32–32`) |
| p95 INP gộp 720 tương tác [CI 95%] | `32` [`32, 32`] | `32` [`32, 40`] | `32` [`32, 32`] |
| p50 INP | `24` | `24` | `24` |
| INP trung bình gộp | `24.99` | `26.08` | `25.01` |
| p95 Presentation Delay: median | `30.95` | `30.9` | `30.75` |

| So sánh | Chênh p95 gộp [CI 95%] | Chênh INP trung bình [CI 95%] |
| :--- | :---: | :---: |
| Change − Baseline | `0 ms` [`0, +8`] → **không có ý nghĩa** (CI chứa 0) | **`+1.09 ms`** [`+0.60, +1.52`] (`~4.4%`) |
| A/A (Baseline copy − Baseline) | `0 ms` [`0, 0`] | `+0.02 ms` [`-0.34, +0.37`] |

**Theo loại thao tác (chênh INP trung bình Change − Baseline [CI 95%]):**

| Thao tác | n/biến thể | Baseline | Change | Chênh lệch [CI 95%] |
| :--- | :---: | :---: | :---: | :---: |
| open | `108` | `29.70` | `30.96` | **`+1.26`** [`+0.44, +2.07`] |
| switch | `288` | `25.06` | `26.89` | **`+1.83`** [`+1.08, +2.69`] |
| checkbox | `235` | `22.67` | `22.90` | `+0.22` [`-0.53, +0.96`] |
| escape | `60` | `27.07` | `27.87` | `+0.80` [`-1.60, +3.20`] |
| outside | `24` | `24.00` | `22.33` | `-1.67` [`-4.33, +1.00`] |

**Kết luận số liệu:** (1) Về p95 INP: **không đo được khác biệt** (median từng run đều `32 ms`; chênh gộp `0 ms`, CI `[0, +8]` chứa 0, tức không quá 1 bước lượng tử). (2) Về INP trung bình: Change **chậm hơn `+1.09 ms` (`~4.4%`)** — phát hiện được vì A/A chỉ `+0.02 ms`, nhưng chỉ bằng `~14%` của 1 bước lượng tử `8 ms` và nhỏ hơn rất nhiều so với ngưỡng *Good INP* `200 ms`, nên **không có ý nghĩa thực tế**; chênh rõ ở hai thao tác mở/chuyển popover (open, switch), còn checkbox/escape/outside có CI chứa 0. (3) `p95 Presentation Delay` ba biến thể ngang nhau (`30.95`, `30.9`, `30.75 ms`), nên giả thuyết "Top Layer / `:has()` / style queries làm trễ khâu trình bày" **không được dữ liệu ủng hộ**; nguyên nhân của chênh trung bình được truy về một tính năng cụ thể ở §3.3 và về cơ chế bên trong ở §3.4.

### 3.3. Ablation: tính năng nào gây ra chênh `~1 ms`? (`results/ablation/`, 12 run × 4 biến thể, `4x` throttle)

Mỗi run đo thêm hai biến thể **chỉ khác Change đúng một tính năng** (đo cùng lúc, xoay vòng thứ tự, có lượt làm nóng bị bỏ): **noSQ** = Change nhưng thay `@container style(...)` bằng selector `:has()` thường (panel trùng toạ độ Change); **noAnchor** = Change nhưng **bỏ Anchor Positioning** (panel ghim góc, `pointer-events: none`, *chỉ là phép thăm dò chi phí*, không tương đương hành vi). Lệnh: `npm run measure:ablation`.

| Biến thể | p95 theo run: median (min–max) | INP trung bình | INP trung bình, thao tác *switch* |
| :--- | :---: | :---: | :---: |
| Baseline (Floating UI + JS) | `32` (`32–32`) | `25.12` | `25.31` |
| Change (đủ 3 tính năng) | `32` (`32–40`) | `26.03` | `26.86` |
| noSQ (không Style Queries) | `32` (`32–32`) | `26.01` | `26.69` |
| noAnchor (không Anchor Positioning) | `32` (`32–32`) | `24.10` | `24.17` |

| So sánh (chênh INP trung bình, ms [CI 95%]) | Tất cả thao tác | Riêng *switch* |
| :--- | :---: | :---: |
| Change − Baseline (tham chiếu) | `+0.91` [`+0.52, +1.32`] | `+1.56` [`+1.06, +2.08`] |
| **Chi phí Container Style Queries** (Change − noSQ) | `+0.02` [`-0.33, +0.43`] → **không có ý nghĩa** | `+0.17` [`-0.39, +0.69`] |
| **Chi phí Anchor Positioning** (Change − noAnchor) | **`+1.93`** [`+1.48, +2.41`] | **`+2.69`** [`+2.22, +3.17`] |
| noAnchor − Baseline | `-1.02` [`-1.34, -0.67`] | `-1.14` [`-1.44, -0.86`] |

noSQ có toạ độ panel trùng Change (`npm run parity`), nên chỉ khác đúng Style Queries. **Kết luận ablation:** phần INP trung bình chậm hơn của Change đến từ **CSS Anchor Positioning (`~+1.9 ms`, `~+2.7 ms` ở thao tác *switch*)**, không phải từ Container Style Queries (CI chứa 0). Popover API + `:has()` khi chưa có anchor còn nhanh hơn Baseline `~1.0 ms`; Anchor Positioning (200 điểm neo + tính vị trí) "ăn" hết phần lợi đó. Vẫn là mức nhỏ (`<` 1 bước lượng tử `8 ms`, `<<` `200 ms`) và noAnchor không tương đương hành vi, nên con số `-1.02 ms` chỉ nên đọc là cận trên của lợi ích.

### 3.4. Chi phí bên trong trình duyệt (CDP `Performance`, median qua 12 run, dưới `4x` throttle)

Mỗi lượt đo ghi thêm số liệu của engine cho cả workload 60 tương tác (`results/run-*.json`, trường `engineMetrics`; heap đo sau khi ép GC):

| Biến thể | JS heap | Script | Style recalc (số lần) | Layout (số lần) | DOM nodes |
| :--- | :---: | :---: | :---: | :---: | :---: |
| Baseline | `2.37 MB` | `145.27 ms` | `266.93 ms` (`810.5`) | `112.08 ms` (`88`) | `16871` |
| Change | `2.06 MB` | `80.88 ms` | `342.89 ms` (`877`) | `208.85 ms` (`167`) | `16870` |
| A/A copy | `2.38 MB` | `142.42 ms` | `261.25 ms` (`803.5`) | `113.00 ms` (`88`) | `16871` |

Bỏ JS làm **heap giảm `0.31 MB` (`~13%`)** và **thời gian script giảm `64.39 ms` (`~44%`)**, nhưng đẩy việc sang engine: **style recalc tăng `75.96 ms`**, **layout tăng `96.77 ms`** và **số lần layout gần gấp đôi (`88 → 167`)**. Ablation cho thấy phần layout này gắn với Anchor Positioning: noAnchor chỉ còn `41` lần layout (`95.35 ms`), còn noSQ vẫn `168` lần (`210.47 ms`), tức Style Queries không đổi layout. Style recalc thì noAnchor `275.47 ms`, Change `351.91 ms`, Baseline `260.37 ms` (số ablation, `results/ablation/summary.json`). Đây là cơ chế giải thích vì sao Change tiết kiệm JS nhưng INP trung bình không giảm.

### 3.5. Khoảng dao động giữa các phiên đo (`results/variance/`, 4 phiên × 12 run)

Để báo khoảng dao động trung thực, nhóm chạy thêm các phiên độc lập (mỗi phiên `npm run measure -- --out-dir=...`, có lượt làm nóng): `session-1` lúc máy đang bận nền, `session-2` là phiên chính thức ở trên, `session-3` và `session-4` trên **bản sao sạch** vừa `npm ci`:

| Phiên | Cổng chất lượng | p95/run median (min–max): Baseline / Change / A/A | INP trung bình: Baseline → Change | Change − Baseline, trung bình [CI 95%] | A/A − Baseline, trung bình |
| :--- | :---: | :---: | :---: | :---: | :---: |
| `session-1` (máy bận) | **`NOISY`** | `72` (`32–120`) / `56` (`32–96`) / `72` | `43.39 → 39.31` | `-4.08` [`-12.7, +3.33`] | `-0.07` |
| `session-2` (chính thức) | `GOOD` | `32` (`32–32`) / `32` (`32–40`) / `32` | `24.99 → 26.08` | `+1.09` [`+0.60, +1.52`] | `+0.02` |
| `session-3` (bản sao sạch) | `GOOD` | `32` (`32–32`) / `32` (`32–40`) / `32` | `25.16 → 26.17` | `+1.01` [`+0.54, +1.54`] | `+0.07` |
| `session-4` (bản sao sạch) | `GOOD` | `32` (`32–32`) / `32` (`32–32`) / `32` | `25.03 → 25.86` | `+0.82` [`+0.43, +1.22`] | `-0.07` |

**Đọc kết quả:** (1) Ba phiên ổn định cho kết quả lặp lại: p95 mỗi run `32 ms` ở cả hai bản, chênh trung bình `+0.82` đến `+1.09 ms`. (2) Phiên chạy lúc máy bận bị cổng chất lượng gắn `NOISY` (p95 median `72 ms`, tối đa `120 ms`) và **đảo dấu** chênh lệch (`-4.08 ms`, nhưng CI `[-12.7, +3.33]` chứa 0, tức không kết luận được). Khoảng dao động nên kỳ vọng khi người khác chạy lại: p95 mỗi run `32–40 ms` trên máy yên và có thể lên tới `72` (median) / `120 ms` (tối đa) khi máy bận; chênh trung bình từ `-4.08` đến `+1.09 ms`. Kết luận "p95 không cải thiện" đứng vững ở cả bốn phiên; kết luận "chậm hơn `~1 ms`" chỉ đúng khi phiên đo ổn định. Trước khi so sánh nên chạy `npm run verify`.

---

## 4. Độ phủ trình duyệt (Browser coverage)

*Phiên bản lấy từ MDN `browser-compat-data` và release notes chính thức; `%` người dùng lấy từ Can I use (nguồn thứ cấp) — đọc ngày `2026-12-09`.*

| Tính năng | Global usage | Chrome / Edge | Safari / iOS | Firefox |
| :--- | :---: | :---: | :---: | :---: |
| Popover API | `~93.96%` | `114+` | `17.0+` | `125+` |
| Container Style Queries (`style(--var)`) | `~93.30%` | `111+` | `18.0+` | `151+` |
| CSS Anchor Positioning | `~87.95%` | `125+` (`position-area`: `129+`) | **`26.0+`** | **`147+`** |

Cả ba engine đã bật mặc định các tính năng này. `change.css` cần đồng thời Chrome/Edge `129+`, Safari/iOS `26.0+`, Firefox `151+`: theo Can I use, giao của Anchor Positioning và Style Queries là `87.93%`, trừ Chrome/Edge `125–128` (`~0.14%`) còn `~87.8%`. Vậy **hy sinh `~12.2%`** người dùng, chủ yếu **Safari/iOS `< 26`**, Firefox `< 151`, Chrome `< 129`.

---

## 5. Khuyến nghị và giới hạn

* **Nên dùng CSS thuần** khi mục tiêu là bỏ `7.21 KB` JS gzip (`89` dòng JS, `~0.31 MB` heap) và nhắm trình duyệt hiện đại (Chrome/Edge `129+`, Safari `26+`, Firefox `151+`, app nội bộ/Electron), UI là popover/menu 1 tầng với quy tắc lật vị trí chuẩn.
* **Không nên dùng khi:** (1) site public cần Safari/iOS `< 26`, Firefox `< 151` hoặc Chrome `< 129` mà không muốn gánh polyfill JS (làm mất lợi thế `0 KB JS`); (2) cần `arrow`, `size`, virtual element hoặc `shift` giữ khoảng cách mép như Floating UI; (3) mục tiêu duy nhất là giảm INP — dữ liệu cho thấy **p95 không giảm**, và riêng Anchor Positioning làm INP trung bình tăng `~1.9 ms` và gần gấp đôi số lần layout (§3.3–§3.4), nên với trang có rất nhiều điểm neo cần đo lại trước khi chuyển.
* **Giới hạn phép đo:** (a) 1 máy Windows, Chromium headless `159.0.8154.6`, chưa đo WebKit/Gecko/thiết bị thật; (b) INP lượng tử hóa `8 ms` nên p95 rời rạc, A/A cho nhiễu p95 `0` chỉ nghĩa là nhỏ hơn 1 bước; (c) **nhạy với tải nền**: phiên `session-1` (máy bận) cho p95 median `72 ms` và đảo dấu chênh lệch, vì vậy phép đo có cổng chất lượng `NOISY`, lượt làm nóng và README yêu cầu tắt ứng dụng nền; số đo của engine (§3.4) là thời gian dưới `4x` throttle, không phải thời gian thực; (d) ablation §3.3 chỉ tách Style Queries và Anchor Positioning; chưa tách riêng Popover API và `:has()` (không thể bỏ mà vẫn giữ hành vi không cần JS), và biến thể noAnchor không tương đương hành vi; (e) 200 card đồng nhất, chưa đại diện DOM phức tạp hơn; (f) chỉ có 4 phiên đo độc lập trên cùng một máy (kể cả hai phiên bản sao sạch), chưa phải nhiều máy khác nhau.

---

## 6. Nguồn (đọc ngày `2026-12-09`)

1. MDN: [`popover`](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Global_attributes/popover) · [CSS anchor positioning](https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_anchor_positioning) · [`position-area`](https://developer.mozilla.org/en-US/docs/Web/CSS/position-area) · [container style queries](https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_containment/Container_size_and_style_queries) · dữ liệu [mdn/browser-compat-data](https://github.com/mdn/browser-compat-data) (`anchor-name`, `position-area`, `position-try-fallbacks`, `container`, `popover`).
2. Release notes: Firefox [147.0](https://www.mozilla.org/en-US/firefox/147.0/releasenotes/), [151.0](https://www.mozilla.org/en-US/firefox/151.0/releasenotes/), [125.0.1](https://www.mozilla.org/en-US/firefox/125.0.1/releasenotes/) · WebKit blog [Safari 26.0](https://webkit.org/blog/17333/webkit-features-in-safari-26-0/) (Anchor Positioning; popover từ Safari 17.0) và [Safari 18.0](https://webkit.org/blog/15865/webkit-features-in-safari-18-0/) (style queries) · Apple [Safari 26.0 release notes](https://developer.apple.com/documentation/safari-release-notes/safari-26-release-notes) (nguồn phụ, trang cần JavaScript) · [Chrome anchor positioning](https://developer.chrome.com/blog/anchor-positioning-api).
3. [W3C Event Timing API](https://w3c.github.io/event-timing/) · GitHub releases: [`@floating-ui/dom@1.8.0`](https://github.com/floating-ui/floating-ui/releases/tag/%40floating-ui%2Fdom%401.8.0), [Vite `v6.4.6`](https://github.com/vitejs/vite/releases/tag/v6.4.6), [Playwright `v1.65.2`](https://github.com/microsoft/playwright/releases/tag/v1.65.2).
4. Can I use (nguồn thứ cấp, chỉ cho `%` người dùng): [popover](https://caniuse.com/mdn-html_global_attributes_popover) · [anchor positioning](https://caniuse.com/css-anchor-positioning) · [style queries](https://caniuse.com/css-container-queries-style).
