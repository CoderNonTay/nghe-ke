# THIẾT KẾ CƠ SỞ DỮ LIỆU (POSTGIS + SỔ CÁI) & ĐẶC TẢ API — DỰ ÁN "NGHE KỂ"

- **Phiên bản**: 1.2 (28/12/2026) — bổ sung hợp đồng API âm thanh truyền phát từ máy chủ (`§5.9`) trên nền bản 1.1 (16/11/2026)
- **Hệ quản trị CSDL**: PostgreSQL 16 trở lên
- **Extensions bắt buộc**:
  - `postgis`: khoảng cách trên mặt cầu, vùng bán kính mở khóa.
  - `vector` (pgvector): vector 1024 chiều của model `bge-m3` để phát hiện truyện trùng lặp.
  - `citext`: tên người dùng và email không phân biệt hoa thường.
- **Schema đầy đủ**: [`06a-schema-postgresql.sql`](./06a-schema-postgresql.sql) — 37 bảng: Phần A gồm 32 bảng cho Phase 1A (trong đó 2 bảng lưu trữ tuân thủ ở mục A11) và Phần B gồm 5 bảng cho Phase 1B. Tệp này **đã được chạy thử nguyên văn** trên PostgreSQL 18 + PostGIS 3.6 + pgvector với 34 phép kiểm tra (hàm ví, chống trừ điểm hai lần, truy vấn quét bán kính, hàng đợi kiểm duyệt). Dùng Phần A làm migration đầu tiên. Các truy vấn nghiệp vụ trong tài liệu `15` được chạy thử thêm 46 phép kiểm trên chính schema này.

> [!NOTE]
> **Thay đổi so với bản 1.0**: tách toàn văn truyện ra bảng `story_bodies`; bảng vị trí chỉ giữ một dòng mỗi người dùng; thêm các bảng còn thiếu (xác thực, đồng ý, báo cáo, chặn, nhiệm vụ, đo lường…); thống nhất ngưỡng vận tốc theo PRD; khóa chính dùng `gen_random_uuid()` có sẵn (bản 1.0 ghi nhầm rằng `pgcrypto`/`uuid-ossp` sinh được UUIDv7); gom cụm theo tỉnh dùng materialized view; bổ sung API xác thực SĐT, báo cáo, chặn, quản trị và bảng mã lỗi.

---

## 1. Ba Nguyên Tắc Thiết Kế

1. **Tách vật lý dữ liệu nhạy cảm khỏi bảng công khai (Privacy-by-Schema)**:
   - Bảng `stories` chỉ chứa tọa độ **đã làm mờ** (`display_geog`) và đoạn đọc thử.
   - Tọa độ gốc nằm ở `story_locations_private`; toàn văn nằm ở `story_bodies`.
   - Nhờ vậy, dù ai đó lỡ viết `SELECT * FROM stories` rồi trả thẳng ra API, **tọa độ nhà riêng và phần truyện trả phí vẫn không lộ**. Hai bảng kia chỉ được đọc ở đúng hai nơi: service mở khóa và service kiểm duyệt.
2. **Sổ cái chỉ-ghi-thêm, một cửa duy nhất**:
   - Mọi biến động Đốm Lửa, Xu Vàng, Ngọc Kể đi qua hàm `wallet_apply(...)`: khóa dòng ví, kiểm tra khóa chống trùng, chặn số dư âm, áp trần Đốm Lửa, ghi một dòng vào `wallet_ledger_entries`.
   - Trigger chặn `UPDATE` và `DELETE` trên sổ cái. Không có đoạn code nào được `UPDATE wallets` trực tiếp.
