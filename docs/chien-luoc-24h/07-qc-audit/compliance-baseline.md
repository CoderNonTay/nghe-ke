# BÁO CÁO MỐC CHUẨN TUÂN THỦ & CHECKLIST THẨM ĐỊNH (`qc-compliance`)

- **Phụ trách**: `qc-compliance` (Báo cáo duy nhất tới `@qc-lead`)
- **Thời điểm đo mốc**: 2026-11-29 22:37 (+07:00)
- **Tài liệu gốc đối chiếu**: `AGENTS.md`, `docs/00-quy-trinh-phat-trien-app-chuyen-nghiep.md`, `docs/04-prd-dac-ta-san-pham.md` (v1.1), `docs/09-phap-ly-va-tuan-thu.md` (v1.1), `docs/11-chinh-sach-noi-dung-va-rubric-kiem-duyet.md` (v1.1/1.2/1.3), `docs/chien-luoc-24h/07-qc-audit/rubric-cham-cheo.md` (v1.0).
- **Trạng thái tổng thể mốc chuẩn**: **ĐẠT (PASS 4/4 hạng mục cơ sở)** — Sẵn sàng thẩm định 6 khối bàn giao.

---

## 1. Kiểm Chứng 7 Tệp Uncommitted Được Bảo Vệ Của Founder (`VETO-08`)

Đối chiếu SHA-256 thực tế với `rubric-cham-cheo.md` mục 5.1:

| # | Tệp | SHA-256 Thực Đo | Kết quả |
| :-: | :--- | :--- | :---: |
| 1 | `AGENTS.md` | `BCE8C8AAAF89CDA3879DBD4D568ED168248FC7B694701EBF259751E604D2E8AA` | **KHỚP** |
| 2 | `apps/mobile/src/features/map/style/ngheke-day.json` | `F5ABA3E756B885242063BCB56F3477838F3E4C612849ACCD41E9E2F38FC9F592` | **KHỚP** |
| 3 | `apps/mobile/src/features/map/style/ngheke-night.json` | `D009DCB9E924381DD68C675F296BADA9EBD0F28800FA04828286119A577FA5B7` | **KHỚP** |
| 4 | `package.json` | `A4C8A14B0E5A9246B6FA252D59C4B81D18894A1A6C3D06B9DAC8BFA86D16832D` | **KHỚP** |
| 5 | `packages/db/package.json` | `78CCD9D0886F8B0FB1735C20825E03901E1F82746ADEB8B2358230AC2E7B2A65` | **KHỚP** |
| 6 | `packages/db/src/migrate.ts` | `D75A6F40F35B88BA3FCBC1F5E45CA1FD3CD773F09A1085704F96F0D4A6220F09` | **KHỚP** |
| 7 | `tools/tile-spike/index.html` | `55AFD4CE17BE4CFF0942BB64C8D4129BF670494285BAE6C5EE70E3C31A8EFE6E` | **KHỚP** |

**Kết luận**: **7/7 tệp khớp tuyệt đối SHA-256 baseline.**

---

## 2. Kiểm Chứng Hằng Số Nghiệp Vụ (`VETO-03`, `AGENTS.md` #4)

Đối chiếu `packages/shared/src/business-rules.ts` (115 dòng) với `docs/04-prd-dac-ta-san-pham.md` mục 7 (31 dòng bảng hằng số), `docs/09` v1.1 và `docs/11`:

