# ĐẶC TẢ NGHIỆP VỤ CHI TIẾT: LUỒNG NGƯỜI DÙNG (BA), BIÊN LỖI, LUỒNG DỮ LIỆU & TUÂN THỦ PHÁP LÝ — DỰ ÁN "NGHE KỂ"

- **Phiên bản**: 2.1 (Vòng 2 hậu kiểm toán QC `audit-02-product-r1.md` — đã đóng 100% `QC-PROD-04`, `QC-PROD-C01..C06`, `QC-PROD-06`, `QC-PROD-07`) — Tổng hợp từ tranh biện 2 vòng (`ba-flows` ↔ `po-vision` ↔ `bo-monetize`), điều phối bởi `product-lead` (Ngày 29/11/2026).
- **Tài liệu gốc đối chiếu (theo thứ tự ưu tiên `docs/00`)**: `docs/02`, `docs/04` (Mục 7 là nguồn chân lý hằng số), `packages/shared/src/business-rules.ts`, `packages/shared/src/provinces.ts`, `docs/06`, `docs/06a-schema-postgresql.sql`, `docs/07`, `docs/09`, `docs/09a`, `docs/11`, `docs/13`, `AGENTS.md` (12 quy tắc bắt buộc).
- **Mục đích**: Cung cấp đặc tả BA đủ chi tiết để `@tech-lead`, `@data-lead`, `@mkt-lead`, `@pmo-lead`, `@ai-lead` và `@qc-lead` triển khai và kiểm thử không còn điểm mù về hành vi, mã lỗi, tính nhất quán sổ cái ví, quyền riêng tư vị trí, địa giới 34 tỉnh/thành và quy định Store/pháp luật Việt Nam 2026.

---

## 1. Ma Trận Tuân Thủ Pháp Lý Việt Nam & Chính Sách Store 2026 `[Kiểm chứng 2026]`

Mọi luồng nghiệp vụ J1–J8 đều ràng buộc trực tiếp vào các văn bản đang có hiệu lực tính đến ngày **29/11/2026**:

| Khung pháp lý / Nền tảng | Quy định cốt lõi đã kiểm chứng sống (29/11/2026) | Nguồn đối chứng | Ràng buộc bắt buộc lên thiết kế BA & Hệ thống |
| :--- | :--- | :--- | :--- |
| **Luật Bảo vệ dữ liệu cá nhân `91/2025/QH15` & `NĐ 356/2025/NĐ-CP`** *(hiệu lực 01/01/2026)* | Dữ liệu vị trí GPS là **dữ liệu cá nhân nhạy cảm** → đồng ý rõ ràng, **không tích sẵn**, rút lại được (`user_consents` + `policy_version`). Bắt buộc nộp **DPIA + CTIA** về **Cục A05 (Bộ Công an)** trong **60 ngày** từ ngày xử lý dữ liệu Beta thật (0đ DIY). Lộ/mất dữ liệu vị trí kích hoạt **thông báo kép trong 72 giờ** (Mẫu 08 gửi A05 + thông báo trực tiếp người bị ảnh hưởng). | `chinhphu.vn`, `vietnam-briefing.com`, `lntpartners.com`, `indochinecounsel.com`, `docs/09` §4 | (1) **0 lưu lịch sử di chuyển**: chỉ 1 dòng `user_last_checkins` ghi đè & xóa sau `30 ngày` (`PurgeJob` bắt buộc lên lịch chạy thật trước M1 — **VETO-04**).<br>(2) `story_unlocks` chỉ lưu cấp phường/xã.<br>(3) Hộ chiếu 34 tỉnh **chỉ chủ tài khoản xem** (`GET /me/passport`); sửa `docs/07:L58`.<br>(4) Dynamic OG `/truyen/[slug]` **không** chứa dấu mộc thực địa cá nhân.<br>(5) Bản đồ Sương Mù H3 (Phase 2) lưu 100% cục bộ + sao lưu thuần OS-native (0 byte lên server). |
| **Nghị định `147/2024/NĐ-CP`** *(Chương III — **Khoản 3 Điều 27** cho MXH trong nước)* & **Điều 26 `NĐ 53/2022/NĐ-CP`** | Pháp nhân bắt buộc: **Công ty TNHH MTV** (`6312`/`6311`, **cấm Hộ kinh doanh**), tên miền `.vn`, DB đặt trên VPS Việt Nam. **Thông báo Mẫu 21 = 0đ doanh thu dưới mọi hình thức** (cấm IAP, quảng cáo, tài trợ trả phí trong MXH trước khi có Giấy phép MXH). Xác thực SĐT di động VN trước khi đăng nội dung lên MXH (`post / comment / report / referral reward` theo `docs/04:L37`); **độ tuổi tối thiểu `16`**. Lưu trữ tối thiểu **24 tháng** định danh, thời gian đăng nhập/xuất, IP, nhật ký xử lý nội dung. Gỡ vi phạm trong **24 giờ** (an ninh quốc gia khẩn **≤3 giờ**), phản hồi khiếu nại **48 giờ**. | `baochinhphu.vn`, `luatvietnam.vn`, `thuvienphapluat.vn`, `docs/09` §1–3 | (1) Tách tuyệt đối **Phase 1A/1A.1 (0đ, 0 SDK tiền/ads — VETO-05)** khỏi **Phase 1B/1.5/2 (sau Giấy phép MXH 22 ngày làm việc từ Cục TTĐT & CĐS – Bộ VHTTDL)**.<br>(2) `DELETE /me` bắt buộc chạy **Xóa Hai Pha (Two-Phase Erasure)**: xóa tức thì giao diện + đóng băng 24 tháng vào `compliance_account_archives` & `compliance_security_logs` + cooldown SIM **30 ngày** + kế thừa án phạt 24 tháng.<br>(3) **KHÔNG khóa OTP** nút xuất ảnh thẻ truyện cục bộ sang Zalo/FB bên ngoài (giữ viral loop; cập nhật làm rõ câu chữ tại `docs/09:L58` & `docs/09a:L104` khớp `docs/04:L37`). |
| **Nghị quyết `202/2025/QH15`** *(hiệu lực 01/07/2025)* & **Luật Đo đạc và bản đồ** | Cả nước gồm **34 đơn vị hành chính cấp tỉnh** (28 tỉnh + 6 TP trực thuộc TW: Hà Nội, TP.HCM, Hải Phòng, Đà Nẵng, Cần Thơ, Huế) và **3.321 phường/xã/đặc khu**; **bỏ hoàn toàn cấp huyện**. Chủ quyền bắt buộc: hiển thị đúng đủ **Quần đảo Hoàng Sa** (TP. Đà Nẵng `48`) và **Quần đảo Trường Sa** (Tỉnh Khánh Hòa `56`) ở zoom 4–16. | `edukatesg.com`, `vietnamnet.vn`, `vss.gov.vn`, `packages/shared/src/provinces.ts` | (1) Tuyệt đối **0** chữ "63 tỉnh/thành", **0** cấp "quận/huyện" trong dữ liệu, UI, tìm kiếm hiển thị, SEO, Hộ chiếu (**VETO-06**).<br>(2) Lớp nhãn `sovereignty-labels` luôn phủ cứng trên mọi bản đồ (kể cả bản đồ đối tác B2B/Tour).<br>(3) Tìm kiếm địa danh dùng **bảng bí danh nội bộ chỉ phục vụ tra cứu** (không hiển thị cấp hành chính cũ như thực thể thật). |
| **Luật Quảng cáo sửa đổi `75/2025/QH15`** *(hiệu lực 01/01/2026, điểm đ khoản 2 Điều 23)* | Nội dung quảng cáo hoặc được tài trợ đăng trên mạng xã hội bắt buộc phải có **dấu hiệu nhận diện rõ ràng là nội dung quảng cáo/tài trợ**, và nền tảng MXH phải cung cấp công cụ gắn nhãn phân biệt. | `chinhphu.vn`, `luatvietnam.vn`, `thuvienphapluat.vn` | Toàn bộ nội dung B2B thu tiền từ Phase 1B+ (*Trạm Nghe Kể* đặt bài riêng, *Branded Cultural Series*) bắt buộc gắn cờ `is_sponsored = true` và hiển thị nhãn công khai **`"Được tài trợ · Hợp tác văn hóa cùng [Đơn vị]"`** (tách biệt với đối tác văn hóa 0đ ở Phase 1A; ngoại lệ `Q5` trong `docs/11` chỉ áp dụng cho `is_sponsored = true`). |
| **Thuế & Doanh nghiệp 2026** (`NQ 198/2025`, `NĐ 362/2025`, `NĐ 20/2026`, `Luật 67/2025`, `Luật 109/2025` & `NĐ 253/2026` Khoản 2 Điều 50) | Bãi bỏ lệ phí môn bài (`0đ` từ 01/01/2026); miễn **0% TNDN 3 năm đầu** cho DNNVV mới (kèm điều kiện loại trừ người đại diện pháp luật — dự phòng **15% TNDN** doanh thu `≤3 tỷ/năm`); khấu trừ **10% thuế TNCN** vãng lai khi chi trả **≥5.000.000 đ/lần** (hiệu lực 01/07/2026); lưu sổ cái tiền thật **10 năm** (Luật Kế toán). | `chinhphu.vn`, `luatvietnam.vn`, `vcci.com.vn`, `docs/09` §7 | Gắn sẵn quy tắc ngưỡng `5.000.000 đ/lần` (`PIT_WITHHOLDING_THRESHOLD_VND`) vào quy trình rút Ngọc Kể theo lô 1 lần/tháng ở Phase 1B và chi trả hoa hồng homestay cá nhân ở Phase 1.5/2; lưu `wallet_ledger_entries` tiền thật đủ 10 năm. |
| **Apple App Store & Google Play 2026** | Apple cập nhật bậc độ tuổi (**4+/9+/13+/16+/18+**) → khai **16+**. **Apple Guideline 5.1.1(v)**: backend bắt buộc gọi **Sign in with Apple `auth/revoke` (HTTP 200)** khi xóa tài khoản + thông báo rõ nghĩa vụ lưu trữ pháp lý 24 tháng + nhắc hủy VIP chủ động + **không tạo đường cụt chặn quyền xóa tức thì**. **Apple 1.2 UGC**: lọc nội dung, Báo cáo, Chặn, SLA 24h, tài khoản demo `reviewer@ngheke.vn`. **Apple 3.1.1**: nội dung số trong app bắt buộc qua **IAP** (chủ động opt-in 15% Small Business). **Google Play**: yêu cầu xóa tài khoản trong app + URL web `/xoa-tai-khoan`, giải trình `ACCESS_FINE_LOCATION`; mở tài khoản **Organization + mã D-U-N-S** để miễn 12 người test kín 14 ngày. | `apple.com`, `google.com`, `appsubmitter.io`, `docs/09a` §6 | Bổ sung **Apple `auth/revoke` kèm bảng `account_cleanup_outbox`** (retry bất đồng bộ không chặn xóa cục bộ) vào `DELETE /me` (P0 trước nộp Apple); khi tác giả còn Ngọc Kể/pending cho phép chọn tự nguyện từ bỏ để xóa ngay; mọi Tour Pass bán trong app iOS bắt buộc đi qua IAP. |

