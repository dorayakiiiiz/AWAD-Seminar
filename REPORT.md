https://github.com/dorayakiiiiz/AWAD-Seminar

# AWAD Seminar (D2): CSS Replacing JavaScript — Popover API, Anchor Positioning & Container Style Queries

**Nhóm:** `23120197-23120199-23120228` (Trà Văn Sỹ · Huỳnh Đức Thịnh · Lê Trung Thành Đạt)  
**Môn học:** CSC13114 — Lập trình Web Nâng cao (CQ2023/3 · HK1 2026–2027)

---

## 1. Câu hỏi nghiên cứu (Research Question)

> *"Does replacing JavaScript UI positioning and state logic (Floating UI and event listeners) with native CSS (Popover API, Anchor Positioning, and Container Style Queries) across 200 interactive components reduce shipped JS bundle size (KB) and p95 Interaction to Next Paint latency (ms), and what browser coverage (%) does it sacrifice?"*

---

## 2. Thiết lập thực nghiệm & Biến giữ cố định (Setup & Controlled Variables)

Để đảm bảo phép so sánh công bằng (chỉ thay đổi duy nhất cơ chế định vị & quản lý trạng thái UI), cả hai phiên bản **Baseline** (`apps/baseline/`) và **Change** (`apps/change/`) đều được build qua Vite `6.4.6` từ cùng một bộ sinh HTML tĩnh (`apps/shared/generateMarkup.js`, 200 service cards) và dùng chung `apps/shared/base.css`:

| Thành phần | Baseline (`apps/baseline/`) | Change (`apps/change/`) |
| :--- | :--- | :--- |
| **DOM & Layout** | 200 service cards HTML tĩnh + `apps/shared/base.css` | Giống hệt 100% (chỉ thêm thuộc tính `popover`, `popovertarget`, `anchor-name`) |
| **Toggle & Light-Dismiss** | JS `click`, `keydown` (`Escape`), click-outside listeners (`apps/baseline/main.js`) | HTML **Popover API** (`popover="auto"`, `popovertarget`) |
| **Định vị & Flipping** | `@floating-ui/dom` `1.8.0` (`computePosition`, `autoUpdate`, `offset(8)`, `flip()`, `shift({ padding: 12 })`) | **CSS Anchor Positioning** (`anchor-name`, `position-area`, `position-try-fallbacks: flip-block, flip-inline`) |
| **State Styling** | JS `classList.toggle` (`.is-open`, `.is-priority`) | `:has(:popover-open)`, `:has(:checked)` + **Container Style Queries** (`@container service-card style(...)`) |

**Môi trường đo (`npm run measure`):** Windows `10.0.26300` x64, `12th Gen Intel(R) Core(TM) i5-12500H` (16 logical cores, 15.73 GB RAM), Node `v25.0.0`, Playwright `1.65.2` (Chromium `159.0.8154.6`). Mỗi lượt đo chạy trong `BrowserContext` mới hoàn toàn, tắt HTTP cache (`Network.setCacheDisabled(true)`), `4x CPU throttle`, thực hiện **5 runs đan xen** × **60 tương tác/run** (mở/chuyển popover, bật/tắt `Flag Priority`, cuộn trang, `Escape`, click-outside) và thu thập qua W3C Event Timing API (`PerformanceObserver` gom theo `interactionId`, có tính đủ mẫu số `performance.interactionCount` cho các tương tác `< 16 ms`).

---

## 3. Kết quả thực nghiệm (Results)

### 3.1. Kích thước tài nguyên (Shipped Bundle & Payload Size)
*(Đơn vị `KB` = 1000 bytes theo chuẩn Vite/Chrome DevTools; dữ liệu từ `results/bundle-size.json`)*

| Tài nguyên | Baseline (JS + Floating UI) | Change (Native CSS) | Chênh lệch (Delta) |
| :--- | :---: | :---: | :---: |
| **Shipped JS (Minified Raw)** | `17.89 KB` (`17,887 B`) | `0.00 KB` (`0 B`) | **`-17.89 KB` (`-100%`)** |
| **Shipped JS (Gzip)** | `7.21 KB` (`7,210 B`) | `0.00 KB` (`0 B`) | **`-7.21 KB` (`-100%`)** |
| **Shipped CSS (Gzip)** | `1.30 KB` (`1,302 B`) | `1.41 KB` (`1,406 B`) | `+0.10 KB` (`+7.99%`) |
| **HTML 200 cards (Gzip)** | `14.48 KB` (`14,484 B`) | `15.78 KB` (`15,782 B`) | `+1.30 KB` (`+8.96%`) |
| **Tổng Payload HTML+CSS+JS (Gzip)** | `23.00 KB` (`22,996 B`) | `17.19 KB` (`17,188 B`) | **`-5.81 KB` (`-25.26%`)** |

### 3.2. Độ trễ tương tác (INP qua 5 runs × 60 tương tác, 4x CPU throttle)
*(Đơn vị `ms`, lượng tử hóa theo bội số `8 ms` của W3C Event Timing API; dữ liệu từ `results/summary.json`)*

