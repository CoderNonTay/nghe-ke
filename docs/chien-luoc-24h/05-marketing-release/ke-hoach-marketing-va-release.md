# KẾ HOẠCH MARKETING, TĂNG TRƯỞNG & PHÁT HÀNH (GO-TO-MARKET & RELEASE PLAN) — DỰ ÁN "NGHE KỂ"

- **Phiên bản**: 2.1 (29/11/2026) — Tổng hợp chính thức bởi **`mkt-lead`** sau 2 vòng tranh biện đối kháng giữa 3 nhóm con (`mkt-growth` ↔ `mkt-content` ↔ `mkt-critic`: **73→95/100**, **73→95/100**, **93–94/100**, **0 VETO**, **0 lỗi Phải sửa**) và đã đóng **100% (10/10 mã)** từ biên bản kiểm toán độc lập Vòng 1 của `@qc-lead` (`audit-05-mkt-r1.md`, `10/10 VETO PASS` ngay R1).
- **Đối khớp liên khối 100%**: Đồng bộ số liệu, mốc đường găng và rào chắn pháp lý với `01-pmo` (`master-plan-va-toi-uu-chi-phi.md` v2.1 **đạt QC `97/100`** `#103`, tỷ giá Vietcombank **`26.030 đ/USD`**, VAT 10%), `02-product-ba-bo` (`#95` **đạt QC `96/100`**: Net ARPPU `18k`, ARPU `491 đ/MAU`, biên B2B `73,5%/85,5%`), `03-tech-dev` (`#96`: kỷ luật 0-migration tính năng mới Ngày G, cổng OTP 1-cửa eSMS ViHAT, hòa vốn `8.929 OTP/năm`), `04-data-da-ds` (`#91`: `geo_cell_demand_daily`, 0 tọa độ telemetry), và `06-ai-engineering` (`#79/#88`: `VieNeu-TTS-v3-Turbo` Apache-2.0 48 kHz + 4-Layer Radio Engine `145–165 wpm`).
- **Tài liệu đi kèm cùng khối**:
  1. [lich-trinh-va-kich-ban-viral.md](./lich-trinh-va-kich-ban-viral.md) — Lịch nội dung chi tiết từng tuần (Pre-launch 6 tuần Cổng A, Tuần ra mắt G−7..G+7, Tháng 1–6), quy trình sản xuất AI Podcast TTS 4 tầng & **8 kịch bản viral đã kiểm chứng tự động bằng Python** (0 chữ số thô, 0 lỗi thời lượng).
  2. [bang-cham-cheo-mkt.md](./bang-cham-cheo-mkt.md) — Ma trận chấm chéo 100 điểm Vòng 1 → Vòng 2, nhật ký phản biện 3 mức chuẩn 6 cột (`22` dòng / `23` mã nội bộ + `10` mã QC R1 đã đóng 100%), bảng `11` phương án bị bác & tự kiểm `VETO-01..VETO-10`.
- **Tài liệu nguồn & mã nguồn đối chiếu**: `AGENTS.md`, `docs/{04,06,07,09,09a,10,11,12,13,14,16}`, `packages/shared/src/{business-rules.ts,provinces.ts}`, `apps/web/src/app/*`, `apps/mobile/src/features/share/{ShareCardModal.tsx,ReferralInviteCard.tsx}`, `apps/api/src/common/db.tokens.ts:L125`, `workers/tts/{README.md,TRAINING-LOG.md,src/evaluate_tts.py}`.