---

## 2. Đặc Tả 8 Luồng Người Dùng Đầu – Cuối (End-to-End User Journeys: J1–J8)

### J1. Khách Vãng Lai: Web Đọc Thử / Link Chia Sẻ / QR 0đ → Ứng Dụng (Không Ép Đăng Nhập)
- **Tác nhân**: Khách vãng lai (chưa đăng nhập).
- **Điểm vào**: Tìm kiếm Google (`/truyen/[slug]`, **`/tinh/[provinceSlug]`**, **`/tinh/[provinceSlug]/[wardSlug]`** — khớp chính xác `apps/web/src/app/`), thẻ chia sẻ Zalo/FB/TikTok, hoặc quét mã QR 0đ tại *Đối tác Văn hóa Sáng lập* (`?utm_source=qr_1a`).
- **Luồng chính**:
  1. Web gọi `GET /stories/:slug/preview` (phản hồi `<300 ms`) → nhận tiêu đề, vùng đất (phường/xã, tỉnh/thành theo 34 tỉnh), danh mục, nhãn nguồn gốc, **20% đoạn mở đầu** (`80–300` từ, `≤50%` truyện, cắt ở cuối câu/dấu phẩy, làm mờ 3 dòng cuối) và bình luận công khai (`zone=public`). **0 byte** `story_bodies` hay `story_locations_private` được gửi xuống.
  2. Thẻ Open Graph `/truyen/[slug]` chỉ hiển thị tiêu đề + tên vùng đất chung (cache CDN chuẩn, **không** gắn dấu mộc thực địa cá nhân của người chia sẻ).
  3. Khách bấm *"Mở trong Nghe Kể"* → Universal Link / App Link mở thẳng Bottom Sheet đúng truyện trên Bản đồ (không bắt đăng nhập để xem bản đồ hay đọc thử).
  4. **Nhánh WebView Zalo/Facebook & Quyền riêng tư Attribution (bắt buộc)**: Khi phát hiện User-Agent trình duyệt trong app Zalo/FB (nơi `ngheke://` hay bị chặn), hiển thị Smart Banner hướng dẫn *"Bấm ⋯ chọn Mở bằng trình duyệt / Mở trên App Store & Google Play"* và truyền `utm_source` bằng cơ chế **first-party / OS chuẩn** (Universal Link, App Link, Play Install Referrer ở Phase 1A.1) — **tuyệt đối 0 SDK attribution bên thứ 3** (AppsFlyer / Adjust / Branch) ở Phase 1A để không kích hoạt Apple ATT và không làm phình hồ sơ CTIA gửi Cục A05.

### J2. Đăng Ký Lần Đầu, Đồng Ý Tách Bạch & Xin Quyền Vị Trí Đúng Lúc (JIT Permission)
- **Tác nhân**: Khách vãng lai thực hiện hành động cần tài khoản (Mở khóa, Bỏ túi, Theo dõi, Lưu truyện, Điểm danh).
- **Luồng chính**:
  1. App mở thẳng **Bản đồ Việt Nam 34 tỉnh + Hoàng Sa/Trường Sa** ở lần mở đầu (**chưa** bật hộp thoại xin GPS hệ điều hành).
  2. Khi cần tài khoản → hiện **1 `SignInSheet` duy nhất** toàn app (nhấc lên `app/_layout.tsx`) với 2 nút ngang hàng **Tiếp tục với Apple** (`POST /auth/apple`, lưu mã hóa `apple_refresh_token_encrypted` vào `auth_identities`) và **Tiếp tục với Google** (`POST /auth/google`).
  3. Trước khi hoàn tất tạo tài khoản lần đầu: hiển thị 2 ô đánh dấu **chưa tích sẵn** cho Điều khoản sử dụng & Chính sách quyền riêng tư → ghi vào `user_consents` (`TERMS`, `PRIVACY`, `policy_version`, `granted=true`) qua `POST /me/consents`.
  4. Server tạo dòng `users`, `wallets` và cộng **Quà chào mừng `+40 Đốm Lửa`** qua `wallet_apply(..., 'DOM_LUA', +40, 'WELCOME_BONUS', ..., 'welcome:<user>')` (đủ mở 2 truyện ngay phiên đầu ở bất kỳ tỉnh nào). User chọn `display_name` (có thể nhập mã mời trong **7 ngày đầu** qua `POST /me/referral/apply`) rồi quay lại đúng màn hình đang làm dở.
  5. **Xin quyền vị trí đúng lúc (JIT)**: Chỉ khi user bấm nút nổi **"Quét quanh đây"** hoặc chạm xem khoảng cách truyện → hiện thẻ giải thích của app (*"Không bao giờ hiển thị công khai và không lưu lịch sử di chuyển"*) → user đồng ý (`user_consents.LOCATION`) → lúc này mới gọi hộp thoại OS `When In Use`. Nếu từ chối, app vẫn xem bản đồ, đọc thử và mở bằng Đốm Lửa bình thường.
  6. **Xin quyền thông báo đẩy**: Chỉ hiển thị **sau khi** user hoàn thành mở khóa truyện đầu tiên (`POST /me/push-tokens` + `user_consents.PUSH`).