3. **Thu ít, giữ ngắn**:
   - `user_last_checkins` có **đúng một dòng cho mỗi người dùng** và bị ghi đè ở mỗi lần quét. Không tồn tại bảng lịch sử di chuyển.
   - Bản ghi mở khóa thực địa chỉ lưu tên phường/xã, không lưu tọa độ người dùng.
   - Xóa tài khoản là **xóa trắng dữ liệu cá nhân trên dòng `users`** và đặt `status = 'DELETED'`, không xóa dòng, để sổ cái và truyện ẩn danh giữ được liên kết. Số điện thoại và án phạt còn hiệu lực được chép sang `compliance_account_archives` và giữ 24 tháng (tài liệu `09` mục 4.4; câu lệnh đầy đủ ở `15` `S6-03`).

---

## 2. Sơ Đồ Thực Thể Liên Kết (Rút Gọn)

```mermaid
erDiagram
    USERS ||--|| WALLETS : "so huu"
    USERS ||--o{ AUTH_IDENTITIES : "dang nhap"
    USERS ||--o{ STORIES : "sang tac"
    USERS ||--o{ STORY_UNLOCKS : "mo khoa"
    USERS ||--o| USER_LAST_CHECKINS : "lan quet gan nhat"
    USERS ||--o{ SOCIAL_FOLLOWS : "theo doi"
    USERS ||--o{ COMMENTS : "binh luan"
    USERS ||--o{ REPORTS : "bao cao"
    PROVINCES ||--o{ STORIES : "thuoc tinh"
    STORIES ||--|| STORY_BODIES : "toan van"
    STORIES ||--|| STORY_LOCATIONS_PRIVATE : "toa do goc"
    STORIES ||--o| STORY_EMBEDDINGS : "vector"
    STORIES ||--o{ STORY_UNLOCKS : "duoc mo khoa"
    STORIES ||--o{ COMMENTS : "co binh luan"
    STORIES ||--o{ MODERATION_JOBS : "kiem duyet"
    MODERATION_JOBS ||--o{ MODERATION_TRAINING_SAMPLES : "du lieu vang"
    WALLETS ||--o{ WALLET_LEDGER_ENTRIES : "so cai"

    USERS {
        uuid id PK
        citext username UK
        varchar role
        varchar status
        smallint trust_level
        varchar phone_hash UK
        timestamptz phone_verified_at
        timestamptz age_confirmed_at
    }

    STORIES {
        uuid id PK
        uuid author_id FK
        varchar slug UK
        varchar category
        varchar origin_declaration
        varchar location_type
        geography display_geog
        int unlock_radius_m
        varchar h3_res7
        varchar province_code FK
        text hook_preview_content
        varchar status
        jsonb media_assets
    }

    STORY_BODIES {
        uuid story_id PK
        text full_body_content
    }

    STORY_LOCATIONS_PRIVATE {
        uuid story_id PK
        geography raw_submitted_geog
        jsonb editor_telemetry
    }

    STORY_UNLOCKS {
        uuid id PK
        uuid user_id FK
        uuid story_id FK
        varchar unlock_method
        int amount_paid
        varchar stamp_label
    }

    WALLETS {
        uuid user_id PK
        int dom_lua_balance
        int xu_vang_balance
        int ngoc_ke_balance
        int ngoc_ke_pending
    }

    WALLET_LEDGER_ENTRIES {
        uuid id PK
        uuid user_id FK
        varchar currency_type
        int delta_amount
        int balance_after
        varchar idempotency_key UK
    }

    MODERATION_JOBS {
        uuid id PK
        uuid story_id FK
        varchar job_status
        timestamptz lease_until
        jsonb ai_scores_json
        varchar system_decision
        varchar human_final_verdict
    }
```

---

## 3. Các Nhóm Bảng