| Nhóm hằng số | Khóa trong `business-rules.ts` | Giá trị đối chiếu | Khớp PRD/Pháp lý? |
| :--- | :--- | :--- | :---: |
| Đọc thử & độ dài truyện | `PREVIEW_RATIO=0.2`, `PREVIEW_MIN_WORDS=80`, `PREVIEW_MAX_WORDS=300`, `PREVIEW_MAX_STORY_FRACTION=0.5`, `STORY_MIN_WORDS=250`, `STORY_MAX_WORDS=2500`, `STORY_TITLE_MAX_CHARS=120`, `READING_SPEED_WPM=200`, `COMPLETE_READ_MIN_DWELL_RATIO=0.4`, `COMPLETE_READ_MIN_DWELL_SECONDS=60` | Khớp PRD mục 2.1, 2.3, P.hệ 5, mục 7 | **ĐẠT** |
| Vùng mờ & GPS | `PUBLIC_LANDMARK_RADIUS_WARD_M=100`, `COMMUNE_M=300`, `FUZZY_OFFSET=80..200`, `FUZZY_RADIUS=200..500 (default 300)`, `FUZZY_SAFETY_MARGIN_M=50`, `GPS_ACCURACY_BUFFER_M=30`, `GPS_MAX_ACCEPTED_ACCURACY_M=100`, `VELOCITY=(5km, 150km/h; >=2h -> 900km/h)`, `SCAN_NEARBY_LIMIT=20`, `DAILY_FREE_POCKET_LIMIT=30` | Khớp PRD mục 1.2, 1.3, mục 7 | **ĐẠT** |
| Đốm Lửa & Nhiệm vụ | `UNLOCK_PRICE_DOM_LUA=20`, `DOM_LUA_BALANCE_CAP=300`, `WELCOME_BONUS_DOM_LUA=40`, nhiệm vụ `+5/+25/+5/+5/+10` (quảng cáo thưởng `+10 x 5` chỉ 1B), `REFERRAL=40 / 10 bạn/tháng / 7 ngày`, `PIONEER=30`, `TIMEZONE_VN="Asia/Ho_Chi_Minh"` | Khớp PRD P.hệ 4, mục 7 | **ĐẠT** |
| Tần suất, An toàn & Quyền riêng tư | `DAILY_STORY_SUBMISSION_LIMIT=3`, `HOURLY_COMMENT_LIMIT=10`, `COMMENT_AUTO_HIDE_REPORT_COUNT=3`, `URGENT_REPORTS_PER_DAY=3`, `DISMISSALS=2`, `KEEPER_BADGE=[1,5,20]`, `DAILY_OTP_PER_PHONE_LIMIT=3`, `MINIMUM_USER_AGE=16`, `DELETED_PHONE_COOLDOWN_DAYS=30`, `LAST_CHECKIN_RETENTION_DAYS=30`, `EDITOR_TELEMETRY_RETENTION_DAYS=180` | Khớp PRD P.hệ 3, 5, 6, mục 7 & `docs/09` mục 4.2 | **ĐẠT** |
| Kiểm duyệt AI | `MODERATION_SLA_HOURS=24`, `FALLBACK=30m`, `SHADOW_EXIT_MIN_REVIEWED=200`, `AGREEMENT=0.9`, `DUPLICATE_COSINE=0.92`, `SAFETY_REJECT<40`, `SEVERE_CODE_REJECT<60`, `SAFETY_APPROVE>=85`, `GROUNDING<30 / >=60`, `SLOP>=85 (paste>=0.9) / <=40`, `EMBEDDING_DIMENSIONS=1024` | Khớp PRD mục 7 & `docs/11` mục 3.2, 3.3, 9.3 | **ĐẠT** |
| Pháp lý & Phase 1B | `COMPLIANCE_LOG_RETENTION_MONTHS=24`, `BREACH_NOTIFICATION_SLA_HOURS=72`, `AUTHORITY_TAKEDOWN_SLA_HOURS=24`, `USER_COMPLAINT_SLA_HOURS=48`, `UNLOCK_PRICE_XU=10/20`, `ROYALTY=0.5/0.6`, `VIP_POOL=0.4`, `NGOC_KE=100đ`, `MIN_PAYOUT=2000`, `HOLD=14d`, `PIT_THRESHOLD=5_000_000đ`, `PIT_RATE=0.1`, `ACCOUNTING_RETENTION=10y` | Khớp PRD mục 3, 7 & `docs/09` v1.1 (NĐ 147, NĐ 356, Luật 109/2025) | **ĐẠT** |

