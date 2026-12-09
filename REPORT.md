https://github.com/dorayakiiiiz/AWAD-Seminar

# AWAD Seminar (D2): CSS Replacing JavaScript — Popover API, Anchor Positioning & Container Style Queries

**Nhóm:** `23120197-23120199-23120228` (Trà Văn Sỹ · Huỳnh Đức Thịnh · Lê Trung Thành Đạt) · **Môn học:** CSC13114 (CQ2023/3)

---

## 1. Câu hỏi nghiên cứu

> *"Does replacing JavaScript UI positioning and state logic (Floating UI and event listeners) with native CSS (Popover API, Anchor Positioning, and Container Style Queries) across 200 interactive components reduce shipped JS bundle size (KB) and p95 Interaction to Next Paint latency (ms), and what browser coverage (%) does it sacrifice?"*

**Tóm tắt trả lời (số liệu ở §3–§4):** JS giảm chắc chắn `-17.89 KB` raw / `-7.21 KB` gzip (`-100%`), tổng tải gzip giảm `25.26%`. **INP không cải thiện**: p95 INP không khác biệt có ý nghĩa thống kê, và INP trung bình của Change còn nhỉnh hơn `~1 ms`, nguyên nhân là Anchor Positioning (§3.2–§3.3). Chi phí: mất `~12%` độ phủ trình duyệt toàn cầu.

---

## 2. Thiết lập (Setup) và các biến giữ cố định

**Giữ cố định:** cùng máy, cùng build tool (Vite `6.4.6`, `esbuild` minify, không sourcemap), cùng bộ sinh 200 service cards (`apps/shared/generateMarkup.js`), cùng `apps/shared/base.css`, cùng viewport `1440×900`, cùng kịch bản 60 tương tác, cùng `4x CPU throttle`, cache tắt, mỗi lượt đo dùng `BrowserContext` mới. **Chỉ khác cơ chế UI:**

| Thành phần | Baseline (`apps/baseline/`) | Change (`apps/change/`) |
| :--- | :--- | :--- |
| Toggle & light-dismiss | JS `click` / `Escape` / click-outside (`main.js`) | **Popover API** (`popover="auto"`, `popovertarget`) |
| Định vị & lật vị trí | `@floating-ui/dom` `1.8.0` (`offset(8)`, `flip()`, `shift({padding:12})`) | **CSS Anchor Positioning** (`anchor-name`, `position-area: block-end span-all`, `position-try-fallbacks: flip-block, flip-inline`) |
| Style theo trạng thái | JS `classList.toggle` (`.is-open`, `.is-priority`) | `:has(:popover-open)`, `:has(:checked)` + `@container style(...)` |

**Khác biệt kéo theo, không tránh được:** (1) Change gộp 3 tính năng vì đề D2 hỏi về cả tổ hợp (ablation ở §3.3); (2) `[popover]` đưa panel lên **Top Layer**, Baseline dùng `position: fixed; z-index: 1000` + `hidden`; (3) Baseline gán `role="dialog"`/`aria-expanded` bằng tay; (4) `npm run parity`: cùng phía lật và cùng toạ độ dọc, **lệch ngang `12 px`** ở cột phải (`x=1168` vs `x=1180`) vì `shift({padding:12})` của Floating UI không có tương đương trong CSS.

<p align="center"><img src="results/screenshots/baseline-card200.png" width="300" alt="Baseline, card 200 (lật lên)" /> <img src="results/screenshots/change-card200.png" width="300" alt="Change, card 200 (lật lên)" /><br /><sub>Trái: Baseline · Phải: Change — cùng popover của card #200 (lật lên trên); lệch ngang 12 px.</sub></p>

**Môi trường (`results/summary.json`):** Windows `10.0.26300` x64, `12th Gen Intel(R) Core(TM) i5-12500H` (16 logical cores, `15.73 GB` RAM), Node `v25.0.0`, Playwright `1.65.2`, headless Chromium `159.0.8154.6`.