| Nhóm | Bảng | Ghi chú |
| :--- | :--- | :--- |
| Tài khoản | `users`, `auth_identities`, `refresh_tokens`, `user_consents`, `push_tokens` | SĐT lưu băm + mã hóa; mỗi lần đồng ý ghi một dòng kèm phiên bản chính sách |
| Địa giới | `provinces` | 34 tỉnh/thành kèm tọa độ tâm đất liền cố định (`center_lat`, `center_lng`), nạp sẵn trong schema |
| Truyện | `stories`, `story_bodies`, `story_locations_private`, `story_embeddings` | Tách theo nguyên tắc 1; `stories` lưu thêm `ward_code` để định danh trang phường/xã không trùng tên; `story_bodies.pending_revision_json` giữ bản sửa chờ duyệt trong khi bản đã duyệt vẫn hiển thị |
| Mở khóa & đọc | `story_unlocks`, `user_last_checkins`, `reading_progress`, `bookmarks` | `UNIQUE (user_id, story_id)` trên `story_unlocks` |
| Mạng xã hội | `social_follows`, `story_reactions`, `comments`, `user_blocks`, `reports` | |
| Kiểm duyệt | `moderation_jobs`, `moderation_training_samples`, `admin_audit_logs` | Hàng đợi nằm ngay trong `moderation_jobs` |
| Ví | `wallets`, `wallet_ledger_entries`, hàm `wallet_apply` | Nguyên tắc 2 |
| Nhiệm vụ | `quest_definitions`, `user_quest_claims`, `user_streaks`, `referrals`, `pioneer_rewards` | Ngày nhiệm vụ theo giờ Việt Nam |
| Đo lường | `analytics_events` | Không ghi tọa độ |
| Bản đồ | `map_province_clusters` (materialized view) | Gom cụm zoom xa theo tọa độ tâm cố định của `provinces` (tránh kéo bong bóng tỉnh ven biển ra ngoài khơi) |
| Lưu trữ tuân thủ | `compliance_account_archives`, `compliance_security_logs` | Giữ 24 tháng theo Điều 27 NĐ 147/2024 cho **mọi** tài khoản xóa (kèm `username`, `email`, `provider_subject` mã hóa, cooldown SĐT 30 ngày, kế thừa án phạt/báo cáo khẩn bị bác); ứng dụng chỉ ghi/xóa quá hạn và chỉ đọc các cột chống lạm dụng SĐT |
| *Phase 1B* | `iap_transactions`, `vip_subscriptions`, `vip_read_logs`, `royalty_accruals`, `creator_payouts` | Chỉ tạo khi mở 1B |

### 3.1. Truyện & không gian địa lý
- `category`: `CULTURE_HISTORY`, `STREET_LIFE`, `LEGEND_MYSTERY`.
- `origin_declaration`: `REAL_HISTORICAL`, `ORAL_FOLKLORE`, `INSPIRED_FICTION`.
- `location_type`: `PUBLIC_LANDMARK`, `FUZZY_ZONE`.
- `display_geog`: `GEOGRAPHY(Point, 4326)` có chỉ mục GIST. Với vùng mờ, đây là tâm đã lệch; độ lệch tính **một lần** lúc gửi bài và không đổi khi sửa nội dung.
- `status`: `DRAFT`, `PENDING_MODERATION`, `NEEDS_REVISION`, `PUBLISHED`, `REJECTED`, `HIDDEN_PENDING_REVIEW`, `REMOVED`.
- `media_assets` (JSONB, chờ Phase 1.5):
  ```json
  {
    "tts_audio_url": null,
    "author_podcast_url": null,
    "audio_duration_sec": null
  }
  ```
- `story_embeddings.embedding`: `vector(1024)` với chỉ mục HNSW theo khoảng cách cosine.

### 3.2. Mở khóa & chống giả mạo vị trí
- `unlock_method`: `GPS_DIRECT`, `WALK_BY_POCKET`, `DOM_LUA`, `XU_VANG`, `VIP_PASS`, `PARTNER_QR`, `SYSTEM_GRANT`.
- Kiểm tra vận tốc dùng `user_last_checkins` (ngưỡng theo PRD mục 1.3):
  $$\text{Vận tốc (km/h)} = \frac{\text{ST\_Distance}(\text{vị trí mới}, \text{vị trí trước}) / 1000}{\Delta t \text{ (giờ)}}$$
  Từ chối mở khóa miễn phí khi khoảng cách `> 5 km` **và** vận tốc `> 150 km/h`; nếu `Δt ≥ 2 giờ` thì ngưỡng vận tốc là `900 km/h`. Mỗi lần từ chối tăng `spoof_flag_count`.
