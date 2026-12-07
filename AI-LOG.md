# Nhật ký Cộng tác với Trợ lý AI — SEMINAR (`AI-LOG.md`)

**Môn học:** CSC13114 — Lập trình Web Nâng cao (CQ2023/3 · HK1 2026–2027)  
**Đề tài (`D2`):** *CSS replacing JavaScript: anchor positioning, popover, container style queries*  
**Repository công khai:** [`https://github.com/dorayakiiiiz/AWAD-Seminar`](https://github.com/dorayakiiiiz/AWAD-Seminar)  

**Nhóm thực hiện (`23120197-23120199-23120228`):**
- **Trà Văn Sỹ** (`23120197`) — Khởi tạo repo, xây dựng 2 phiên bản thực nghiệm Baseline (Floating UI + JS listeners) & Change (Popover API + CSS Anchor Positioning + Container Style Queries), `SELF_ASSESSMENT_REPORT.md` và đóng gói nộp bài.
- **Huỳnh Đức Thịnh** (`23120199`) — Xây dựng hệ thống đo tự động 1 lệnh (`npm run measure`), thu thập dữ liệu `results/` (≥ 5 runs), `README.md`, ghép video thuyết trình và `TALK.md`.
- **Lê Trung Thành Đạt** (`23120228`) — Kiểm chứng nguồn chính thức & Browser Coverage (%), viết `REPORT.md`, thiết kế `slides.pdf` và tổng hợp `AI-LOG.md`.

**Công cụ AI đã sử dụng theo từng phần việc:**
- **Antigravity (AI Coding Assistant):** Hỗ trợ khởi tạo khung dự án Vite, sinh mã nguồn dùng chung cho 200 components (`apps/shared/`), cài đặt hai phiên bản Baseline (`apps/baseline/`) và Change (`apps/change/`) ở `PR #1`; hỗ trợ thiết kế bộ đo tự động `npm run measure` (`scripts/`), kiểm chứng độ chính xác của phép đo Event Timing INP, thu thập raw logs 5 runs (`results/`) và viết `README.md` ở `PR #2`.

---

> **Quy ước ghi nhận (theo tiêu chí 6 — 10 điểm):**
> Mỗi mục (`S01`, `S02`, ...) ghi theo cấu trúc **Observed / Changed / Rejected**, nêu rõ thành viên thực hiện, công cụ AI, PR/commit liên quan. Bắt buộc có **ít nhất 1 lỗi sai thực tế của trợ lý AI** (bịa version/API/browser coverage hoặc viết benchmark đo sai) và cách nhóm phát hiện, kiểm chứng, khắc phục.

## S01 — Khởi tạo 200 Components (Baseline JS vs Change Native CSS) & Lỗi CSS Specificity trong Container Style Query (`feat/baseline-and-change-apps`)

- **Thành viên thực hiện:** Trà Văn Sỹ (`23120197`) · **Công cụ AI:** Antigravity.
- **Observed (Quan sát & Lỗi thực tế phát hiện khi kiểm chứng thủ công trên Chrome):**
  1. **Lỗi tương phản nút `Inspect` khi hover ở bản Change (`4174`):** Khi chạy song song `npm run preview:baseline` (`4173`) và `npm run preview:change` (`4174`) trên Chrome để kiểm tra trực quan, phát hiện khi mở popover và di chuột lên nút `Inspect`, bản Baseline giữ nguyên nền xanh chữ trắng, còn bản Change bị đổi nền sang xám nhạt (`--bg-muted`) trùng với chữ trắng khiến chữ gần như không đọc được (chỉ hiện lại nền xanh khi đưa chuột ra ngoài). Nguyên nhân là trợ lý AI viết `.card-trigger` bên trong `@container service-card style(--card-open: 1)` ở commit [`4976ee8`](https://github.com/dorayakiiiiz/AWAD-Seminar/commit/4976ee8) mà quên rằng khối `@container` **không cộng thêm CSS specificity** — nên selector `.card-trigger` chỉ có độ ưu tiên `(0, 1, 0)`, thua `.card-trigger:hover` `(0, 2, 0)` trong `apps/shared/base.css`, trong khi bên Baseline `.service-card.is-open .card-trigger` có độ ưu tiên `(0, 3, 0)`.
  2. **Phân biệt kích thước JS trên đĩa và kích thước truyền qua mạng (DevTools Network):** Khi kiểm tra tab Network ở Chrome DevTools (Disable cache), trình duyệt báo tải `index-DoxUhrgW.js` kích thước **`7.6 kB`** (đã nén gzip `7.21 kB` + HTTP headers), khác với con số **`17.89 kB`** (minified chưa nén) mà trợ lý AI nêu ban đầu từ log build của Vite. Nếu không ghi rõ cả 2 đơn vị (minified raw KB và gzip KB) trong kịch bản đo ở `PR #2` và `REPORT.md`, số liệu sẽ dễ gây hiểu nhầm hoặc bị Red-team phản biện.
  3. **Kiểm soát biến cố định (Criterion 1):** Nếu để bản Baseline tạo 200 DOM card bằng JS lúc runtime trong khi bản Change dùng HTML tĩnh thì Baseline sẽ khác Change ở **2 yếu tố** (DOM rendering + UI positioning/state), vi phạm nguyên tắc chỉ khác đúng 1 thứ.
- **Changed (Quyết định chỉnh sửa & commit thực tế):**
  - **Commit [`5434cb7`](https://github.com/dorayakiiiiz/AWAD-Seminar/commit/5434cb7):** Dựng plugin Vite dùng chung `apps/shared/generateMarkup.js` để pre-render tĩnh cùng 200 DOM components cho cả Baseline và Change ngay lúc build, giữ cố định 100% layout, typography và `apps/shared/base.css`.
  - **Commit [`8b5cd39`](https://github.com/dorayakiiiiz/AWAD-Seminar/commit/8b5cd39) & [`4976ee8`](https://github.com/dorayakiiiiz/AWAD-Seminar/commit/4976ee8):** Cài đặt Baseline dùng `@floating-ui/dom` + JS listeners và Change dùng Popover API + CSS Anchor Positioning (`position-area: block-end span-all`, `position-try-fallbacks: flip-block, flip-inline`) + Container Style Queries (`@container service-card style(...)`) với `0.00 kB` JS.
  - **Commit [`627b2f6`](https://github.com/dorayakiiiiz/AWAD-Seminar/commit/627b2f6):** Sửa selector trong `apps/change/change.css` thành `.card-trigger, .card-trigger:hover` bên trong `@container service-card style(--card-open: 1)` để khớp độ ưu tiên `(0, 2, 0)` theo thứ tự nạp sau `base.css`, khôi phục 100% tương đồng trực quan với bản Baseline khi hover.
  - Ghi nhận quy ước cho `PR #2` (`npm run measure`): bắt buộc đo và báo cáo tường minh cả **minified raw JS (KB)** và **gzip JS (KB)** (cùng ghi chú HTML overhead ~`8.93 kB` raw / `1.31 kB` gzip của các thuộc tính `popover`/`anchor-name` trên 200 phần tử).
- **Rejected (Phương án đã từ chối):**
  - Từ chối dùng `!important` để đè trạng thái `:hover` trong `apps/change/change.css` vì che giấu bản chất lỗi specificity của `@container`.
  - Từ chối tạo 200 DOM card bằng JavaScript trong `apps/baseline/main.js` để không làm nhiễu biến đo giữa Baseline và Change.
  - Từ chối chỉ báo cáo duy nhất con số JS uncompressed (`17.89 kB`) mà bỏ qua kích thước gzip truyền thực tế (`7.21 kB` / `7.6 kB` over HTTP).

---

## S02 — Xây dựng Hệ thống Đo tự động 1 lệnh (`npm run measure`), Bẫy phân vị Event Timing API & Phân tích Pha Render (`feat/benchmark-and-results`)

- **Thành viên thực hiện:** Huỳnh Đức Thịnh (`23120199`) · **Công cụ AI:** Antigravity.
- **Observed (Quan sát, Bẫy đo lường phát hiện & Giải thích dữ liệu thực nghiệm):**
  1. **Bẫy thu hẹp mẫu số phân vị `p95` do ngưỡng sàn `16 ms` của W3C Event Timing API:** Theo đặc tả W3C Event Timing, Chromium lượng tử hóa `entry.duration` theo bội số `8 ms` và áp mức sàn tối thiểu `16 ms` cho `PerformanceObserver` (`type: 'event'`, kể cả khi truyền `durationThreshold: 0`). Nếu chạy không điều tiết CPU trên máy `Intel Core i5-12500H` rồi tính trực tiếp phân vị thứ 95 chỉ trên danh sách `entries` thu được mà bỏ qua `performance.interactionCount`, các tương tác nhanh `< 16 ms` bị loại khỏi mẫu số khiến kết quả bị bóp méo thành phân vị của riêng nhóm chậm (~`p99`). Tương tự, một cách tiếp cận ngây thơ khác thường được AI gợi ý là bấm giờ `performance.now()` bọc quanh `await page.click()` ở phía Node.js — cách này đo dính cả chi phí IPC của giao thức CDP chứ không phải INP thực trong trình duyệt.
  2. **Khác biệt hệ đơn vị `KB` (`1000 B`) và `KiB` (`1024 B`):** File JS production của Baseline nặng đúng `17,887 bytes` (nén gzip `7,210 bytes`). Nếu script Node chia cho `1024` sẽ in ra `17.47 KB` (`7.04 KB` gzip), lệch với con số `17.89 kB` (`7.21 kB` gzip) từ log build của Vite và Chrome DevTools (dùng `1 kB = 1000 bytes`) đã ghi ở `S01`.
  3. **Phát hiện thực nghiệm quan trọng từ phân rã pha (`processingTime` vs `presentationDelay`):** Qua 5 runs chính thức (`4x CPU throttle`, `60` tương tác/run), bản Change xóa sạch `100%` JS (`17.89 KB -> 0.00 KB` raw, giảm `25.26%` tổng tải gzip toàn trang từ `23.00 KB` xuống `17.19 KB`), nhưng **`p95 INP` không giảm mà cao hơn 1 bậc lượng tử `8 ms`** (Baseline median `32 ms`, khoảng `32–48 ms` vs Change median `40 ms`, khoảng `40–48 ms`; `p50` ngang nhau ở `24 ms`). Nhờ ghi thêm phân rã pha trong `scripts/measure-inp.js`, dữ liệu trong `results/summary.json` chỉ rõ nguyên nhân: `p95ProcessingTimeMs` ở cả hai bản đều rất thấp (`0.9 ms` vs `1.4 ms` vì Baseline chỉ chạy `autoUpdate` cho đúng 1 popover đang mở), trong khi `p95PresentationDelayMs` của Change tăng từ `31.2 ms` lên `36.8 ms` (`+5.6 ms`, vừa vượt ranh giới làm tròn `32 -> 40 ms`) do chi phí style invalidation & layout của Top Layer `[popover]`, 200 điểm neo `--anchor-*`, selector `:has()` và `@container style(...)` trong engine Blink.
- **Changed (Quyết định chỉnh sửa & commit thực tế):**
  - **Commit `feat(measure)` (`scripts/measure-bundle.js`):** Ghi đồng thời cả 3 đơn vị tường minh (`rawBytes`/`gzipBytes`/`brotliBytes`, `KB = 1000 B`, `KiB = 1024 B`) cho từng loại tài nguyên (JS, CSS, HTML và tổng payload) vào `results/bundle-size.json`, đồng thời bổ sung `docs/` vào `.gitignore` để không đẩy nhầm tài liệu nội bộ.
  - **Commit `feat(measure)` (`scripts/measure-inp.js`, `scripts/measure.js`):** Đo INP ngay trong trình duyệt bằng `PerformanceObserver` gom theo `interactionId` (`max(duration)`), đối chiếu mẫu số với `performance.interactionCount`, áp dụng `4x CPU throttle` cố định qua CDP (thu đủ `60/60` tương tác `>= 16 ms` mỗi lượt), khởi tạo `browser.newContext()` mới hoàn toàn kèm `Network.setCacheDisabled(true)` cho từng lượt đo, đảo thứ tự chạy đan xen (`Baseline -> Change` ở run lẻ, `Change -> Baseline` ở run chẵn) và chèn assertion kiểm chứng trạng thái mở/đóng thực tế của popover.
  - **Commit `chore(results)` & `docs(readme)`:** Ghi trọn bộ raw logs 5 runs (`results/run-1.json`..`run-5.json`), bảng tổng hợp median/min–max/IQR + cấu hình máy (`results/summary.json`), và hướng dẫn 4 lệnh tái lập từ fresh clone trong `README.md`.
- **Rejected (Phương án đã từ chối):**
  - Từ chối đo thời gian vòng ngoài `await page.click()` từ tiến trình Node của Playwright vì lẫn độ trễ giao tiếp CDP IPC.
  - Từ chối tái sử dụng cùng một `BrowserContext` qua nhiều runs hoặc chạy hết 5 runs Baseline rồi mới chạy 5 runs Change (tránh warm cache và nhiễu xung nhịp CPU theo thời gian).
  - Từ chối sửa đổi kịch bản để cố ép `p95 INP` của bản Native CSS thấp hơn bản JS (chẳng hạn gắn 200 vòng lặp `autoUpdate` chạy ngầm vô lý vào Baseline), giữ nguyên kết quả thực nghiệm trung thực theo đúng tinh thần đề bài.

---

## S03 — Kiểm chứng Browser Coverage (%) & Hoàn thiện `REPORT.md` (`docs/report-slides-ailog`)

- **Thành viên thực hiện:** Lê Trung Thành Đạt (`23120228`) · **Công cụ AI:** Antigravity.
- **Observed (Quan sát & Kiểm chứng thực tế):**
  1. **Tránh gộp chung tỷ lệ hỗ trợ trình duyệt theo cảm tính:** Khi tổng hợp Browser Coverage cho tổ hợp 3 tính năng (`Popover API`, `CSS Container Style Queries`, `CSS Anchor Positioning`), nếu chỉ lấy mức cao nhất (`~93.95%` của Popover API) sẽ đánh giá quá lạc quan. Kiểm tra trực tiếp trên Can I Use (`2026-12-07`) cho thấy **CSS Anchor Positioning** mới là nút thắt cổ chai (`~87.95%` global, Firefox bản ổn định vẫn chưa bật mặc định), còn Safari iOS cần `18.3+` mới xử lý đầy đủ light-dismiss cho Popover API.
  2. **Đối chiếu 100% số liệu `REPORT.md` với `results/`:** Đảm bảo mọi con số về bundle size (`17.89 KB` raw / `7.21 KB` gzip JS, `-25.26%` tổng payload gzip) và INP (`32 ms` vs `40 ms` p95 median, `31.2 ms` vs `36.8 ms` presentation delay) khớp tuyệt đối với `results/bundle-size.json` và `results/summary.json`, không làm tròn lệch đơn vị `KB`/`KiB`.
- **Changed (Quyết định chỉnh sửa):**
  - Viết `REPORT.md` (≤ 3 trang, dòng đầu tiên là link repo công khai) trình bày đầy đủ câu hỏi nghiên cứu, biến giữ cố định, bảng kết quả đối chiếu `results/`, phân tích Browser Coverage bị hy sinh (`~12.05%` do Anchor Positioning), khuyến nghị khi nào nên / không nên dùng, giới hạn phép đo và danh sách nguồn chính thức kèm ngày đọc `2026-12-07`.
- **Rejected (Phương án đã từ chối):**
  - Từ chối trích dẫn số liệu browser support ước lượng từ trí nhớ mô hình mà không đối chiếu Can I Use kèm ngày truy cập cụ thể.
  - Từ chối bỏ qua phần giải thích nguyên nhân `p95 INP` tăng `+8 ms` ở bản Change, thay vào đó nêu rõ số liệu `p95PresentationDelayMs` từ `results/summary.json`.
