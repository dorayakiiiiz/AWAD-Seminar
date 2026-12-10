# Nhật ký Cộng tác với Trợ lý AI — SEMINAR (`AI-LOG.md`)

**Môn học:** CSC13114 — Lập trình Web Nâng cao (CQ2023/3 · HK1 2026–2027)  
**Đề tài (`D2`):** *CSS replacing JavaScript: anchor positioning, popover, container style queries*  
**Repository công khai:** [`https://github.com/dorayakiiiiz/AWAD-Seminar`](https://github.com/dorayakiiiiz/AWAD-Seminar)  

**Nhóm thực hiện (`23120197-23120199-23120228`):**
- **Trà Văn Sỹ** (`23120197`) — Khởi tạo repo, xây dựng 2 phiên bản thực nghiệm Baseline & Change (`PR #1`) cùng 2 biến thể tách biến `apps/change-nosq/`, `apps/change-noanchor/` và script kiểm chứng hiển thị `scripts/screenshot-parity.js`, test fresh clone, hoàn thiện `SELF_ASSESSMENT_REPORT.md` và đóng gói nộp bài (`PR #5`).
- **Huỳnh Đức Thịnh** (`23120199`) — Xây dựng & nâng cấp hệ thống đo tự động (`npm run measure`, `measure:replay`, `measure:ablation` với 12 runs xoay vòng, đối chứng A/A và cluster bootstrap CI), thu thập raw logs `results/`, viết `README.md` (`PR #2`), ghép video và cập nhật `TALK.md` (`PR #4`).
- **Lê Trung Thành Đạt** (`23120228`) — Kiểm chứng mốc phiên bản trình duyệt từ MDN / Release Notes chính thức & Browser Coverage (%), viết `REPORT.md` (≤ 3 trang), thiết kế `slides/slides.html` → `slides.pdf` và tổng hợp `AI-LOG.md` (`PR #3`).

**Công cụ AI đã sử dụng theo từng phần việc:**
- **Antigravity (AI Coding Assistant):** Hỗ trợ khởi tạo khung Vite, sinh mã nguồn 200 components (`apps/shared/`), cài đặt Baseline, Change và 2 biến thể ablation (`apps/change-nosq/`, `apps/change-noanchor/`), script chụp đối chiếu `scripts/screenshot-parity.js`; hỗ trợ thiết kế bộ đo `npm run measure` / `measure:ablation` (`scripts/measure-bundle.js`, `measure-inp.js`, `analyze.js`, `measure.js`, `measure-ablation.js`) và `README.md`; hỗ trợ rà soát `REPORT.md`, xuất `slides.pdf` (`scripts/build-slides.js`) và cấu trúc `AI-LOG.md`.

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
  3. **Phát hiện thực nghiệm quan trọng từ phân rã pha (`processingTime` vs `presentationDelay`):** Qua 5 runs chính thức (`4x CPU throttle`, `60` tương tác/run), bản Change xóa sạch `100%` JS (`17.89 KB -> 0.00 KB` raw, giảm `25.26%` tổng tải gzip toàn trang từ `23.00 KB` xuống `17.19 KB`), nhưng **`p95 INP` không giảm mà cao hơn 1 bậc lượng tử `8 ms`** (Baseline median `32 ms`, khoảng `32–48 ms` vs Change median `40 ms`, khoảng `40–48 ms`; `p50` ngang nhau ở `24 ms`). Nhờ ghi thêm phân rã pha trong `scripts/measure-inp.js`, dữ liệu trong `results/summary.json` chỉ rõ nguyên nhân: `p95ProcessingTimeMs` ở cả hai bản đều rất thấp (`0.9 ms` vs `1.4 ms` vì Baseline chỉ chạy `autoUpdate` cho đúng 1 popover đang mở), trong khi `p95PresentationDelayMs` của Change tăng từ `31.2 ms` lên `36.8 ms` (`+5.6 ms`, vừa vượt ranh giới làm tròn `32 -> 40 ms`) do chi phí style invalidation & layout của Top Layer `[popover]`, 200 điểm neo `--anchor-*`, selector `:has()` và `@container style(...)` trong engine Blink. *(Cập nhật: nhận định nguyên nhân này không được log 12 runs mới ủng hộ, xem `S05`.)*
- **Changed (Quyết định chỉnh sửa & commit thực tế):**
  - **Commit `feat(measure)` (`scripts/measure-bundle.js`):** Ghi đồng thời cả 3 đơn vị tường minh (`rawBytes`/`gzipBytes`/`brotliBytes`, `KB = 1000 B`, `KiB = 1024 B`) cho từng loại tài nguyên (JS, CSS, HTML và tổng payload) vào `results/bundle-size.json`, đồng thời bổ sung `docs/` vào `.gitignore` để không đẩy nhầm tài liệu nội bộ.
  - **Commit `feat(measure)` (`scripts/measure-inp.js`, `scripts/measure.js`):** Đo INP ngay trong trình duyệt bằng `PerformanceObserver` gom theo `interactionId` (`max(duration)`), đối chiếu mẫu số với `performance.interactionCount`, áp dụng `4x CPU throttle` cố định qua CDP (thu đủ `60/60` tương tác `>= 16 ms` mỗi lượt), khởi tạo `browser.newContext()` mới hoàn toàn kèm `Network.setCacheDisabled(true)` cho từng lượt đo, đảo thứ tự chạy đan xen (`Baseline -> Change` ở run lẻ, `Change -> Baseline` ở run chẵn) và chèn assertion kiểm chứng trạng thái mở/đóng thực tế của popover.
  - **Commit `chore(results)` & `docs(readme)`:** Ghi trọn bộ raw logs 5 runs (`results/run-1.json`..`run-5.json`), bảng tổng hợp median/min–max/IQR + cấu hình máy (`results/summary.json`), và hướng dẫn 4 lệnh tái lập từ fresh clone trong `README.md`.
- **Rejected (Phương án đã từ chối):**
  - Từ chối đo thời gian vòng ngoài `await page.click()` từ tiến trình Node của Playwright vì lẫn độ trễ giao tiếp CDP IPC.
  - Từ chối tái sử dụng cùng một `BrowserContext` qua nhiều runs hoặc chạy hết 5 runs Baseline rồi mới chạy 5 runs Change (tránh warm cache và nhiễu xung nhịp CPU theo thời gian).
  - Từ chối sửa đổi kịch bản để cố ép `p95 INP` của bản Native CSS thấp hơn bản JS (chẳng hạn gắn 200 vòng lặp `autoUpdate` chạy ngầm vô lý vào Baseline), giữ nguyên kết quả thực nghiệm trung thực theo đúng tinh thần đề bài.

---

## S03 — Đối chiếu Số liệu `results/` & Bản thảo Đầu tiên của `REPORT.md` (`docs/report-slides-ailog`)

- **Thành viên thực hiện:** Lê Trung Thành Đạt (`23120228`) · **Công cụ AI:** Antigravity.
- **Observed (Quan sát & Hạn chế phát hiện lại ở vòng kiểm chứng sau):**
  1. **Xác định nút thắt của tổ hợp 3 tính năng nhưng chưa mở Release Notes gốc ở bản nháp đầu (`2026-12-07`):** Khi tổng hợp Browser Coverage cho tổ hợp `Popover API`, `CSS Container Style Queries` và `CSS Anchor Positioning`, nhóm xác định đúng rằng không thể lấy mức cao nhất (`93.96%` của Popover API) mà bị giới hạn bởi **CSS Anchor Positioning** (`~87.95%` trên Can I Use). Tuy nhiên, ở bản thảo ngày `2026-12-07`, nhóm lại chấp nhận bảng tóm tắt phiên bản lỗi thời do trợ lý AI gợi ý (`Safari 18+`, `Firefox chưa bật mặc định / cần flag`) mà chưa mở trực tiếp Release Notes của Apple và Mozilla — sai sót này đã được phát hiện và sửa triệt để ở mục **`S04`**.
  2. **Đối chiếu 100% số liệu `REPORT.md` với `results/`:** Đảm bảo mọi con số về bundle size (`17.89 KB` raw / `7.21 KB` gzip JS, `-25.26%` tổng payload gzip) và INP (`32 ms` vs `40 ms` p95 median, `31.2 ms` vs `36.8 ms` presentation delay) khớp tuyệt đối với `results/bundle-size.json` và `results/summary.json`, không làm tròn lệch đơn vị `KB`/`KiB`.
- **Changed (Quyết định chỉnh sửa ở PR #3):**
  - Viết bản đầu của `REPORT.md` (≤ 3 trang, dòng đầu tiên là link repo công khai) đối chiếu trực tiếp toàn bộ bảng số liệu với `results/bundle-size.json` và `results/summary.json`.
- **Rejected (Phương án đã từ chối):**
  - Từ chối lấy độ phủ của riêng Popover API (`93.96%`) làm độ phủ chung cho toàn bộ giải pháp Native CSS.

---

## S04 — Phát hiện Lỗi sai Phiên bản Trình duyệt (`Safari 26.0+`, `Firefox 147.0+`, `Chrome 129+` `position-area`) qua Release Notes Chính thức

- **Thành viên thực hiện:** Lê Trung Thành Đạt (`23120228`) · **Công cụ AI:** Antigravity.
- **Observed (Lỗi sai thực tế của trợ lý AI & Kết quả kiểm chứng từ tài liệu gốc ngày `2026-12-09`):**
  1. **Hai thông tin phiên bản/trạng thái trình duyệt bị sai trong bản nháp trước:** Trợ lý AI tóm tắt CSS Anchor Positioning hỗ trợ từ **`Safari 18+`** và **`Firefox chưa bật mặc định (cần flag)`**. Khi mở trực tiếp `@mdn/browser-compat-data`, *Safari 26.0 Release Notes* (Apple / WebKit Blog) và *Firefox 147.0 & 151.0 Release Notes* (Mozilla) ngày `2026-12-09`, nhóm phát hiện cả hai khẳng định trên đều sai:
     - **Safari / iOS Safari** chỉ bắt đầu hỗ trợ CSS Anchor Positioning từ **Safari `26.0+`** (Safari `18.0` mới chỉ hỗ trợ Container Style Queries cho custom properties, hoàn toàn chưa có Anchor Positioning).
     - **Firefox bản ổn định** đã **bật mặc định** CSS Anchor Positioning từ **Firefox `147.0`** (và bật mặc định Container Style Queries cho custom properties từ **Firefox `151.0`**), không còn nằm sau cờ thử nghiệm.
  2. **Phát hiện thêm ràng buộc thuộc tính `position-area` trên Chromium:** Đối chiếu MDN `position-area` với mã nguồn thực tế trong `apps/change/change.css` (`position-area: block-end span-all;` và `position-try-fallbacks: flip-block, flip-inline;`), dù Chrome/Edge có Anchor Positioning từ bản `125`, tên thuộc tính chuẩn hóa `position-try-fallbacks` yêu cầu **Chrome/Edge `128+`** và `position-area` yêu cầu **Chrome/Edge `129+`** (các bản `125–128` dùng tên cũ `inset-area`).
  3. **Hệ quả lên phân tích độ phủ và khuyến nghị:** Giao tập thực tế của toàn bộ `apps/change/change.css` yêu cầu đồng thời **Chrome/Edge `129+`**, **Safari/iOS `26.0+`** và **Firefox `151+`** (`~87.79% – 87.95%` global coverage theo tập dữ liệu Can I Use). Do đó, nhóm `~12.05% – 12.21%` người dùng bị hy sinh chủ yếu là **Safari / iOS `< 26.0`** (đặc biệt thiết bị iOS/macOS `17–18`), **Firefox `< 151`** (như nhánh Firefox ESR) và **Chrome `< 129`**, chứ không phải người dùng Firefox bản ổn định hiện tại.
- **Changed (Quyết định chỉnh sửa):**
  - Sửa toàn bộ bảng tương thích trình duyệt, phân tích giao tập độ phủ và mục *"Khi nào KHÔNG nên dùng Native CSS"* trong `REPORT.md` (§4, §5) và `README.md`.
  - Chuyển danh mục tài liệu tham khảo trong `REPORT.md` (§6) sang **nguồn chính thức bậc một** (MDN Web Docs, Apple *Safari 26.0 Release Notes* / WebKit Blog, Mozilla *Firefox 125.0.1 / 147.0 / 151.0 Release Notes*, Chrome for Developers, W3C Event Timing Spec, và trang GitHub Official Releases của `@floating-ui/dom@1.8.0`, `vite@v6.4.6`, `playwright@v1.65.2`) kèm ngày đọc `2026-12-09`; ghi rõ Can I Use chỉ dùng làm nguồn thứ cấp cho thống kê `%` thị phần người dùng.
  - Bổ sung mục **Khác biệt kéo theo của nền tảng (Inherent Platform Differences)** vào `REPORT.md` (§2) và `README.md` để làm rõ việc `[popover="auto"]` đưa phần tử lên Top Layer (so với `position: fixed; z-index: 1000`) và việc bản Change gộp 3 tính năng CSS cùng lúc.
- **Rejected (Phương án đã từ chối):**
  - Từ chối giữ khuyến nghị sai *"không dùng Native CSS nếu cần hỗ trợ Firefox ổn định"*.
  - Từ chối dùng bảng tóm tắt thứ cấp hoặc trí nhớ của mô hình AI để trích dẫn mốc phiên bản trình duyệt mà không mở Release Notes chính thức của từng engine.

---

## S05 — Benchmark INP chưa đủ chắc chắn: nhiễu lượng tử `8 ms`, thiếu đối chứng A/A, và giả thuyết nguyên nhân của AI bị dữ liệu mới bác bỏ

- **Thành viên thực hiện:** Huỳnh Đức Thịnh (`23120199`) · **Công cụ AI:** Antigravity.
- **Observed (Quan sát khi kiểm chứng độc lập):**
  1. **Chạy lại không tái lập được kết quả cũ:** chạy lại `node scripts/measure.js --no-write` (5 runs) lúc máy có tiến trình nền cho `p95 INP` Baseline `64 ms` và Change `56 ms`, đảo chiều so với log ban đầu (`32` và `40 ms`). Bundle size thì trùng khớp tuyệt đối. Kết luận *"Native CSS làm p95 INP chậm hơn 25%"* trong bản nháp đầu chỉ dựa trên đúng 1 bước lượng tử `8 ms` của Event Timing API và 5 runs, nên không đứng vững.
  2. **Benchmark thiếu đối chứng nhiễu:** bộ đo cũ so sánh Baseline với Change nhưng không biết hai lần đo *cùng một bản* chênh nhau bao nhiêu. Vì thế không phân biệt được "khác biệt thật" và "nhiễu".
  3. **Lỗi giải thích của trợ lý AI:** AI viết rằng `p95 Presentation Delay` của Change tăng `+5.6 ms` do Top Layer, `:has()` và style queries trong Blink, mà không có thí nghiệm tách biến. Với bộ log mới (12 runs, máy rảnh), `p95 Presentation Delay` median của hai bản gần như bằng nhau (`31.0` vs `31.05 ms` ở bản đo đầu; `30.95` vs `30.9 ms` ở bản đo cuối), tức giả thuyết nguyên nhân này **không được dữ liệu ủng hộ**.
- **Changed (Quyết định chỉnh sửa & commit thực tế):**
  - Nâng cấp `scripts/measure-inp.js` + thêm `scripts/analyze.js` + `scripts/measure.js`: **12 runs** thứ tự xoay vòng, thêm biến thể **A/A** (đo lại chính Baseline), gom `720` tương tác/biến thể, **cluster bootstrap 95% CI** theo run (seed cố định), tách INP **theo loại thao tác**, và chế độ `npm run measure:replay` tính lại mọi thống kê từ `results/run-*.json` không cần trình duyệt (đã kiểm tra: tái tạo `summary.json` giống hệt).
  - Đo lại chính thức trên máy rảnh. Kết quả: p95 INP **không khác biệt có ý nghĩa** (median từng run đều `32 ms`; chênh gộp `8 ms` có CI `[0, 8]`), INP trung bình Change cao hơn (bản đo đầu `+1.19 ms` [`+0.63, +1.71`]; bản đo chính thức cuối cùng sau khi chỉnh baseline `+1.09 ms` [`+0.60, +1.52`]) trong khi A/A chỉ `+0.02 ms` [`-0.34, +0.37`]; chênh rõ nhất ở thao tác open/switch (`+1.26`, `+1.83 ms`). Viết lại `REPORT.md` §3.2, §5 và `README.md` theo đúng các con số này.
  - Làm ablation (xem `S06`) để truy nguyên nhân thay cho giả thuyết của AI.
  - Thêm `scripts/screenshot-parity.js` (`npm run parity`) chứng minh hai bản hiển thị tương đương và đo ra khác biệt thật còn lại: lệch ngang `12 px` ở cột phải do `shift({padding:12})` (sau đó chỉnh `shift({padding:0})` nên lệch còn `0 px`, xem `S07`).
- **Rejected (Phương án đã từ chối):**
  - Từ chối giữ cách diễn đạt phóng đại `"+25% INP regression"` dựa trên 1 bước lượng tử `8 ms`.
  - Từ chối giữ lời giải thích nhân quả (Top Layer / `:has()` / style queries) khi chưa có thí nghiệm tách biến; chuyển thành giới hạn của phép đo.
  - Từ chối ghi vào `REPORT.md` các con số của lần chạy lúc máy bận vì chúng không có log trong `results/`.

---

## S06 — Ablation: tách từng tính năng CSS, và lỗi thiết kế benchmark suýt đo sai cái cần đo

- **Thành viên thực hiện:** Trà Văn Sỹ (`23120197` — dựng 2 biến thể `apps/change-nosq/`, `apps/change-noanchor/` & kiểm chứng parity) phối hợp cùng Huỳnh Đức Thịnh (`23120199` — tích hợp `scripts/measure-ablation.js` & thu thập `results/ablation/`) · **Công cụ AI:** Antigravity.
- **Observed:**
  1. **Bẫy thiết kế benchmark phát hiện trước khi chạy:** khi thiết kế biến thể "bỏ Anchor Positioning", cách đơn giản nhất (chỉ xóa `position-area` và để popover ở vị trí mặc định của Top Layer, giữa màn hình) sẽ để panel `260×122 px` che các nút `Inspect` ở các click kế tiếp, nên Playwright chờ "element intercepts pointer events" tới timeout hoặc click trúng panel, tức là đo thời gian chờ chứ không phải INP. Trợ lý AI nhận ra khi rà lại thiết kế trước khi chạy; kiểm chứng bằng ảnh chụp và lần chạy thử 4 runs.
  2. Dữ liệu chính thức (12 runs × 4 biến thể): Baseline `25.12 ms`, Change `26.03`, noSQ `26.01`, noAnchor `24.10` (INP trung bình, đo lại sau khi chỉnh baseline). Chi phí Container Style Queries `+0.02 ms` [`-0.33, +0.43`] (không có ý nghĩa); chi phí **Anchor Positioning `+1.93 ms`** [`+1.48, +2.41`]; bộ đếm engine cho thấy Anchor Positioning gần gấp đôi số lần layout (`88 → 168`; noAnchor chỉ `41`). Giả thuyết của AI ở `S02` (Top Layer / `:has()` / style queries) **sai về hướng nguyên nhân**: style queries không tốn, còn Popover + `:has()` khi chưa có anchor nhanh hơn Baseline `~1.0 ms`.
- **Changed:**
  - Thêm `apps/change-nosq/` (thay `@container style(...)` bằng selector `:has()` có độ ưu tiên đủ lớn, hiển thị y hệt) và `apps/change-noanchor/` (panel ghim góc, **`pointer-events: none`** để không chặn click, chỉ là phép thăm dò chi phí); thêm `scripts/measure-ablation.js` (`npm run measure:ablation`, có `--replay`) và `buildAblationAnalysis` trong `scripts/analyze.js`; log ở `results/ablation/`.
  - Cập nhật `REPORT.md` §3.3, §5, `README.md`, slides (slide 8) theo số liệu ablation.
- **Rejected:**
  - Từ chối kết luận "Anchor Positioning chậm hơn `~2 ms`" như một lợi/hại thực tế lớn: chênh lệch nhỏ hơn 1 bước lượng tử `8 ms`, và `noAnchor` không tương đương hành vi nên chỉ dùng làm cận trên.
  - Từ chối đo `noAnchor` với panel ở vị trí mặc định (che nút, đo sai).

---

## S07 — Khoảng dao động thật: bản sao sạch bị nhiễu, lượt làm nóng, cổng `NOISY`, `npm run verify` và baseline khớp `0 px`

- **Thành viên thực hiện:** Trà Văn Sỹ (`23120197` — chỉnh `shift({padding:0})` khớp `0 px` & `measure-loc.js`), Huỳnh Đức Thịnh (`23120199` — thêm warm-up, CDP engine metrics, cổng `GOOD`/`NOISY`, `npm run verify` & chạy 4 phiên `results/variance/`), Lê Trung Thành Đạt (`23120228` — đối chiếu log, cập nhật `REPORT.md`, `slides.pdf` & `AI-LOG.md`) · **Công cụ AI:** Antigravity.
- **Observed:**
  1. **Lần đầu chạy trên bản sao sạch vừa `npm ci`, p95 INP lên `144–232 ms`** (Baseline/Change/A/A ở run 1) trong khi log chính thức chỉ `32–40 ms` (lần chạy thử này không lưu log, nên không dùng làm số liệu trong báo cáo). Nếu giảng viên clone mới thì số của họ sẽ nằm ngoài khoảng dao động đã báo cáo. Nguyên nhân khả dĩ: lần chạy đầu trên thư mục mới (đọc file lần đầu, quét của phần mềm bảo mật), chưa được kiểm chứng riêng.
  2. **Một phiên đo chính thức bị nhiễu** (máy bận): p95 Baseline median `72 ms` (`32–120`), chênh lệch Change − Baseline đảo dấu (`-4.08 ms`, CI `[-12.7, +3.33]`). Cổng chất lượng mới bắt được phiên này (`NOISY`).
  3. **Trợ lý AI từng đọc sai số liệu khi báo cáo:** nói rằng khi bỏ Anchor Positioning thì cả style recalc lẫn layout đều thấp hơn Baseline; kiểm tra lại log thì layout thấp hơn (`95.35` vs `112.54 ms`) nhưng style recalc cao hơn một chút (`275.47` vs `260.37 ms`). Đã sửa lại theo log trước khi viết vào `REPORT.md` §3.4.
  4. Baseline lệch `12 px` so với Change do `shift({padding:12})`, một khác biệt ngoài "một thay đổi".
- **Changed:**
  - `scripts/measure-inp.js`: thêm **1 lượt làm nóng bị bỏ** cho mọi biến thể trước khi ghi nhận; ghi thêm số liệu engine (heap, script, style recalc, layout) qua CDP `Performance`.
  - `scripts/analyze.js`, `scripts/measure.js`: **cổng chất lượng `GOOD`/`NOISY`**, tùy chọn `--out-dir`, `--warmup`; `scripts/verify-claims.js` (`npm run verify`) kiểm tra kết luận không phụ thuộc tốc độ máy trên kết quả của chính người chạy và chỉ báo `WARN` (không `FAIL`) khi phiên nhiễu; `scripts/summarize-variance.js` gộp các phiên đo.
  - Chạy **4 phiên độc lập** (1 nhiễu, 3 ổn định trong đó 2 trên bản sao sạch) và ghi khoảng dao động thật vào `REPORT.md` §3.5 và `README.md`.
  - `apps/baseline/main.js`: `shift({padding:0})`; `npm run parity` đo lệch `0 px`; đo lại toàn bộ (`results/`, `results/ablation/`).
- **Rejected:**
  - Từ chối dùng số của phiên `NOISY` làm số chính thức (nhưng giữ làm `session-1` trong nghiên cứu dao động vì nó là bằng chứng thật).
  - Từ chối "tăng số lần chạy" để che nhiễu; chọn làm nóng + cổng chất lượng + A/A.
  - Từ chối ghi vào báo cáo con số của lần chạy thử không có log.