- Vị trí có `accuracy_m > 100` hoặc cờ vị trí giả lập thì không dùng để mở khóa miễn phí.

### 3.3. Mạng xã hội
- `comments.is_spoiler_zone`: `true` thì API chỉ trả cho người đã có dòng trong `story_unlocks` hoặc tác giả; `false` thì công khai.
- `comments.status`: `VISIBLE`, `HIDDEN_AUTO` (đủ 3 báo cáo), `HIDDEN_MOD`, `DELETED`.
- `reports.reason_code = 'ABOUT_ME_OR_MY_PLACE'` trên một truyện chuyển truyện sang `HIDDEN_PENDING_REVIEW` ngay.
- Truy vấn bảng tin, bản đồ, bình luận luôn loại nội dung của người mà người xem đã chặn.

### 3.4. Ví
- Ràng buộc `chk_non_negative_balances` trên `wallets` là lớp chặn cuối; lớp chính là `wallet_apply`.
- `idempotency_key` theo khuôn `<nghiệp vụ>:<người dùng>:<đối tượng>[:<ngày>]`, ví dụ `unlock:<user>:<story>`, `quest:<user>:DAILY_CHECKIN:2026-11-16`.
- **Trình tự mở khóa từ xa** trong một giao dịch: chèn `story_unlocks` với `ON CONFLICT DO NOTHING` → nếu chèn được thì gọi `wallet_apply` với số âm → cập nhật bộ đếm → commit → mới trả toàn văn. Lỗi `INSUFFICIENT_BALANCE` làm rollback cả dòng mở khóa.

### 3.5. Phase 1B
- `vip_read_logs`: khóa chính `(user_id, story_id)` — mỗi hội viên tối đa một phiếu đọc cho một truyện, trọn đời; chỉ ghi khi đạt chuẩn đọc trọn vẹn.
- `royalty_accruals`: mỗi khoản nhuận bút một dòng kèm `available_at` (phát sinh + 14 ngày); tác vụ định kỳ chuyển `PENDING` → `AVAILABLE` và dời số từ `ngoc_ke_pending` sang `ngoc_ke_balance` qua `wallet_apply`. Khi có hoàn tiền Store sau 14 ngày khiến số dư không đủ đảo, ghi phần nợ sang trạng thái `CLAWBACK_OWED` (`clawback_remaining_ngoc`) để khấu trừ vào lần phát sinh/chi trả kế tiếp.
- Chia Quỹ VIP theo từng hội viên: tác vụ đầu tháng duyệt từng hội viên, lấy doanh thu ròng của gói trong `iap_transactions`, chia theo `vip_read_logs` của chính hội viên đó.

---

## 4. Truy Vấn PostGIS Mẫu

### 4.1. Tìm truyện để "Đi Ngang Bỏ Túi" quanh vị trí hiện tại
```sql
SELECT
    s.id,
    s.title,
    s.category,
    s.ward_display_name,
    s.unlock_radius_m,
    ROUND(ST_Distance(
        s.display_geog,
        ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography   -- $1 = kinh độ, $2 = vĩ độ
    )::numeric, 1) AS distance_meters
FROM stories s
LEFT JOIN story_unlocks su
    ON su.story_id = s.id AND su.user_id = $3
WHERE s.status = 'PUBLISHED'
  AND su.id IS NULL                       -- chỉ lấy truyện chưa mở khóa
  AND ST_DWithin(
        s.display_geog,
        ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography,
        s.unlock_radius_m + 30            -- bù 30 m sai số GPS
      )
ORDER BY distance_meters ASC
LIMIT 20;
```