**Phương pháp đo INP:** `npm run measure` chạy **12 runs**; mỗi run đo **3 biến thể** xoay vòng thứ tự: **Baseline**, **Change**, **Baseline copy (A/A control)**; mỗi biến thể 60 tương tác (mở, chuyển, `Flag Priority`, `Escape`, click ngoài) qua W3C Event Timing API, tổng `720`/biến thể. Khoảng tin cậy 95%: cluster bootstrap theo run (`5000` lần, seed `20261209`). `npm run measure:replay` tính lại mọi thống kê từ `results/run-*.json` không cần trình duyệt.

---

## 3. Kết quả

### 3.1. Kích thước (`results/bundle-size.json`, `1 KB = 1000 B`, tất định)

| Tài nguyên | Baseline | Change | Chênh lệch |
| :--- | :---: | :---: | :---: |
| Shipped JS (minified raw) | `17.89 KB` (`17,887 B`) | `0.00 KB` | **`-17.89 KB` (`-100%`)** |
| Shipped JS (gzip) | `7.21 KB` (`7,210 B`) | `0.00 KB` | **`-7.21 KB` (`-100%`)** |
| CSS (gzip) | `1.30 KB` | `1.41 KB` | `+0.10 KB` |
| HTML 200 cards (gzip) | `14.48 KB` | `15.78 KB` | `+1.30 KB` |
| **Tổng HTML+CSS+JS (gzip)** | `23.00 KB` | `17.19 KB` | **`-5.81 KB` (`-25.26%`)** |

### 3.2. INP (12 runs × 60 tương tác, `4x CPU throttle`; `results/summary.json`)

| Chỉ số (ms; bước lượng tử `8 ms`) | Baseline | Change | A/A copy (nhiễu) |
| :--- | :---: | :---: | :---: |
| p95 INP theo từng run: median (min–max) | `32` (`32–40`) | `32` (`32–40`) | `32` (`32–40`) |
| p95 INP gộp 720 tương tác [CI 95%] | `32` [`32, 32`] | `40` [`32, 40`] | `32` [`32, 32`] |
| p50 INP | `24` | `24` | `24` |
| INP trung bình gộp | `25.43` | `26.62` | `25.50` |
| p95 Presentation Delay: median | `31.0` | `31.05` | `30.85` |

| So sánh | Chênh p95 gộp [CI 95%] | Chênh INP trung bình [CI 95%] |
| :--- | :---: | :---: |
| Change − Baseline | `+8 ms` [`0, +8`] → **không có ý nghĩa** (CI chứa 0) | **`+1.19 ms`** [`+0.63, +1.71`] (`+4.7%`) |
| A/A (Baseline copy − Baseline) | `0 ms` [`0, 0`] | `+0.07 ms` [`-0.32, +0.47`] |

**Theo loại thao tác (chênh INP trung bình Change − Baseline [CI 95%]):** open `-0.96` [`-2.07, 0`] · **switch `+2.42` [`+1.69, +3.19`]** (n=`288`) · checkbox `+0.53` [`0, +1.10`] · escape `+2.13` [`-0.53, +5.07`] · outside `+0.33` [`-2.33, +3.00`]. Chỉ thao tác *chuyển popover khi đang mở popover khác* có chênh lệch rõ.

**Kết luận số liệu:** (1) Về p95 INP: **không đo được khác biệt** (median từng run đều `32 ms`; chênh gộp `8 ms` = đúng 1 bước lượng tử, CI chứa 0). (2) Về INP trung bình: Change **chậm hơn khoảng `1.2 ms` (`~4.7%`)** — phát hiện được vì A/A cho `+0.07 ms` (nhiễu nhỏ hơn nhiều), nhưng chỉ bằng `~15%` của 1 bước lượng tử và nhỏ hơn rất nhiều so với ngưỡng *Good INP* `200 ms`, nên **không có ý nghĩa thực tế**. (3) `p95 Presentation Delay` hai bản ngang nhau (`31.0` vs `31.05 ms`), nên **giả thuyết cũ "Top Layer / `:has()` / style queries làm Presentation Delay tăng" không được dữ liệu ủng hộ**; phần chênh nhỏ còn lại được truy về một tính năng cụ thể ở §3.3.