### J3. Mở Khóa Thực Địa (GPS Trực Tiếp) & "Đi Ngang Bỏ Túi" (Walk-by Pocket)
- **Tác nhân**: Thành viên đã đăng nhập (không cần xác thực SĐT).

```mermaid
sequenceDiagram
    actor U as Thành viên
    participant App as Mobile App (Expo)
    participant API as NestJS API (VN VPS)
    participant DB as PostgreSQL + PostGIS

    U->>App: Chạm "Quét quanh đây" (hoặc "Mở khóa Thực địa")
    App->>App: Lấy GPS (watchPositionAsync, 1 phiên mutex)
    App->>API: POST /unlocks/scan-nearby {lat, lng, accuracy_m, is_mock}
    API->>API: Kiểm accuracy_m ≤ 100 & is_mock == false
    API->>DB: Đọc 1 dòng user_last_checkins -> Kiểm vận tốc (>5km & >150km/h; ≥2h → ≤900km/h)
    API->>DB: Ghi đè 1 dòng user_last_checkins (0 lịch sử di chuyển)
    API->>DB: ST_DWithin(display_geog, pt, unlock_radius_m + 30) LIMIT 20\n[Tối ưu P1 đề xuất @tech-lead: thêm pre-filter hằng ST_DWithin(..., 1030) kích hoạt GiST]
    alt Tìm thấy 1..20 truyện chưa mở
        API-->>App: Danh sách thẻ tóm tắt (0 tọa độ gốc, 0 toàn văn)
        U->>App: Chạm "Bỏ túi tất cả" (POST /unlocks/pocket-claim + Idempotency-Key)
        API->>DB: Kiểm hạn mức ≤ 30 truyện/ngày -> INSERT story_unlocks (stamp_label cấp phường/xã)
        API-->>App: Đóng dấu Triện Đỏ + Sáng ô tỉnh trên GET /me/passport (riêng tư)
        App->>App: Lưu offline vào expo-sqlite WAL (Túi Ký Ức) + Đủ ĐK nhiệm vụ WALK_BY_SCAN (+10)
    else found_count == 0 (ô H3 cấp 7 trống)
        API-->>App: Empty state "Người Khai Mở" (+30 Đốm Lửa khi bài đầu tiên được duyệt)
    end
```

### J4. Mở Khóa Từ Xa, Đọc Trọn Vẹn, Mồi Giữ Lửa (1A.1) & Bình Luận 2 Tầng Chống Lộ Kết
- **Tác nhân**: Thành viên (đọc/mở khóa/biểu cảm/lưu/chia sẻ) · Thành viên đã xác thực SĐT (bình luận/báo cáo).
- **Luồng chính**:
  1. **Mở khóa từ xa (`POST /unlocks/remote`, bắt buộc `Idempotency-Key`)**:
     - **Phase 1A/1A.1**: Chỉ tồn tại phương thức `DOM_LUA` (`-20`, trần ví `300`). Giao dịch DB duy nhất: `INSERT INTO story_unlocks (...) ON CONFLICT (user_id, story_id) DO NOTHING RETURNING id` → nếu là dòng mới thì gọi `wallet_apply(user, 'DOM_LUA', -20, 'UNLOCK_SPEND', 'STORY', storyId, 'unlock:<user>:<story>')` → tăng `unlock_count` → `COMMIT` → đọc và trả toàn văn từ `story_bodies`. Nếu lỗi `INSUFFICIENT_BALANCE` (`402`), rollback toàn bộ giao dịch và hiện lối tắt tới *Trạm Đốm Lửa*.
     - **Phase 1B (chỉ bật sau Giấy phép MXH & Cổng C)**: Mở thêm `XU_VANG` (`10` tiêu chuẩn / `20` tuyển chọn, sinh `royalty_accruals` 50%/60% giữ 14 ngày), `VIP_PASS` (không giới hạn truyện tiêu chuẩn), và `POST /unlocks/series` (giảm 30% = `35 Xu`/5 kỳ cho non-VIP, chuỗi 1 tác giả, tính pro-rata các kỳ `PUBLISHED` chưa mở).
  2. **Đọc trọn vẹn & Nhiệm vụ**: App gửi `POST /stories/:id/progress` (`{ max_scroll_pct, dwell_seconds }`). Khi đạt `max_scroll_pct ≥ 95%` **VÀ** `dwell_seconds ≥ max(60, 0.4 × word_count / 200 × 60)` → ghi `completed_at`, tăng `complete_read_count`, đủ điều kiện nhận `READ_COMPLETE` (`+5` Đốm Lửa/ngày, `Asia/Ho_Chi_Minh`); ở 1B ghi `vip_read_logs` (tối đa 1 lượt/truyện trọn đời cho Quỹ VIP user-centric).
  3. **Bình luận 2 tầng**:
     - `GET /stories/:id/comments?zone=public`: Ai cũng xem được.
     - `GET /stories/:id/comments?zone=spoiler`: Chỉ trả khi có bản ghi `story_unlocks` hoặc là tác giả; nếu chưa mở khóa trả `403 STORY_LOCKED`.
     - `POST /stories/:id/comments`: Yêu cầu đã xác thực SĐT (`403 PHONE_VERIFICATION_REQUIRED`), tối đa `10` bình luận/giờ (`429 RATE_LIMITED`), `≤1.000` ký tự, chạy `checkCommentHardRules` (`422 CONTENT_RULE_VIOLATION`), không thưởng Đốm Lửa. Đủ `3` báo cáo từ 3 tài khoản đã xác thực khác nhau → tự đổi sang `HIDDEN_AUTO` vào hàng duyệt.
  4. **Chia sẻ Thẻ truyện (0 khóa OTP)**: Mọi Thành viên bấm Chia sẻ → app tự render ảnh `9:16` / `1:1` cục bộ (`<2s`, có thể gắn dấu mộc *"Thực địa chứng kiến"* nếu user tự mở bằng GPS), gửi `POST /stories/:id/share-event` để mở khóa nhiệm vụ `SHARE_CARD` (`+5` Đốm Lửa, 1 lần/ngày).
  5. **Mồi Giữ Lửa (Phase 1A.1 — tuần 3–6 hậu G)**: User có `current_streak ≥ 3` gọi `POST /quests/streak-freeze/purchase` (`Idempotency-Key`) → kiểm tra cooldown `7` ngày & `freeze_count < 1` → trừ `15` Đốm Lửa qua `wallet_apply(..., 'STREAK_FREEZE_BUY', ...)` → cộng `freeze_count = 1`. Khi gọi `GET /quests/daily` hoặc `POST /quests/DAILY_CHECKIN/claim`, server tự tính lazy theo ngày `Asia/Ho_Chi_Minh`: `delta == 2` và `freeze_count >= 1` → trừ `freeze_count` giữ chuỗi trong cùng TX; `delta ≥ 3` → reset `current_streak = 0`.