### 4.2. Gom cụm theo tỉnh (zoom 5–8)
Đọc thẳng từ materialized view, không tính hình học mỗi lần kéo bản đồ:
```sql
SELECT province_code, story_count, center_lat, center_lng
FROM map_province_clusters;
```
Làm mới bằng `REFRESH MATERIALIZED VIEW CONCURRENTLY map_province_clusters;` sau mỗi lần xuất bản hoặc gỡ truyện (gộp tối đa mỗi phút một lần).

### 4.3. Gom cụm theo ô lưới (zoom 9–13)
```sql
SELECT h3_res7,
       count(*)                                AS story_count,
       avg(ST_Y(display_geog::geometry))       AS center_lat,
       avg(ST_X(display_geog::geometry))       AS center_lng
FROM stories
WHERE status = 'PUBLISHED'
  AND display_geog && ST_MakeEnvelope($1, $2, $3, $4, 4326)::geography   -- khung nhìn
GROUP BY h3_res7;
```

### 4.4. Tìm truyện trùng lặp
```sql
SELECT e.story_id, 1 - (e.embedding <=> $1) AS similarity
FROM story_embeddings e
JOIN stories s ON s.id = e.story_id
WHERE s.author_id <> $2 AND s.status IN ('PUBLISHED', 'PENDING_MODERATION')
ORDER BY e.embedding <=> $1
LIMIT 3;
```

---

## 5. Các Nhóm API (`/api/v1`)

Mọi thao tác ghi có thể bị bấm lặp nhận header `Idempotency-Key`. Phân trang dùng con trỏ (`cursor`).

> [!NOTE]
> **Ghi chú cập nhật (28/12/2026 — Server-Streamed Audio)**: Để đưa lại tính năng nghe kể chuyện & 5 giọng kể vùng miền vào bản Phase 1A mà **không làm phình gói APK**, §5 bổ sung cụm endpoint truyền phát âm thanh từ máy chủ ở mục `5.9` (`/api/v1/audio/catalog`, `/api/v1/audio/stream/:id`, `/api/v1/stories/:idOrSlug/audio-meta`). Không thêm bảng hay cột phá vỡ `06a-schema-postgresql.sql` (`stories.media_assets` JSONB đã có sẵn), và vẫn tuân thủ tuyệt đối nguyên tắc không lộ 80% nội dung chưa mở khóa hay tọa độ gốc.
>
> **Ghi chú tương thích `TD-58` (26/12/2026)**: Đợt nâng cấp không gian 3D và 5 vòng lặp giữ chân người dùng không thêm migration DB phá vỡ schema (`0001_phase_1a.sql` giữ nguyên 32 bảng) và **không thêm endpoint mới**. Cả Mobile và Web đều tính toán tất định 5 vòng lặp trên tầng client/shared (`@nghe-ke/shared/retention`) dựa trực tiếp vào các endpoint Phase 1A hiện có: `GET /feed?tab=trending&limit=50`, `GET /map/clusters`, `GET /me/pocket/ids`, `GET /me/passport`, `GET /quests/daily`, `POST /quests/:questCode/claim`, `POST /stories/:id/share-event`, và `POST /analytics/events`. Giao diện kiểu `RetentionStoryInput` chỉ đọc tọa độ làm mờ công khai `display_geog` từ `FeedStory` / `MapPin` (giữ nguyên `PocketStorySummarySchema` không chứa `lat`/`lng`).