| Chỉ số INP | Baseline — Median (Min–Max / IQR) | Change — Median (Min–Max / IQR) | Delta (Median) |
| :--- | :---: | :---: | :---: |
| **`p95 INP`** | **`32 ms`** (`32–48 ms` / IQR `8 ms`) | **`40 ms`** (`40–48 ms` / IQR `0 ms`) | **`+8 ms` (`+25%`)** |
| **`p50 INP`** | `24 ms` (`24–24 ms` / IQR `0 ms`) | `24 ms` (`24–32 ms` / IQR `8 ms`) | `0 ms` (`0%`) |
| **`Web Vitals Page INP`** | `40 ms` (`40–56 ms` / IQR `8 ms`) | `48 ms` (`48–56 ms` / IQR `8 ms`) | `+8 ms` (`+20%`) |
| **`p95 Processing Time`** | `0.9 ms` (`0.7–1.5 ms`) | `1.4 ms` (`1.1–1.6 ms`) | `+0.5 ms` |
| **`p95 Presentation Delay`** | `31.2 ms` (`30.9–38.5 ms`) | `36.8 ms` (`31.1–44.5 ms`) | **`+5.6 ms`** |

**Nhận xét số liệu:** Thay thế JS bằng Native CSS xóa sạch `100%` JS (`17.89 KB` raw / `7.21 KB` gzip) và giảm `25.26%` tổng tải gzip toàn trang. Tuy nhiên, **`p95 INP` không giảm mà tăng 1 bậc lượng tử (`32 ms -> 40 ms`)** dù cả hai đều đạt ngưỡng *Good INP* (`<= 200 ms`). Phân rã pha cho thấy `p95 Processing Time` rất nhỏ ở cả hai bản, nhưng `p95 Presentation Delay` của bản Change tăng `+5.6 ms` (`31.2 -> 36.8 ms`, vừa vượt ngưỡng làm tròn `32 -> 40 ms`) do chi phí style invalidation, Top Layer `[popover]`, 200 điểm neo `--anchor-*`, `:has()` và `@container style(...)` trong Blink.

---

## 4. Browser Coverage (%) bị hy sinh

| Tính năng (Change Stack) | Global Coverage (CanIUse) | Chrome / Edge | Safari | Firefox |
| :--- | :---: | :---: | :---: | :---: |
| **Popover API** (`popover`, `popovertarget`) | **~93.95%** | `114+` | `17.0+` (iOS `18.3+` cho light-dismiss) | `125+` |
| **Container Style Queries** (`@container style(...)`) | **~93.30%** | `111+` | `18.0+` | `151+` |
| **CSS Anchor Positioning** (`anchor-name`, `position-area`) | **~87.95%** | `125+` | `18+` | Chưa bật mặc định (cần flag) |

**Kết luận coverage:** **CSS Anchor Positioning là nút thắt cổ chai**, khiến tổ hợp Native CSS chỉ đạt tối đa **~87.95%** người dùng toàn cầu — tức **hy sinh ~12.05% browser coverage** (chủ yếu người dùng Firefox bản ổn định chưa bật flag và các trình duyệt/OS cũ) so với giải pháp JS (`@floating-ui/dom` + ES6 listeners).

---

## 5. Khuyến nghị & Giới hạn phép đo

* **Khi nào NÊN dùng Native CSS:** Ứng dụng nhắm tới trình duyệt hiện đại (Chrome/Edge `125+`, Safari `18+`, môi trường nội bộ/Electron/PWA) muốn loại bỏ hoàn toàn JS bundle cho UI đơn giản, không cần logic định vị phức tạp.
* **Khi nào KHÔNG nên dùng Native CSS:**
  1. Sản phẩm public cần tương thích rộng (đặc biệt **Firefox** ổn định hoặc thiết bị iOS `< 18.3`) mà không muốn duy trì polyfill/fallback.
  2. Giao diện mật độ cao có hàng trăm phần tử neo + `:has()` + `@container style(...)` nhạy cảm với `Presentation Delay` trên thiết bị yếu.
  3. Cần middleware định vị nâng cao (`arrow`, `size`, virtual elements) mà CSS Anchor Positioning chưa thay thế gọn bằng `@floating-ui/dom`.
* **Giới hạn phép đo:** Thực nghiệm chỉ đo trên 1 máy Windows với Chromium `159.0.8154.6` ở `4x CPU throttle`; kết quả INP phụ thuộc tốc độ đơn nhân và bước lượng tử `8 ms` của Event Timing API. Kịch bản tương tác là tổng hợp (60 thao tác) trên 200 card giống nhau, chưa đại diện cho ứng dụng có DOM phức tạp hơn hoặc trên thiết bị di động thật.

---

## 6. Nguồn tham khảo chính thức (đọc ngày 2026-12-07)

1. Can I use — *HTML attribute: popover*: https://caniuse.com/mdn-html_global_attributes_popover (truy cập `2026-12-07`)
2. Can I use — *CSS Anchor Positioning*: https://caniuse.com/css-anchor-positioning (truy cập `2026-12-07`)
3. Can I use — *CSS Container Style Queries*: https://caniuse.com/css-container-queries-style (truy cập `2026-12-07`)
4. W3C — *Event Timing API Specification (Duration Quantization & `durationThreshold`)*: https://w3c.github.io/event-timing/ (truy cập `2026-12-07`)
5. Floating UI — `@floating-ui/dom` (`1.8.0`): https://floating-ui.com/docs/getting-started (truy cập `2026-12-07`)