### J5. Xác Thực SĐT, Đăng Truyện 3 Bước, Vùng Mờ & Kiểm Duyệt 4 Tầng (Chế Độ Bóng)
- **Tác nhân**: Thành viên → Thành viên đã xác thực SĐT (≥16 tuổi) → Tác giả · Admin (2FA TOTP).
- **Luồng chính**:
  1. **Cổng OTP (`POST /me/phone/request-otp`, `POST /me/phone/verify`)**: Chỉ kích hoạt lần đầu bấm Kể Chuyện / Bình luận / Báo cáo / Nhận thưởng mời bạn. Nhập SĐT VN + tích tay *"Tôi đã đủ 16 tuổi"* (`age_confirmed_at`). Giới hạn `3` lần/SĐT/ngày, `5` lần/thiết bị/ngày (`429 DAILY_LIMIT_REACHED`), TTL `300s`, tối đa `5` lần thử sai, chờ `60s` gửi lại. Server kiểm `phone_hash` (HMAC-SHA256 + pepper): nếu đã dùng bởi tài khoản hoạt động → `409 PHONE_ALREADY_USED`; nếu thuộc tài khoản xóa chưa đủ **30 ngày** (`phone_cooldown_until`) → trả **`409 PHONE_ALREADY_USED`** kèm `details: { reason: "COOLDOWN_ACTIVE", cooldown_until }`; nếu trong 24 tháng có án phạt (`posting_suspended_until`, `was_account_suspended`, `dismissed_urgent_reports_count`, và Phase 1B thêm `clawback_remaining_ngoc`) → **kế thừa tự động**. Lưu `phone_encrypted` (AES-256-GCM).
  2. **Soạn thảo 3 bước (Auto-save draft 5s cục bộ)**:
     - *Bước 1 (Vùng đất)*: Tìm địa danh qua `GET /places/search` (JSON tĩnh 34 tỉnh/3.321 đơn vị + alias cũ từ `provinces.ts`, 0đ Google Places) hoặc chấm bản đồ. Chọn `PUBLIC_LANDMARK` (`100 m` phường / `300 m` xã-đặc khu) hoặc `FUZZY_ZONE` (dịch tâm ngẫu nhiên `80–200 m` **một lần duy nhất**, bán kính `200–500 m`, mặc định `300 m`, biên an toàn `≥50 m`).
     - *Bước 2 (Bản chất)*: `REAL_HISTORICAL` (bắt buộc `source_note`), `ORAL_FOLKLORE`, hoặc `INSPIRED_FICTION`.
     - *Bước 3 (Nội dung)*: Tiêu đề `≤120` ký tự, thân bài `250–2.500` từ, 1 trong 3 danh mục (`CULTURE_HISTORY`, `STREET_LIFE`, `LEGEND_MYSTERY`), ảnh bìa tùy chọn tải qua **`POST /media/cover`** (`≤2 MB`, API dùng `sharp` tự xoay đúng chiều EXIF Orientation, xóa 100% EXIF/GPS và nén lại WebP ≤1080px trước khi đẩy R2 — **VETO-07**).
  3. **Kiểm tra Tầng 0, Tầng 1 & Tầng 1b trên API Server (`POST /stories`)**:
     - API kiểm hạn mức `3` truyện/ngày (`429 DAILY_LIMIT_REACHED`), không bị khóa đăng (`403 POSTING_SUSPENDED`), chạy **Tầng 1** `checkTier1HardRules` (SĐT cả viết bằng chữ, CCCD, biển số, số nhà + điều tiếng, đường dẫn ngoài, tên nước ngoài Hoàng Sa/Trường Sa/Biển Đông, mê tín L4 thu tiền, hù dọa ép chia sẻ). Vi phạm → trả `422 CONTENT_RULE_VIOLATION` kèm `details.issues` tô sáng ngay trên màn hình soạn thảo, **chưa tạo bản ghi DB**.
     - Khi qua Tầng 1, **API server chạy ngay Tầng 1b `detectSensitiveTopics`** (`story-write.service.ts:L165`, `moderation-decision.service.ts:L167` — lưu cờ `tier_flags` cho người duyệt, **không** gửi cờ này cho LLM) trước khi ghi tách bảng `stories`, `story_bodies`, `story_locations_private` và mở `moderation_jobs` (`QUEUED`).
  4. **Kiểm duyệt bất đồng bộ (Worker Local + Chế độ Bóng)**:
     - Worker local (`/internal/moderation-worker`, khóa `X-Worker-Secret-Key`, lease `5 phút`, lô `10` bài; **không** nhận SĐT/định danh/tọa độ gốc): tạo vector `bge-m3` (`1024` chiều, `num_ctx=8192, num_batch=8192`) gửi `POST /similarity` kiểm trùng cosine `≥0,92` (`REJECT` Q1), xả VRAM (`keep_alive: 0`) rồi chấm `qwen3.5:4b` theo JSON Schema (`detected_issues` trước, điểm sau). Nếu quá `30 phút` máy local tắt → `FallbackModerationJob` gửi văn bản ẩn danh tới cloud fallback (`OpenRouter ZDR only`, cam kết zero-training).
     - **Chế độ Bóng (mặc định khi ra mắt)**: AI chỉ tự `REJECT` trùng lặp `≥0,92`; **100% bài còn lại** do Founder duyệt tay trên Web Admin 2FA TOTP (bố cục 3 cột hiện cả điểm gốc lẫn vòng tròn vùng mờ, 4 điểm AI, cờ Tầng 1b, 3 bài tương đồng) trong **SLA 24 giờ**. Mỗi quyết định sinh 1 dòng `moderation_training_samples` + `admin_audit_logs`. Nếu là truyện đầu tiên được duyệt trong ô H3 cấp 7 trống → cộng thưởng *Người Khai Mở* `+30` Đốm Lửa (`pioneer_rewards` + `wallet_apply`).