### 5.1. Xác thực & tài khoản
- `POST /auth/google`, `POST /auth/apple` — đổi ID token lấy `access_token` (15 phút) và `refresh_token` (30 ngày, xoay vòng). Lần đầu tạo người dùng, tạo ví và cộng quà chào mừng `+40 Đốm Lửa` qua `wallet_apply`.
- `POST /auth/refresh`, `POST /auth/logout` — `refresh` ghi thêm nhật ký `TOKEN_REFRESH_IP_CHANGE` vào `compliance_security_logs` nếu phát hiện đổi địa chỉ IP.
- `POST /me/phone/request-otp`, `POST /me/phone/verify` — xác thực SĐT kèm xác nhận đủ 16 tuổi.
- `GET /me`, `PATCH /me`, `DELETE /me` — xem, sửa, xóa tài khoản (kèm lựa chọn gỡ hoặc ẩn danh truyện).
- `POST /me/consents` — ghi nhận đồng ý hoặc rút lại.
- `POST /me/push-tokens`.
- `GET /users/:username` — hồ sơ công khai (không gồm Hộ chiếu Vùng Đất).
- `GET /me/passport` — Hộ chiếu Vùng Đất, chỉ chủ tài khoản xem được.
- `GET /config` — cờ cấu hình công khai cho app (`review_login`; từ Phase 1B thêm `phase`, `unlock_methods`).
- `POST /auth/reviewer-login` — đăng nhập tài khoản thẩm định Store bằng mã; chỉ hoạt động khi `APP_REVIEW_LOGIN_ENABLED=true`, nếu không trả `404`.

### 5.2. Bản đồ & mở khóa
- `GET /map/clusters?bbox=minLng,minLat,maxLng,maxLat&zoom=12&category=` — cụm theo tỉnh, theo ô lưới, hoặc danh sách ghim tùy mức zoom.
- `POST /unlocks/scan-nearby` — gửi `{ lat, lng, accuracy_m, is_mock }`, nhận tối đa 20 truyện trong tầm.
- `POST /unlocks/pocket-claim` — bỏ túi miễn phí danh sách truyện vừa quét; server kiểm tra lại vị trí.
- `POST /unlocks/gps` — mở khóa tại chỗ một truyện.
- `POST /unlocks/remote` — mở khóa từ xa bằng `DOM_LUA` (1B thêm `XU_VANG`, `VIP_PASS`); trả toàn văn sau khi giao dịch thành công.
- `GET /me/pocket?cursor=` — Túi Ký Ức.
- `GET /me/pocket/ids` — toàn bộ mã truyện đang đọc được; app dùng để xóa khỏi máy những truyện đã bị gỡ hoặc tạm ẩn.

### 5.3. Truyện & mạng xã hội
- `GET /stories/:idOrSlug/preview` — thông tin truyện, đoạn đọc thử, trạng thái mở khóa (dùng cho cả app và web).
- `GET /stories/:id/full` — toàn văn, chỉ khi đã mở khóa hoặc là tác giả.
- `POST /stories`, `PATCH /stories/:id`, `DELETE /stories/:id`, `GET /me/stories` — gửi, sửa, gỡ truyện; `POST` chạy luật cứng và trả `CONTENT_RULE_VIOLATION` kèm danh sách chỗ cần sửa.
- `POST /stories/:id/progress` — tiến độ đọc `{ max_scroll_pct, dwell_seconds }`.
- `PUT /stories/:id/reaction`, `DELETE /stories/:id/reaction`.
- `PUT /stories/:id/bookmark`, `DELETE /stories/:id/bookmark`, `GET /me/bookmarks`.
- `GET /feed?tab=nearby|following|trending&cursor=`.
- `GET /stories/:id/comments?zone=public|spoiler`, `POST /stories/:id/comments`, `DELETE /comments/:id`, `POST /comments/:id/hide`.
- `PUT /social/follow/:userId`, `DELETE /social/follow/:userId`.
- `POST /reports`, `PUT /blocks/:userId`, `DELETE /blocks/:userId`, `GET /me/blocks`.
- `GET /places/:provinceCode/stories?ward=&cursor=` — thẻ truyện công khai theo tỉnh, phường/xã (trang tổng hợp trên web).
- `POST /stories/:id/share-event` — ghi nhận đã mở bảng chia sẻ (điều kiện nhiệm vụ `SHARE_CARD`).
- `POST /me/referral/apply` — nhập mã mời (trong 7 ngày đầu sau khi tạo tài khoản).
- `POST /media/avatar`, `POST /media/cover` — tải ảnh ≤ 2 MB; API mã hóa lại, bỏ toàn bộ siêu dữ liệu (EXIF, GPS) rồi mới ghi lên R2.

