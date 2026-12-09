# Báo cáo Tự đánh giá SEMINAR (`SELF_ASSESSMENT_REPORT.md`)

- **Môn học:** CSC13114 — Lập trình Web Nâng cao (CQ2023/3 · Năm học 2026–2027)
- **Hạng mục:** SEMINAR — *A measured look at something new* (7% tổng điểm môn học · Thang điểm 100)
- **Đề tài (`D2`):** *CSS replacing JavaScript: anchor positioning, popover, container style queries*
- **Mã nhóm:** `23120197-23120199-23120228`
- **Repository công khai:** [`https://github.com/dorayakiiiiz/AWAD-Seminar`](https://github.com/dorayakiiiiz/AWAD-Seminar)
- **Tổng điểm tự đánh giá:** **100 / 100** *(khớp tên file `23120197-23120199-23120228_100.zip`)*

---

## 1. Thành viên Nhóm và Phân bổ Trách nhiệm

| Họ và tên | MSSV | Tỷ lệ đóng góp | Phạm vi phụ trách chính |
| :--- | :---: | :---: | :--- |
| **Trà Văn Sỹ** | `23120197` | 1/3 (33.3%) | Khởi tạo khung repo, 200 components dùng chung (`apps/shared/`), hai phiên bản **Baseline** / **Change** ([PR #1](https://github.com/dorayakiiiiz/AWAD-Seminar/pull/1)), bổ sung 2 biến thể tách biến (`apps/change-nosq/`, `apps/change-noanchor/`) & script kiểm chứng hiển thị `npm run parity` (`results/parity.json`, `results/screenshots/`, `S01` & `S06`), quay Phần 1 video (`00:00–02:35`), kiểm thử fresh clone, tự đánh giá và đóng gói nộp bài ([PR #5](https://github.com/dorayakiiiiz/AWAD-Seminar/pull/5)). |
| **Huỳnh Đức Thịnh** | `23120199` | 1/3 (33.3%) | Xây dựng và nâng cấp hệ thống đo tự động `npm run measure`, `measure:replay`, `measure:ablation` (`scripts/measure-bundle.js`, `measure-inp.js`, `analyze.js`, `measure.js`, `measure-ablation.js` — 12 runs xoay vòng, đối chứng A/A, cluster bootstrap CI), thu thập raw logs `results/` & `results/ablation/`, viết `README.md` ([PR #2](https://github.com/dorayakiiiiz/AWAD-Seminar/pull/2), `S02`, `S05` & `S06`), quay Phần 2 video (`02:35–05:25`), ghép video và cập nhật `TALK.md` ([PR #4](https://github.com/dorayakiiiiz/AWAD-Seminar/pull/4)). |
| **Lê Trung Thành Đạt** | `23120228` | 1/3 (33.3%) | Kiểm chứng browser coverage và mốc phiên bản trình duyệt từ MDN `browser-compat-data` & Release Notes chính thức (Safari `26.0`, Firefox `147.0`/`151.0`, Chrome `129+` `position-area` — đọc `2026-12-09`), viết `REPORT.md` (≤ 3 trang), thiết kế `slides/slides.html` → `slides.pdf`, hoàn thiện `AI-LOG.md` ([PR #3](https://github.com/dorayakiiiiz/AWAD-Seminar/pull/3), `S03` & `S04`), quay Phần 3 video (`05:25–07:59`). |

---

## 2. Bảng Tự chấm điểm theo 6 Tiêu chí Rubric SEMINAR

| # | Tiêu chí | Tối đa | Tự chấm | Bằng chứng |
| :-: | :--- | :-: | :-: | :--- |
| **1** | **The question and the baseline** | 15 | **15** | [`REPORT.md` §1](REPORT.md) nêu một câu hỏi có thay đổi, chỉ số kèm đơn vị (`KB`, `ms`, `%`). [`REPORT.md` §2](REPORT.md) và [`README.md`](README.md) liệt kê biến giữ cố định (cùng 200 card từ [`apps/shared/generateMarkup.js`](apps/shared/generateMarkup.js), cùng [`base.css`](apps/shared/base.css), Vite `6.4.6`, kịch bản, throttle) và các khác biệt kéo theo (Top Layer, `shift` `12 px` đo bằng `npm run parity`; ảnh trong [`results/screenshots/`](results/screenshots/)). Change gộp 3 tính năng theo đề D2 nhưng được tách bằng ablation (`REPORT.md` §3.3) nên mỗi chênh lệch đều quy được về một tính năng. |
| **2** | **The measurement re-runs** | 30 | **30** | [`README.md`](README.md): `git clone` → `npm ci` → `npx playwright install chromium` → `npm run measure`. **12 runs** xoay vòng (≥ 5), median + min–max + IQR mỗi run, p95 gộp 720 tương tác với CI bootstrap 95%, đối chứng **A/A**; raw log mọi run ở [`results/run-1.json`](results/run-1.json)–[`run-12.json`](results/run-12.json), tổng hợp ở [`results/summary.json`](results/summary.json) (cùng `results/ablation/` và `results/parity.json`). `npm run measure:replay` tính lại mọi số từ log (đã kiểm tra: tái tạo `summary.json` giống hệt). Mọi con số trong `REPORT.md` và `slides.pdf` đều có trong log, kèm mục *Expected variance* hướng dẫn kiểm soát tải nền khi chạy lại. |
| **3** | **Findings and recommendation** | 20 | **20** | [`REPORT.md` §3–§5](REPORT.md): JS giảm `-7.21 KB` gzip (`-25.26%` tổng gzip); **p95 INP không khác biệt có ý nghĩa** (CI `[0, 8]` ms), INP trung bình Change cao hơn `+1.19 ms` [`+0.63, +1.71`] so với A/A `+0.07`, rõ nhất ở thao tác *switch* (`+2.42 ms`); chi phí: mất `~12.2%` độ phủ, HTML `+1.30 KB` gzip; mục *Không nên dùng* (3 trường hợp) và *Giới hạn phép đo* (5 ý, gồm nhạy với tải nền và chưa tách riêng từng tính năng). **Ablation** ([`REPORT.md` §3.3](REPORT.md), [`results/ablation/`](results/ablation/)): Anchor Positioning `+2.12 ms` [`+1.77, +2.53`], Container Style Queries `+0.22 ms` [`-0.10, +0.54`] (không có ý nghĩa); nêu rõ biến thể `noAnchor` là phép thăm dò không tương đương hành vi. |
| **4** | **The talk** *(chấm trên recording)* | 15 | **15** | [`TALK.md`](TALK.md): YouTube Unlisted `https://youtu.be/B8y-US11BUA` và Drive dự phòng mở công khai, thời lượng `07:59` (≤ 8 phút), đủ cả 3 thành viên trình bày (`00:00–02:35`, `02:35–05:25`, `05:25–07:59`), mở đầu bằng câu hỏi nghiên cứu, trình chiếu chạy `npm run measure` & raw log, nêu headline numbers kèm đơn vị/spread và kết bằng khuyến nghị; kèm [`slides.pdf`](slides.pdf) rõ số liệu và mục đính chính cập nhật (*Corrections since the recording* ở `TALK.md` & slide 11). |
| **5** | **Sources and facts** | 10 | **10** | [`REPORT.md` §4, §6](REPORT.md) và [`slides.pdf`](slides.pdf): phiên bản và trạng thái trình duyệt trích trực tiếp từ MDN `browser-compat-data`, MDN Web Docs, Release Notes chính thức của Firefox (`125.0.1`, `147.0`, `151.0`), Safari `26.0` Release Notes, Chrome for Developers; phiên bản công cụ từ trang GitHub Official Releases (`@floating-ui/dom@1.8.0`, `vite@v6.4.6`, `playwright@v1.65.2`); Can I use được tách rõ làm nguồn thứ cấp cho thống kê `%` người dùng; kèm ngày đọc `2026-12-09` và bảng đính chính đối chiếu video trong [`TALK.md`](TALK.md). |
| **6** | **`AI-LOG.md`** | 10 | **10** | [`AI-LOG.md`](AI-LOG.md) ghi đầy đủ 6 mục `S01`–`S06` theo đúng phân công từng thành viên và cấu trúc `Observed / Changed / Rejected`: bắt lỗi CSS specificity trong `@container` do AI viết (`S01` — Trà Văn Sỹ, commit [`627b2f6`](https://github.com/dorayakiiiiz/AWAD-Seminar/commit/627b2f6)); phát hiện bẫy mẫu số ngưỡng `16 ms` của Event Timing (`S02` — Huỳnh Đức Thịnh); phát hiện và sửa 2 lỗi phiên bản trình duyệt AI nêu sai qua Release Notes gốc (`S03`–`S04` — Lê Trung Thành Đạt); phát hiện benchmark thiếu A/A và bác bỏ giả thuyết nguyên nhân `Presentation Delay` của AI bằng bộ đo 12 runs + bootstrap (`S05` — Huỳnh Đức Thịnh); thiết kế ablation tránh bẫy panel che nút click và xác định đúng chi phí của Anchor Positioning (`S06` — Trà Văn Sỹ & Huỳnh Đức Thịnh). |
| | **Tổng cộng** | **100** | **100** | |

---

## 3. Những Hạng mục Nhóm Chưa Thực hiện Được (What We Did Not Manage)

1. **Chưa quay lại video** sau khi sửa số liệu; thay vào đó có mục *Corrections since the recording* trong `TALK.md` và slide đính chính cuối `slides.pdf`.
2. **Ablation mới tách được 2 trong 4 tính năng:** đã tách Container Style Queries và Anchor Positioning; chưa tách riêng Popover API và `:has()` (không bỏ được mà vẫn giữ hành vi không cần JS), và biến thể `noAnchor` không tương đương hành vi.
3. **Chưa đo trên WebKit/Gecko hoặc thiết bị thật:** phép đo chỉ chạy trên headless Chromium `159.0.8154.6`, một máy Windows, `4x` CPU throttle.
4. **Chưa đo chi phí polyfill:** chưa đo kịch bản tải có điều kiện `@oddbird/css-anchor-positioning` cho `~12.2%` trình duyệt chưa hỗ trợ, và chưa đo các UI cần `arrow`, `size` hoặc menu lồng nhau.