**Kết luận**: **100% khớp (31/31 nhóm hằng số PRD mục 7 + nhóm pháp lý & kiểm duyệt).**

---

## 3. Kiểm Chứng Địa Giới 34 Tỉnh/Thành, Chủ Quyền & Vệ Sinh Phase 1A (`VETO-05`, `VETO-06`)

1. **`packages/shared/src/provinces.ts`**:
   - Tổng số tỉnh/thành trong `VIETNAM_PROVINCES`: **34** đơn vị (34 mã duy nhất, không trùng lặp).
   - Chuỗi `"63 tỉnh"`: **0 kết quả**.
   - Cấp `"quận/huyện"` trong dữ liệu: **0 bản ghi** *(chỉ có chú thích tiêu đề dòng 2 giải thích `từ 01/7/2025, không còn cấp huyện`)*.
   - `SOVEREIGNTY_LABELS`: đủ cả `hoang-sa` (`"Quần đảo Hoàng Sa (Việt Nam)"`, `provinceCode: "48"` TP. Đà Nẵng, `minZoom: 4`, `maxZoom: 16`) và `truong-sa` (`"Quần đảo Trường Sa (Việt Nam)"`, `provinceCode: "56"` Tỉnh Khánh Hòa, `minZoom: 4`, `maxZoom: 16`).
2. **Style bản đồ cơ sở**:
   - `apps/mobile/src/features/map/style/ngheke-day.json` và `ngheke-night.json`: cả 2 tệp đều có lớp `sovereignty-labels`, nhãn `Hoàng Sa` và `Trường Sa`.