### 5.4. Nhiệm vụ, ví, tác giả
- `GET /quests/daily`, `POST /quests/:questCode/claim`.
- `GET /wallet`, `GET /wallet/ledger?cursor=`.
- `GET /me/creator-stats` — tổng số truyện đã đăng, tổng lượt mở khóa, tổng lượt đọc trọn vẹn, phân bổ 3 loại biểu cảm (Phase 1A không trả số liệu tiền/Ngọc Kể).

### 5.5. Đo lường
- `POST /analytics/events` — gửi theo lô; danh mục sự kiện ở tài liệu `13` mục 6.

### 5.6. Quản trị (`/admin`, yêu cầu vai trò `ADMIN`)
- `POST /admin/totp/session` — đổi mã TOTP 6 số dùng một lần sang phiên quản trị ký HMAC hạn 8 giờ (`x-admin-session`) cho Web Admin.
- `GET /admin/moderation/queue`, `GET /admin/moderation/jobs/:id` (kèm tọa độ gốc và 3 truyện tương đồng), `POST /admin/moderation/jobs/:id/decision`.
- `GET /admin/reports`, `POST /admin/reports/:id/resolve`.
- `POST /admin/users/:id/suspend`, `POST /admin/users/:id/restore`.
- `GET /admin/metrics`.

### 5.7. Worker kiểm duyệt (`/internal/moderation-worker`)
*Bảo vệ bằng header `X-Worker-Secret-Key` dài 64 ký tự, so sánh hằng thời gian, giới hạn tần suất.*
- `POST /lease-batch` — nhận khoán tối đa 10 bài (`lease_until = now() + 5 phút`; máy tắt giữa chừng thì bài tự trở lại hàng đợi). Phản hồi **không chứa** định danh tác giả hay tọa độ gốc.
- `POST /similarity` — gửi embedding của bài, server lưu và trả 3 truyện tương đồng nhất.
- `POST /submit-result` — gửi JSON điểm số kèm mảng cờ tùy chọn `tier_flags` (gồm `calibration_uncertain` khi Pha 2B hiệu chỉnh System-1 Jev vượt ngưỡng bất định hoặc tổng khối lượng xác suất hợp lệ $M_{\mathcal{O}} < 0,50$, và `fallback_uncalibrated` khi đường dự phòng cloud không trả `logprobs`); server tính quyết định theo bảng ở tài liệu `11` mục 3.2 (chỉ leo thang 1 chiều `APPROVE → REVIEW`), lưu DB và hiển thị lý do leo thang trên Web Admin (`TD-22`). Không thay đổi hay bổ sung endpoint công khai.

### 5.8. Phase 1B
- `POST /webhooks/revenuecat` — sự kiện mua Xu, đăng ký, gia hạn, hoàn tiền; xác minh chữ ký; chống lặp theo mã giao dịch của Store.
- `POST /wallet/tip-author` — Mời trà.
- `GET /creator/earnings`, `POST /creator/payouts`.
- `GET /admin/payouts`, `POST /admin/payouts/:id/decision`.