### J6. Xóa Tài Khoản Hai Pha (`DELETE /me`), Apple `auth/revoke` & Nhánh Tài Chính 1B
- **Tác nhân**: Thành viên / Tác giả bấm *Xóa tài khoản* trong App (hoặc gửi yêu cầu qua trang web công khai `/xoa-tai-khoan` đáp ứng Google Play).
- **Luồng chính**:
  1. **Màn hình tiền điều kiện & Xác nhận (Tuân thủ Apple Guideline 5.1.1(v) — KHÔNG tạo đường cụt)**:
     - *Xử lý số dư Ngọc Kể (Phase 1B)*: Nếu tác giả còn `ngoc_ke_balance > 0` hoặc `ngoc_ke_pending > 0`, hiển thị **2 lựa chọn rõ ràng** (không chặn xóa cứng gây vi phạm Apple 5.1.1(v)):
       1. **"Quay lại rút tiền / chờ tất toán xong rồi xóa"** (nếu `≥ 2.000 Ngọc` dẫn thẳng màn hình tạo lệnh rút; nếu đang giữ 14 ngày hiện ngày giải phóng dự kiến).
       2. **"Tự nguyện từ bỏ toàn bộ số dư khả dụng & chờ duyệt để xóa tài khoản ngay"** (bắt buộc tích xác nhận rõ số Ngọc từ bỏ → server tất toán `ngoc_ke_balance` & `ngoc_ke_pending` về `0` qua `wallet_apply(..., 'ACCOUNT_DELETION_FORFEIT', ...)` và giữ sổ cái kế toán 10 năm; nếu client gửi `DELETE /me` mà chưa truyền `forfeit_royalty_confirmed: true` trong khi còn số dư thì API trả `422 VALIDATION_FAILED` kèm `details: { reason: "ROYALTY_CONFIRMATION_REQUIRED", balance, pending }`).
     - *Thuê bao VIP active (Phase 1B)*: Hiển thị cảnh báo nổi bật rằng việc xóa tài khoản **không tự hủy gia hạn** trên Apple App Store / Google Play và cung cấp nút mở thẳng trang quản lý gói đăng ký của hệ điều hành.
     - *Xử lý truyện đã đăng*: Truyện **chưa** có người khác mở trả phí → user chọn gỡ hẳn hoặc giữ ẩn danh. Truyện **đã** có người khác mở bằng Đốm Lửa/Xu Vàng (và không vi phạm pháp luật/đời tư) → **bắt buộc chuyển sang `"Người kể ẩn danh"`** (bảo vệ quyền lợi người mua).
     - *Thông báo pháp lý minh bạch*: Nêu rõ dữ liệu định danh tối thiểu & lịch sử IP được đóng băng **24 tháng** theo Điều 27 NĐ 147/2024 và SĐT chờ **30 ngày** mới dùng lại được. Yêu cầu gõ đúng `username` xác nhận.
  2. **Pha 1 — Xóa tức thì trên ứng dụng (Immediate App Scrub)**: Thu hồi toàn bộ `refresh_tokens`; ghi tác vụ gọi backend **Sign in with Apple `auth/revoke`** (dùng `apple_refresh_token_encrypted`) + xóa ảnh R2 (`avatar_url`/`cover_image_url`) vào bảng **`account_cleanup_outbox`** (chạy ngay lập tức bởi timer nền API, retry exponential backoff 72h + cảnh báo Admin nếu Apple 5xx/timeout → vừa bảo đảm Apple 5.1.1(v), vừa hoàn tất xóa cục bộ tức thì); xóa sạch email, OAuth subject, tên hiển thị, tiểu sử, ảnh đại diện, `user_last_checkins`, `reading_progress`, `story_unlocks`, `bookmarks`, `social_follows`, `push_tokens`; đưa `dom_lua_balance` (và `xu_vang_balance`/`ngoc_ke_*` ở 1B) về `0` qua `wallet_apply`; đặt `users.status = 'DELETED'` (giữ dòng `users` đã xóa trắng để giữ khóa ngoại sổ cái và truyện ẩn danh).
  3. **Pha 2 — Đóng băng tuân thủ 24 tháng (`compliance_account_archives`)**: Chuyển `username`, `email`, `provider_subjects` mã hóa + `phone_hash`, `phone_encrypted` + `phone_cooldown_until = now() + 30 days` + trạng thái kế thừa (`was_account_suspended`, `posting_suspended_until`, `dismissed_urgent_reports_count`, và ở Phase 1B thêm **`clawback_remaining_ngoc`**) với `purge_after = now() + 24 months`. `PurgeJob` hằng đêm xóa cứng toàn bộ bản ghi quá hạn `purge_after` (riêng sổ cái tiền thật Phase 1B lưu đủ **10 năm**).

### J7. Phase 1.5 — Trải Nghiệm Audio Podcast, "Radio Đêm Khuya" & Cache Ngoại Tuyến
- **Tác nhân**: Người nghe (VIP / đã mở khóa) · Tác giả Voice Studio (mức tin cậy `≥1`).
- **Luồng nghe & chống rò nội dung (VETO-02 — Đồng bộ `@tech-lead #64/#70`)**:
  1. Truyện chưa mở khóa: chỉ phát **Teaser Audio 30–45s** từ URL công khai (`stories.media_assets.audio_preview_url`) khớp 20% đọc thử.
  2. Truyện đã mở khóa: App gọi **`GET /stories/:id/audio-url`** (rate-limit `30 req/phút/user`) → `StoryAudioGate` kiểm `story_unlocks` hoặc tác giả (Admin nghe thẩm định bắt buộc đi qua `/admin/moderation/jobs/:id` có 2FA TOTP, không bypass) → đọc object key từ bảng hạn chế **`story_audio_private`** và cấp JSON **Signed Cloudflare R2 URL (`TTL ≤ 15 phút`)** trỏ tới single-file **AAC-LC Mono `.m4a` `48–64 kbps`, `48 kHz`, `-16 LUFS`, `-1.0 dBTP`, `+faststart`**. Chưa mở khóa → trả `403 STORY_LOCKED`.
  3. Trình phát (`expo-audio`) hỗ trợ phát nền khóa màn hình, nút bật/tắt soundscape độc lập (mưa/dế/chuông chùa CC0), Sleep Timer `15/30/45 phút`, tự chuyển tập trong *Hồ Sơ Nhiều Kỳ* hoặc *Lộ Trình Kể Chuyện*.
  4. **Offline Audio Cache & Thu hồi tức thì**: Tệp tải trước lưu trong sandbox app (gắn cờ `excludeFromBackup` trên iOS) kèm bảng `audio_cache` SQLite (giới hạn LRU). Mỗi lần mở app/vào Túi Ký Ức, app đồng bộ `GET /me/pocket/ids` (có kiểm `sessionEpoch` hậu đăng xuất) và **xóa ngay cả văn bản lẫn tệp `.m4a` cục bộ** của mọi truyện đã bị gỡ (`REMOVED`) hoặc tạm ẩn (`HIDDEN_PENDING_REVIEW`).
- **Luồng Author Voice Studio**: Tác giả tải tệp âm thanh `≤10–25 MB` qua **`POST /media/audio`** (cấm client tải thẳng lên R2). Chỉ chạy `ffmpeg` transcode (xóa ID3/GPS + chuẩn hóa `-16 LUFS` AAC-LC 48 kHz) trên **VPS 8 GB (semaphore = 1)** hoặc đẩy bất đồng bộ sang `tts-worker` (tuyệt đối không chạy `ffmpeg` trên VPS 4 GB) → Whisper STT chạy tuần tự trên RTX 2080S trích văn bản qua đủ 4 tầng kiểm duyệt `docs/11` trước khi xuất bản.

### J8. Luồng Đối Tác Địa Phương: Phase 1A (`0đ`) → Phase 1B (Thí Điểm 10 Trạm Văn Bản) → Phase 1.5/2 (Trạm Audio & B2B Quy Mô)
*(Thống nhất 100% phân kỳ với `product-enrichment-va-business-model.md` §4.1 & §4.4 và `01-pmo` `#72`)*
- **Nhánh Phase 1A (`0đ` — Mẫu 21 an toàn tuyệt đối)**:
  - *Bảo tàng / Di tích / CLB Sử học*: Cấp tài khoản chính thức đăng bài `PUBLIC_LANDMARK` qua đủ 4 tầng kiểm duyệt.
  - *Cafe di sản / Homestay boutique*: Ký biên bản hợp tác văn hóa phi thương mại 1 trang (`0đ`), nhận standee PDF `0đ` (hoặc kệ mica A6 từ ngân sách MKT hậu Cổng A) chứa QR trỏ về `/truyen/[slug]?utm_source=qr_1a` của **truyện di sản khu phố lân cận** (không ghim quán, không quảng cáo quán).