3. **Vệ sinh SDK Phase 1A (`AGENTS.md` #6)**:
   - Quét toàn bộ 7 tệp `package.json` workspace (`root`, `packages/shared`, `packages/db`, `apps/api`, `apps/web`, `apps/mobile`, `workers/moderator`): **0 SDK thanh toán/quảng cáo** (không có `revenuecat`, `purchases`, `admob`, `google-mobile-ads`, `stripe`, `vnpay`, `momo`, `react-native-iap`, `expo-in-app-purchases`).

---

## 4. Checklist Thẩm Định Tuân Thủ Chuẩn Hóa Cho 6 Khối (12 Quy Tắc `AGENTS.md` × `VETO-01..VETO-10`)

Mọi tài liệu bàn giao của `01-pmo`, `02-product-ba-bo`, `03-tech-dev`, `04-data-da-ds`, `05-marketing-release`, `06-ai-engineering` sẽ bị quét đối kháng theo 10 cổng loại trực tiếp sau và xuất báo cáo `compliance-<team>.md` theo đúng bảng 6 cột (`rubric-cham-cheo.md` mục 3):

| Cổng VETO | Quy tắc / Luật gốc | Điểm soi bắt buộc khi thẩm định |
| :--- | :--- | :--- |
| **VETO-01** | `AGENTS.md` #1 (Tài liệu trước, code sau) | Mọi thay đổi luật nghiệp vụ, hằng số, công thức ranking/mở khóa, endpoint hoặc hành vi đều phải liệt kê rõ tài liệu gốc (`docs/04`, `06`, `10`, `11`…) cần sửa trước khi code. |
| **VETO-02** | `AGENTS.md` #2 (Không lộ bí mật/PII) | Cấm tuyệt đối lộ `story_locations_private`, `story_bodies` chưa mở khóa, số điện thoại/PII ra API công khai, log, telemetry, analytics, cloud fallback hoặc dịch vụ ngoài 2 service được phép (mở khóa & kiểm duyệt). |
| **VETO-03** | `AGENTS.md` #3, #4 (`wallet_apply` & Hằng số) | Mọi biến động ví đi qua `wallet_apply` + `Idempotency-Key` (cấm `UPDATE wallets` trực tiếp). Toàn bộ con số khớp 100% `packages/shared/src/business-rules.ts` & `docs/04` mục 7 (trần 300, 20 Đốm Lửa, 20% [80–300 từ, ≤50%], 250–2.500 từ, 3 bài/ngày, 30 bỏ túi/ngày, +30m GPS, ≥16 tuổi…). |
| **VETO-04** | `AGENTS.md` #5 · Luật 91/2025/QH15 + NĐ 356/2025 · NĐ 147/2024 · NĐ 53/2022 | Cấm lưu lịch sử vị trí di chuyển (chỉ đúng 1 dòng `user_last_checkins`, tự xóa sau 30 ngày); **Hộ chiếu Vùng Đất chỉ chủ tài khoản xem được** (không công khai); DPIA & CTIA nộp Cục A05 trong 60 ngày; cảnh báo sự cố vị trí **72 giờ kép** (A05 + người dùng); Xóa tài khoản Hai pha (24 tháng đóng băng tuân thủ Điều 27 NĐ 147 + 30 ngày chờ dùng lại SĐT); DB chính đặt tại VPS Việt Nam. |
| **VETO-05** | `AGENTS.md` #6 · Điều 25 NĐ 147/2024 | Phase 1A chạy trên Giấy xác nhận thông báo MXH (Mẫu 21) **bắt buộc 0đ doanh thu**: không cài SDK thanh toán (IAP/RevenueCat) hay quảng cáo (AdMob), không hiện UI/nút khóa/lời hứa Xu Vàng, VIP, Ngọc Kể, quảng cáo thưởng hay tài trợ thu tiền trong app. |
| **VETO-06** | `AGENTS.md` #7, #8 · Luật Đo đạc & Bản đồ | **34 tỉnh/thành, 2 cấp** (tỉnh/thành → phường/xã/đặc khu); 0 `"63 tỉnh"`, 0 `"quận/huyện"`. Bản đồ/tile luôn hiển thị **quần đảo Hoàng Sa** (mã `48` Đà Nẵng) & **quần đảo Trường Sa** (mã `56` Khánh Hòa) ở zoom 4–16 kèm lớp nhãn chủ quyền riêng `sovereignty-labels`. |
| **VETO-07** | `AGENTS.md` #9, #10, #11 | Ảnh tải lên đi qua API re-encode xóa sạch EXIF/GPS (cấm cấp presigned URL cho client upload thẳng lên R2); endpoint mới phải ghi cập nhật `docs/06` mục 5; thay đổi vùng nhạy cảm (ví, mở khóa, vùng mờ, đọc thử, quyền đọc) bắt buộc kèm test tự động (`docs/10` mục 6). |
| **VETO-08** | Bảo vệ tệp Founder · Tài chính · Khóa GPU | 7/7 tệp protected Founder giữ nguyên SHA-256; 0 hành động mua/checkout/tạo chi phí trả tiền thật; 0 tác vụ GPU/Ollama ngoài `@ai-lead`. |
| **VETO-09** | Toàn vẹn AI/ML (`docs/11`, `TD-02`, `TD-39`, `TD-40`) | `golden-v2` (81 mẫu, `c261b64cb665`) & `dev-set.json` (57 mẫu) bất khả xâm phạm, 0 rò rỉ 4-gram; giữ Chế độ Bóng cho tới ≥ 200 bài duyệt tay thật (`TD-24`); cấm model/dataset giấy phép phi thương mại (`NC`/`CC-BY-NC`/research-only) cho production; chỉ kết luận vượt baseline `87,7%` khi đạt đủ 6 ngưỡng `docs/11` mục 9.3. |
| **VETO-10** | Pháp lý Doanh nghiệp/Thuế & Nội dung L4 | Pháp nhân bắt buộc **Công ty TNHH MTV** (mã ngành `6312`/`6311`), cấm tư vấn Hộ kinh doanh xin phép MXH; **0đ lệ phí môn bài** từ 01/01/2026 (NQ 198/2025/QH15 & NĐ 362/2025); thuế TNCN vãng lai **khấu trừ 10% từ ≥ 5.000.000 đ/lần** từ 01/7/2026 (Luật 109/2025/QH15); cấm tuyệt đối nội dung/marketing cổ súy mê tín trục lợi (**L4**). |