### 5.9. Âm thanh truyền phát từ máy chủ (`/api/v1/audio/*` & metadata truyện)
*Phục vụ phát audio trực tiếp trên `apps/mobile` (gọi qua `API_URL` / LAN Demo API) và `apps/web` (`/demo`), tuyệt đối không nhúng kho tệp `.m4a` vào gói APK. Không trả tọa độ gốc (`story_locations_private`) và không lộ toàn văn 80% khi truyện đang `LOCKED`.*
- `GET /audio/catalog` — trả danh mục tập Radio Đêm Khuya, danh sách 5 giọng kể vùng miền (`bac-nam`, `bac-nu`, `trung`, `nam-tram`, `mientay-nu`) và ánh xạ `streamUrl` tương đối (`/api/v1/audio/stream/:id`), thời lượng ước tính, nhãn địa danh công khai.
- `GET /audio/stream/:id` — truyền phát tệp âm thanh (`.m4a` / `.wav`) theo danh sách mã cho phép (`allowlist` chặt chẽ, chặn path traversal), hỗ trợ header `Range: bytes=<start>-<end>` trả mã `206 Partial Content` với `Accept-Ranges: bytes`, `Content-Range`, `Content-Type` chuẩn (`audio/mp4` / `audio/wav`); trả `400 INVALID_AUDIO_ID` nếu mã không hợp lệ, `404 AUDIO_NOT_FOUND` nếu tệp chưa sẵn sàng, `416` nếu `Range` vượt biên.
- `GET /stories/:idOrSlug/audio-meta` — trả thông tin âm thanh gắn với truyện (`storyId`, `episode`, `defaultVoiceId`, `accessMode: "companion_preview" | "full"`, `isExactMatch`, danh sách `voices[]` kèm `audioId` và `streamPath`). Nếu người xem chưa mở khóa truyện (`LOCKED`), `accessMode` là `"companion_preview"` và **chỉ cung cấp luồng/đoạn giới thiệu đồng hành an toàn** (không bao giờ phát toàn bài hoặc làm lộ 80% nội dung khi chưa mở khóa).

---

## 6. Quy Ước Lỗi

Mọi lỗi trả về cùng một khuôn:

```json
{ "error": { "code": "INSUFFICIENT_BALANCE", "message": "Bạn chưa đủ Đốm Lửa để mở truyện này.", "details": {} } }
```

| Mã | HTTP | Khi nào |
| :--- | :---: | :--- |
| `UNAUTHENTICATED` | 401 | Thiếu hoặc hết hạn token |
| `FORBIDDEN` | 403 | Không đủ quyền |
| `PHONE_VERIFICATION_REQUIRED` | 403 | Đăng truyện, bình luận khi chưa xác thực SĐT |
| `POSTING_SUSPENDED` | 403 | Đang bị khóa quyền đăng |
| `STORY_LOCKED` | 403 | Đọc toàn văn khi chưa mở khóa |
| `NOT_FOUND` | 404 | Không tồn tại hoặc đã gỡ |
| `PHONE_ALREADY_USED` | 409 | SĐT đã gắn với tài khoản khác |
| `OUT_OF_RANGE` | 409 | Ngoài bán kính mở khóa |
| `LOCATION_NOT_TRUSTED` | 409 | Vị trí giả lập hoặc không qua kiểm tra vận tốc |
| `QUEST_ALREADY_CLAIMED` | 409 | Đã nhận thưởng trong ngày |
| `QUEST_NOT_ELIGIBLE` | 409 | Chưa đạt điều kiện nhiệm vụ |
| `INSUFFICIENT_BALANCE` | 402 | Không đủ Đốm Lửa hoặc Xu |
| `OTP_INVALID` | 400 | Mã sai hoặc hết hạn |
| `IDEMPOTENCY_KEY_REQUIRED` | 400 | Thiếu khóa chống trùng |
| `VALIDATION_FAILED` | 422 | Dữ liệu đầu vào sai |
| `GPS_ACCURACY_TOO_LOW` | 422 | Độ chính xác kém hơn 100 m |
| `CONTENT_RULE_VIOLATION` | 422 | Vi phạm luật cứng; `details.issues` liệt kê chỗ cần sửa |
| `RATE_LIMITED` | 429 | Vượt giới hạn tần suất |
| `DAILY_LIMIT_REACHED` | 429 | Hết lượt bỏ túi, gửi truyện hoặc gửi OTP trong ngày |

Gọi lại một thao tác đã thành công với cùng `Idempotency-Key` trả về kết quả của lần đầu, không báo lỗi.