- **Nhánh Phase 1B (Thí điểm 10 Trạm Nghe Kể Phố Cổ Văn bản — Hậu Giấy phép MXH & Cổng C) & Mở rộng Audio ở Phase 1.5/2**:
  1. Đối tác ký hợp đồng B2B ngoài app với Công ty TNHH MTV (**Phase 1B**: thí điểm 10 Trạm *Phố Cổ* `490k/th` bản **100% Văn bản**; **Phase 1.5/2**: tự động nâng cấp Audio AI TTS `-16 LUFS` & mở rộng gói *Di Sản* `1.500k/th` VN+EN), nhận standee mica gắn **Static signed `station_id` QR + chip NFC thụ động NTAG215** (`50k–110k đ/cái`).
  2. Khách tại quán quét QR / chạm NFC → app gửi `POST /unlocks/partner-qr` (`{ station_id, sig, lat, lng, accuracy_m, is_mock }`). Server **vừa** xác minh chữ ký tĩnh của trạm, **vừa** xác thực GPS cận kề (`≤ 100 m + 30 m`, `accuracy_m ≤ 100`, `is_mock = false`, qua kiểm tra vận tốc J3) để **chặn tuyệt đối hành vi chụp ảnh QR đăng lên mạng mở miễn phí tại nhà**.
  3. Hợp lệ → ghi `story_unlocks` (`unlock_method = 'PARTNER_QR'`, miễn phí 100% cho khách → tuân thủ Apple 3.1.1). Truyện đặt riêng gắn cờ `is_sponsored = true` và hiển thị nhãn bắt buộc theo Luật Quảng cáo `75/2025/QH15`: **`"Được tài trợ · Hợp tác văn hóa cùng [Đơn vị]"`**.
  4. Chủ quán xem hiệu quả qua `GET /partners/stations/:id/stats` — **chỉ trả số đếm tổng hợp ẩn danh** (lượt quét ngày/tuần, lượt đọc/nghe trọn vẹn, phân bổ khung giờ), **0 PII, 0 danh sách user, 0 tọa độ**.

---

## 3. Ma Trận Biên Lỗi, Chống Lạm Dụng & Khôi Phục Tài Chính (14 Kịch Bản Trọng Yếu)

Mọi mã lỗi và hằng số khớp 100% `docs/06` §6 và `packages/shared/src/business-rules.ts`:

| # | Kịch bản biên / Tấn công | Hành vi hệ thống bắt buộc & Invariant DB | Mã HTTP / Lỗi (`docs/06` §6) | Trải nghiệm & Lời nhắn người dùng |
| :-: | :--- | :--- | :---: | :--- |
| **1** | GPS yếu trong hẻm sâu / hầm (`accuracy_m > 100`) | Từ chối mở khóa GPS; **không** ghi đè `user_last_checkins`; truyện đã tải offline vẫn đọc bình thường. | `422 GPS_ACCURACY_TOO_LOW` | *"Tín hiệu định vị đang yếu. Bạn thử ra chỗ thoáng hơn nhé."* |
| **2** | Ngoài bán kính (`khoảng cách > radius + 30 m`) | Không mở khóa; trả khoảng cách gần đúng tới vòng tròn hiển thị (`display_geog`, không lộ `raw_submitted_geog`). | `409 OUT_OF_RANGE` | *"Bạn còn cách vùng kể chuyện khoảng X m."* + nút chỉ đường. |
| **3** | Đi máy bay HN → TP.HCM (`>5 km`, `Δt ≥ 2h`, `≤900 km/h`) | Ngoại lệ hợp lệ theo `VELOCITY_FLIGHT_MIN_ELAPSED_HOURS = 2`, `VELOCITY_MAX_FLIGHT_KMH = 900` → cho phép mở GPS bình thường. | `200 OK` | Mở khóa thành công + sáng thêm dấu mộc tỉnh trên Hộ chiếu. |
| **4** | Giả lập vị trí (`is_mock = true`) hoặc nhảy tọa độ (`>5 km`, `>150 km/h`, `Δt < 2h`) | Từ chối mở miễn phí; tăng `user_last_checkins.spoof_flag_count`; **vẫn cho phép** mở từ xa bằng Đốm Lửa/Xu. | `409 LOCATION_NOT_TRUSTED` | *"Chưa xác nhận được vị trí của bạn lần này. Bạn vẫn có thể mở truyện bằng Đốm Lửa."* (lịch sự, không buộc tội). |
| **5** | Bỏ túi truyện thứ 31 trong ngày (`Asia/Ho_Chi_Minh`) | Kiểm đếm `story_unlocks` (`GPS_DIRECT`/`WALK_BY_POCKET`) trong ngày VN `≥ 30` (`DAILY_FREE_POCKET_LIMIT`) → chặn. | `429 DAILY_LIMIT_REACHED` | *"Hôm nay bạn đã bỏ túi đủ 30 truyện miễn phí. Hẹn ngày mai khám phá tiếp nhé!"* |
| **6** | Bấm lặp 10 lần đồng thời vào "Dùng 20 Đốm Lửa" / Không đủ số dư | Thiếu header → `400 IDEMPOTENCY_KEY_REQUIRED`. Có header: `UNIQUE(user_id, story_id) ON CONFLICT DO NOTHING` + `wallet_apply` `SELECT ... FOR UPDATE` bảo đảm chỉ trừ 20 đúng 1 lần; ví không đủ → rollback cả `story_unlocks`, số dư không âm (`chk_non_negative_balances`). | `400 IDEMPOTENCY_KEY_REQUIRED` / `402 INSUFFICIENT_BALANCE` | Trả toàn văn mượt mà (nếu đủ) hoặc dẫn 1 chạm tới *Trạm Đốm Lửa*. |
| **7** | Nhận thưởng nhiệm vụ khi ví gần trần `300` Đốm Lửa | `wallet_apply` kẹp `v_new = GREATEST(v_current, 300)`, ghi `delta_amount` đúng phần thực cộng vào `wallet_ledger_entries` (phần vượt trần bị bỏ, không lỗi). | `200 OK` | Hiển thị số dư `300/300` và gợi ý dùng Đốm Lửa mở truyện. |
| **8** | Quên điểm danh đúng 1 ngày (có Mồi Giữ Lửa — Phase 1A.1) vs 2 ngày | Lazy evaluation theo `Asia/Ho_Chi_Minh`: `delta == 2` & `freeze_count >= 1` → tiêu `1` freeze, giữ chuỗi; `delta ≥ 3` → đặt chuỗi về `0`. Mua freeze lặp cùng `Idempotency-Key` chỉ trừ `15` Đốm Lửa 1 lần. | `200 OK` / `409 QUEST_NOT_ELIGIBLE` | Thông báo *"Mồi Giữ Lửa đã bảo vệ chuỗi X ngày của bạn!"* |
| **9** | Tác giả sửa bài đã xuất bản (`PUBLISHED`) | `PATCH /stories/:id` *(hiện chưa cài đặt trong `author-stories.controller.ts` — đã bàn giao P0 cho `@tech-lead`)*: lưu bản sửa vào `story_bodies.pending_revision_json` + tạo `moderation_jobs` mới; **`display_geog` bất biến**; bản cũ vẫn hiển thị tới khi bản sửa được duyệt (giữ nguyên `published_at`). Nếu từ chối bản sửa, bản cũ giữ nguyên. | `202 Accepted` | *"Bản chỉnh sửa đang chờ duyệt (trong 24 giờ); bản hiện tại vẫn hiển thị bình thường."* |
| **10** | Tác giả xóa tài khoản khi bài đã có người mở khóa trả phí hoặc còn Ngọc Kể (1B) | Truyện có người mở trả phí **bắt buộc** giữ dưới tên `"Người kể ẩn danh"` (`users` xóa trắng, `status='DELETED'`). Nếu còn `ngoc_ke_balance/pending > 0` mà chưa gửi cờ `forfeit_royalty_confirmed: true` → trả `422 VALIDATION_FAILED` để hiện 2 lựa chọn (chờ rút hoặc tự nguyện từ bỏ xóa ngay, chuẩn Apple 5.1.1(v)). | `200 OK` / `422 VALIDATION_FAILED` | Hiển thị rõ trước khi xóa tài khoản (xem J6). |
| **11** | Lạm dụng báo cáo khẩn `ABOUT_ME_OR_MY_PLACE` để đánh sập truyện | Báo cáo khẩn đầu tiên làm truyện chuyển `HIDDEN_PENDING_REVIEW` ngay. Quá `3` báo cáo/ngày → `429 DAILY_LIMIT_REACHED`. Tài khoản đã có `≥2` báo cáo khẩn bị `RESOLVED_DISMISSED` → mất quyền tự ẩn trong **24 tháng** (kế thừa qua `compliance_account_archives` kể cả khi xóa nick), báo cáo vẫn vào đầu hàng duyệt Admin. | `429 DAILY_LIMIT_REACHED` / `201 Created` | *"Cảm ơn bạn. Chúng tôi sẽ xem xét trong vòng 24 giờ."* |
| **12** | Truyện đang lưu offline trong Túi Ký Ức bị gỡ (`REMOVED`) hoặc tạm ẩn (`HIDDEN_PENDING_REVIEW`) | Khi app foreground gọi `GET /me/pocket/ids` (có gắn `sessionEpoch` chống rò sau đăng xuất — khớp `@tech-lead #40`), mọi ID không còn trong danh sách bị xóa sạch ngay khỏi `expo-sqlite` và tệp `.m4a` cục bộ; kỳ tương ứng trong *Hồ Sơ Nhiều Kỳ* cũng bị ẩn không lộ tiêu đề. | `200 OK` (sync) / `404 NOT_FOUND` | Truyện biến mất êm ái khỏi Túi Ký Ức mà không gây crash. |
| **13** | Hoàn tiền trên Apple/Google Store (Phase 1B) & Xóa tài khoản khi đang nợ `CLAWBACK_OWED` | Người mua: `wallet_apply` trừ tối đa về `0`, thu hồi lượt `XU_VANG` tương ứng, gắn cờ tài khoản. Tác giả: `<14 ngày` (`PENDING`) → `REVERSED` (`-ngoc_ke_pending`); `>14 ngày` → trừ `ngoc_ke_balance` hoặc ghi `CLAWBACK_OWED` (`clawback_remaining_ngoc`) khấu trừ kỳ sau. Nếu tác giả xóa nick → **kế thừa `clawback_remaining_ngoc` 24 tháng** trong `compliance_account_archives` theo `phone_hash` (tài khoản dùng lại SĐT trong cooldown 30 ngày nhận `409 PHONE_ALREADY_USED`). | Webhook `200 OK` (idempotent theo `store_transaction_id`) | Thông báo minh bạch trong sao kê tác giả; chặn gian lận vòng lặp hoàn tiền. |
| **14** | Người dùng tìm địa danh theo tên tỉnh cũ trước sáp nhập (`01/07/2025`) | `GET /places/search` tra từ điển alias tĩnh 34 tỉnh / 3.321 phường-xã-đặc khu (~400 KB gzip, `<5 ms`, 0đ API ngoài): `"Hội An, Quảng Nam"` → *"Phường Hội An, TP. Đà Nẵng (trước sáp nhập: Quảng Nam)"* (`province_code='48'`); `"Đà Lạt, Lâm Đồng"`, `"Vũng Tàu"` → `province_code='79'` (TP.HCM). Ghi sự kiện `legacy_place_search_resolved` (0 tọa độ). | `200 OK` | Không còn kết quả rỗng, đồng thời giáo dục nhẹ tên hành chính 34 tỉnh chuẩn. |