> [!IMPORTANT]
> **Bốn Ranh Giới Tuyệt Đối Của Bản Kế Hoạch (0 Khoan Nhượng — `VETO-01..VETO-10`)**:
> 1. **Phase 1A = `0 đồng` doanh thu, `0` SDK thanh toán/quảng cáo, `0` hiển thị hoặc hứa hẹn Xu Vàng / Thẻ VIP / Ngọc Kể / thu nhập tác giả** trên mọi kênh công khai và trang App Store / Google Play (`AGENTS.md` #6, `VETO-05`, Mẫu 21 — `Nghị định 147/2024/NĐ-CP`).
> 2. **Địa giới hành chính 34 tỉnh/thành theo mô hình 2 cấp** (*Tỉnh/Thành phố → Phường/Xã/Đặc khu* theo `NQ 202/2025/QH15` hiệu lực 01/07/2025; tuyệt đối không dùng cách gọi địa giới cũ trước 01/07/2025), luôn hiển thị chính xác **Quần đảo Hoàng Sa (Việt Nam)** (TP. Đà Nẵng, mã `48`) và **Quần đảo Trường Sa (Việt Nam)** (tỉnh Khánh Hòa, mã `56`) ở zoom `4–16` (`VETO-06`).
> 3. **Quyền riêng tư vị trí tuyệt đối (`Luật 91/2025/QH15` + `NĐ 356/2025/NĐ-CP`, `VETO-04`)**: Không lưu lịch sử di chuyển người dùng (chỉ 1 dòng `user_last_checkins`, tự xóa sau 30 ngày); **Hộ chiếu Vùng Đất 34 tỉnh hoàn toàn riêng tư** (`GET /me/passport`, sửa lệch `docs/07:L58` theo `docs/04:L148`); không chụp dữ liệu vị trí thật hay địa chỉ nhà riêng vào ảnh Store/video.
> 4. **Bảo vệ Solo Founder (`≤ 14,5 giờ/tuần` sau Ngày G, `docs/14` §1.2)**: Mọi kế hoạch kênh nội dung, du kích QR và tuyển tác giả đều có van điều tiết bảo vệ Chế độ Bóng (`100%` duyệt tay, `3,5 giờ/tuần`, SLA `≤ 24 giờ`).

---

## TÓM TẮT ĐIỀU HÀNH (EXECUTIVE SUMMARY)

1. **Định vị độc bản — "Hoài Cổ Đương Đại" (Contemporary Vietnamese Folklore)**: Nghe Kể tách biệt hoàn toàn khỏi kênh truyện ma giật gân/máu me (`S2`/`L4`) và clip thuyết minh du lịch khô cứng (`Q2`), chiếm lĩnh bản sắc *Giấy Dó* (`#F7F3E8` / `#9A4F12`) và *Đêm Phố Cổ* (`#121417` / `#F59E0B`) với giọng kể trầm ấm bên hiên trà, gắn kết **34 tỉnh/thành** với cơ chế **đọc thử 20% → mở khóa thực địa 0đ bằng GPS hoặc từ xa bằng 20 Đốm Lửa** (`+40` Đốm Lửa chào mừng = mở ngay 2 truyện ở bất kỳ đâu).
2. **Đường găng nén hậu `TD-38` (`11–13 tuần` tới Ngày G `10:00 sáng Thứ Ba`)**: Do mã nguồn Phase 1A đã hoàn thiện (`492/492` test xanh ở `TD-38`), giai đoạn tiền ra mắt không còn kéo dài 27 tuần mà hội tụ về **11–13 tuần** (khớp `01-pmo` §4): 6 tuần Giai đoạn 0 kiểm chứng **Cổng A** chạy song song gia cố P0, lập Công ty TNHH MTV, nhãn hiệu VNeID và hoàn thiện 300 truyện mồi → 4 tuần Beta kín (`50–150` người, **Cổng B**) + Mẫu 21 + DPIA/CTIA Cục A05 → Tuần 11–12 duyệt Store & **Ngày G (`10:00` Thứ Ba theo `docs/16` §8.3)**.
3. **Mô hình Phễu Đảo Ngược trung thực & Khóa cứng `0 đ` Paid User Acquisition ở Phase 1A**:
   - Với kinh tế đơn vị Phase 1B đã được QC thẩm định (`#95`: Net Store `77,27%`, **Net ARPPU `18.000 đ/payer/tháng`**, **D2C Net ARPU `491 đ/MAU/tháng`**) và CPI pha trộn Việt Nam 2026 `20.000–28.000 đ/cài đặt`, chạy Paid Ads mua người đọc ở D30=`4%` có `Cost/D30 = 500.000 đ` (hoàn vốn **`84,9 năm`**), và ngay cả ở D30=`8%` vẫn tới `250.000 đ` (hoàn vốn **`42,4 năm`**). Vì vậy **khóa cứng `0 đ` Paid Reader UA trong toàn bộ Phase 1A**.
   - Áp dụng **Phễu Đảo Ngược khớp số học 100%** (tách *New MAU* vs *Returning MAU*, CTR link-in-bio thực tế `0,35%`, QR scan-to-install `4,0%`, `K-factor = 0,12→0,14`): Kịch bản Cơ sở đạt **`2.012` lượt cài (`~840` MAU) sau 90 ngày** và **`6.710` lượt cài lũy kế (`~2.153` MAU = `1.753` New + `400` Returning) tại Tháng 6 — chạm Cổng C bền vững** *(mốc 90 ngày là kịch bản Lạc quan khi có cú hích video viral + 15 CLB ĐH)*.
4. **Ngân sách Marketing siêu tinh gọn (`3.750.000 đ` cho 6 tháng đầu — CAC `559 đ/cài đặt`)**:
   - **Trước Ngày G (`W1–W12`)**: **`0 đ`** (100% công cụ miễn phí + Local AI Podcast TTS `VieNeu-TTS-v3-Turbo` Apache-2.0 `~8 đ` điện/truyện + Spotify for Creators RSS 0đ).
   - **Tháng 1–3**: **`1.950.000 đ`** (trần `2.500.000 đ`, `~650k/tháng`) cho **QR Đợt 1 gọn 12–15 điểm flagship** đã đo GPS trong nhà `≤ 100 m` + 1.000 bookmark C300 + 500 decal PVC + ship. **0đ công cụ nội dung, 0đ Paid Ads.**
   - **Tháng 4–6 (Cổng điều kiện)**: **`1.800.000 đ`** (khóa trần dự phòng **`1.800.000 đ`** vì đã gồm `110k` dự phòng trên đơn giá đã kiểm chứng ở Đợt 1; chỉ chi Đợt 2 +15 điểm khi Đợt 1 đạt `scan ≥ 3%` và `scan-to-install ≥ 3%`). **Tổng trần MKT 6 tháng = `4.300.000 đ`** (`2,50tr + 1,80tr`, khớp 100% kịch bản PA-C `25,73tr` của `01-pmo` v2.1 `#103`).
   - **Tổng dòng tiền 12 tháng toàn dự án (khớp tuyệt đối `01-pmo` v2.1 PA-A đạt QC `#103`)**: **`15,93 triệu đ`** (Hạ tầng & Pháp lý 12T gồm CapEx `8,64tr` + OpEx 12T `7,29tr`) + **`3,75 triệu đ`** (MKT 6T) = **`19,68 triệu đ`** *(PA-B Ultra-Lean: `13,02 + 3,75 = 16,77 triệu đ`)*.
5. **Kiểm toán mã nguồn thực tế `apps/web/src/app/` & `apps/mobile/src/features/share/`**: Phát hiện **8 lỗ hổng SEO/Deep-link (`SEO-01..08`)** và phân tách rõ **Đợt A (Trước Ngày G — 0 migration DB, 0 endpoint mới, dùng ngay `GET /feed?tab=trending` & `GET /places/:provinceCode/stories`)** vs **Đợt B (Phase 1A.1 — Tuần 3–6 hậu G)** kèm danh mục tài liệu bắt buộc cập nhật trước code (`VETO-01`).

---

## 1. BỨC TRANH THỊ TRƯỜNG VIỆT NAM 2026 & ĐỊNH VỊ THƯƠNG HIỆU

### 1.1. Dẫn Chứng Thị Trường & Pháp Lý Sống 2025–2026 (Tra Cứu Ngày 29/11/2026)

| Hạng mục | Số liệu / Thực tế kiểm chứng 2025–2026 | Phân loại | Nguồn đối chứng |
| :--- | :--- | :---: | :--- |
| **Internet, MXH & Zalo VN 2026** | Dân số ~102 triệu; **85,6 triệu** người dùng Internet (`84,2%`); **79,0 triệu** tài khoản MXH (`77,6%`); **Zalo** dẫn đầu với **78,3 triệu MAU** (`91,4%` người dùng Internet); **TikTok** tiếp cận `88,8%`; **YouTube** `62,1 triệu` (`72,5%`); **Facebook** phủ rộng nhất ~`93–94%` độ thâm nhập; **Threads VN** mở rộng mạnh từ Gen Z sang Millennials nhóm yêu chữ/sách. | **Kiểm chứng** | DataReportal *Digital 2026: Vietnam* (`datareportal.com`); Decision Lab *The Connected Consumer 2025–2026* (`decisionlab.co`) [M1][M2] |
| **Podcast & Kể Chuyện Đêm Khuya VN** | YouTube là nền tảng video podcast hàng đầu VN; Spotify dẫn đầu nghe tắt màn hình trước khi ngủ (**21:00–01:00**); Apple Podcasts giữ tệp chuyên gia. Thể loại **kể chuyện ma dân gian, giai thoại đô thị & sử Việt** (*Bí ẩn Radio*, *Đất Đồng Radio / MC Nguyễn Huy*, *Sài Gòn xưa*, *Yêu sử Việt*) có tệp cộng đồng cực trung thành; host **0đ không giới hạn** qua **Spotify for Creators** cấp RSS đẩy miễn phí sang Apple Podcasts & YouTube Studio. | **Kiểm chứng** | Advertising Vietnam (*Thị trường Podcast VN 2025–2026*); Spotify for Creators, Apple Podcasts Connect, YouTube Studio [M3][M4] |
| **CPI, ASO & Giữ Chân App VN 2025–2026** | Thị phần HĐH VN: **Android ~65–66%**, **iOS ~33–35%**. >**65%** lượt tải đến từ tìm kiếm tự nhiên Store; Page-view-to-Install nhóm Sách `18–28%`, Du lịch `20–32%`. CPI trả phí VN: Android `$0,20–$0,80`, iOS `$0,60–$2,00+` (pha trộn `~20k–28k đ`). Trung vị giữ chân toàn ngành: D1 `25–30%` / D7 `8–15%` / D30 `4–6%` (**Sách**: `24,5% / 10,7% / 4,0%`; **Du lịch**: `18–25% / 6–10% / 3–6%`; **MXH**: `~40% / ~18% / ~12%`). | **Kiểm chứng** | AppsFlyer & Adjust *Vietnam Spotlight*, Adtek, Rentracks, UXCam, GoldenBee, ASOWin (2025–2026) [M5][M6][M7] |
| **Giá Booking KOC & In Ấn QR VN 2026** | Nano KOC TikTok (1k–10k): barter đến `0,5–3tr/video`; Micro KOC (10k–50k): `3–15tr/video`; Micro Threads (5k–20k): `0,5–3tr/bài`. Xưởng in HN/TP.HCM: Vỏ kệ Mica A6 `20k–24k đ/cái` (kệ in UV cố định `50k–75k`), Bookmark C300 `850–1.200 đ/cái` (lô 1.000), Decal PVC QR 5×5cm `500–700 đ/tem` (lô 500), Đế lót ly giấy `6.500–7.500 đ/cái` (tối thiểu 500 cái = `3,25–3,8tr`). | **Kiểm chứng** | Revu VN, DPS Media, ShareTMedia, In Ấn 2H, Xưởng Mica Giá Rẻ, In Hà Nội, Minh Thiện Print (2025–2026) [M8][M9] |
| **Rơi Phễu Thực Tế (CTR, IAB, QR, OTP)** | Link-in-bio CTR hữu cơ chỉ **`0,1%–0,5%`**; Zalo/FB/TikTok In-App Browser chặn Universal Links tự động rơi `40–60%`; mất deferred deep link trên iOS rơi `50–70%` kích hoạt; QR bàn cà phê không ưu đãi cài native app thực tế **`1,5%–4,5%`**; nhập OTP tay rơi **`20%–35%`** (`>50%` nếu trễ `>15–20s`), SMS AutoFill kéo xuống `5–10%`; xin GPS mềm đạt `60–75%` opt-in (vs xin lạnh `30–45%`). | **Kiểm chứng** | Focus Digital, Hawky.ai, Airbridge, AppsFlyer, QRlytics, Pageloot, Linktrail, Digia.tech (2025–2026) [M10][M11][M12] |
| **Chính Sách Nền Tảng AI & Pháp Lý Marketing 2026** | **YouTube *Inauthentic Content Policy*** (15/7/2025): siết kênh AI TTS + ảnh tĩnh/slideshow lặp; **TikTok**: yêu cầu gắn nhãn AIGC & bóp video stock trùng hash. **Luật Quảng cáo sửa đổi `75/2025/QH15`** (hiệu lực `01/01/2026`, Điều 2.8, Điều 15a & **điểm đ khoản 2 Điều 23**): cấm seeding ngầm/nick ảo, buộc KOL/KOC **dùng thật sản phẩm** và **gắn nhãn công khai** (*"Quảng cáo"* / *"Được tài trợ"* / hợp tác). **Nghị định `174/2026/NĐ-CP`** (hiệu lực `01/07/2026`, Điều 95): mức phạt **tổ chức** `20–30tr` (K1, gồm điểm k K1 & bản đồ sai chủ quyền) / `30–50tr` (K2) / `50–70tr` (**cá nhân = 1/2** theo K3 Điều 4) nếu để lọt bài/link sai phạm trên Group/Fanpage; kết hợp **Nghị định `18/2020/NĐ-CP`** phạt **`60–80tr` tổ chức** (`30–40tr` cá nhân) với bản đồ sai chủ quyền. | **Kiểm chứng** | Google/YouTube Help (15/7/2025), TikTok AIGC/C2PA, `chinhphu.vn`, `luatvietnam.vn`, VietnamNet, VTV (2025–2026) [M13][M14] |

### 1.2. Định Vị, Hệ Nhận Diện & 4 Trụ Cột Nội Dung

- **Định vị lõi (Positioning)**: **"Hoài Cổ Đương Đại" (Contemporary Vietnamese Folklore)** — *"Mỗi con phố, mái đình, góc hẻm dưới chân bạn đều đang giữ một câu chuyện — đọc thử 20% ở bất cứ đâu, và mở khóa trọn vẹn 0 đồng khi đặt chân tới nơi."*
- **Nhận diện thị giác xuyên suốt Video, Thumbnail, Podcast, Web & Share Card (`docs/07` §1)**:
  - **Đêm Phố Cổ** *(Video ngắn đêm khuya & Podcast)*: Nền `#121417`, thẻ `#1C2026`, chữ `#EAE6DF` (14,8:1), Ánh Đèn Lồng `#F59E0B` (8,6:1), Thực địa `#22C55E`, Truyền thuyết – Bí ẩn `#EF4444`.
  - **Giấy Dó** *(Thẻ chia sẻ, Carousel Threads/FB, Web)*: Nền `#F7F3E8`, chữ `#1F2328` (14,3:1), liên kết & nút nhấn dùng **Hổ Phách Đậm `#9A4F12`** (`5,4:1` WCAG AA — không dùng `#C86D1F` cho chữ nhỏ theo `docs/07:L22-26`), Xanh Ngọc Tre `#166534`, Đỏ Sơn Mài `#991B1B`.
  - **Phông chữ mở miễn phí (SIL OFL 1.1)**: **`Lora`** / **`Literata`** (tiêu đề & thân truyện) + **`Be Vietnam Pro`** (giao diện, nhãn địa danh, phụ đề động).
- **4 Trụ cột Nội dung khớp 3 Danh mục & 34 Tỉnh/Thành**:
  1. **Trụ cột 1 (`30%`) — Radio Đêm Khuya: Giai Thoại & Bí Ẩn Địa Danh** (`LEGEND_MYSTERY` 🕯️ · `ORAL_FOLKLORE`/`INSPIRED_FICTION`): Đánh khung nghe `21:00–01:00` (Đà Lạt – Lâm Đồng, phố cổ Hà Nội, Chợ Lớn – TP.HCM, đèo núi miền Trung – Tây Nguyên, bến sông miền Tây). **0% mê tín trục lợi (`L4`)**, khung truyền miệng trung tính *"người dân truyền tai nhau..."*, **0% số nhà/tên quán thật (`P1/P2`)**, **0% máu me (`S2`)**.
  2. **Trụ cột 2 (`30%`) — Giai Thoại Phố Cổ & Ký Ức Đô Thị** (`STREET_LIFE` 🗣️ · `REAL_HISTORICAL`/`ORAL_FOLKLORE`): Đẩy mạnh mở khóa thực địa GPS tại 2 cụm lõi (`1` truyện / `300 m` đi bộ: phường Hoàn Kiếm – TP. Hà Nội; phường Sài Gòn / Xóm Chiếu / Chợ Lớn – TP. Hồ Chí Minh) & 3 cụm di sản (phường Phú Xuân / Thuận Hóa – TP. Huế; phường Hội An – TP. Đà Nẵng; phường Xuân Hương - Đà Lạt – Lâm Đồng).
  3. **Trụ cột 3 (`25%`) — Hành Trình 34 Tỉnh Thành & Biển Đảo Chủ Quyền** (`CULTURE_HISTORY` 🏮 · `REAL_HISTORICAL` ≥ 2 nguồn): Tôn vinh chiều sâu văn hóa các tỉnh hợp nhất từ 01/07/2025 (**Ninh Bình**, **Phú Thọ**, **TP. Đà Nẵng**, **TP. Cần Thơ**, **Lâm Đồng**, **TP.HCM**) cùng tuyến chủ quyền **Đặc khu Hoàng Sa (TP. Đà Nẵng, mã `48`)** & **Đặc khu Trường Sa (tỉnh Khánh Hòa, mã `56`)** — **100% chuẩn `L5` & `VETO-06`**.
  4. **Trụ cột 4 (`15%`) — Chiến dịch "Hỏi Ông Bà Một Chuyện" & Người Khai Mở** (Phủ cả 3 danh mục): Bộ 5 câu hỏi phỏng vấn người lớn tuổi + kích hoạt thưởng **`+30 Đốm Lửa` *Người Khai Mở*** (`PIONEER_REWARD_DOM_LUA = 30`) tại ô H3 cấp 7 trống (`geo_cell_demand_daily` có `scan_nearby = 0`), giải quyết trực tiếp bài toán bản đồ trống ở 32 tỉnh ngoài cụm lõi.

---

## 2. KIẾN TRÚC PHỄU TĂNG TRƯỞNG, MÔ HÌNH ĐẢO NGƯỢC & 5 VÒNG LẶP HỮU CƠ

### 2.1. Kiểm Toán 4 Điểm Ma Sát Cấu Trúc (Friction Audit)

| Nút thắt phễu | Thực tế rơi 2025–2026 | Cơ chế giải áp chuẩn Phase 1A |
| :--- | :---: | :--- |
| **1. Link-in-bio & WebView Zalo/FB/TikTok** | CTR hữu cơ `0,1%–0,5%` [M10]; IAB chặn Universal Links tự động rơi `40–60%` [M11] | Cho đọc trọn **20% mở đầu** ngay trong WebView trước khi hiện nút cầu nối cử chỉ người dùng (Android `intent://` + iOS Universal Link fallback + chỉ dẫn *"Mở bằng Safari"*); dồn lực sang **kênh ấm** (Waitlist, 15–20 CLB ĐH, Podcast show notes) đạt CTR `1,5%–2,5%`. |
| **2. Mất ngữ cảnh sau cài app trên iOS** | Mất `story_slug` trên iOS làm rơi `50–70%` kích hoạt phiên đầu [M11] | **Android** (Phase 1A.1): truyền thật `story_slug` qua Play Install Referrer (`0đ`). **iOS** (`0đ`, không đọc clipboard lén): (a) QR tại quán chỉ dẫn 1 chạm *"Quét quanh đây"* mở ngay truyện cạnh bàn; (b) trên web/mời bạn đặt nút tự nguyện *"📋 Sao chép tên truyện / mã mời"*. |
| **3. Ma sát cài app → mở khóa lần 1 & GPS** | ~80% rời bỏ D30 xảy ra trong 24h đầu [M7]; xin GPS lạnh rơi `55–70%` [M12] | Cho xem bản đồ & đọc 20% **không cần đăng nhập**; đăng nhập Google/Apple tặng ngay **`+40 Đốm Lửa`** (`WELCOME_BONUS_DOM_LUA = 40` = 2 truyện ở mọi tỉnh); thẻ giải thích mềm trước hộp thoại GPS (`docs/07` §3.1) nâng opt-in lên `60–75%`. |
| **4. Ma sát xác thực SĐT OTP (`Khoản 3 Điều 27 NĐ 147/2024`)** | Nhập OTP tay rơi **`20%–35%`** (`>50%` nếu trễ `>15–20s`) [M12] | Chỉ đòi OTP cho đúng **4 hành động bắt buộc** (`đăng truyện`, `bình luận`, `báo cáo`, `nhận thưởng mời bạn`) — **TUYỆT ĐỐI KHÔNG khóa OTP** trên đọc truyện, mở GPS/Đốm Lửa, thả biểu cảm hay **nút Chia sẻ thẻ truyện** (`docs/04:L37`, `#95`). Bật **SMS AutoFill / iOS `one-time-code`** (giảm rơi còn `5–10%`); dùng cổng **1-cửa eSMS ViHAT** giao tin `<10s` & đo tỷ lệ chuyển đổi OTP trực tiếp từ **log server/eSMS → `phone_verified`** *(0 thêm enum vào `ALLOWED_ANALYTICS_EVENTS` trước Ngày G; chỉ đăng ký `otp_requested` vào `docs/13` §6 & `analytics.ts` ở Phase 1A.1 nếu cần tách phễu client)*. |

### 2.2. Bảng Phễu Đảo Ngược 3 Kịch Bản (Khớp Số Học 100% — Tách `New MAU` vs `Returning MAU`)

Áp dụng chính xác công thức vòng lặp lan truyền $\text{Lượt cài Viral} = I_{\text{gốc}} \times \frac{K}{1 - K} \iff \text{Tỷ trọng Viral} = K$:

| Kênh thu hút (Kịch bản Cơ sở) | Giả định chuyển đổi kiểm chứng 2026 | Tháng 1–3 | Tháng 4–6 | Lũy kế 6T | Tỷ trọng 6T |
| :--- | :--- | :-: | :-: | :-: | :-: |
| **1. Kênh ấm (Waitlist + 15–20 CLB ĐH + Người Giữ Lửa + Group xin phép)** | T1–3: `400` waitlist × `45%` (`180`) + `30k` reach ấm × `2,0%` × `30%` (`180`). T4–6: `60k` reach × `2,0%` × `30%` (`360`). | **360** | **360** | **720** | 10,7% |
| **2. Video ngắn (`3/tuần`) & Podcast (`1/tuần`)** | Video: CTR **`0,35%`** × web→cài `14%` (`0,049%` view-to-install) trên `1,0M` view (T1–3) & `2,0M` view (T4–6). Podcast: `20k`/`40k` lượt nghe × `1,5%` × `20%` (`60`/`120`). | **550** | **1.100** | **1.650** | 24,6% |
| **3. ASO tự nhiên & Programmatic Local SEO 34 tỉnh** | T1–3 (DR=0): ASO `180/th×3` (`540`) + SEO `2k` clicks × `12%` (`240`). T4–6 (500+ truyện, thoát sandbox): ASO `400/th×3` (`1.200`) + SEO/Discover `10k` clicks × `12%` (`1.200`). | **780** | **2.400** | **3.180** | 47,4% |
| **4. Du kích QR Ngoại tuyến ("Trạm Nghe Kể Mini")** | Thực tế [M12]: T1–3 (**12 điểm** × 40 khách × 90 ngày = `43.200` × `4%` quét × `4%` cài = `69` + `1.000` bookmark × `15%` × `8%` = `12`). T4–6 (**25 điểm** có cổng ĐK: `90.000` × `4%` × `4,5%` = `162` + `1.000` bookmark × `15%` × `12%` = `18`). | **81** | **180** | **261** | 3,9% |
| *Tổng lượt cài gốc (Non-viral $I_{\text{gốc}}$)* | — | *1.771* | *4.040* | *5.811* | *86,6%* |
| **5. Lan truyền hữu cơ (Share Card + Referral)** | T1–3: **`K = 0,12`** (`1.771 × 0,12 / 0,88 = 241`, **12,0%**). T4–6: **`K = 0,14`** (`4.040 × 0,14 / 0,86 = 658`, **14,0%**). | **241** | **658** | **899** | **13,4%** |
| **TỔNG LƯỢT CÀI ĐẶT** | **Khớp 100% số học $I_{\text{gốc}} + I_{\text{viral}}$** | **2.012** | **4.698** | **6.710** | **100%** |

#### Phân tích Độ nhạy 3 Kịch bản tới Cổng C (`≥ 2.000 MAU`, `D30 ≥ 8%`, `≥ 30 tác giả`, Giấy phép MXH)

| Chỉ tiêu | Thận trọng (Bear — trung vị Sách [M7]) | **Cơ sở (Base — Kế hoạch vận hành)** | Lạc quan (Bull — Đạt mục tiêu 90 ngày `docs/13`) |
| :--- | :---: | :---: | :---: |
| D1 / D7 / D30 | `24% / 11% / 4,5%` | **`32% / 18%→20% / 7%→8%`** | `38% / 22% / 10%` |
| CTR video / QR scan→install / K-factor | `0,20%` / `2,0%` / `0,08` | **`0,35%` / `4,0%` / `0,12→0,14`** | `0,60%` / `8,0%` / `0,20` |
| Cài T1–3 → MAU cuối T3 (`New + Returning`) | `980` → **`~390` MAU** (`330 + 60`) | **`2.012` → `~840` MAU** (`705 + 135`) | `5.100` → **`~2.050` MAU** (`1.620 + 430`) |
| Cài lũy kế T6 → MAU T6 (`New + Returning`) | `3.130` → **`~950` MAU** (`770 + 180`) | **`6.710` → `~2.153` MAU** (`1.753 + 400`) | `14.500` → **`~5.200` MAU** (`3.600 + 1.600`) |
| **Thời điểm chạm Cổng C bền vững** | **Tháng 9–11** *(giữ 1A, tối ưu giữ chân)* | **Tháng 4–6** *(trung thực; Returning MAU ≥ 400 và tăng tiếp > 800 ở T8)* | **Tháng 3 (90 ngày)** *(khi có 1–2 video >1M view + 15 CLB)* |

### 2.3. Năm Vòng Lặp Tăng Trưởng Hữu Cơ (Neo 100% Hằng Số `business-rules.ts`)

Mọi biến động số dư Đốm Lửa **bắt buộc đi qua `wallet_apply` kèm `Idempotency-Key`** (`AGENTS.md` #3, `VETO-03`), chặn trần `DOM_LUA_BALANCE_CAP = 300`:

```mermaid
flowchart TD
    L1["Vòng 1: Đọc thử 20% + Quà Chào Mừng (+40 Đốm Lửa)<br/>Mở ngay 2 truyện (20 ĐL/truyện) → Đọc trọn (+5/ngày)"]
    L2["Vòng 2: Thẻ Chia Sẻ 0 Khóa OTP (+5 Đốm Lửa/ngày)<br/>Dynamic OG 1200x630 lên Zalo/FB/Threads → Bạn đọc 20% trên Web"]
    L3["Vòng 3: Mời Bạn Xác Thực (+40/+40, ≤10/tháng, 7 ngày)<br/>OTP SĐT + 16+ + Mở khóa truyện 1 → Sẵn sàng viết/bình luận"]
    L4["Vòng 4: Người Khai Mở (+30 Đốm Lửa / ô H3 cấp 7 trống)<br/>Quét 0 truyện → Mời viết bài đầu tiên → Kích hoạt SEO Phường/Xã"]
    L5["Vòng 5: Đi Ngang Bỏ Túi (20/lần, 30/ngày, +10/ngày)<br/>Dấu mộc Thực địa + Hộ chiếu 34 Tỉnh 100% Riêng Tư"]

    L1 --> L2
    L2 -->|"Khách mới vào /truyen/[slug]"| L1
    L1 --> L3
    L3 -->|"Bạn mới mở khóa truyện 1"| L1
    L5 -->|"Ô H3 cấp 7 rỗng"| L4
    L4 -->|"Bài duyệt → Sitemap + Bản đồ dày hơn"| L2
    L4 --> L5
```

- **Kiểm chứng thực tế mã nguồn Mobile (`ShareCardModal.tsx` & `ReferralInviteCard.tsx`)**:
  - `ShareCardModal.tsx:L96-118` đã triển khai bảng chia sẻ gốc + `POST /stories/:id/share-event` (`+5` Đốm Lửa/ngày, **0 khóa OTP**); lưu ý ô `L206-215` hiện đang là ô chữ placeholder `QR` (giữ nguyên cho Ngày G 0-change vì bản chia sẻ đã kèm Dynamic OG `1200×630` từ web; nâng cấp xuất ảnh thẻ 9:16/1:1 tích hợp mã QR thật ngay trên máy ở Phase 1A.1 khớp `02-product` `#97`).
  - `ReferralInviteCard.tsx:L101` hiện trỏ về `https://ngheke.vn` gốc → bổ sung route web tĩnh `/moi/[code]` trước Ngày G (`SEO-08`) cho phép nút 1-chạm sao chép mã mời để nhập trong `REFERRAL_CODE_WINDOW_DAYS = 7` ngày.

---

## 3. KIỂM TOÁN SEO KỸ THUẬT (`apps/web/src/app/`) & CHIẾN LƯỢC ASO VIỆT NAM 2026

### 3.1. Kiểm Toán 8 Lỗ Hổng Mã Nguồn Web & Tách 2 Đợt Theo Kỷ Luật 0-Migration Ngày G (`VETO-01`, `VETO-07`)

Tuân thủ kỷ luật **0-migration tính năng sản phẩm mới trước Ngày G** (chỉ chạy migration P0 tuân thủ/hạ tầng W1–W4 theo `01-pmo` `#101` & `02-product` `#97`), 8 lỗ hổng kiểm toán trực tiếp trên mã nguồn được tách làm **Đợt A (Trước G — thuần Next.js, 0 migration DB, 0 endpoint mới)** và **Đợt B (Phase 1A.1 — Tuần 3–6 hậu G)**:

| Mã | Đợt | Tệp & dòng thực tế | Thực trạng mã nguồn | Giải pháp đã chốt | Tài liệu PHẢI sửa TRƯỚC code (`VETO-01`) |
| :--- | :---: | :--- | :--- | :--- | :--- |
| **`SEO-01a`** | **Trước G** *(0-migration)* | `apps/web/src/app/sitemap.ts:L5,L16-L42` | Đặt `export const dynamic = "force-dynamic"` (`L5`); chỉ xuất `/`, 6 trang tĩnh & 34 `/tinh/*`; thiếu `/truyen/[slug]` & ward; đặt `lastModified = new Date()`. | **Bỏ `export const dynamic = "force-dynamic"` (`L5`)**, chuyển sang `export const revalidate = 3600` và gọi ngay endpoint **có sẵn** `GET /places/:provinceCode/stories` (`docs/06:L285`) xuất đủ 300+ `/truyen/[slug]` & ward đã có bài với `published_at` thật làm `lastmod`. | `docs/15` (`S6-01`) |
| **`SEO-01b`** | **Phase 1A.1** | `sitemap.ts` + API | Khi kho truyện `> 1.000` bài, gom 34 lời gọi phân trang kém tối ưu. | Thêm 1 endpoint chỉ-đọc **`GET /api/v1/places/sitemap-index`** *(khuyến nghị đồng bộ 1 tên thống nhất với `GET /api/v1/places/sitemap-slugs` của `03-tech-dev` trước khi ghi vào `docs/06` §5.3, giữ nguyên phân kỳ Phase 1A.1 để bảo vệ 0-migration Ngày G)* — chỉ trả `slug, updated_at, province_code, ward_code, ward_display_name` của truyện `PUBLISHED` kèm test tự động `expectNoLeak` cấm lộ `story_locations_private`/`story_bodies`. | `docs/06` §5.3, `docs/15`, `CHECKLIST-TON-DONG.md` |
| **`SEO-02`** | **Trước G** *(0-migration)* | `apps/web/src/app/page.tsx:L57-L146` | Thiếu liên kết 34 `/tinh/*`, thiếu truyện nổi bật, thiếu `/gioi-thieu` (Mẫu 21) ở footer chung & nút tải Store Ngày G. | Gọi ngay **`GET /feed?tab=trending`** **đã có sẵn** (`docs/06:L281`, public optional-auth ở `apps/api/src/common/db.tokens.ts:L125` — **KHÔNG đẻ endpoint mới**) hiện 6–9 truyện tiêu biểu + lưới 34 tỉnh + Mẫu 21 ở footer + công tắc Hero Ngày G (`docs/16:L636,L641`). | `docs/04` P.hệ 7, `docs/15` (`S6-02`), `docs/16` §8.3 |
| **`SEO-03`** | **Trước G** *(0-migration)* | `tinh/[provinceSlug]/page.tsx:L59,L171` | Bỏ qua `next_cursor` (truyện trang 2+ thành orphan page); thiếu JSON-LD/OG; chưa đặt `noindex` khi rỗng. | Hỗ trợ `?cursor=` + `rel="next"`, thêm `CollectionPage` + `ItemList` + `BreadcrumbList` + `openGraph`, và **thống nhất 1 luật duy nhất**: `noindex, follow` khi `items.length === 0`; `index, follow` khi `≥ 1` bài (tới G 34/34 tỉnh đều `≥ 4` bài). | `docs/04` P.hệ 7, `docs/15` |
| **`SEO-04`** | **Trước G** *(0-migration)* | `truyen/[slug]/page.tsx:L43-L66,L89-L111` | Thiếu `max-image-preview:large` (Google Discover [M15]); thiếu `twitter` card, `BreadcrumbList`, `wordCount`; thiếu truyện liên quan. | Thêm `max-image-preview:large`, `twitter: summary_large_image`, `@graph` (`Article` + `BreadcrumbList`), và 3–4 truyện liên quan cùng tỉnh/phường (`GET /places/:provinceCode/stories?limit=5`). | `docs/04` P.hệ 7, `docs/15` |
| **`SEO-05a`** | **Trước G** *(0-migration)* | `truyen/[slug]/page.tsx:L84,L270-L284` | Nút CTA dùng trực tiếp `ngheke://truyen/[slug]` dễ lỗi trên Zalo/FB WebView khi chưa cài app [M11]. | Đảo Client `< 3 KB` theo cử chỉ người dùng: **Android** dùng `intent://ngheke.vn/truyen/<slug>#Intent;scheme=https;package=vn.ngheke.app;S.browser_fallback_url=...;end;`; **iOS** dùng Universal Link + dự phòng `1.500 ms` sang App Store (`pt`/`ct` chỉ đo attribution gộp, **không truyền `story_slug`**) + nút tự nguyện *"📋 Sao chép tên truyện"* + gợi ý *"Mở bằng Safari"* khi gặp `Zalo`/`FBAN`/`FBAV`. | `docs/07` §3, `docs/15` |
| **`SEO-05b`** | **Phase 1A.1** *(Native)* | `apps/mobile` | Android chưa đọc tự động `referrer` sau cài đặt. | Tích hợp **Google Play Install Referrer API** (`0đ`) giữ trọn `story_slug` & `utm_source` cho Android *(0 SDK attribution bên thứ 3, khớp `02-product` `QC-PROD-C06`)*. | `docs/10`, `docs/13` §6, `docs/15`, `docs/16` §5.3 (*Data Safety*), `docs/phap-ly/chinh-sach-quyen-rieng-tu.md` |
| **`SEO-06`** | **Trước G** *(0-migration)* | `truyen/[slug]/opengraph-image.tsx:L51-L166` | Không nạp phông tiếng Việt; thiếu `Cache-Control` gây tăng đột biến RAM VPS 4 GB khi bài viral. | Nạp phông cục bộ SIL OFL 1.1 (`Lora Bold` + `Be Vietnam Pro`, `docs/09:L116`) vào `ImageResponse({ fonts })` + đồng bộ `03-tech-dev` & SLA gỡ bài 24h `NĐ 147`: **`export const revalidate = 3600` + `Cache-Control: public, max-age=3600, s-maxage=3600, stale-while-revalidate=3600`** + gọi `POST /api/revalidate` khi ẩn/gỡ bài (kèm semaphore giới hạn concur & `404` slug rác khớp `03-tech` `#96`). | `docs/10`, `docs/15` (`S6-01`) |
| **`SEO-07`** | **Trước G** *(0-migration)* | `apps/web/src/app/layout.tsx:L4-L8` | `globals.css` gọi `Be Vietnam Pro`/`Lora` nhưng `layout.tsx` chưa nạp; thiếu `metadataBase` & `Organization`/`WebSite` JSON-LD. | Nạp `Be_Vietnam_Pro` & `Lora` (subset `vietnamese`) qua `next/font/google` (tự host tĩnh lúc build, 0 request runtime ngoài VN); thêm `metadataBase` và `Organization` + `WebSite` JSON-LD khớp Mẫu 21. | `docs/07` §1.2, `docs/15` |
| **`SEO-08`** | **Trước G** *(0-migration)* | `.well-known/apple-app-site-association/route.ts:L24` & `[wardSlug]/page.tsx` | Thiếu `/tai-ung-dung` (`docs/16:L636`) & `/moi/[code]`; `[wardSlug]` rỗng đặt `noindex, nofollow` & thiếu `BreadcrumbList`. | Tạo `/tai-ung-dung` (nhận diện OS → Store + QR) & `/moi/[code]` (nút 1-chạm sao chép mã mời trong 7 ngày); cập nhật AASA & `assetlinks.json`; đổi ward rỗng thành `noindex, follow`, chỉ đưa ward `≥ 1` truyện vào sitemap (`≥ 3` truyện kèm FAQ địa phương 3 câu từ số liệu thật chống *Scaled Content Abuse* [M15]). | `docs/04` P.hệ 7, `docs/16` §8.3 |

### 3.2. Chiến Lược ASO Việt Nam 2026 (Apple App Store & Google Play)

Tuân thủ tuyệt đối `docs/16` §5.6, `VETO-05`, `VETO-06`: Danh mục chính **Sách (Books)**, danh mục phụ **Du lịch (Travel)** (iOS) / **Sách & Tài liệu tham khảo** (Android); phân loại độ tuổi **`16+`** (Apple thang 2026: `4+/9+/13+/16+/18+`) & **Teen** (Google Play). **0 chữ nhắc Xu Vàng / VIP / Ngọc Kể / thu nhập ở Phase 1A.**

| Trường siêu dữ liệu Store | Giới hạn | Bản chốt tiếng Việt (đã đếm ký tự) | Độ dài | Ghi chú thuật toán 2026 |
| :--- | :---: | :--- | :---: | :--- |
| **iOS App Name** | ≤ 30 | `Nghe Kể: Truyện & Bản Đồ Việt` | 29 | Khóa thương hiệu + 2 từ khóa gốc (`truyện`, `bản đồ`). |
| **iOS Subtitle** | ≤ 30 | `Ký ức 34 tỉnh qua bước chân` | 27 | Đánh chỉ mục trực tiếp, không lặp từ App Name [M16]. |
| **iOS Keyword Field (VN)** | ≤ 100 | `giai thoai,lich su,du lich,van hoa,truyen thuyet,pho co,di tich,doc truyen,ha noi,hoi an,hue,da lat` | 99 | Khớp thói quen gõ không dấu VN; bật thêm bản địa hóa chéo **`English (U.S.)`** cộng thêm 100 ký tự (`vietnam stories,folklore,travel map,saigon,hanoi,heritage,walking,local`) [M16]. |
| **iOS Promotional Text** | ≤ 170 | `Mỗi góc đất Việt giấu một câu chuyện chưa kể. Đọc thử 20% ở bất cứ đâu, mở khóa 0đ khi đặt chân tới nơi hoặc bằng 40 Đốm Lửa tặng sẵn khi tạo tài khoản.` | 152 | Đổi linh hoạt theo mùa (Tết, 30/4, Trung Thu) không cần nộp duyệt binary. |
| **Google Play Title** | ≤ 30 | `Nghe Kể: Bản Đồ Truyện Việt` | 27 | Trọng số cao nhất trên Play Search [M17]. |
| **Google Play Short Desc.** | ≤ 80 | `Đọc thử 20% chuyện kể 34 tỉnh/thành. Mở khóa miễn phí khi đi qua địa điểm thật.` | 79 | Hiển thị trực tiếp ở trang kết quả tìm kiếm. |
| **Google Play Full Desc.** | ≤ 4.000 | ~2.100 ký tự, mật độ tự nhiên `2–3%` (*đọc truyện Việt Nam, giai thoại địa phương, lịch sử văn hóa, bản đồ 34 tỉnh/thành, đọc ngoại tuyến, Hà Nội, Hội An, Huế, Đà Lạt, TP. Hồ Chí Minh*). | ~2.100 | Nhấn rõ *"Hoàn toàn miễn phí, không quảng cáo"* và *"Không lưu lịch sử vị trí di chuyển"*. |

- **6 Ảnh chụp màn hình Store (QA bắt buộc `Apple Guideline 2.3` & `docs/16:L508`)**: Chụp 100% từ **tài khoản demo giả lập (`app_reviewer`)** tại địa danh công cộng (0 địa chỉ nhà riêng, 0 dữ liệu đi lại thật của Founder, khớp 100% UI Phase 1A không vẽ thêm Audio 1.5 hay ví 1B):
  1. *Bản đồ Đêm Phố Cổ* khu Hồ Gươm (phường Hoàn Kiếm, TP. Hà Nội) — *"Mỗi góc đất Việt giấu một câu chuyện"*.
  2. *Đọc thử 20% Giấy Dó* (phường Hội An, TP. Đà Nẵng) chỉ 2 nút mở khóa 1A — *"Đọc thử 20% — Mở khóa ngay tại nơi"*.
  3. *Đi Ngang Bỏ Túi* quanh Cầu Trường Tiền (phường Phú Xuân – Thuận Hóa, TP. Huế) — *"Đi ngang bỏ túi — Đọc khi không mạng"*.
  4. *Bản đồ toàn quốc 34 tỉnh/thành* rõ **Quần đảo Hoàng Sa (Việt Nam)** & **Quần đảo Trường Sa (Việt Nam)** — *"34 tỉnh/thành — Biển đảo quê hương"*.
  5. *Hộ chiếu Vùng Đất 34 tỉnh* (ghi rõ *"Chỉ mình bạn thấy"*) + Quà chào mừng `+40 Đốm Lửa` — *"Sưu tầm dấu mộc riêng tư 34 vùng đất"*.
  6. *Bình luận 2 tầng chống lộ kết* + Trình kể chuyện 3 bước — *"Bàn luận không lộ kết — Tự tay kể chuyện"*.
- **Vũ khí ASO 2026 miễn phí**: (1) **3 Apple Custom Product Pages (CPP)** từ Tháng 2 hỗ trợ gắn từ khóa tự nhiên [M16] (*CPP 1 Du lịch di sản*, *CPP 2 Đọc truyện & Giai thoại*, *CPP 3 Luồng QR quán cà phê/nhà sách*); (2) **Google Play Promotional Content (LiveOps)** 1 sự kiện/tháng (*"Tuần lễ Khai Mở 34 tỉnh thành..."*, *"Chiến dịch Hỏi ông bà một chuyện..."*); (3) **In-App Review Prompt (`expo-store-review`, triển khai ở Phase 1A.1)** chỉ gọi sau truyện đọc trọn vẹn #2 hoặc dấu mộc GPS #1 không lỗi, tối đa `1 lần / 120 ngày`, **tuyệt đối không đổi Đốm Lửa lấy đánh giá 5 sao** [M17].

---

## 4. CỖ MÁY NỘI DUNG 5×, TUYỂN TÁC GIẢ 3 SÓNG & DU KÍCH QR NGOẠI TUYẾN

### 4.1. Cỗ Máy "Tạo 1 Lần, Phân Phối 5×" (`4,25 giờ/tuần`, `0 đ/tháng`)

Tận dụng kho **300 truyện mồi 2 nguồn** (`docs/12`) + **Nghe Kể Radio Đêm Khuya Engine 4 Tầng** (đồng bộ 100% `06-ai-engineering` `#79`: `VieNeu-TTS-v3-Turbo` Apache-2.0 + `nam_r2_all_r32` CC-BY-4.0 + `ref_codes` chậm + `RadioDirector` nâng `pause_ratio 0,30–0,34` + `librubberband` R3 `≤ 14%` [cấm `atempo` thô] + 2-Pass FFmpeg `loudnorm` 48 kHz `-16,0 LUFS / -1,0 dBTP` + room-tone `-56 dBFS` đặt sau nén → tốc độ nghe **`145–165 wpm`**, ~8 đ tiền điện/truyện 5 phút; **tuyệt đối tách ca GPU tuần tự** 1 lô duy nhất tối CN `22:00–22:20` xả Ollama trước để không OOM RTX 2080S 8 GB!). *(Ghi chú ranh giới: TTS trong kế hoạch này chỉ là công cụ hậu kỳ marketing ngoài app 0đ; tính năng nghe audio trong app giữ nguyên ở Phase 1.5 sau Cổng D.)*

- **Phân phối 5 kênh từ 3 truyện/tuần (chi tiết lịch & kịch bản ở `lich-trinh-va-kich-ban-viral.md`)**:
  1. **TikTok VN** (`3 video/tuần`, 55–70s, `20:30–22:00`, bật nhãn **AIGC**, `≥ 60%` cảnh địa danh thật + quay màn hình bản đồ thật + phụ đề `Be Vietnam Pro`).
  2. **Facebook Reels & YouTube Shorts** (`3 video/tuần` bản sạch không watermark, CTA thoại trung lập đa nền tảng; FB ghim link `/truyen/[slug]` ở bình luận 1; YT gắn Related Video về Podcast dài).
  3. **Podcast Radio "Nghe Kể Đêm Khuya"** (`1 tập/tuần`, 8–10 phút, Thứ 6 `21:30`): host `0đ` không giới hạn trên **Spotify for Creators** → tự cấp RSS sang **Apple Podcasts Connect** & **YouTube Studio Podcasts**. Riêng YouTube bắt buộc dựng **5–8 phân cảnh biên tập + YouTube Chapters + bản đồ + thẻ tư liệu CC-BY** (chống *YouTube Inauthentic Content Policy* 15/7/2025; định vị là kênh kéo tải app `0đ`, không kỳ vọng YPP).
  4. **Threads VN** (`3 bài/tuần`, bài chính thuần chữ/ảnh Giấy Dó không link, đặt link `/truyen/[slug]` ở reply nối luồng).
  5. **Facebook Page & Group ngách** (`2 bài Page + ≤ 1 bài Group/tuần`): Phòng thủ **Nghị định `174/2026/NĐ-CP`** (hiệu lực 01/07/2026, Điều 95 phạt **tổ chức** `20–30tr` K1 / `30–50tr` K2 / `50–70tr`, **cá nhân = 1/2** theo K3 Điều 4): **luôn inbox xin phép Admin trước, 0 gắn link ngoài trong bài Group**, ưu tiên xây **kênh sở hữu** (Waitlist Email, Zalo OA Basic `0đ`, RSS Podcast, Web SEO).
- **Chuỗi cung ứng hình ảnh 34 tỉnh (`0đ` đi lại & chuẩn bản quyền/dữ liệu cá nhân)**: Founder quay 1 buổi sáng cuối tuần/tháng (`90 phút ≈ 20p/tuần`) tại cụm cư trú; 33 tỉnh còn lại dùng **barter credit clip dọc 5–10s** từ Người Giữ Lửa/CLB địa phương (kèm xác nhận tự nguyện `≥ 16` tuổi, không lộ mặt/biển số người chưa đồng ý theo Điều 32 BLDS 2015 & cấp phép không độc quyền có ghi công) + tư liệu công cộng `Wikimedia Commons` (`CC-BY`/`Public Domain` kèm ghi nguồn + URL giấy phép) + quay màn hình bản đồ thật Nghe Kể.

### 4.2. Tuyển 100 "Người Giữ Lửa Sáng Lập" Phân 3 Sóng (Bảo Vệ Chế Độ Bóng & Chuẩn Luật `75/2025/QH15`)

Nếu để 100 tác giả cùng nộp `≥ 5` bài trong 60 ngày đầu sẽ sinh **`85–118` bài/tuần**, phá vỡ Chế độ Bóng (`3,5h/tuần` duyệt tay). Do đó triển khai **3 sóng có van điều tiết** (ghi rõ cập nhật `docs/13` §4 trong Bảng `VETO-01`):
- **Sóng 1 (`T−7 → Ngày G`: 5–10 hạt nhân)**: Viết phụ `100–120` bài mồi (cắt công biên tập của Founder từ `175–200h` xuống `~100h`, `docs/12:L7`), cung cấp footage 5 cụm & hỗ trợ đặt QR Đợt 1.
- **Sóng 2 (`Ngày G → G+60 ngày`: 25–30 tác giả, tổng ~35 tác giả)**: Giữ tải duyệt tay ở **`25–35 bài/tuần`** (vừa khít `3,5h/tuần`), vừa vượt ngưỡng `≥ 30` tác giả của **Cổng C**, vừa tích lũy đủ **`≥ 200` bài duyệt tay thật (`TD-24`)** để chuyển **Chế độ Bán tự động** (`docs/11` §3.3).
- **Sóng 3 (`Tháng 3–6`: +65–70 tác giả đạt đủ 100 Người Giữ Lửa Sáng Lập trên 34/34 tỉnh)**: Chỉ mở sau khi bật *Chế độ Bán tự động* (AI tự duyệt bài xanh của tác giả mức tin cậy `≥ 1`, trừ tổ hợp rủi ro cao).
- **Kênh tiếp cận 1-nhiều (`0đ` booking)**: Ưu tiên **15–20 CLB Sử học / Du lịch / Báo chí Đại học** (1 thư = 10–30 ứng viên + kênh ấm CTR cao), kết hợp 30–40 BookTok/Book-Threads chọn lọc, BQL Di tích/Bảo tàng, Voice/Radio indie và Admin Group ký ức địa phương.
- **Rào chắn Luật Quảng cáo sửa đổi `75/2025/QH15` (hiệu lực 01/01/2026)**: 0 seeding ngầm, 0 nick ảo; creator bắt buộc **tự cài app, mở khóa ≥ 2 truyện thật, xác thực SĐT (16+) & viết ≥ 1 truyện** trước khi chia sẻ; bắt buộc gắn nhãn công khai (`#HopTacCungNgheKe` / `#NguoiGiuLuaSangLap`, gắn `"Được tài trợ"` / `"Quảng cáo"` nếu có tài trợ vật chất về sau); lưu hồ sơ đối chứng Điều 15a. **Trên kênh công khai 1A: 0 lời hứa thu nhập**; tài liệu mời 1-1 chỉ ghi trung thực mức ưu tiên `60%` ở Phase 1B sau này đúng theo `docs/13:L75,L80`.

### 4.3. Cẩm Nang Du Kích QR Ngoại Tuyến ("Trạm Nghe Kể Mini" — Phi Thương Mại `0 đ` Phase 1A)

- **Phân tách 2 nhóm đối tác văn hóa `0 đ` Phase 1A (khớp `02-product` `#97` & `VETO-05`)**:
  - **Nhóm A — Bảo tàng, BQL Di tích, CLB Sử học ĐH**: Dùng luồng `Đối tác nội dung địa phương` (`docs/04` mục 6), đăng truyện `PUBLIC_LANDMARK` chuẩn 2 nguồn và phát bookmark tại sự kiện.
  - **Nhóm B — Quán cà phê di sản, nhà sách độc lập, homestay**: Ký **biên bản đồng ý đặt kệ `0 đ`** (thu hồi trong 24h nếu cần), **KHÔNG thu phí, KHÔNG bán dashboard B2B, KHÔNG ghim bài quảng cáo cho tên quán (`Q5`)**. Kệ QR trỏ tới **truyện địa danh công cộng (`PUBLIC_LANDMARK`) của khu phố/di tích kế bên** → vừa đúng pháp lý Mẫu 21, vừa tạo **phễu khách B2B ấm** cho gói *Trạm Nghe Kể* biên gộp **`73,5%` Năm 1 (`546k/trạm`) / `85,5%` Năm 2+ (`635k/trạm`)** từ Phase 1B/1.5 (`02-product` `#95`).
- **Triển khai 2 đợt có cổng kiểm chứng**:
  - **Đợt 1 (Tháng 1–3) — 12–15 điểm Flagship**: `8–10` điểm tại cụm lõi nơi Founder cư trú (đi bộ 2–3 quán/cuối tuần ≈ `1h/tuần`) + `4–5` điểm tại cụm thứ hai qua 2–3 Người Giữ Lửa gửi kit bưu điện.
  - **Cổng mở rộng Đợt 2 (Cuối Tháng 3)**: Chỉ chi thêm `1,80tr` mở rộng lên **25–30 điểm** (phường Phú Xuân – TP. Huế, phường Hội An – TP. Đà Nẵng, phường Xuân Hương - Đà Lạt – Lâm Đồng) **NẾU VÀ CHỈ NẾU** Đợt 1 đạt `scan ≥ 3%` và `scan-to-install ≥ 3%` (`utm_source=qr_station`).
- **Vật phẩm ROI cao nhất & Checklist kiểm thử GPS trong nhà (`accuracy_m ≤ 100 m`)**:
  - Chọn **Vỏ kệ Mica A6 trống (`22k`) + tự in ruột C300 (`4k`) = `26k/bộ`** (thay được truyện theo mùa, rẻ hơn 2–3× in UV cố định) + **1.000 Bookmark C300 (`1,0tr`)** + **500 Decal PVC QR (`300k`)**. **Bác Đế lót ly giấy** (`3,25–3,8tr/500 cái`, tiêu hao nhanh).
  - **Bắt buộc đo GPS thực địa trên iPhone & Android trước khi đặt kệ**: Vì `GPS_MAX_ACCEPTED_ACCURACY_M = 100 m` (`business-rules.ts:L31`), chỉ đặt ở quán có sân vườn/hiên/bàn gần cửa sổ đo ổn định `accuracy_m ≤ 65 m`, chọn truyện `PUBLIC_LANDMARK` cách quán `≤ 70 m`, và **in sẵn dòng dự phòng tinh tế trên ruột kệ**: *"Ngồi sâu trong nhà tín hiệu GPS yếu? Mở ngay bằng **40 Đốm Lửa tặng sẵn** trong app!"*
  - **An toàn P1/P2/L4**: Tuyệt đối không gắn chuyện ma ám/án mạng/tai tiếng vào quán thật hay nhà dân; in sẵn `ngheke.vn/lien-he-khan` để tạm ẩn/thu hồi trong 24h. *(Phase 1.5/2: nâng cấp Apple App Clips / Google Play Instant đẩy chuyển đổi QR từ `2–5%` lên `15–25%` [M12].)*

---

## 5. KẾ HOẠCH PHÁT HÀNH ĐỒNG BỘ HẬU `TD-38` (`11–13 TUẦN`) & QUỸ GIỜ SOLO FOUNDER

### 5.1. Lộ Trình Phát Hành Tổng Thể (`W1 → W12 → Tháng 6`, Khớp `01-pmo` & `docs/16`)

| Mốc thời gian | Mạch Marketing & Nội Dung (`05-mkt`) | Mạch Kỹ Thuật, Pháp Lý & Store (`01-pmo`, `03-tech`, `docs/16`) | Cổng kiểm chứng |
| :--- | :--- | :--- | :--- |
| **W1–W6** *(GĐ 0 — Kiểm chứng Cổng A)* | - Mở trang đích chờ `ngheke.vn` (CF Pages `0đ` W1–W4 → VPS VN từ đầu W5) kèm biểu mẫu chuẩn **`TD-26`** (ô tích tay tự nguyện không tích sẵn, công khai bên xử lý ngoài, xác nhận `≥ 16` tuổi, đồng ý người thân đang sống khi gửi *"Hỏi Ông Bà Một Chuyện"*); chạy **3 video/tuần + 1 Podcast/tuần** (từ W2) + Threads/FB.<br>- Mời 15–20 CLB ĐH; tuyển **Sóng 1 (5–10 Người Giữ Lửa)** viết phụ 100–120 bài mồi.<br>- Triển khai **SEO Đợt A (0-migration)** trên Web; đạt **300 truyện mồi 34 tỉnh** vào W6–W8. | - W1–W2: Gia cố P0 Tech (`03-tech`) + máy thật `TD-04/05/07` + lập **Công ty TNHH MTV** (đối chiếu mã ngành `6312/6311` theo VSIC 2025 **`QĐ 36/2025/QĐ-TTg`**) + mua `.vn` tên Cty + nộp 3 nhóm nhãn hiệu VNeID (**`≤ 20/12/2026`** trước hạn `31/12/2026` của `TT 29/2026`).<br>- W3–W4: Xin D-U-N-S, Viettel-CA 3 năm, mở **Zalo OA Basic `0đ` + 1-cửa eSMS ViHAT** (`680đ/OTP`), dựng VPS VN 4 GB (khởi chạy từ đầu W5) + S3 VN Cold.<br>- W5–W6: Mở Apple/Play Org, công khai 3 văn bản `phap-ly/` (đã điền `TD-26`), **nộp Mẫu 20 + Hồ sơ Giấy phép MXH**, bắt đầu soạn/nộp **DPIA + CTIA** về Cục A05 (kê đủ Google, Apple, Sentry, Cloudflare Pages/R2, Expo, OpenRouter ZDR, **`Resend`, `Zoho Mail`, dịch vụ biểu mẫu `TD-26`**). | **Cổng A (W6)**: Đạt `≥ 2/3` (`≥ 150` waitlist — phấn đấu `300–500` qua CLB; `≥ 30` chuyện gửi về; `≥ 3` video >10k view). |
| **W7–W10** *(GĐ 1 — Beta Kín 4 Tuần)* | - Mời **50–150 người** từ waitlist & CLB tham gia TestFlight / Play Closed Testing.<br>- Đo thực tế `preview_viewed → story_unlocked`, phễu OTP qua **log server/eSMS → `phone_verified`** (0 đổi enum trước G), và `scan_nearby = 0`.<br>- Chốt 6 ảnh Store (tài khoản demo, chuẩn Apple 2.3), Video Trailer 20s (`#1`), 5 video ra mắt, và 12–15 điểm QR Đợt 1 đã đo GPS `≤ 100 m`. | - Nhận **Mẫu 21** + mã biểu tượng xác nhận.<br>- Hoàn tất nộp **DPIA + CTIA** về Cục A05 chậm nhất trong **`W6–W8`** (**`≤ 56 ngày`** kể từ W1 thu dữ liệu thật, an toàn tuyệt đối dưới hạn cứng 60 ngày của Luật `91/2025` & `NĐ 356/2025`, khớp `01-pmo:L72`).<br>- W10 (`T−3`): Nộp duyệt bản chính thức Apple (*Manually release*) & Play (*Managed publishing*) kèm `App Review Notes` song ngữ (`docs/16` §5.4). | **Cổng B**: `≥ 50` người Beta, crash-free `≥ 99%`, `≥ 60%` mở khóa phiên 1, đủ **300 truyện 34 tỉnh**, có **Mẫu 21**. |
| **W11–W12** *(GĐ 2 — Đóng Băng & Ngày G)* | - `T−72h`: Đóng băng mã; `T−24h`: Họp Go/No-Go (`docs/16` §7) + đăng **Trailer 20s (`#1`)**.<br>- **Ngày G (`10:00 sáng Thứ Ba` — khớp 100% `docs/16` §8.3)**: `07:00` Mẫu 21 · `07:30` Publish Store · **`08:30` Smoke Test 8 bước** · **`09:30` Go/No-Go cuối** · **`10:00 / 10:20 / 10:40`** bật nút tải & gửi 3 đợt waitlist (chống nghẽn OTP) · `11:30` & `19:30` đăng 2 video ra mắt · `22:00` ca duyệt tối.<br>- Hypercare 7 ngày (`T+1..T+7`): chuỗi *"Truyện đầu tiên ở tỉnh của bạn"*. | - Tắt `APP_REVIEW_LOGIN_ENABLED=false`; giữ `MODERATION_MODE=SHADOW`; theo dõi Sentry, RAM 4 GB & cước eSMS OTP.<br>- Thoát Hypercare sau 7 ngày: 0 sự cố P0/P1, crash-free `≥ 99,5%`, hàng chờ duyệt `≤ 12h`. | **Go-Live Phase 1A sạch**: 0 SDK tiền/QC, 7 ảnh Hoàng Sa/Trường Sa zoom 4–16 đạt, Mẫu 21 hiển thị công khai. |
| **Tháng 1–6 Hậu G** *(GĐ 3 — Hướng Cổng C)* | - **T1**: Đặt xong 12–15 điểm QR Đợt 1; mở **Sóng 2 (25–30 tác giả)**; rà soát hiệu chỉnh mục tiêu `T+30` (`docs/13:L106`).<br>- **T2–T3**: Ra mắt **Phase 1A.1** (`SEO-01b`, `Play Install Referrer`, `In-App Review Prompt`, *Mồi Giữ Lửa* & *Hồ Sơ Nhiều Kỳ* từ `02-product`); bật 3 Apple CPP & Play LiveOps; nâng mồi `300 → 500` theo `geo_cell_demand_daily`.<br>- **T4–T6**: Kiểm cổng QR Đợt 1 → mở Đợt 2 (+15 điểm); bật *Bán tự động* sau `≥ 200` bài thật (`TD-24`) → mở **Sóng 3 lên 100 Người Giữ Lửa**. | - Giữ **Store-first `0đ`** (tránh vách đá EAS `1.000 MAU`); nâng VPS 4→8 GB chỉ theo ngưỡng telemetry (`RAM > 75%`); theo dõi cấp **Giấy phép MXH** (Bộ VHTTDL). | **Cổng C (Tháng 4–6)**: Đạt **CẢ 4** (`≥ 2.000 MAU` bền vững, `D30 ≥ 8%`, `≥ 30` tác giả, có Giấy phép MXH) mới mở Phase 1B. |

### 5.2. Bảng Quỹ Thời Gian Solo Founder Thống Nhất Hậu Ngày G (`13,25–14,25 Giờ/Tuần ≤ 15 Giờ/Tuần`)

| Nhóm việc cố định hằng tuần (`docs/14` §1.2) | Định mức `docs/14` | Phân bổ thống nhất (0 giờ ẩn — chống burnout) | Giờ/tuần |
| :--- | :---: | :--- | :---: |
| **1. Duyệt bài Chế độ Bóng & Báo cáo** | `3,5h` | 2 ca sáng/tối × 15p/ngày (`≤ 35 bài nộp/tuần` nhờ van 3 sóng; ưu tiên báo cáo khẩn `< 30p`). | **3,50h** |
| **2a. Kênh nội dung 5× (Video + Podcast + Threads/FB)** | *(trong `6–8h`)* | Chuyển thể kịch bản (`55p`) + 1 lô GPU TTS & FFmpeg tối CN (`25p`) + quay cụm lõi `90p/tháng` (`20p/tuần`) & gom footage CTV/CC-BY (`15p`) + dựng template 3 shorts & 1 YT Podcast đa cảnh (`105p`) + lên lịch & trả lời bình luận (`35p`). | **4,25h** |
| **2b. Truyện mồi bổ sung, QR Đợt 1 gọn & SEO/ASO** | *(trong `6–8h`)* | Biên tập 3–4 truyện mồi/tuần theo tỉnh `scan_nearby = 0` (`2,0h`) + chăm sóc 12–15 điểm QR Đợt 1 & Search Console/ASO tuần (`0,5–1,5h`). *(Tổng 2a+2b = **`6,75–7,75h/tuần`**, khớp khít `6–8h`!)* | **2,50–3,50h** |
| **3. Hỗ trợ người dùng, Store & Người Giữ Lửa** | `2,0h` | Phản hồi 100% đánh giá Store 24–48h + nhóm Người Giữ Lửa & tiếp cận 1-nhiều qua 15–20 CLB ĐH (gồm đối soát nhãn Luật `75/2025`). | **2,00h** |
| **4. Hệ thống, sao lưu & `/admin/metrics`** | `1,0h` | Rà Sentry, sao lưu đêm, cước & log tỷ lệ giao eSMS OTP → `phone_verified`, D1/D7/D30 sáng Thứ Hai. | **1,00h** |
| **TỔNG CỐ ĐỊNH SAU NGÀY G** | **12–15 giờ** | **Đạt sàn cứng ≤ 15 giờ/tuần · Bền bỉ 6–12 tháng không quá tải** | **`13,25–14,25h`** |

---

## 6. CHỨNG MINH CHỐNG PAID UA & NGÂN SÁCH MARKETING — TCO HỘI TỤ LIÊN KHỐI

### 6.1. Chứng Minh Toán Học Khóa Cứng `0 đ` Paid Reader Acquisition Ở Phase 1A

- **CPI pha trộn Việt Nam 2026** (66% Android / 34% iOS, tỷ giá `26.030 đ/USD` [M5]): TikTok Ads/Spark Ads `~20.000 đ/cài` (Android `5,2k–20,8k`, iOS `20,8k–52k`); Meta `~24.000–36.000 đ`; Google App Campaigns `~30.000–58.000 đ`.
- **Kinh tế đơn vị thực thu Phase 1B (đã đạt QC `96/100` tại `02-product` `#95`)**: Thực thu Store sau VAT 10% & hoa hồng 15% = **`77,27%`**; Net ARPPU pha trộn = **`18.000 đ/payer/tháng`**; **D2C Net ARPU = `491 đ/MAU/tháng`** (gồm `~42 đ` Rewarded Ads; LTV IAP 4,5 tháng `~2.025 đ/MAU`).
- **Thời gian hoàn vốn (Payback) khi mua người đọc bằng Paid Ads rẻ nhất (`20.000 đ/cài`)**:
  - **Phase 1A** (doanh thu `0 đ`): hoàn vốn = **`∞`**.
  - **Phase 1B ở trung vị Sách `D30 = 4%`**: $\text{Cost/D30} = \frac{20.000}{4\%} = \mathbf{500.000\text{ đ}} \implies \frac{500.000}{491} = \mathbf{1.018\text{ tháng}\ (\approx 84,9\text{ năm})}$.
  - **Phase 1B ngay cả khi đạt `D7 = 20%, D30 = 8%`**: $\text{Cost/D30} = \frac{20.000}{8\%} = \mathbf{250.000\text{ đ}} \implies \frac{250.000}{491} = \mathbf{509\text{ tháng}\ (\approx 42,4\text{ năm})}$.
- **Quyết định cứng**: **Khóa `0 đ` Paid Reader Acquisition suốt toàn bộ Phase 1A** (tuân thủ và siết chặt hơn `docs/13:L63`). Paid Ads chỉ được cân nhắc từ **Phase 1B** (đã có Giấy phép MXH + doanh thu thực + `D7 ≥ 20%` ổn định ≥ 2 tuần) và ưu tiên dẫn vào phễu biên gộp cao (*Trạm Nghe Kể B2B* hoặc *Audio Walking Tour Pass*).

### 6.2. Bảng Ngân Sách Marketing Tăng Thêm (`05-mkt`, Đã VAT 10%, Tách Khỏi TCO Hạ Tầng/Pháp Lý)

| Giai đoạn | Hạng mục chi tiết | Đơn giá kiểm chứng 2026 | SL | Cơ sở (VND) | Trần dự phòng (VND) |
| :--- | :--- | :--- | :---: | :---: | :---: |
| **Trước G (`W1–W12`)** | Kênh TikTok/Reels/Shorts, Spotify for Creators RSS, CapCut/DaVinci Free, SFX CC0, Local RTX TTS, CF Pages trang chờ | **`0 đ`** *(khóa cứng 0đ công cụ nội dung toàn Phase 1A)* | Toàn đợt | **0 đ** | **0 đ** |
| **Tháng 1–3**<br/>*(QR Đợt 1: 12–15 điểm flagship)* | 1. Vỏ kệ Mica A6 trống (chữ T/L, tự thay ruột) | `20.000–24.000 đ/cái` [M9] | 15 cái | **330.000 đ** | 360.000 đ |
| | 2. Ruột kệ A6 giấy C300 cán mờ (2 tờ/quán) | `~4.000–5.000 đ/tờ` | 30 tờ | **120.000 đ** | 150.000 đ |
| | 3. Bookmark giấy C300 cán mờ 2 mặt (5×15cm) | `850–1.200 đ/cái` lô 1.000 cái [M9] | 1.000 cái | **1.000.000 đ** | 1.200.000 đ |
| | 4. Tem Decal nhựa PVC QR chống nước (5×5cm) | `500–700 đ/tem` lô 500 tem [M9] | 500 tem | **300.000 đ** | 350.000 đ |
| | 5. Phí gửi bưu điện Kit Mini sang cụm 2 | `~35.000–45.000 đ/gói` | 3 gói | **120.000 đ** | 150.000 đ |
| | 6. Dự phòng thay ruột/kệ hỏng thực địa | — | 1 đợt | **80.000 đ** | 290.000 đ |
| | 7. Công cụ nội dung & Paid Reader UA | **Khóa cứng `0 đ`** | 0 | **0 đ** | **0 đ** |
| | **TỔNG MARKETING THÁNG 1–3** | *(Trung bình `650k/tháng` · CAC **`969 đ/cài`** trên `2.012` cài)* | | **1.950.000 đ** | **2.500.000 đ** |
| **Tháng 4–6**<br/>*(Cổng ĐK: chỉ chi khi Đợt 1 đạt `scan ≥ 3%` & `install ≥ 3%`)* | Mở rộng QR Đợt 2 (+15 điểm sang Huế, Hội An – Đà Nẵng, Đà Lạt): 15 mica (`330k`) + 30 ruột (`120k`) + 1.000 bookmark (`1.000k`) + 6 gói ship (`240k`) + dự phòng (`110k`). **Công cụ & Paid Reader UA = `0 đ`.** | Đơn giá đã kiểm chứng ở Đợt 1 *(khóa cứng trần = cơ sở vì đã gồm `110k` dự phòng)* | 15 điểm | **1.800.000 đ** | **1.800.000 đ** |
| **TỔNG MKT 6 THÁNG ĐẦU** | **Lũy kế 6T Cơ sở: `6.710` cài đặt / `2.153` MAU** | **Marketing CAC = `559 đ/cài` · `1.742 đ/MAU`** *(rẻ hơn >35× Paid UA! Trần `4,30tr` khớp 100% `01-pmo` v2.1 PA-C `25,73tr`)* | | **3.750.000 đ** | **4.300.000 đ** |

### 6.3. Bảng Đối Khớp TCO Toàn Dự Án Theo Mốc MAU (`01-pmo` v2.1 QC-PASS `#103` ↔ `02-product` `#95` ↔ `03-tech` ↔ `05-mkt`)

| Mốc quy mô | Giai đoạn | CapEx 1 lần trước G (`01-pmo` v2.1, đã VAT) | OpEx Lõi HT+KT/tháng (`01-pmo` v2.1, đã VAT) | MKT tăng thêm/tháng (`05-mkt`) | Ghi chú đối khớp liên khối 2026 (`26.030 đ/USD`) |
| :---: | :--- | :---: | :---: | :---: | :--- |
| **0 MAU** | Pre-launch (`W1–W4` · `W5–W8`) | **`8,64tr`** PA-A *(T1 `5,06tr` + T2 `3,58tr`; 3 NH VNeID **`≤ 20/12/2026`**; PA-B `7,18tr`)* | T1 (W1–W4): **`45k/th`** · T2 (W5–W8 bật VPS): **`458k/th`** *(trần `958k`)* | **`0 đ`** | **OTP 1A (`01-pmo`/`03-tech`)**: **Zalo OA Basic (`0 đ`) + 1-cửa eSMS ViHAT** (`85%` SMS Verify `750đ` + `15%` eVoice `280đ` = `680đ/OTP`, `0đ` cố định). |
| **1.000 MAU** | Phase 1A (`T3–T4`) | *(đã chi)* | **`482k/th`** *(trần TrackAsia: `982k/th`)* | **`650k/th`** *(QR Đợt 1)* | **EAS Update Free trần `1.000 MAU`**: áp dụng **Store-first `0 đ`** + Apple Expedited Review / Play Managed Publishing. |
| **5.000 MAU** | Cuối 1A / Đầu 1B | *(đã chi)* | **`568k–810k/th`** *(trần `1.310k/th`; nâng 8 GB khi RAM >75%)* | **`600k/th`** *(QR Đợt 2 có cổng ĐK)* | **Điểm hòa vốn (`02-product` `#95`)**: D2C thuần (`491 đ/MAU`) cần `~75k MAU` nuôi Founder; kết hợp **Trạm B2B** (`73,5%` Y1 `546k` / `85,5%` Y2+ `635k`, thí điểm 10 trạm văn bản 1B nếu cập nhật trước `docs/02/04/06/06a/11`) hòa vốn OpEx ngay ở **`2k MAU + 10 trạm`** và nuôi trọn Founder ở **`10k MAU + 45 trạm`** (`~7,5×` nhanh hơn). |
| **20.000 MAU** | Phase 1B / 1.5 | — | **`2.712k/th`** *(trần **`3.106k/th`**: HT thuần `1.362k/1.606k` + kế toán `1.350k/1.500k`; gồm `850 OTP = 548k`)* | **`1,5–3,5tr/th`** *(CTV nội dung + QR mở rộng)* | Chỉ nâng **Zalo OA Growth (`2,5tr/năm`) + ZBS (`400đ`)** tại đúng điểm hòa vốn **`≥ 8.929 OTP/năm` (`≥ 745 OTP/tháng`)** (`#101/#103`). Giữ Store-first tránh phí OTA `$104 ≈ 2,71tr/đợt` ở 20k MAU. |
| **TỔNG 12 THÁNG NĂM 1** | **PA-A Khuyến nghị** | **`8,64 tr`** | **`7,29 tr`** *(Lõi HT+PL = **`15,93tr`**)* | **`3,75 tr`** *(6T đầu, T7–12 khóa `0đ` ở 1A)* | **Tổng dòng tiền Năm 1 toàn dự án = `19,68 triệu đ`** *(PA-B Ultra-Lean = `13,02 + 3,75 = 16,77 triệu đ` — khớp từng nghìn đồng với `01-pmo` v2.1 `#101/#103`!)*. |

---

## 7. HÀNG RÀO PHÁP LÝ MARKETING & DANH MỤC TÀI LIỆU CẬP NHẬT TRƯỚC CODE (`VETO-01`)

### 7.1. Sáu Nguyên Tắc Tuân Thủ Pháp Lý Marketing Bắt Buộc

1. **Tuyệt đối `0%` mê tín trục lợi (`L4`, `VETO-10`)**: Cấm xem bói, cúng giải hạn, bùa ngải, chữa bệnh tâm linh, hù dọa chia sẻ tránh xui; mọi câu chuyện kỳ bí đều giữ giọng kể dân gian trung tính (*"người dân truyền tai nhau..."*).
2. **Tuyệt đối chuẩn chủ quyền & 34 tỉnh (`L5`, `VETO-06`, `NĐ 18/2020`)**: Dùng thống nhất **34 tỉnh/thành theo mô hình 2 cấp** (Tỉnh/Thành phố → Phường/Xã/Đặc khu theo `NQ 202/2025/QH15`); mọi cảnh bản đồ trong video/Store đều hiện rõ **Quần đảo Hoàng Sa (TP. Đà Nẵng)** và **Quần đảo Trường Sa (tỉnh Khánh Hòa)** bằng tên tiếng Việt chính thức (phòng tránh mức phạt **`60–80tr` tổ chức** / `30–40tr` cá nhân theo `NĐ 18/2020/NĐ-CP` và phạt bản đồ sai chủ quyền tại Điều 95 `NĐ 174/2026`).
3. **Tuyệt đối `0đ` thương mại & `0` hứa hẹn tiền ở Phase 1A (`NĐ 147/2024`, `VETO-05`)**: Không nhắc Xu Vàng, VIP, Ngọc Kể, quảng cáo thưởng hay cam kết thu nhập trên Store, web, video công khai hay kệ QR Mini.
4. **Minh bạch hợp tác theo Luật Quảng cáo sửa đổi `75/2025/QH15` (01/01/2026 — Điều 2.8, Điều 15a & điểm đ khoản 2 Điều 23)**: Cấm seeding ngầm/nick ảo; creator hợp tác bắt buộc trải nghiệm thật và gắn nhãn công khai (`#HopTacCungNgheKe` / `"Được tài trợ"` / `"Quảng cáo"`); lưu hồ sơ đối chứng Điều 15a.
5. **An toàn đời tư, Biểu mẫu GĐ 0 (`TD-26`) & Cộng đồng (`P1/P2`, `Luật 91/2025`, `Điều 32 BLDS 2015`, `NĐ 174/2026`)**:
   - **Biểu mẫu Waitlist & *"Hỏi Ông Bà Một Chuyện"* (`TD-26`, `docs/09a:L134`) + Clip barter CTV**: Bắt buộc có **ô tích tay tự nguyện (không tích sẵn)** công khai tên đơn vị dịch vụ biểu mẫu ngoài (`TD-26`), xác nhận người gửi `≥ 16` tuổi, xác nhận đã có sự đồng ý của ông bà/người thân đang sống (nếu nêu lời kể/hình ảnh nhận diện theo Điều 32 BLDS 2015 & Luật `91/2025`) và cấp phép không độc quyền có ghi công để biên tập/chuyển thể sang video & AI Podcast; kê khai đầy đủ `Resend`, `Zoho Mail`, Cloudflare Pages và dịch vụ `TD-26` vào hồ sơ CTIA nộp Cục A05 trong `W6–W8` (`≤ 56 ngày` từ W1).
   - 0 số nhà/tên quán thật trong chuyện nhạy cảm; 0 khoe công khai Hộ chiếu Vùng Đất 34 tỉnh; 0 gắn link ngoài vào bài đăng Facebook Group khi chưa được Admin phê duyệt (Điều 95 `NĐ 174/2026`: mức phạt tổ chức `20–30tr` K1 / `30–50tr` K2 / `50–70tr`, cá nhân = 1/2 theo K3 Điều 4).
6. **Bản quyền AI TTS sạch (`VETO-09`)**: Chỉ dùng `VieNeu-TTS-v3-Turbo` (`Apache-2.0`), `nam_r2_all_r32` / `nam_r4_ultra_gold` (`CC-BY-4.0` kèm dòng ghi công bắt buộc trong show notes) và `minhxthanh` (`MIT`); loại bỏ hoàn toàn các mô hình `CC-BY-NC` (`OmniVoice`) hay `CC-BY-NC-ND` (`Vi-SparkTTS`).

### 7.2. Danh Mục Tác Vụ & Tài Liệu Gốc PHẢI Sửa Trước Khi Code (`VETO-01`)

| Mã tác vụ | Đợt | Nội dung triển khai | Tài liệu gốc PHẢI cập nhật TRƯỚC (`VETO-01`) | Phụ trách | Tiêu chí "Xong khi" |
| :--- | :---: | :--- | :--- | :--- | :--- |
| **`TD-MKT-01a`** | **Trước G** *(0-migration)* | Nâng cấp `sitemap.ts` gọi `GET /places/:provinceCode/stories` (cache 3600s, `lastmod` thật) | `docs/15` (`S6-01`) | `@tech-lead` | `sitemap.xml` đủ 34 tỉnh + 300+ `/truyen/[slug]` + ward có bài; 0 migration/endpoint mới. |
| **`TD-MKT-02`** | **Trước G** *(0-migration)* | Nâng cấp `page.tsx` (34 tỉnh + 6–9 truyện từ `GET /feed?tab=trending` + Mẫu 21 footer + Hero Ngày G), tạo `/tai-ung-dung` & `/moi/[code]` | `docs/04` P.hệ 7, `docs/15` (`S6-02`), `docs/16` §8.3 | `@tech-lead` | Trang chủ nối đủ 34 tỉnh & truyện nổi bật; không đẻ endpoint thừa; Mẫu 21 hiển thị khi có env; `/moi/[code]` khớp `ReferralInviteCard`. |
| **`TD-MKT-03`** | **Trước G** *(0-migration)* | Phân trang `?cursor=` trên `/tinh/[provinceSlug]`, luật `noindex, follow` khi `0` bài, JSON-LD (`BreadcrumbList`, `CollectionPage`, `Organization`), `max-image-preview:large`, 3–4 truyện liên quan | `docs/04` P.hệ 7, `docs/15` | `@tech-lead` | Rich Results Test 0 lỗi; không còn orphan page ở cụm 60+ bài; Discover meta đầy đủ. |
| **`TD-MKT-04a`** | **Trước G** *(0-migration)* | Cầu nối Zalo/FB WebView (Android `intent://` + iOS Universal Link fallback + nút tự nguyện sao chép tên truyện/mã mời); nạp phông Việt (`Lora`/`Be Vietnam Pro`) vào `layout.tsx` & `opengraph-image.tsx` + `revalidate = 3600` / `Cache-Control` 3600s | `docs/07` §1.2, §3 & L58 (khóa Hộ chiếu riêng tư), `docs/10`, `docs/15` | `@tech-lead` | Mở link trong Zalo/FB iOS & Android không báo lỗi scheme; OG `1200×630` chuẩn dấu Việt + cache 3600s an toàn SLA 24h. |
| **`TD-MKT-06`** | **Trước G** | Cập nhật cơ chế tuyển **Người Giữ Lửa Sáng Lập 3 sóng** bảo vệ Chế độ Bóng; cập nhật pháp lý marketing 2026 (`QĐ 36/2025` VSIC, `TD-26`, CTIA `Resend/Zoho/CF Pages`, `Luật 75/2025`, `NĐ 174/2026`); sản xuất 6 ảnh Store demo (chuẩn Apple 2.3), Trailer 20s, 5 video ra mắt & chuẩn bị 12–15 điểm QR Đợt 1 đã đo GPS `≤ 100 m` | `docs/09`, `docs/09a` (`TD-26`, CTIA), `docs/phap-ly/chinh-sach-quyen-rieng-tu.md`, `docs/13` §4, `docs/16` §5.6 & §6.3 | Founder + `@mkt-lead` | 0 địa chỉ nhà riêng, 0 Phase 1B, đủ Hoàng Sa/Trường Sa zoom 4–16, nộp A05 `W6–W8`, 100% điểm QR có biên bản `0đ` & đạt GPS `≤ 100 m`. |
| **`TD-MKT-01b`** | **Phase 1A.1** | Thêm **`GET /api/v1/places/sitemap-index`** chuyên dụng (khi >1.000 truyện; thống nhất 1 tên với `sitemap-slugs` của `03-tech-dev` trước khi ghi `docs/06`) kèm test `expectNoLeak` | `docs/06` §5.3, `docs/15`, `CHECKLIST-TON-DONG.md` | `@tech-lead` | `pnpm test` & `expectNoLeak` xanh; 0 rò rỉ tọa độ gốc hay `story_bodies`. |
| **`TD-MKT-04b`** | **Phase 1A.1** | Tích hợp **Google Play Install Referrer API** (deferred deep link 0đ Android) & đăng ký bổ sung `otp_requested` (nếu tách phễu client; đồng bộ `share_card_created` từ `04-data`) | `docs/10`, `docs/13` §6 (`packages/shared/src/schemas/analytics.ts`), `docs/15`, `docs/16` §5.3 (*Data Safety*), `docs/phap-ly/chinh-sach-quyen-rieng-tu.md` | `@tech-lead` | Cài từ link `/truyen/[slug]` trên Android giữ nguyên `story_slug` & `utm_source`; Data Safety & Chính sách quyền riêng tư khớp 100%. |
| **`TD-MKT-05`** | **Phase 1A.1** | Tích hợp `expo-store-review` (`SKStoreReviewController` / Play In-App Review) bật sau truyện đọc #2 hoặc dấu mộc GPS #1; nâng cấp mã QR thật trên `ShareCardModal.tsx` | `docs/07`, `docs/10`, `docs/15`, `docs/16` §5.3 | `@tech-lead` | Tối đa `1 lần / 120 ngày`, 0 gắn thưởng Đốm Lửa, không hiện sau lỗi GPS/OTP. |

---

## 8. NGUỒN DẪN CHỨNG THỰC TẾ 2025–2026 (TRA CỨU 29/11/2026)

- **[M1]** DataReportal, We Are Social & Meltwater — *Digital 2026: Vietnam* (`datareportal.com`, `dinhtienminh.net`, `klmarketing.vn`) — Tra cứu 29/11/2026.
- **[M2]** Decision Lab — *The Connected Consumer Report Series Vietnam (2025–2026)* (`decisionlab.co`, `vneconomy.vn`) — Tra cứu 29/11/2026.
- **[M3]** Advertising Vietnam & RMIT Vietnam — *Thị trường Video Podcast & Audio Storytelling Việt Nam 2025–2026* (`advertisingvietnam.com`, `rmit.edu.vn`, `spotify.com`, `youtube.com`) — Tra cứu 29/11/2026.
- **[M4]** Spotify for Creators, Apple Podcasts Connect & YouTube Studio — *Free Podcast RSS Distribution Guidelines (2025–2026)* (`creators.spotify.com`, `podcasters.apple.com`, `support.google.com`) — Tra cứu 29/11/2026.
- **[M5]** AppsFlyer, Adjust, Adtek & Rentracks — *Vietnam Mobile App Trends, OS Share & CPI Benchmarks (2025–2026)* (`appsflyer.com`, `adjust.com`, `adtek.agency`, `rentracks.com.vn`, `vccinews.com`) — Tra cứu 29/11/2026.
- **[M6]** GoldenBee, ASOWin, ScreenFast & FunnelHound — *Vietnam App Store & Google Play ASO Conversion Benchmarks (Books & Travel, 2025–2026)* (`goldenbeeltd.vn`, `asowin.com`, `screenfast.app`, `funnelhound.app`) — Tra cứu 29/11/2026.
- **[M7]** UXCam, Spreadcast, SetGreet & TheRockApp — *Mobile App Retention (D1/D7/D30) & First-24h Churn Benchmarks (2025–2026)* (`uxcam.com`, `spreadcast.app`, `setgreet.com`, `therockapp.com`) — Tra cứu 29/11/2026.
- **[M8]** Revu VN, DPS Media, ShareTMedia & ContaMedia — *Bảng giá Booking Nano/Micro KOC TikTok & Threads Việt Nam (2025–2026)* (`revu.net`, `dps.media`, `sharetmedia.com`, `contamedia.vn`) — Tra cứu 29/11/2026.
- **[M9]** Xưởng in Hà Nội & TP.HCM — *Báo giá Standee Mica A6, Bookmark C300, Decal PVC QR & Coaster (2025–2026)* (`inan2h.vn`, `xuongmicagiare.com`, `inhanoi.net`, `xuongintphcm.com`, `incucre.com`, `minhthienprint.com`) — Tra cứu 29/11/2026.
- **[M10]** Focus Digital & Hawky.ai — *Short-Form Social Link-in-Bio & Ad CTR Benchmarks (2025–2026)* — Tra cứu 29/11/2026.
- **[M11]** Airbridge, AppsFlyer, Linkrunner & Zalo Platforms — *In-App Browser Universal Link Blocking & Deferred Deep Linking Drop-Off Studies (2025–2026)* (`airbridge.io`, `appsflyer.com`, `linkrunner.io`, `zaloplatforms.com`) — Tra cứu 29/11/2026.
- **[M12]** QRlytics, Linktrail, Pageloot, Linkbreakers & Digia.tech — *Hospitality QR-to-App Funnel, OTP Friction & Location Pre-Permission Benchmarks (2025–2026)* (`qrlytics.eu`, `linktrail.io`, `pageloot.com`, `linkbreakers.com`, `digia.tech`) — Tra cứu 29/11/2026.
- **[M13]** Google/YouTube Help (*Inauthentic Content Policy*, hiệu lực 15/07/2025) & TikTok Community Guidelines / C2PA AIGC Standards (2025–2026) — Tra cứu 29/11/2026.
- **[M14]** Hệ thống văn bản pháp luật Việt Nam 2025–2026: **Luật Quảng cáo sửa đổi `75/2025/QH15`** (01/01/2026 — Điều 2.8, Điều 15a & điểm đ khoản 2 Điều 23), **NĐ `174/2026/NĐ-CP`** (01/07/2026 — Điều 95 & K3 Điều 4), **NĐ `18/2020/NĐ-CP`** (phạt tổ chức `60–80tr` bản đồ chủ quyền), **QĐ `36/2025/QĐ-TTg`** (VSIC 2025), **NĐ `147/2024/NĐ-CP`** (Khoản 3 Điều 27), **Luật `91/2025/QH15` + NĐ `356/2025/NĐ-CP`**, **Điều 32 BLDS 2015**, **NQ `202/2025/QH15`**, **NQ `198/2025/QH15` + NĐ `362/2025/NĐ-CP`**, **Luật `109/2025/QH15` + NĐ `253/2026/NĐ-CP`**, **TT `29/2026/TT-BTC`** (`chinhphu.vn`, `luatvietnam.vn`, `thuvienphapluat.vn`, `vietnamnet.vn`) — Tra cứu 29/11/2026.
- **[M15]** Google Search Central — *Get on Discover (`max-image-preview:large`) & Scaled Content Abuse Policy (2025–2026)* (`developers.google.com`, `toponseek.com`) — Tra cứu 29/11/2026.
- **[M16]** Apple Developer, RespectASO & TrySonar — *App Store Metadata Limits, Cross-Localization & Organic Keyword Custom Product Pages (2025–2026)* (`developer.apple.com`, `respectaso.com`, `trysonar.app`) — Tra cứu 29/11/2026.
- **[M17]** Google Play Console, ASOMobile & GetFeedbackKit — *Play Store Metadata, Promotional Content (LiveOps) & In-App Review Policies (2025–2026)* (`play.google.com`, `asomobile.net`, `getfeedbackkit.com`) — Tra cứu 29/11/2026.
