# Nhật ký Cộng tác với Trợ lý AI — SEMINAR (`AI-LOG.md`)

**Môn học:** CSC13114 — Lập trình Web Nâng cao (CQ2023/3 · HK1 2026–2027)  
**Đề tài (`D2`):** *CSS replacing JavaScript: anchor positioning, popover, container style queries*  
**Repository công khai:** [`https://github.com/dorayakiiiiz/AWAD-Seminar`](https://github.com/dorayakiiiiz/AWAD-Seminar)  

**Nhóm thực hiện (`23120197-23120199-23120228`):**
- **Trà Văn Sỹ** (`23120197`) — Khởi tạo repo, xây dựng 2 phiên bản thực nghiệm Baseline (Floating UI + JS listeners) & Change (Popover API + CSS Anchor Positioning + Container Style Queries), `SELF_ASSESSMENT_REPORT.md` và đóng gói nộp bài.
- **Huỳnh Đức Thịnh** (`23120199`) — Xây dựng hệ thống đo tự động 1 lệnh (`npm run measure`), thu thập dữ liệu `results/` (≥ 5 runs), `README.md`, ghép video thuyết trình và `TALK.md`.
- **Lê Trung Thành Đạt** (`23120228`) — Kiểm chứng nguồn chính thức & Browser Coverage (%), viết `REPORT.md`, thiết kế `slides.pdf` và tổng hợp `AI-LOG.md`.

**Công cụ AI đã sử dụng theo từng phần việc:**
- **Antigravity (AI Coding Assistant):** Hỗ trợ khởi tạo khung dự án Vite, sinh mã nguồn dùng chung cho 200 components (`apps/shared/`), cài đặt hai phiên bản Baseline (`apps/baseline/`) và Change (`apps/change/`), và rà soát tính công bằng giữa hai biến thể ở `PR #1`.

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