---

## 4. Kiến Trúc Luồng Dữ Liệu Quyền Riêng Tư (Privacy-by-Schema) & Yêu Cầu Liên Khối

```mermaid
flowchart LR
    subgraph Client["Mobile Expo / Web Next.js"]
        UI["Bản đồ 34 tỉnh + Hoàng Sa/Trường Sa\nĐọc thử 20% / Offline expo-sqlite WAL"]
        LOC["GPS When-In-Use\n(0 lưu lịch sử)"]
        FOG["Phase 2: Fog of War H3\n(100% cục bộ + OS Backup)"]
    end

    subgraph API["NestJS API (VPS Việt Nam)"]
        PUB["Public / Read API\n(stories, map_province_clusters)"]
        UNL["Unlock Service & StoryAudioGate\n(được phép đọc story_bodies & story_audio_private)"]
        MOD["Moderation Service (Tầng 1 + 1b trên API)\n(được phép đọc story_locations_private)"]
        MED["Media Proxy API\n(sharp WebP EXIF-strip / Ph1.5 Audio)"]
        WAL["wallet_apply()\n(Cửa duy nhất + Idempotency)"]
    end

    subgraph VNDB["PostgreSQL + PostGIS + pgvector (VPS VN)"]
        T_PUB["stories (display_geog mờ)\nprovinces (34 tỉnh)\nanalytics_events (0 GPS)"]
        T_SEC["story_bodies · story_locations_private\nPh1.5: story_audio_private"]
        T_CHK["user_last_checkins\n(1 dòng/user, TTL 30d)"]
        T_WAL["wallets + wallet_ledger_entries\n(append-only; 1B giữ 10 năm)"]
        T_CMP["compliance_account_archives\ncompliance_security_logs (24 tháng)\naccount_cleanup_outbox (P0 Apple)"]
    end

    subgraph Ext["Hạ tầng phụ trợ (Khai báo CTIA A05)"]
        R2["Cloudflare R2\n(Ảnh sạch EXIF + Ph1.5 Audio Private Signed TTL≤15p)"]
        BKP["S3 Nội địa VN khác NCC\n(Backup DB mã hóa, 0 chuyển xuyên biên giới)"]
        GPU["RTX 2080S Local (Tuần tự)\nModeration qwen3.5:4b / Ph1.5 VieNeu-TTS"]
    end

    UI --> PUB --> T_PUB
    LOC --> UNL --> T_CHK
    UNL --> WAL --> T_WAL
    UNL --> T_SEC
    MED -->|"Chỉ ảnh/audio đã xóa metadata"| R2
    MOD --> T_SEC
    MOD -->|"Văn bản ẩn danh, 0 PII/GPS"| GPU
    VNDB -->|"pg_dump mã hóa hằng đêm"| BKP
```

### Bảng Yêu Cầu Bàn Giao Liên Khối (Cross-Team Handoffs — Cập Nhật Tài Liệu Trước Code `VETO-01`)