### 3.3. Ablation: tính năng nào gây ra chênh `~1 ms`? (`results/ablation/`, 12 runs × 4 biến thể, `4x` throttle)

Để tách nguyên nhân, mỗi run đo thêm hai biến thể **chỉ khác Change đúng một tính năng** (đo cùng lúc, xoay vòng thứ tự): **noSQ** = Change nhưng thay `@container style(...)` bằng selector `:has()` thường (hiển thị y hệt); **noAnchor** = Change nhưng **bỏ Anchor Positioning** (panel ghim góc, `pointer-events: none`, *chỉ là phép thăm dò chi phí*, không tương đương hành vi). Lệnh: `npm run measure:ablation`.

| Biến thể | p95 theo run: median (min–max) | INP trung bình | INP trung bình, thao tác *switch* |
| :--- | :---: | :---: | :---: |
| Baseline (Floating UI + JS) | `32` (`32–40`) | `25.83` | `25.94` |
| Change (đủ 3 tính năng) | `32` (`32–40`) | `26.78` | `27.53` |
| noSQ (không Style Queries) | `36` (`32–40`) | `26.56` | `27.31` |
| noAnchor (không Anchor Positioning) | `32` (`32–40`) | `24.66` | `24.56` |

| So sánh (chênh INP trung bình, ms [CI 95%]) | Tất cả thao tác | Riêng *switch* |
| :--- | :---: | :---: |
| Change − Baseline (tham chiếu) | `+0.94` [`+0.59, +1.30`] | `+1.58` [`+0.97, +2.17`] |
| **Chi phí Container Style Queries** (Change − noSQ) | `+0.22` [`-0.10, +0.54`] → **không có ý nghĩa** | `+0.22` [`-0.53, +0.97`] |
| **Chi phí Anchor Positioning** (Change − noAnchor) | **`+2.12`** [`+1.77, +2.53`] | **`+2.97`** [`+2.44, +3.56`] |
| noAnchor − Baseline | `-1.18` [`-1.46, -0.90`] | `-1.39` [`-2.03, -0.78`] |

noSQ có toạ độ panel trùng Change (`npm run parity`), nên chỉ khác đúng Style Queries. **Kết luận ablation:** phần INP trung bình chậm hơn của Change đến từ **CSS Anchor Positioning (`~+2.1 ms`, `~+3.0 ms` ở thao tác *switch*)**, không phải từ Container Style Queries (CI chứa 0). Popover API + `:has()` khi chưa có anchor còn nhanh hơn Baseline `~1.2 ms`; Anchor Positioning (200 điểm neo + tính vị trí) "ăn" hết phần lợi đó và còn dư `~0.9 ms`. Vẫn là mức nhỏ (`< 1` bước lượng tử `8 ms`, `<< 200 ms`) và noAnchor không tương đương hành vi, nên con số `-1.18 ms` chỉ nên đọc là cận trên của lợi ích.

---

## 4. Độ phủ trình duyệt (Browser coverage)

*Phiên bản lấy từ MDN `browser-compat-data` và release notes chính thức; `%` người dùng lấy từ Can I use (nguồn thứ cấp) — đọc ngày `2026-12-09`.*

| Tính năng | Global usage | Chrome / Edge | Safari / iOS | Firefox |
| :--- | :---: | :---: | :---: | :---: |
| Popover API | `~93.95%` | `114+` | `17.0+` | `125+` |
| Container Style Queries (`style(--var)`) | `~93.30%` | `111+` | `18.0+` | `151+` |
| CSS Anchor Positioning | `~87.95%` | `125+` (`position-area`: `129+`) | **`26.0+`** | **`147+`** |

Cả ba engine đã bật mặc định các tính năng này. `change.css` cần đồng thời Chrome/Edge `129+`, Safari/iOS `26.0+`, Firefox `151+`: theo Can I use, giao của Anchor Positioning và Style Queries là `87.93%`, trừ Chrome/Edge `125–128` (`~0.14%`) còn `~87.8%`. Vậy **hy sinh `~12.2%`** người dùng, chủ yếu **Safari/iOS `< 26`**, Firefox `< 151`, Chrome `< 129`.