| Khối nhận | Yêu cầu cụ thể từ Product/BO/BA | Độ ưu tiên / Giai đoạn | Kiểm chứng bàn giao |
| :--- | :--- | :---: | :--- |
| **`@tech-lead`** | 1. **P0 Tuân thủ & Vận hành trước M1/M2**: (a) Lên lịch chạy thật `PurgeJob`, `OpsAlertJob`, `FallbackModerationJob` (`#39`); (b) Gắn **Apple `auth/revoke` + xóa ảnh R2 qua bảng `account_cleanup_outbox`** + `auth_identities.apple_refresh_token_encrypted` (`#64`, Apple 5.1.1(v)); (c) Cài đặt **`PATCH /stories/:id`** (`pending_revision_json`) & **`DELETE /stories/:id`** (`CRIT-08` trong `#64`, còn thiếu ở `author-stories.controller.ts`); (d) Vá `QC-BASE-01` timeout `beforeAll 30s→60s` ở `stories-moderation.test.ts:L125` và bổ sung luật chặn SDK IAP/AdMob vào `tools/check-dependency-rules.mjs`.<br>2. **P0 UX & Bản đồ 1A**: Sửa `docs/07:L58` khóa Hộ chiếu riêng tư; tách Dynamic OG `/truyen/[slug]` 0 dấu mộc cá nhân; thêm banner fallback WebView Zalo/FB (0 SDK attribution thứ 3); bổ sung `GET /places/search` (JSON tĩnh 34 tỉnh/3.321 đơn vị + alias); gắn nút nổi `"Quét quanh đây"` gọi đúng `POST /unlocks/scan-nearby` (`docs/06` §5.2) + tối ưu pre-filter `ST_DWithin(..., 1030)` trên `scan.service.ts`; vá `pocket-sync` kiểm `sessionEpoch`.<br>3. **Phase 1A.1**: `POST /quests/streak-freeze/purchase`, `media_assets.series`.<br>4. **Phase 1B**: `POST /unlocks/series`, bảng `partner_stations`, cờ `stories.is_sponsored`, `POST /unlocks/partner-qr` (static signed + GPS `≤100m+30m`), `GET /partners/stations/:id/stats` (0 PII), cột `clawback_remaining_ngoc` trên `compliance_account_archives`, 2 nhánh xác nhận từ bỏ Ngọc Kể trong `DELETE /me`.<br>5. **Phase 1.5/2**: Bảng hạn chế `story_audio_private` (+ `check:restricted`), **`GET /stories/:id/audio-url`** (Presigned R2 TTL `≤15p`, rate-limit 30/p), `/internal/tts-worker/*` (per-job Presigned PUT TTL 10p), `POST /media/audio` (chạy trên **VPS 8 GB** semaphore=1 hoặc `tts-worker`, cấm chạy `ffmpeg` trên VPS 4 GB), mở rộng `docs/06a:L721` `royalty_accruals.source_type` thêm `'TOUR_PASS'`. | **1–2: P0 trước M1/M2**<br>**3: 1A.1**<br>**4: 1B**<br>**5: 1.5/2** | Cập nhật `docs/06` & `docs/06a` trước code; xanh `pnpm lint`, `pnpm test`, `pnpm check:restricted`, `pnpm check:deps`. |
| **`@data-lead`** | 1. Siết `sanitizeAnalyticsProps`: **0 tọa độ**, **0 H3 cấp 9 gắn user**, chỉ giữ `province_code` (34 mã) và 4 `distance_bucket`; loại `app_reviewer` khỏi mọi báo cáo.<br>2. Bổ sung vào `docs/13` §6 trước code: `legacy_place_search_resolved` (1A), `streak_freeze_used` & `series_next_tapped` (1A.1), `audio_play_started` / `audio_milestone_reached` / `audio_completed` (1.5).<br>3. Theo dõi sát cổng **TD-24** (`≥200` bài duyệt tay thật, `≥90%` trùng nhãn, `0` lọt P/L/S/M) trước khi đề xuất rời Chế độ Bóng. | **1A → 1.5** | 0 trường vị trí chi tiết trong `analytics_events`; SQL dashboard khớp `business-rules.ts`. |
| **`@mkt-lead`** | 1. **0đ lời hứa tiền/Xu/VIP/Ngọc Kể** và **0 nội dung L4** trong toàn bộ chiến dịch 1A.<br>2. Dùng 100% **34 tỉnh/thành** + Hoàng Sa (`48`) & Trường Sa (`56`), trang **`/tinh/[provinceSlug]`** (và `/tinh/[provinceSlug]/[wardSlug]`) chuẩn SEO có bí danh sáp nhập.<br>3. Chiến dịch QR 1A 0đ tách rõ 2 nhóm (bảo tàng `PUBLIC_LANDMARK` vs cafe/homestay ký biên bản 0đ trỏ truyện khu phố); không khóa OTP nút Chia sẻ thẻ truyện; 0 SDK attribution bên thứ 3.<br>4. Khai báo đơn vị biểu mẫu waitlist/gửi chuyện vào Chính sách quyền riêng tư & CTIA (`TD-26`); khóa cứng **0đ Paid Ads** suốt Phase 1A (chỉ thử ở 1B khi D7 `≥20%`). | **Giai đoạn 0 & 1A** | Qua rà soát tuân thủ `VETO-05/06/10` của `@qc-lead`. |
| **`@pmo-lead`** | 1. **Cổng M1 (Beta kín)**: Công ty TNHH MTV `6312/6311` (kiểm điều kiện miễn 0% TNDN 3 năm NĐ 20/2026), tên miền `.vn`, VPS VN + Backup S3 VN khác NCC, mã D-U-N-S, OTP hội tụ 1-cửa **eSMS (ViHAT)** (`85% SMS Verify 750đ + 15% eVoice 280đ = 680đ/OTP`, `0đ` duy trì) + Zalo OA Cơ bản (`0đ`) tới đúng ngưỡng hòa vốn **`8.929 OTP/năm` (`~744 OTP/tháng`)** mới bật Zalo OA Growth (`2,5tr/năm`) + ZBS (`400đ`), nộp Mẫu 20 + Hồ sơ Giấy phép MXH, bấm đồng hồ 60 ngày nộp DPIA/CTIA A05 (khớp `TD-26`, `TD-32`).<br>2. **Cổng M2 (Ra mắt 1A)**: Gắn mã biểu tượng Mẫu 21, Apple 16+, Play URL `/xoa-tai-khoan`, 0đ doanh thu.<br>3. **Cổng M3 (Mở 1B)**: Cầm tay Giấy phép MXH + đạt Cổng C + **chủ động opt-in Apple/Google 15%** + cập nhật CTIA (RevenueCat/AdMob) + kích hoạt hóa đơn GTGT B2B (thí điểm 10 Trạm Văn bản) & khấu trừ TNCN 10% `≥5tr/lần` (Khoản 2 Điều 50 NĐ 253/2026). | **Đường găng 11–13 tuần hậu `TD-38` → M3** | Đồng bộ 100% bảng TCO `26.030 đ/USD` & ngân sách MKT tách riêng. |
| **`@ai-lead`** | 1. Chốt pipeline **Audio Podcast Phase 1.5**: **`VieNeu-TTS-v3-Turbo` (Apache-2.0, 48 kHz)** — loại `Qwen3-TTS` trên Turing SM 7.5 do lỗi `fp16 NaN` (`#56`); chuẩn đầu ra single-file **AAC-LC Mono `.m4a` `48–64 kbps`, `48 kHz`, `-16 LUFS`, `-1.0 dBTP`, `+faststart`**, nhịp kể đêm khuya **`145–165 wpm`** (`articulation_wpm ≤ 225 wpm`), 100% dataset thương mại sạch (**Apache-2.0 / MIT / CC-BY-4.0 — VETO-09**).<br>2. Giữ kỷ luật **chạy tuần tự 1 GPU job** trên RTX 2080 Super Max-Q 8 GB Turing (`fp16` only, NO `bf16`) giữa Moderation, Batch TTS và Whisper STT (điều kiện tiên quyết mở Author Voice Studio). | **Phase 1.5** | Đạt chuẩn thương mại, 0 rò rỉ `golden-v2` (`c261b64cb665`), có file `.wav` mẫu cho Founder nghe duyệt. |