---

## 5. Khuyến nghị và giới hạn

* **Nên dùng CSS thuần** khi mục tiêu là bỏ `7.21 KB` JS gzip và nhắm trình duyệt hiện đại (Chrome/Edge `129+`, Safari `26+`, Firefox `151+`, app nội bộ/Electron), UI là popover/menu 1 tầng với quy tắc lật vị trí chuẩn.
* **Không nên dùng khi:** (1) site public cần Safari/iOS `< 26`, Firefox `< 151` hoặc Chrome `< 129` mà không muốn gánh polyfill JS (làm mất lợi thế `0 KB JS`); (2) cần `arrow`, `size`, virtual element hoặc `shift` giữ khoảng cách mép như Floating UI (có `12 px` lệch ngang ở §2); (3) mục tiêu duy nhất là giảm INP — dữ liệu cho thấy **không giảm**, và riêng Anchor Positioning làm INP trung bình tăng `~2 ms` (§3.3).
* **Giới hạn phép đo:** (a) 1 máy Windows, Chromium headless `159.0.8154.6`, chưa đo WebKit/Gecko/thiết bị thật; (b) INP lượng tử hóa `8 ms` nên p95 rời rạc, A/A cho nhiễu p95 `0` chỉ nghĩa là nhỏ hơn 1 bước; (c) **nhạy với tải nền**: một lần chạy thử lúc máy bận (không lưu log, không dùng làm số liệu) làm cả hai bản chậm hơn và đảo thứ tự Baseline/Change, nên README yêu cầu tắt ứng dụng nền; (d) ablation §3.3 chỉ tách Style Queries và Anchor Positioning; chưa tách riêng Popover API và `:has()` (không thể bỏ mà vẫn giữ hành vi không cần JS), và biến thể noAnchor không tương đương hành vi; (e) 200 card đồng nhất, chưa đại diện DOM phức tạp hơn.

---

## 6. Nguồn (đọc ngày `2026-12-09`)

1. MDN: [`popover`](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Global_attributes/popover) · [CSS anchor positioning](https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_anchor_positioning) · [`position-area`](https://developer.mozilla.org/en-US/docs/Web/CSS/position-area) · [container style queries](https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_containment/Container_size_and_style_queries) · dữ liệu [mdn/browser-compat-data](https://github.com/mdn/browser-compat-data) (`anchor-name`, `position-area`, `position-try-fallbacks`, `container`, `popover`).
2. Release notes: Firefox [147.0](https://www.mozilla.org/en-US/firefox/147.0/releasenotes/), [151.0](https://www.mozilla.org/en-US/firefox/151.0/releasenotes/), [125.0.1](https://www.mozilla.org/en-US/firefox/125.0.1/releasenotes/) · [Safari 26.0](https://developer.apple.com/documentation/safari-release-notes/safari-26-release-notes) · [WebKit blog Safari 26.0](https://webkit.org/blog/17333/webkit-features-in-safari-26-0/) · [Chrome anchor positioning](https://developer.chrome.com/blog/anchor-positioning-api).
3. [W3C Event Timing API](https://w3c.github.io/event-timing/) · GitHub releases: [`@floating-ui/dom@1.8.0`](https://github.com/floating-ui/floating-ui/releases/tag/%40floating-ui%2Fdom%401.8.0), [Vite `v6.4.6`](https://github.com/vitejs/vite/releases/tag/v6.4.6), [Playwright `v1.65.2`](https://github.com/microsoft/playwright/releases/tag/v1.65.2).
4. Can I use (nguồn thứ cấp, chỉ cho `%` người dùng): [popover](https://caniuse.com/mdn-html_global_attributes_popover) · [anchor positioning](https://caniuse.com/css-anchor-positioning) · [style queries](https://caniuse.com/css-container-queries-style).
