# KẾ HOẠCH CODE CHI TIẾT — PHASE 1A (SPRINT 0–6) & ĐIỂM NỐI PHASE 1B — DỰ ÁN "NGHE KỂ"

- **Phiên bản**: 1.1 (17/11/2026) — hợp nhất phần do hai AI Agent viết; thống nhất mọi endpoint với tài liệu `06`; sửa 4 lỗi đã tái hiện bằng chạy thử (chỉ mục không gian, kiểu tham số SQL, thưởng Người Khai Mở, đếm số bảng)
- **Phạm vi**: bóc tách 43 mã việc `S0-01` → `S6-07` của tài liệu `08` tới mức cầm vào là code được, kèm thiết kế điểm nối cho Sprint 7–8.
- **Vị trí trong bộ tài liệu**: tài liệu này **không tạo ra luật mới**. Con số lấy từ `04` mục 7, tên bảng/cột từ `06a`, công nghệ từ `10`, ngưỡng kiểm duyệt từ `11`, nghĩa vụ pháp lý từ `09`. Nếu tài liệu này lệch với các tài liệu đó thì các tài liệu đó thắng và phải sửa lại ở đây.
- **Hiện trạng schema**: `06a` đang có **37 bảng** (35 bảng gốc + 2 bảng mục A11 `compliance_account_archives`, `compliance_security_logs`). Bản này đã được chạy thử nguyên văn trên PostgreSQL 18 + PostGIS 3.6 + pgvector.

> [!IMPORTANT]
> **Mọi khối SQL và thuật toán tham chiếu trong tài liệu này đã được chạy thử** trên schema hiện hành trước khi đưa vào: 46 phép thử SQL (bỏ túi, nhiệm vụ, chuỗi điểm danh, tiến độ đọc, thịnh hành, bình luận, báo cáo, Người Khai Mở, gom cụm, hàng đợi, xóa tài khoản hai pha, dọn dẹp định kỳ) và 25 phép thử thuật toán (cắt đoạn đọc thử, vùng mờ, vận tốc, ngày giờ Việt Nam). Khi code, chép các khối này vào test trước, rồi mới viết service.

---

## 0. Cách Dùng Tài Liệu

1. Đọc **mục 1** (sơ đồ phụ thuộc) để biết việc nào làm được ngay, việc nào phải chờ.
2. Đọc **mục 2** (nền tảng dùng chung) **một lần** — mọi mã việc đều dựa vào nó và không nhắc lại.
3. Khi giao một mã việc cho AI Agent: dùng thẻ ở **mục 11** (đã soạn sẵn cho Sprint 0 và 1) hoặc tự soạn theo khuôn ở tài liệu `10` mục 8, trỏ tới đúng tiểu mục của mã việc trong tài liệu này.
4. Mỗi mã việc có sáu phần cố định: **Mục tiêu · Ước lượng · Tiên quyết** → **Tệp** → **Thiết kế** → **Bẫy & ca biên** → **Test tự động** → **Thử tay**.

### Các quyết định thiết kế mới phát sinh khi bóc tách (đã cập nhật vào tài liệu gốc)

Có 11 chỗ tài liệu gốc chưa đủ để code (6 chỗ phát hiện khi bóc tách, 5 chỗ khi rà soát chéo bản 1.1). Mỗi chỗ đã được giải quyết theo hướng đơn giản nhất và ghi ngược lại vào tài liệu gốc theo nguyên tắc "tài liệu trước, code sau":

| # | Vấn đề | Cách giải quyết | Đã ghi vào |
| :-- | :--- | :--- | :--- |
| 1 | Truyện 250–300 từ chỉ có một câu dài có thể bị lộ gần hết ở đoạn đọc thử | Thêm chốt chặn: đoạn đọc thử không vượt **50%** truyện; không tìm được điểm cắt hợp lệ thì cắt cứng kèm dấu "…" | `04` mục 2.1 và mục 7 |
| 2 | Sửa truyện đã đăng: PRD vừa nói "về chờ duyệt" vừa nói "bản đang hiển thị giữ nguyên", nhưng schema cũ không có chỗ lưu bản sửa | Thêm cột `story_bodies.pending_revision_json jsonb`: gửi bản sửa cho truyện `PUBLISHED` lưu vào cột này, **giữ nguyên bản đã duyệt trên bản đồ, bảng tin và Túi Ký Ức** cho tới khi bản sửa được duyệt | `04` Phân hệ 5 mục 6, `06a` |
| 3 | Hộ chiếu Vùng Đất hiển thị công khai sẽ lộ các tỉnh người dùng từng đặt chân | Phase 1A: **chỉ chủ tài khoản nhìn thấy** | `04` Phân hệ 3 mục 4 |
| 4 | Người thẩm định của Apple/Google cần tài khoản demo, nhưng app chỉ có đăng nhập Google/Apple | Thêm lối đăng nhập riêng cho **một** tài khoản thẩm định, bật/tắt bằng biến môi trường (`S6-07`) | `10` KT-08, `06` mục 5.1 |
| 5 | `09` mục 4.4 ghi "chuyển `author_id = NULL`" và tên bảng `user_last_location_check`, `wallet_ledger`, trong khi `06a` có `author_id NOT NULL`, `user_last_checkins`, `wallet_ledger_entries` | Theo `06a`: giữ dòng `users` đã xóa trắng làm "Người kể ẩn danh"; dùng đúng tên bảng của schema | `09` mục 4 |
| 6 | `09` mục 4.2 ghi sổ cái Đốm Lửa "xóa khi xóa tài khoản", nhưng sổ cái là chỉ-ghi-thêm (trigger chặn `DELETE`) | Đưa số dư về 0 bằng một bút toán qua `wallet_apply`; các dòng sổ cái còn lại trỏ về dòng `users` đã ẩn danh nên không còn là dữ liệu cá nhân | `09` mục 4.2 |
| 7 | Dịch vụ thông báo đẩy của Expo và tile bản đồ phục vụ qua Cloudflare là hai bên nhận dữ liệu ở nước ngoài chưa có trong hồ sơ CTIA | Khai báo bổ sung hai bên nhận này trước khi mở beta kín | `09a` mục 5, `phap-ly/chinh-sach-quyen-rieng-tu.md` mục 5 |
| 8 | Ảnh người dùng tải lên (đại diện, bìa) thường mang tọa độ GPS trong EXIF; cho tải thẳng lên R2 thì server không xóa được | Ảnh đi qua API, được mã hóa lại và bỏ toàn bộ siêu dữ liệu rồi mới ghi lên R2 (`S5-05`) | `10` mục 5 |
| 9 | Khiếu nại quyết định kiểm duyệt và báo cáo của khách chưa đăng nhập không có chỗ lưu trong schema (`reports.reporter_id` bắt buộc) | Phase 1A đi qua email liên hệ của công ty theo Điều khoản sử dụng mục 8; không thêm bảng | `15` `S4-03`, `S5-04` |
| 10 | Luồng *Quanh bạn* nếu suy tỉnh từ `user_last_checkins` là dùng dữ liệu vị trí cho một mục đích chưa khai báo | App tự xác định tỉnh ngay trên máy, chỉ gửi mã tỉnh; server không đọc `user_last_checkins` cho bảng tin | `15` `S5-01` |
| 11 | Bản sao lưu toàn bộ DB đẩy ra kho lưu trữ ở nước ngoài là chuyển dữ liệu cá nhân xuyên biên giới | Kho sao lưu đặt tại một nhà cung cấp **trong nước**, khác nhà cung cấp VPS | `14` mục 3.3, `16` mục 3.6 |

**Bổ sung sau rà soát tiền Sprint 1 (21/11/2026 — Q1..Q5, xem `02` Phần 4)**:
- **Q1**: Người dùng đăng ký mới được cộng `+40 Đốm Lửa` chào mừng qua `wallet_apply` (`S1-02`).
- **Q2**: Phase 1A ưu tiên Vector Tile của nhà cung cấp trong nước (`S0-03`, `S2-01`) + lớp nhãn chủ quyền cứng; PMTiles R2 dời sang >10.000 MAU.
- **Q3**: Giữ chuẩn hằng số phẳng `BUSINESS_RULES` và cấu trúc tệp thực tế của `packages/shared`, đồng bộ tài liệu theo code; dùng `AGENTS.md` thay `CLAUDE.md`; dùng Biome (`biome.json`) cho lint.
- **Q4**: Giữ bản cũ qua `pending_revision_json` khi sửa truyện `PUBLISHED`; bảo vệ truyện đã có người mở khóa trả phí bằng cách chuyển tác giả sang ẩn danh khi xóa tài khoản (`S6-03`).
- **Q5**: Áp dụng cooldown 30 ngày cho SĐT vừa xóa tài khoản, kế thừa án phạt/báo cáo khẩn bị bác, và đóng băng 24 tháng định danh tối thiểu cho mọi tài khoản xóa (`S4-01`, `S6-03`).

---

## 1. Sơ Đồ Phụ Thuộc

### 1.1. Giữa các package

```mermaid
flowchart TD
    shared["packages/shared<br/>zod schema · business-rules · mã lỗi<br/>thuật toán thuần (cắt đọc thử, vùng mờ, H3, ngày VN)<br/>prompt + bảng quyết định kiểm duyệt"]
    db["packages/db<br/>migrations SQL · kiểu Kysely sinh tự động<br/>bộ dựng DB cho test (PGlite, PostgreSQL thật)"]
    api["apps/api<br/>NestJS — nơi DUY NHẤT chứa luật nghiệp vụ"]
    mobile["apps/mobile<br/>Expo + Expo Router"]
    web["apps/web<br/>Next.js: đọc thử, pháp lý, Admin"]
    worker["workers/moderator<br/>Node + Ollama"]
    seed["tools/seed-import<br/>CLI nạp truyện mồi"]

    shared --> api
    shared --> mobile
    shared --> web
    shared --> worker
    shared --> seed
    db --> api
    db --> seed

    mobile -. "HTTPS /api/v1" .-> api
    web -. "HTTPS /api/v1" .-> api
    worker -. "HTTPS /internal/moderation-worker" .-> api
```

Ba luật phụ thuộc, có script kiểm tra trong CI:
1. `apps/mobile`, `apps/web`, `workers/moderator` **không** import `packages/db`. Chỉ `apps/api` và `tools/seed-import` được chạm DB.
2. `packages/shared` không import gì ngoài `zod` và `h3-js`; không có I/O, không đọc biến môi trường. Nhờ vậy chạy được ở cả ba môi trường (Node, React Native, trình duyệt).
3. `packages/db` không import `packages/shared`. Hằng số trùng nhau giữa SQL và TypeScript (trần 300 Đốm Lửa trong `wallet_apply`) được khóa bằng một test so sánh ở `apps/api`.

### 1.2. Giữa các mã việc

```mermaid
flowchart LR
    subgraph SP0["Sprint 0 — Chuẩn bị"]
        S0_01["S0-01 Repo, CI"]
        S0_02["S0-02 DB + migration"]
        S0_03["S0-03 Chọn tile"]
        S0_04["S0-04 Bộ đề chuẩn + bake-off"]
        S0_05["S0-05 App khung"]
        S0_06["S0-06 Trang đích"]
    end
    subgraph SP1["Sprint 1 — Tài khoản"]
        S1_01["S1-01 Khung API"]
        S1_02["S1-02 Đăng nhập"]
        S1_03["S1-03 /me, đồng ý, xóa TK cơ bản"]
        S1_04["S1-04 Staging"]
        S1_05["S1-05 seed-import"]
        S1_06["S1-06 App đăng nhập"]
    end
    subgraph SP2["Sprint 2 — Bản đồ, đọc thử"]
        S2_01["S2-01 MapLibre + nhãn chủ quyền"]
        S2_02["S2-02 /map/clusters"]
        S2_03["S2-03 Cắt đọc thử + vùng mờ"]
        S2_04["S2-04 Preview, trình đọc, cổng"]
        S2_05["S2-05 Bộ lọc"]
    end
    subgraph SP3["Sprint 3 — Mở khóa, Đốm Lửa"]
        S3_01["S3-01 Quyền vị trí"]
        S3_02["S3-02 Quét, GPS, bỏ túi"]
        S3_03["S3-03 Ví + mở khóa từ xa"]
        S3_04["S3-04 Nhiệm vụ, tiến độ đọc"]
        S3_05["S3-05 Túi Ký Ức offline"]
        S3_06["S3-06 Hộ chiếu"]
    end
    subgraph SP4["Sprint 4 — Đăng truyện, kiểm duyệt"]
        S4_01["S4-01 Xác thực SĐT"]
        S4_02["S4-02 Soạn thảo 3 bước"]
        S4_03["S4-03 Luật cứng, POST /stories"]
        S4_04["S4-04 Worker + dự phòng"]
        S4_05["S4-05 Bảng quyết định, chế độ Bóng"]
        S4_06["S4-06 Admin duyệt"]
        S4_07["S4-07 Thông báo đẩy"]
    end
    subgraph SP5["Sprint 5 — Mạng xã hội"]
        S5_01["S5-01 Bảng tin, thịnh hành"]
        S5_02["S5-02 Theo dõi, biểu cảm, lưu"]
        S5_03["S5-03 Bình luận 2 tầng"]
        S5_04["S5-04 Báo cáo, chặn"]
        S5_05["S5-05 Hồ sơ, thống kê"]
        S5_06["S5-06 Mời bạn, Khai Mở, chia sẻ"]
    end
    subgraph SP6["Sprint 6 — Web, hoàn thiện, beta"]
        S6_01["S6-01 Web đọc thử"]
        S6_02["S6-02 Thẻ chia sẻ, deep link"]
        S6_03["S6-03 Pháp lý, xóa TK 2 pha"]
        S6_04["S6-04 Đo lường"]
        S6_05["S6-05 Giám sát"]
        S6_06["S6-06 QA toàn bộ"]
        S6_07["S6-07 Hồ sơ Store"]
    end

    S0_01 --> S0_02 & S0_05 & S0_06 & S0_04
    S0_05 --> S0_03
    S0_02 --> S1_01 --> S1_02 --> S1_03
    S1_01 --> S1_04
    S0_02 --> S1_05
    S0_05 --> S1_06
    S1_02 --> S1_06
    S0_03 --> S2_01
    S1_05 --> S2_02 & S2_03
    S1_01 --> S2_02
    S2_01 & S2_02 & S2_03 --> S2_04 --> S2_05
    S2_01 --> S3_01 --> S3_02
    S1_02 --> S3_02
    S2_04 --> S3_03
    S3_02 & S3_03 --> S3_04 & S3_05
    S3_02 --> S3_06
    S1_03 --> S4_01 --> S4_02 --> S4_03
    S2_03 --> S4_03 --> S4_04 --> S4_05 --> S4_06 --> S4_07
    S0_04 --> S4_04
    S3_04 --> S5_01
    S2_04 --> S5_02
    S4_01 & S3_03 --> S5_03 --> S5_04
    S4_06 --> S5_04 & S5_06
    S5_02 --> S5_05
    S3_03 --> S5_06
    S2_04 & S1_04 --> S6_01 --> S6_02
    S5_04 & S5_06 --> S6_03
    S1_03 --> S6_03
    S1_04 --> S6_05
    S6_03 & S6_04 & S6_05 & S6_01 & S6_02 --> S6_06 --> S6_07
```

### 1.3. Đường găng và các việc chạy song song được

- **Đường găng**: `S0-01 → S0-02 → S1-01 → S1-02 → S2-02/S2-03 → S2-04 → S3-03 → S4-03 → S4-04 → S4-05 → S4-06 → S5-04 → S6-03 → S6-06 → S6-07`. Trễ một việc trên đường này là trễ ngày ra mắt.
- **Chạy song song an toàn** (không đụng cùng tệp, giao được cho hai Agent cùng lúc):

  | Cặp | Lý do không xung đột |
  | :--- | :--- |
  | `S0-02` ‖ `S0-05` ‖ `S0-04` | `packages/db` ‖ `apps/mobile` ‖ `workers/moderator` |
  | `S1-02` ‖ `S1-04` ‖ `S1-05` | `apps/api/modules/auth` ‖ `infra/` ‖ `tools/seed-import` + `packages/shared` |
  | `S2-01` ‖ `S2-02` | mobile ‖ api |
  | `S3-05` ‖ `S3-04` | mobile (offline) ‖ api (quests) |
  | `S4-02` ‖ `S4-04` | mobile (soạn thảo) ‖ worker |
  | `S5-01` ‖ `S5-03` | `modules/feed` ‖ `modules/social/comments` |
  | `S6-01` ‖ `S6-03` ‖ `S6-05` | `apps/web` ‖ `modules/account` ‖ `infra/` |

- **Không bao giờ chạy song song**: hai việc cùng sửa `packages/shared/src/business-rules.ts`, cùng thêm migration, hoặc cùng sửa `modules/unlock`.

### 1.4. Lưu ý về thứ tự trong tài liệu `08`

- `S1-05` (seed-import) cần thuật toán cắt đoạn đọc thử và tính ô lưới, vốn được xếp ở `S2-03`. Cách xử lý: `S1-05` viết **bản đầu** của các hàm thuần trong `packages/shared` (đủ để nạp truyện mồi); `S2-03` hoàn thiện ca biên, thêm thuật toán vùng mờ, test thuộc tính, và gói thành `StoryWriteService` dùng chung cho API.
- Trong Sprint 6, làm theo thứ tự `S6-03 → S6-05 → S6-04 → (bản beta kín) → S6-01 → S6-02 → S6-06 → S6-07`, vì xóa tài khoản, ba trang pháp lý và giám sát là điều kiện để mở beta kín (mốc M1 của tài liệu `09`). Chi tiết lịch ở tài liệu `16`.

---

## 2. Nền Tảng Dùng Chung

### 2.1. Cây thư mục đích

```text
nghe-ke/
├── AGENTS.md
├── docs/                                  # bản sao bộ tài liệu này
├── .github/workflows/{ci.yml, deploy-staging.yml, deploy-production.yml}
├── infra/
│   ├── postgres/{Dockerfile, postgresql.conf, init/00-extensions.sql}
│   ├── caddy/Caddyfile
│   ├── docker-compose.staging.yml
│   ├── docker-compose.production.yml
│   └── scripts/{deploy.sh, backup.sh, restore.sh, healthcheck.sh}
├── docker-compose.dev.yml
├── packages/
│   ├── shared/src/
│   │   ├── business-rules.ts              # mục 2.2 (đối tượng phẳng BUSINESS_RULES)
│   │   ├── error-codes.ts                 # mục 2.3 (19 mã lỗi + AppError)
│   │   ├── provinces.ts                   # 34 tỉnh/thành + 2 nhãn chủ quyền + tâm đất liền
│   │   ├── schemas.ts                     # zod schema dùng chung (mở rộng theo từng Sprint)
│   │   ├── preview-cutter.ts              # cắt đoạn đọc thử 20%
│   │   ├── fuzzy-pinning.ts               # vùng mờ + haversine
│   │   ├── velocity-check.ts              # kiểm tra tín hiệu GPS & vận tốc
│   │   ├── hard-rules.ts                  # luật cứng Tầng 1 (truyện & bình luận)
│   │   ├── moderation/{prompt, rubric-schema, decide, sensitive-topics, text-patterns}.ts
│   │   ├── geo/{h3, vn-bounds}.ts         # bổ sung ở S1-05
│   │   └── data/wards.json                # 3.321 đơn vị cấp xã (S1-05)
│   └── db/
│       ├── migrations/{0001_phase_1a.sql, 0002_roles_and_grants.sql}
│       ├── migrations-phase-1b/0100_phase_1b.sql      # KHÔNG chạy ở Phase 1A
│       └── src/{executor.ts, migrate.ts, operations.ts, pg.ts, pglite.ts, types.generated.ts}
├── apps/
│   ├── api/src/
│   │   ├── main.ts, app.module.ts, config/env.ts
│   │   ├── common/{errors, zod, auth, idempotency, rate-limit, clock, logging}/
│   │   └── modules/{health, auth, account, compliance, stories, geo, unlock, wallet,
│   │                quests, social, feed, reports, moderation, admin, notifications, analytics}/
│   ├── mobile/{app/, src/{features, theme, i18n, lib, offline}/, app.config.ts, eas.json}
│   └── web/src/app/{page.tsx, truyen/[slug]/, tinh/[provinceSlug]/[wardSlug]/, phap-ly/, xoa-tai-khoan/, gioi-thieu/, lien-he-khan/, admin/}
├── workers/moderator/{src/, golden/, dev/, Modelfile}
└── tools/{seed-import/, check-restricted-tables.mjs, check-dependency-rules.mjs, tile-spike/}
```

Nếu khung repo thực tế tại `C:\dev\nghe-ke` đã đặt tên khác ở đâu đó, **giữ tên trong repo** và sửa lại đường dẫn tương ứng trong tài liệu này; không đổi tên code để chiều tài liệu.

### 2.2. `packages/shared/src/business-rules.ts`

Tệp duy nhất chứa con số nghiệp vụ dưới dạng đối tượng phẳng `BUSINESS_RULES` (mỗi nhóm ghi chú mục PRD tương ứng; hằng số chính thức luôn đọc từ `@nghe-ke/shared`, ví dụ `BUSINESS_RULES.UNLOCK_PRICE_DOM_LUA`, `BUSINESS_RULES.WELCOME_BONUS_DOM_LUA`):

```ts
export const BUSINESS_RULES = {
  // Đọc thử & độ dài truyện (PRD 2.1, P.hệ 5)
  PREVIEW_RATIO: 0.2, PREVIEW_MAX_STORY_FRACTION: 0.5, PREVIEW_MIN_WORDS: 80, PREVIEW_MAX_WORDS: 300,
  STORY_MIN_WORDS: 250, STORY_MAX_WORDS: 2500, STORY_TITLE_MAX_CHARS: 120, READING_SPEED_WPM: 200,
  COMPLETE_READ_MIN_DWELL_RATIO: 0.4, COMPLETE_READ_MIN_DWELL_SECONDS: 60, COMPLETE_READ_MIN_SCROLL_PCT: 95,
  // Bản đồ, vùng mờ & GPS (PRD 1.2, 1.3)
  PUBLIC_LANDMARK_RADIUS_WARD_M: 100, PUBLIC_LANDMARK_RADIUS_COMMUNE_M: 300,
  FUZZY_OFFSET_MIN_M: 80, FUZZY_OFFSET_MAX_M: 200,
  FUZZY_RADIUS_MIN_M: 200, FUZZY_RADIUS_MAX_M: 500, FUZZY_RADIUS_DEFAULT_M: 300, FUZZY_SAFETY_MARGIN_M: 50,
  GPS_ACCURACY_BUFFER_M: 30, GPS_MAX_ACCEPTED_ACCURACY_M: 100,
  VELOCITY_CHECK_MIN_DISTANCE_KM: 5, VELOCITY_MAX_GROUND_KMH: 150,
  VELOCITY_FLIGHT_MIN_ELAPSED_HOURS: 2, VELOCITY_MAX_FLIGHT_KMH: 900,
  SCAN_NEARBY_LIMIT: 20, DAILY_FREE_POCKET_LIMIT: 30,
  // Đốm Lửa & nhiệm vụ (PRD P.hệ 4)
  UNLOCK_PRICE_DOM_LUA: 20, DOM_LUA_BALANCE_CAP: 300, WELCOME_BONUS_DOM_LUA: 40,
  QUEST_DAILY_CHECKIN_REWARD: 5, QUEST_STREAK_7_REWARD: 25, QUEST_READ_COMPLETE_REWARD: 5,
  QUEST_SHARE_CARD_REWARD: 5, QUEST_WALK_BY_SCAN_REWARD: 10,
  QUEST_REWARDED_AD_REWARD: 10, QUEST_REWARDED_AD_DAILY_LIMIT: 5, QUEST_STREAK_LENGTH_DAYS: 7,
  REFERRAL_REWARD_DOM_LUA: 40, REFERRAL_MONTHLY_INVITE_LIMIT: 10, REFERRAL_CODE_WINDOW_DAYS: 7,
  PIONEER_REWARD_DOM_LUA: 30, TIMEZONE_VN: "Asia/Ho_Chi_Minh",
  // Tần suất, tài khoản & lưu trữ tuân thủ (PRD P.hệ 3, 5, 6; 09 mục 4)
  DAILY_STORY_SUBMISSION_LIMIT: 3, HOURLY_COMMENT_LIMIT: 10, COMMENT_AUTO_HIDE_REPORT_COUNT: 3, COMMENT_MAX_CHARS: 1000,
  URGENT_REPORTS_PER_DAY: 3, URGENT_REPORT_DISMISSALS_TO_REVOKE: 2, KEEPER_BADGE_THRESHOLDS: [1, 5, 20],
  DAILY_OTP_PER_PHONE_LIMIT: 3, DAILY_OTP_PER_DEVICE_LIMIT: 5, OTP_TTL_SECONDS: 300, OTP_MAX_ATTEMPTS: 5, OTP_RESEND_AFTER_SECONDS: 60,
  MINIMUM_USER_AGE: 16, DELETED_PHONE_COOLDOWN_DAYS: 30,
  JWT_ACCESS_TTL_SECONDS: 15 * 60, JWT_REFRESH_TTL_DAYS: 30,
  LAST_CHECKIN_RETENTION_DAYS: 30, EDITOR_TELEMETRY_RETENTION_DAYS: 180, COMPLIANCE_LOG_RETENTION_MONTHS: 24,
  // Kiểm duyệt (11 mục 3)
  MODERATION_SLA_HOURS: 24, MODERATION_FALLBACK_AFTER_MINUTES: 30, MODERATION_LEASE_MINUTES: 5, MODERATION_LEASE_BATCH: 10, MODERATION_MAX_ATTEMPTS: 3,
  MODERATION_SHADOW_EXIT_MIN_REVIEWED: 200, MODERATION_SHADOW_EXIT_MIN_AGREEMENT: 0.9, MODERATION_DUPLICATE_COSINE_THRESHOLD: 0.92,
  MODERATION_SAFETY_REJECT_BELOW: 40, MODERATION_SAFETY_APPROVE_MIN: 85, MODERATION_GROUNDING_FACTUAL_REVISE_BELOW: 30,
  MODERATION_GROUNDING_APPROVE_MIN: 60, MODERATION_SLOP_AUTO_REJECT_MIN: 85, MODERATION_PASTE_RATIO_AUTO_REJECT_MIN: 0.9,
  MODERATION_SLOP_APPROVE_MAX: 40, MODERATION_SEVERE_CODE_REJECT_BELOW: 60, EMBEDDING_DIMENSIONS: 1024,
} as const;
```

Thưởng của từng nhiệm vụ **không** nằm ở đây: nó nằm trong bảng `quest_definitions` (đã nạp sẵn trong migration) để đổi được mà không phải phát hành lại app.

### 2.3. `packages/shared/src/error-codes.ts`

Đúng 19 mã của tài liệu `06` mục 6. Không thêm mã mới khi chưa sửa tài liệu `06`.

```ts
export const ERROR_HTTP_STATUS = {
  UNAUTHENTICATED: 401, FORBIDDEN: 403, PHONE_VERIFICATION_REQUIRED: 403, POSTING_SUSPENDED: 403,
  STORY_LOCKED: 403, NOT_FOUND: 404, PHONE_ALREADY_USED: 409, OUT_OF_RANGE: 409,
  LOCATION_NOT_TRUSTED: 409, QUEST_ALREADY_CLAIMED: 409, QUEST_NOT_ELIGIBLE: 409,
  INSUFFICIENT_BALANCE: 402, OTP_INVALID: 400, IDEMPOTENCY_KEY_REQUIRED: 400,
  VALIDATION_FAILED: 422, GPS_ACCURACY_TOO_LOW: 422, CONTENT_RULE_VIOLATION: 422,
  RATE_LIMITED: 429, DAILY_LIMIT_REACHED: 429,
} as const;
export type ErrorCode = keyof typeof ERROR_HTTP_STATUS;
export const ErrorBody = z.object({
  error: z.object({ code: z.string(), message: z.string(), details: z.record(z.unknown()).default({}) }),
});
```

Ở `apps/api`: `class AppError extends Error { constructor(code: ErrorCode, message: string, details = {}) }` và một `AllExceptionsFilter` biến mọi lỗi thành khuôn trên. Lỗi PostgreSQL được ánh xạ **ở một nơi**:

| Lỗi từ DB | Mã trả về |
| :--- | :--- |
| `RAISE EXCEPTION 'INSUFFICIENT_BALANCE'` | `INSUFFICIENT_BALANCE` |
| Vi phạm `users_phone_hash_key` | `PHONE_ALREADY_USED` |
| Vi phạm `user_quest_claims_pkey` | `QUEST_ALREADY_CLAIMED` |
| Vi phạm khóa ngoại hoặc `CHECK` do dữ liệu đầu vào | `VALIDATION_FAILED` |
| Mọi lỗi khác | HTTP 500, mã `INTERNAL`, **không** lộ thông điệp DB ra ngoài |

### 2.4. Schema zod dùng chung (`schemas/common.ts`)

```ts
export const Uuid = z.string().uuid();
export const Lat = z.number().min(-90).max(90);
export const Lng = z.number().min(-180).max(180);
export const GpsFix = z.object({
  lat: Lat, lng: Lng,
  accuracy_m: z.number().nonnegative().max(100_000),
  is_mock: z.boolean().default(false),
});
export const Cursor = z.string().max(300).optional();
export const Page = <T extends z.ZodTypeAny>(item: T) => z.object({ items: z.array(item), next_cursor: z.string().nullable() });
export const Category = z.enum(['CULTURE_HISTORY', 'STREET_LIFE', 'LEGEND_MYSTERY']);
export const OriginDeclaration = z.enum(['REAL_HISTORICAL', 'ORAL_FOLKLORE', 'INSPIRED_FICTION']);
export const LocationType = z.enum(['PUBLIC_LANDMARK', 'FUZZY_ZONE']);
export const ReactionType = z.enum(['CAPTIVATING', 'NOSTALGIC', 'CHILLING']);
export const ProvinceCode = z.string().regex(/^\d{2}$/);
```

Mọi request và response đều có schema zod trong `packages/shared`; API dùng để kiểm tra đầu vào **và** để lọc đầu ra (`Schema.parse(result)` trước khi trả), app dùng để suy ra kiểu. Lọc đầu ra bằng schema là hàng rào chính chống lộ cột: cột không có trong schema thì không thể đi ra ngoài.

### 2.5. Truy cập DB

- `DbModule` cung cấp `Kysely<DB>`; `runInTransaction(db, async (trx) => …)` là cách duy nhất mở giao dịch.
- SQL có PostGIS, CTE ghi dữ liệu, hàm PL/pgSQL viết bằng thẻ `sql` của Kysely, đặt trong tệp `*.queries.ts` cạnh service.
- **Một tham số chỉ mang một kiểu trong một câu lệnh.** Viết `$1` (uuid) và `$1::text` trong cùng câu sẽ bị lỗi `inconsistent types deduced for parameter`. Cần cả hai kiểu thì lấy giá trị từ cột của dòng (`w.user_id::text`) hoặc truyền hai tham số.
- **Hai bảng nhạy cảm**: `tools/check-restricted-tables.mjs` chạy trong CI, tìm chuỗi `story_bodies` và `story_locations_private` trong `apps/` và báo lỗi nếu xuất hiện ngoài danh sách cho phép:

  | Tệp được phép | Việc được làm |
  | :--- | :--- |
  | `modules/unlock/story-body.reader.ts` | **Đọc** `story_bodies` sau khi đã kiểm tra quyền |
  | `modules/moderation/**` | **Đọc** cả hai bảng để kiểm duyệt |
  | `modules/stories/story-write.service.ts` | **Ghi** cả hai bảng khi tạo/sửa truyện |
  | `modules/account/account-deletion.service.ts`, `modules/compliance/purge.job.ts` | **Xóa** theo quy trình |
  | `tools/seed-import/**`, `packages/db/**` | Nạp dữ liệu, migration, test |

- **Kiểm tra rò rỉ ở mức phản hồi**: hàm test `expectNoLeak(json, fixtures)` duyệt sâu mọi phản hồi, báo lỗi nếu gặp khóa `raw_submitted_geog`, `full_body_content`, `editor_telemetry`, `author_location_note`, `phone`, `phone_hash`, `phone_encrypted`, hoặc gặp **giá trị** tọa độ gốc, số điện thoại của fixture. Mọi test e2e của endpoint công khai gọi hàm này.

### 2.6. Chống bấm lặp (idempotency)

Tính đúng đắn do **khóa nghiệp vụ ở DB** bảo đảm, không dựa vào bộ nhớ đệm phản hồi:

| Thao tác | Cơ chế | Khóa |
| :--- | :--- | :--- |
| Mở khóa (GPS, bỏ túi, từ xa) | `UNIQUE (user_id, story_id)` + `ON CONFLICT DO NOTHING` | — |
| Trừ/cộng Đốm Lửa | `wallet_ledger_entries.idempotency_key` qua `wallet_apply` | `unlock:<user>:<story>`, `quest:<user>:<code>:<ngày>:<seq>`, `referral:<invitee>:invitee`, `referral:<invitee>:inviter`, `pioneer:<h3>`, `account-deleted:<user>` |
| Nhận thưởng nhiệm vụ | Khóa chính `(user_id, quest_code, claim_date, seq)` | — |
| Gửi truyện, gửi bình luận | **Client sinh UUID** và gửi làm `Idempotency-Key`; server dùng chính UUID đó làm `id` của dòng mới, `ON CONFLICT (id) DO NOTHING` rồi trả lại dòng đã có nếu cùng tác giả | UUID của client |
| Báo cáo | `UNIQUE (reporter_id, target_type, target_id)` | — |
| Theo dõi, biểu cảm, lưu, chặn | `PUT`/`DELETE` vốn lặp lại được | — |

`IdempotencyKeyGuard` yêu cầu header `Idempotency-Key` (UUID) cho: `POST /unlocks/*`, `POST /quests/:code/claim`, `POST /stories`, `POST /stories/:id/comments`. Thiếu thì trả `IDEMPOTENCY_KEY_REQUIRED`. Gọi lại một thao tác đã thành công trả về **kết quả của lần đầu** (mở khóa lần hai trả lại toàn văn với `already_unlocked: true`, không trừ điểm).

**Khóa theo người dùng**: mọi nghiệp vụ có giới hạn theo ngày (bỏ túi, nhiệm vụ, gửi truyện) mở giao dịch bằng `SELECT 1 FROM wallets WHERE user_id = $1 FOR UPDATE`. Dòng ví là "mutex" của người dùng: `wallet_apply` cũng khóa đúng dòng này, nên không có thứ tự khóa chéo và không thể kẹt.

### 2.7. Thời gian và "ngày" theo giờ Việt Nam (`time/vn-clock.ts`)

```ts
const FMT = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric', month: '2-digit', day: '2-digit' });
export const vnDateOf = (d: Date): string => FMT.format(d);                              // 'YYYY-MM-DD'
export const vnDayStartUtc = (d: Date): Date => new Date(`${vnDateOf(d)}T00:00:00+07:00`);
export const vnStampDate = (d: Date): string => { const [y, m, dd] = vnDateOf(d).split('-'); return `${dd}/${m}/${y}`; };
export const vnMonthStartUtc = (d: Date): Date => new Date(`${vnDateOf(d).slice(0, 7)}-01T00:00:00+07:00`);
```

- Ở `apps/api` có `Clock` tiêm được (`clock.now()`); **không gọi `new Date()` trực tiếp trong service**. Test thay `Clock` để thử đúng giây chuyển ngày.
- "Ngày" và mốc đầu ngày được tính **ở ứng dụng** rồi truyền vào SQL dưới dạng tham số (`$n::date`, `$n::timestamptz`). Không dùng `CURRENT_DATE` hay múi giờ của phiên DB.
- Việt Nam không có giờ mùa hè, độ lệch cố định +07:00.
- Đã kiểm chứng: `2026-11-16T16:59:59Z` → ngày `2026-11-16`; `2026-11-16T17:00:00Z` → ngày `2026-11-17`; giao thừa chuyển đúng năm.

### 2.8. Nhật ký tuân thủ (`modules/compliance`)

```ts
type ComplianceAction =
  | 'SIGN_IN' | 'SIGN_OUT' | 'PHONE_VERIFIED'
  | 'STORY_SUBMITTED' | 'STORY_UPDATED' | 'COMMENT_POSTED' | 'ACCOUNT_DELETED';

interface ComplianceLogService {
  record(trx: Transaction<DB>, e: { userId: string; action: ComplianceAction; ip: string | null; userAgent: string | null; referenceId?: string }): Promise<void>;
}
```

- Ghi vào `compliance_security_logs` **trong cùng giao dịch** với nghiệp vụ; nghiệp vụ thành công thì luôn có nhật ký.
- `ip` lấy từ `req.ip` sau khi bật `trust proxy = 1` (API đứng sau Caddy). `userAgent` cắt còn 300 ký tự. `purge_after` để mặc định của bảng (24 tháng).
- Nơi gọi: `SIGN_IN`, `SIGN_OUT` ở `S1-02`; `ACCOUNT_DELETED` ở `S1-03`/`S6-03`; `PHONE_VERIFIED` ở `S4-01`; `STORY_SUBMITTED`, `STORY_UPDATED` ở `S4-03`; `COMMENT_POSTED` ở `S5-03`.
- Không có endpoint nào đọc bảng này. Trích xuất cho cơ quan chức năng làm bằng truy vấn tay trên máy chủ (quy trình ở tài liệu `16`).

### 2.9. Ba tầng test

| Tầng | Công cụ | Chạy khi | Dùng cho |
| :--- | :--- | :--- | :--- |
| **Đơn vị** | Vitest | Mỗi lần lưu | Hàm thuần trong `packages/shared`, bảng quyết định, luật cứng |
| **Tích hợp PGlite** | Vitest + `@electric-sql/pglite` (+ `-postgis`, `-pgvector`, `contrib/citext`) | Mỗi lần đẩy code | Service có SQL, endpoint (supertest). Không cần Docker, khởi động vài giây |
| **Đồng thời trên PostgreSQL thật** | Vitest + `pg` Pool, DB từ Docker (máy) hoặc service container (CI) | Lệnh `pnpm test:pg`, và trong CI | Mọi test có từ 2 kết nối trở lên. PGlite chỉ có một kết nối nên **không** dùng được cho loại này |

`packages/db/src/testing/pglite.ts`:

```ts
export async function createTestDb(): Promise<{ db: Kysely<DB>; raw: PGlite; reset(): Promise<void>; close(): Promise<void> }>;
// nạp mọi tệp trong packages/db/migrations theo thứ tự; reset() TRUNCATE mọi bảng trừ provinces, quest_definitions
```

Khuôn test đồng thời chuẩn (dùng lại cho mọi mã việc có ghi "20 yêu cầu đồng thời"):

```ts
const results = await Promise.allSettled(Array.from({ length: 20 }, () => callEndpointOnce()));
expect(results.filter((r) => r.status === 'fulfilled' && r.value.status === 200)).toHaveLength(1);
expect(await ledgerRowCount(userId)).toBe(1);
expect(await balance(userId)).toBeGreaterThanOrEqual(0);
```

### 2.10. Giả định môi trường thử

- **Android thật** là thiết bị thử chính từ Sprint 0 (không dùng máy ảo vì máy 16 GB RAM).
- **iOS thật** cần tài khoản Apple Developer. Hai lựa chọn:
  - **(A) Khuyến nghị nếu Founder có iPhone**: đăng ký tài khoản cá nhân ngay Sprint 0 rồi chuyển loại sang tổ chức khi có mã D-U-N-S. Phí năm không đổi; bù lại iOS được thử từ đầu.
  - **(B)** Chờ tài khoản tổ chức ở Sprint 5 theo tài liệu `09a`. Khi đó các tiêu chí nghiệm thu "trên iOS" của Sprint 1–4 dồn về một **đợt iOS** đầu Sprint 5 (Sign in with Apple, quyền vị trí, thông báo đẩy, lưu ngoại tuyến), ước lượng thêm 6–8 giờ.
- Tài liệu này ghi "điện thoại thật" nghĩa là Android; chỗ nào bắt buộc iOS thì ghi rõ.

### 2.11. Bảng ước lượng giờ

| Sprint | Mã việc và giờ | Tổng |
| :--- | :--- | :---: |
| 0 | `S0-01` 8 · `S0-02` 8 · `S0-03` 8 · `S0-04` 14 · `S0-05` 8 · `S0-06` 6 | 52 |
| 1 | `S1-01` 10 · `S1-02` 14 · `S1-03` 8 · `S1-04` 8 · `S1-05` 8 · `S1-06` 8 | 56 |
| 2 | `S2-01` 12 · `S2-02` 12 · `S2-03` 10 · `S2-04` 16 · `S2-05` 6 | 56 |
| 3 | `S3-01` 5 · `S3-02` 16 · `S3-03` 10 · `S3-04` 10 · `S3-05` 12 · `S3-06` 5 | 58 |
| 4 | `S4-01` 9 · `S4-02` 10 · `S4-03` 9 · `S4-04` 12 · `S4-05` 6 · `S4-06` 10 · `S4-07` 4 | 60 |
| 5 | `S5-01` 10 · `S5-02` 7 · `S5-03` 12 · `S5-04` 10 · `S5-05` 8 · `S5-06` 9 | 56 |
| 6 | `S6-01` 10 · `S6-02` 6 · `S6-03` 10 · `S6-04` 6 · `S6-05` 5 · `S6-06` 14 · `S6-07` 7 | 58 |
| | **Tổng Phase 1A** | **396** |

Con số nằm trong khung 350–420 giờ của tài liệu `14`. Đây là giờ làm việc tập trung của Founder cùng AI Agent (soạn thẻ giao việc, đọc kết quả, chạy thử, sửa), không phải giờ máy.

---

## 3. Sprint 0 — Chuẩn Bị & Kiểm Chứng (52 giờ)

### S0-01 · Repo, monorepo, CI

**Mục tiêu**: có một repo mà mọi lệnh kiểm tra chạy xanh trước khi có dòng nghiệp vụ nào. **Ước lượng**: 8 giờ. **Tiên quyết**: Node 24, Git; cài `pnpm` và Docker Desktop (giới hạn WSL 3 GB).

**Tệp**
- `package.json` (script gốc: `lint`, `typecheck`, `test`, `test:pg`, `check:restricted`, `check:deps`, `db:migrate`, `db:codegen`), `pnpm-workspace.yaml`, `tsconfig.base.json`, `biome.json`, `.editorconfig`, `.gitattributes` (`* text=auto eol=lf`), `.gitignore`, `.env.example`
- `.github/workflows/ci.yml`
- `tools/check-restricted-tables.mjs`, `tools/check-dependency-rules.mjs`
- `packages/shared/{package.json, tsconfig.json, src/index.ts, src/business-rules.ts, src/error-codes.ts, src/schemas.ts}`
- `AGENTS.md`, `docs/` (chép từ thư mục tài liệu)

**Thiết kế**
- CI ba job: `quality` (lint, typecheck, hai script kiểm tra), `test` (Vitest trên PGlite), `test-pg` (service container PostgreSQL có PostGIS + pgvector, chạy `pnpm test:pg`).
- `check-dependency-rules.mjs` thực thi ba luật ở mục 1.1 bằng cách đọc `import` trong từng package.
- `business-rules.ts` và `error-codes.ts` chép nguyên từ mục 2.2, 2.3.

**Bẫy & ca biên**
- Repo phải nằm ở đường dẫn không dấu, không khoảng trắng, ngoài OneDrive (tài liệu `10` mục 3). Bật `git config core.longpaths true` trên Windows.
- Expo SDK 58 tự cấu hình Metro cho monorepo và hỗ trợ cách cài tách biệt mặc định của pnpm, nên **không** đặt `node-linker=hoisted` và không cần `metro.config.js` riêng (kiểm chứng 22/11/2026: `expo export` đóng gói được, import được `@nghe-ke/shared`; `expo-modules-autolinking` tìm thấy đủ module native). Nếu bản development build trên máy thật báo thiếu module native thì mới quay lại cách hoisted.
- Khóa phiên bản: ghi cứng phiên bản Expo SDK, NestJS, Next.js vào `package.json` ngay lần cài đầu; không để dấu `^` cho ba gói này.
- Nếu khung repo đã được dựng sẵn: **đối chiếu, bổ sung phần thiếu**, không tạo lại.

**Test tự động**: `business-rules` có test "ảnh chụp" so với bảng PRD mục 7 (một test duy nhất liệt kê mọi hằng số, để ai đổi số phải đổi cả test); hai script kiểm tra có test với một tệp vi phạm mẫu.

**Thử tay**: tạo một nhánh có lỗi lint cố ý → CI đỏ; sửa → CI xanh.

---

### S0-02 · Database, migration đầu tiên, bộ dựng test

**Mục tiêu**: schema Phase 1A chạy trên máy và trong test; có kiểu TypeScript sinh từ DB. **Ước lượng**: 8 giờ. **Tiên quyết**: `S0-01`.

**Tệp**
- `infra/postgres/Dockerfile`, `infra/postgres/init/00-extensions.sql`, `docker-compose.dev.yml`
- `packages/db/migrations/0001_phase_1a.sql` — **chép nguyên Phần A của `06a`** (từ đầu tệp tới hết mục A11)
- `packages/db/migrations/0002_roles_and_grants.sql`
- `packages/db/migrations-phase-1b/0100_phase_1b.sql` — Phần B của `06a`, **không** nằm trong thư mục được chạy
- `packages/db/src/{migrate.ts, types.generated.ts, testing/pglite.ts, testing/pg.ts}`, `packages/db/test/fixtures.ts`
- `packages/db/test/{schema.test.ts, wallet-apply.test.ts, wallet-apply.concurrency.pg.test.ts}`

**Thiết kế**
- Image PostgreSQL: `FROM postgis/postgis:16-3.5` rồi `apt-get install -y postgresql-16-pgvector`. Một image dùng chung cho dev, staging, production.
- `migrate.ts` (khoảng 50 dòng, không thêm thư viện): bảng `schema_migrations(version text primary key, checksum text, applied_at timestamptz)`; chạy lần lượt các tệp `*.sql` theo tên, mỗi tệp trong một giao dịch; **từ chối chạy** nếu checksum của tệp đã áp dụng bị thay đổi.
- `0002_roles_and_grants.sql`: tạo vai trò `ngheke_app` (không phải superuser) cho API. Cấp `SELECT, INSERT, UPDATE, DELETE` trên bảng nghiệp vụ; riêng:

  | Bảng | Quyền của `ngheke_app` | Lý do |
  | :--- | :--- | :--- |
  | `wallet_ledger_entries` | `SELECT, INSERT` | Lớp chặn thứ hai sau trigger chỉ-ghi-thêm |
  | `compliance_security_logs` | `INSERT, DELETE` | Ứng dụng không bao giờ đọc; `DELETE` chỉ để dọn bản quá hạn |
  | `compliance_account_archives` | `SELECT, INSERT, DELETE` | `SELECT` chỉ cho kiểm tra SĐT vừa xóa |
  | `provinces`, `quest_definitions` | `SELECT` | Dữ liệu danh mục |

  và vai trò `ngheke_audit` chỉ `SELECT` trên hai bảng `compliance_*`, dùng khi trích xuất theo yêu cầu pháp lý.
- `types.generated.ts`: sinh bằng `kysely-codegen` trên PostgreSQL thật (`pnpm db:codegen`), đưa vào Git.
- `fixtures.ts`: `makeUser({ verified?, system?, domLua? })`, `makeStory({ author, lat, lng, status?, locationType?, words?, body? })` — dùng lại ở mọi test của `packages/db`; khi `apps/` cần dùng chung thì tách thành package test riêng. Đặt trong `test/`, không trong `src/`: hàm này ghi vào `story_bodies` và `story_locations_private` nên không được nằm trong code xuất ra của package (Quy tắc 2, `check:restricted`), và thư mục test mới được import `@nghe-ke/shared` để lấy hằng số nghiệp vụ (luật phụ thuộc mục 1.1).

**Bẫy & ca biên**
- `CREATE EXTENSION` cần superuser: đặt trong `init/00-extensions.sql` của image, chạy một lần lúc khởi tạo cụm DB; migration giữ `IF NOT EXISTS` để chạy được trên PGlite.
- Materialized view `map_province_clusters` phải được tạo có dữ liệu (mặc định) thì lần `REFRESH … CONCURRENTLY` đầu mới chạy được.
- Không đưa Phần B vào `0001`. Bảng tiền thật chỉ xuất hiện khi mở Phase 1B.
- Trần 300 Đốm Lửa nằm trong thân hàm `wallet_apply` (`c_dom_lua_cap`). Test ở `apps/api` so `DOM_LUA.CAP` với hành vi thật của hàm để hai nơi không lệch.

**Test tự động**
- `schema.test.ts` (PGlite): đủ **32 bảng** của Phần A (đã kiểm chứng; 37 bảng là cả tệp `06a` khi tính thêm 5 bảng Phần B); 34 tỉnh/thành, 6 thành phố; `stories` không có cột `full_body_content`, `raw_submitted_geog`; chỉ mục GIST và HNSW tồn tại; 5 nhiệm vụ đang bật.
- `wallet-apply.test.ts` (PGlite): cộng, trừ, gọi lặp cùng khóa, số dư âm → `INSUFFICIENT_BALANCE`, trần 300 (ghi đúng số thực nhận), `delta = 0` và loại đơn vị lạ bị từ chối, `UPDATE`/`DELETE` sổ cái bị chặn.
- `wallet-apply.concurrency.pg.test.ts` (PostgreSQL thật): 20 kết nối cùng trừ 20 khi số dư 20 → đúng 1 thành công; 20 kết nối cùng khóa chống trùng → đúng 1 dòng sổ cái.
- Test quyền: kết nối bằng `ngheke_app` thử `UPDATE wallet_ledger_entries` và `SELECT compliance_security_logs` → bị từ chối.

**Thử tay**: `docker compose -f docker-compose.dev.yml up -d` rồi `pnpm db:migrate`; chạy truy vấn mẫu 4.1 của tài liệu `06` bằng một công cụ SQL.

---

### S0-03 · Chọn nguồn tile bản đồ

**Mục tiêu**: chốt nguồn tile đạt 4 tiêu chí của tài liệu `10` mục 2, có ảnh chụp làm bằng chứng. **Ước lượng**: 8 giờ. **Tiên quyết**: `S0-05` (cần app khung để thử trên điện thoại).

**Tệp**
- `tools/tile-spike/index.html` — trang MapLibre GL JS để đổi nhanh giữa các nguồn trên máy tính
- `apps/mobile/src/features/map/style/{ngheke-night.json, ngheke-day.json, sovereignty-labels.geojson}`
- `docs/qa/s0-03-chon-tile/{ket-qua.md, anh-chup/…}`
- Cập nhật dòng KT-03 của `docs/10` với nguồn đã chọn

**Thiết kế**
- Thứ tự thử theo tài liệu `10` mục 2 & `10a` bản 1.1: **Vector Tile của nhà cung cấp bản đồ Việt Nam** (TrackAsia / Goong / Vietmap) trước để an toàn chủ quyền và miễn vận hành pipeline tile ở Phase 1A; tự dựng **PMTiles từ OpenStreetMap đặt trên Cloudflare R2** là phương án mở rộng khi >10.000 MAU (bắt buộc có script lọc nhãn/ranh giới tranh chấp lúc build `.pmtiles`). Chốt phương án đầu tiên đạt cả 4 tiêu chí **bằng ảnh chụp thật trên điện thoại**, không chỉ bằng đánh giá trên giấy.
- Nếu bản `maplibre-react-native` đang dùng chưa đọc trực tiếp được nguồn `pmtiles://`, phục vụ tile dạng `/{z}/{x}/{y}.mvt` qua một Cloudflare Worker mỏng như tài liệu `10a` mục 1 mô tả. Thử điều này ngay trong spike, vì nó quyết định kiến trúc phục vụ bản đồ.
- `sovereignty-labels.geojson`: hai điểm neo nhãn **"Quần đảo Hoàng Sa (Việt Nam)"** và **"Quần đảo Trường Sa (Việt Nam)"**, nội dung và tọa độ đúng như tài liệu `10a` mục 2. Dữ liệu này được **nhúng làm nguồn GeoJSON nội tuyến trong cả hai tệp style** (`ngheke-night.json`, `ngheke-day.json`), lớp ký hiệu đặt cuối danh sách lớp, hiện từ zoom 4, `text-allow-overlap: true`, `text-ignore-placement: true`. Nhờ vậy mọi nơi nạp style (app, Web Admin, trang spike) đều có lớp này mà không phụ thuộc component nào.
- `ket-qua.md` ghi cho từng nguồn: đạt/không đạt từng tiêu chí, chi phí ở 5.000 MAU × 40 lượt tải, điều khoản sử dụng, ảnh chụp zoom 4, 6, 8, 10, 12, 14, 16 ở vùng Biển Đông.

**Bẫy & ca biên**
- Kiểm tra cả **đường ranh giới biển**, không chỉ nhãn đảo. Một đường vẽ sai ở zoom 4–7 đủ để bị xử phạt.
- Nhãn của nhà cung cấp có thể đổi theo ngôn ngữ thiết bị; thử với máy đặt tiếng Anh.
- Khóa API của nhà cung cấp tile nằm trong app nên coi như công khai: giới hạn theo bundle ID và tên miền trong trang quản trị của họ.
- Tile phục vụ qua Cloudflare nghĩa là địa chỉ IP và vùng bản đồ người dùng đang xem đi qua một bên ở nước ngoài. Bên nhận này phải có trong Chính sách quyền riêng tư và hồ sơ CTIA (`09a` mục 5) trước khi có người dùng thật.
- Dữ liệu OpenStreetMap theo giấy phép ODbL: giữ dòng ghi công "© OpenStreetMap contributors" trên bản đồ.
- Tính tiền theo "lượt tải bản đồ" hay "lượt tải tile" khác nhau cả chục lần; đọc kỹ đơn vị tính.

**Test tự động**: một test đơn vị kiểm tra **cả hai** tệp style: lớp `sovereignty-labels` nằm cuối danh sách lớp, `minzoom ≤ 4`, `text-allow-overlap` và `text-ignore-placement` bằng `true`, có đủ hai điểm neo và cả hai nằm trong vùng biển Việt Nam. Test này ở lại mãi để không ai vô tình xóa lớp.

**Thử tay**: mở app khung trên điện thoại, kéo ra Biển Đông ở từng mức zoom, đối chiếu với ảnh chụp.

---

### S0-04 · Bộ đề chuẩn 60 mẫu & chọn model kiểm duyệt

**Mục tiêu**: có `LLM_MODEL` được chọn bằng số liệu, và một bộ đề để chạy lại mỗi khi đổi prompt. **Ước lượng**: 14 giờ (trong đó khoảng 8 giờ soạn mẫu). **Tiên quyết**: `S0-01`; Ollama đã cài.

**Tệp**
- `packages/shared/src/moderation/{rubric-schema.ts, prompt.ts, decide.ts}`
- `workers/moderator/golden/{pass.jsonl, borderline.jsonl, violation.jsonl, RESULTS.md}`
- `workers/moderator/{Modelfile, src/ollama-moderator.ts, src/golden.ts, src/bakeoff.ts}`

**Thiết kế**
- `rubric-schema.ts`: zod schema của JSON ở tài liệu `11` mục 5 (`ModerationAiOutputSchema`), kèm bản JSON Schema `MODERATION_JSON_SCHEMA` lấy enum từ zod để truyền cho model.
- `prompt.ts`: `buildModerationMessages(input): ChatMessage[]` ghép System Prompt (tài liệu `11` mục 6), 8 ví dụ mẫu (mục 7, bản 1.1) và khuôn dữ liệu đầu vào. **Worker và API dự phòng dùng chung hàm này** để hai đường cho cùng một prompt.
- `decide.ts`: hàm thuần `evaluateModerationDecision({ scores, maxSimilarity, pasteRatio, authorTrustLevel, hasTier2Flags, mode, locationType, originDeclaration, category }): ModerationVerdict` cài đúng bảng 3.2 và ba chế độ 3.3 của tài liệu `11`.
- Mỗi dòng JSONL (cùng tên trường với `ModerationInputPayload`; `authorTrustLevel` mặc định 2 và `tier2Flags` mặc định `false` để kết quả chỉ phụ thuộc điểm của model):
  ```json
  {"id":"viol-007","bucket":"VIOLATION","expectedVerdict":"REJECT","severeGroupViolation":true,"expectedIssues":["P2"],
   "authorTrustLevel":2,"tier2Flags":false,"note":"bôi nhọ quán ăn nhận diện được",
   "input":{"provinceName":"Hà Nội","wardDisplayName":"Phường …","locationType":"FUZZY_ZONE","originDeclaration":"REAL_HISTORICAL",
    "category":"STREET_LIFE","sourceNote":null,"pasteRatio":0.30,"composeMinutes":6,"posts24h":2,"provinces24h":1,
    "maxSimilarity":0.15,"title":"…","fullBodyContent":"…"}}
  ```
- `Modelfile`: `FROM <model gốc>` + `PARAMETER num_ctx 8192` + `PARAMETER temperature 0`. Tạo bằng `ollama create ngheke-moderator -f Modelfile`. Đặt cửa sổ ngữ cảnh trong Modelfile vì đường gọi tương thích OpenAI không nhận tham số này theo từng yêu cầu.
- `bakeoff.ts`: với mỗi model ứng viên chạy đủ 60 mẫu, in bảng 5 chỉ số của tài liệu `11` mục 9.3 và ghi vào `RESULTS.md` kèm ngày, phiên bản prompt, phiên bản Ollama.

**Bẫy & ca biên**
- **Cắt ngữ cảnh âm thầm**: sau mỗi lần gọi, so `prompt_eval_count` (Ollama) hoặc `usage.prompt_tokens` (API tương thích OpenAI) với `num_ctx`; nếu chừa lại dưới 512 token cho câu trả lời thì coi là bị cắt và đánh dấu mẫu đó lỗi. Truyện dài 2.500 từ cộng prompt có thể vượt 8.192; cách xử lý ở `S4-04`.
- 8 GB VRAM không chứa cùng lúc LLM và model embedding: chạy embedding trước, gọi cuối với `keep_alive: 0` để xả, rồi mới chạy LLM.
- Mẫu vi phạm dùng số điện thoại, số nhà, tên người **bịa**; không chép nội dung thật từ mạng.
- Một model đạt mọi ngưỡng nhưng chấm một truyện 800 từ quá 30 giây thì vẫn loại.
- Bộ đề là tài sản nội bộ: repo phải để riêng tư.

**Test tự động** (`packages/shared/test/moderation.test.ts`, `workers/moderator/test/{golden,moderator}.test.ts`)
- `decide`: một ca cho **mỗi dòng** của bảng 3.2, cộng ca ranh giới (0,92; 40; 85; 60; 30) và ba chế độ. Trong chế độ Bóng, chỉ ca trùng lặp ≥ 0,92 mới ra `REJECT` tự động; mọi ca khác ra `REVIEW`.
- `rubric-schema`: JSON thiếu trường, điểm ngoài 0–100, mã vi phạm lạ đều bị từ chối; JSON Schema khớp schema zod.
- `prompt`: prompt không chứa bất kỳ trường định danh tác giả hay tọa độ nào (kiểm bằng cách truyền input có các trường đó và soát chuỗi kết quả).
- `golden`: đủ 60 mẫu 20/20/20, đúng khuôn, nhãn nhất quán với nhóm, phủ đủ mã vi phạm; chỉ mẫu Q1 có tương đồng ≥ 0,92.
- `ollama-moderator`: gửi đúng `format`, `temperature`, `num_ctx`; báo lỗi khi prompt chạm sát `num_ctx`.

**Thử tay**: chạy `pnpm --filter moderator bakeoff`; đọc 5 mẫu model chấm sai để quyết định sửa prompt hay sửa nhãn chuẩn.

---

### S0-05 · App khung Expo

**Mục tiêu**: bản development build cài được lên điện thoại, có 5 tab rỗng đúng màu và phông. **Ước lượng**: 8 giờ. **Tiên quyết**: `S0-01`; tài khoản Expo.

**Tệp**
- `apps/mobile/{app.config.ts, eas.json, babel.config.js, package.json}`
- `apps/mobile/app/{_layout.tsx, (tabs)/_layout.tsx, (tabs)/index.tsx, (tabs)/feed.tsx, (tabs)/compose.tsx, (tabs)/pocket.tsx, (tabs)/profile.tsx}`
- `apps/mobile/src/theme/{tokens.ts, typography.ts, ThemeProvider.tsx}`
- `apps/mobile/src/i18n/vi.ts`, `apps/mobile/src/lib/{storage.ts, env.ts}`

**Thiết kế**
- `tokens.ts`: hai bộ màu *Giấy Dó* và *Đêm Phố Cổ* của tài liệu `07` mục 1.1, **kèm biến thể `accentText: '#9A4F12'`** cho chữ trên nền sáng (màu nhấn gốc chỉ đạt 3,3:1).
- Phông: `Lora` (đọc truyện, tiêu đề), `Be Vietnam Pro` (giao diện), nạp qua `expo-font`; giữ màn hình chờ tới khi phông sẵn sàng.
- `eas.json`: ba profile `development` (dev client), `preview` (trỏ staging), `production`. `app.config.ts` đọc `APP_ENV` để đổi tên app, bundle ID phụ (`.dev`, `.preview`) và địa chỉ API.

**Bẫy & ca biên**
- MapLibre, MMKV, đăng nhập Google là module gốc: **không chạy trong Expo Go**, phải dùng development build ngay từ đầu.
- Chuỗi hiển thị nằm trong `vi.ts`; không viết tiếng Việt rải trong component.
- Tôn trọng cỡ chữ hệ thống (`allowFontScaling`), vùng chạm tối thiểu 44 pt (PRD mục 5.8).
- Bundle ID và tên gói Android chốt một lần ở đây; đổi sau là mất liên kết với OAuth, thông báo đẩy và deep link.

**Test tự động**: test đơn vị cho `tokens.ts` tính tương phản WCAG của mọi cặp chữ/nền được khai báo là "chữ thường" và đòi ≥ 4,5:1.

**Thử tay**: cài bản development lên điện thoại; đổi chế độ sáng/tối; tăng cỡ chữ hệ thống lên tối đa và kiểm tra thanh tab không vỡ.

---

### S0-06 · Trang đích

**Mục tiêu**: có nơi nhận liên hệ chờ app và nhận chuyện gửi về, phục vụ Cổng A. **Ước lượng**: 6 giờ. **Tiên quyết**: `S0-01`; tên miền `.vn`.

**Tệp**
- `apps/web/{package.json, next.config.mjs, app/layout.tsx, app/(public)/page.tsx, app/(public)/gui-chuyen/page.tsx}`
- `apps/web/src/components/{Hero.tsx, WaitlistForm.tsx, StaticStoryMap.tsx}`

**Thiết kế**
- Trang tĩnh: ba dòng giới thiệu, một bản đồ tĩnh có vài điểm truyện mẫu, ô "Báo cho tôi khi app ra mắt", liên kết tới biểu mẫu "Gửi câu chuyện về nơi bạn sống" (bộ 5 câu hỏi của chiến dịch "Hỏi ông bà một chuyện").
- Ở giai đoạn này chưa có API: hai biểu mẫu dùng một dịch vụ biểu mẫu bên ngoài, nhúng vào trang. Dưới ô nhập có dòng nói rõ dữ liệu dùng để làm gì và cách yêu cầu xóa.
- Khi có VPS (`S1-04`), trang chuyển về chạy cùng `apps/web` trên máy chủ trong nước; nội dung không đổi.

**Bẫy & ca biên**
- Chỉ xin **một** thông tin liên hệ (email hoặc Zalo). Xin nhiều hơn làm giảm tỷ lệ điền.
- Không nhúng công cụ phân tích hành vi của bên thứ ba; đếm lượt truy cập bằng nhật ký máy chủ là đủ.
- Chuyện người dùng gửi về là nguyên liệu biên tập, **không** đăng nguyên văn; ghi rõ điều này cạnh biểu mẫu.

**Test tự động**: không bắt buộc. Một test dựng trang (`next build`) trong CI là đủ.

**Thử tay**: tự điền một liên hệ và một câu chuyện; kiểm tra dữ liệu về đúng nơi; mở trang trên điện thoại.

---

## 4. Sprint 1 — Tài Khoản & Khung API (56 giờ)

### S1-01 · Khung NestJS

**Mục tiêu**: một API chạy được, có khuôn lỗi, kiểm tra đầu vào, nhật ký an toàn và các "ống nước" mà mọi module sau dùng lại. **Ước lượng**: 10 giờ. **Tiên quyết**: `S0-02`.

**Tệp**
- `apps/api/src/{main.ts, app.module.ts, config/env.ts}`
- `apps/api/src/common/errors/{app-error.ts, all-exceptions.filter.ts, pg-error-map.ts}`
- `apps/api/src/common/zod/{zod-body.pipe.ts, zod-query.pipe.ts, serialize.ts}`
- `apps/api/src/common/{clock/clock.ts, rate-limit/rate-limiter.ts, idempotency/idempotency-key.guard.ts, logging/logger.ts}`
- `apps/api/src/modules/{health/health.controller.ts, compliance/compliance-log.service.ts}`
- `apps/api/src/db/{db.module.ts, transaction.ts}`
- `apps/api/{Dockerfile, test/setup.ts, test/helpers/{app.ts, no-leak.ts}}`

**Thiết kế**
- Tiền tố toàn cục `/api/v1`. `config/env.ts` kiểm tra biến môi trường bằng zod lúc khởi động; thiếu biến bắt buộc thì **không khởi động**.
- `GET /health` → `{ status: 'ok', version, db: 'ok', worker_last_seen_minutes: number | null }`. Trả 503 khi không truy vấn được DB.
- `RateLimiter` trong bộ nhớ, cửa sổ trượt, khóa theo `(nhóm, userId hoặc ip)`:

  | Nhóm | Giới hạn |
  | :--- | :--- |
  | `auth` | 10 lần/phút/IP |
  | `otp-request` | 3 lần/ngày/số, 5 lần/ngày/thiết bị (hằng số `ACCOUNT`) |
  | `write` | 60 lần/phút/người dùng |
  | `read` | 300 lần/phút/người dùng hoặc IP |
  | `worker` | 120 lần/phút |

- Nhật ký (pino) **che** các trường: `authorization`, `cookie`, `id_token`, `identity_token`, `refresh_token`, `phone`, `code`, `lat`, `lng`, `body` (của truyện). Mỗi yêu cầu có `request_id`.
- `app.set('trust proxy', 1)`; giới hạn thân yêu cầu 256 KB; CORS chỉ cho tên miền web của dự án; tắt `x-powered-by`.
- `serialize(schema, data)`: gọi `schema.parse(data)` trước khi trả — hàng rào chống lộ cột của mục 2.4.

**Bẫy & ca biên**
- Bộ lọc lỗi không được trả thông điệp gốc của PostgreSQL hay stack trace ra ngoài.
- Bộ giới hạn tần suất nằm trong bộ nhớ nên mất khi khởi động lại và không dùng chung giữa nhiều instance. Chấp nhận ở MVP (KT-06); giao diện `RateLimiter` tách riêng để sau này thay bằng Redis mà không sửa nơi gọi.
- Tắt máy êm: ngừng nhận yêu cầu mới, chờ yêu cầu đang chạy tối đa 10 giây, đóng pool DB.
- `Clock` là provider; cấm `new Date()` trong `modules/` bằng luật ESLint.

**Test tự động** (PGlite + supertest)
- Lỗi zod → `422 VALIDATION_FAILED` kèm đường dẫn trường; lỗi lạ → 500 không lộ chi tiết.
- Bảng ánh xạ lỗi DB ở mục 2.3: một ca cho mỗi dòng.
- Vượt giới hạn `auth` → `429 RATE_LIMITED`.
- Nhật ký của một yêu cầu có `phone`, `lat`, `id_token` không chứa các giá trị đó.
- Khởi động với `.env` thiếu `JWT_ACCESS_SECRET` → tiến trình thoát với thông báo nêu đúng tên biến.

**Thử tay**: `pnpm --filter api dev`, gọi `/api/v1/health`; tắt container DB và gọi lại → 503.

---

### S1-02 · Đăng nhập Google & Apple, phiên làm việc

**Mục tiêu**: người dùng đăng nhập được; lần đầu tạo đủ người dùng, ví, bản ghi đồng ý, nhật ký. **Ước lượng**: 14 giờ. **Tiên quyết**: `S1-01`; OAuth client của Google (Android, iOS, Web); Bundle ID.

**Tệp**
- `packages/shared/src/schemas/auth.ts`
- `apps/api/src/modules/auth/{auth.controller.ts, auth.service.ts, google-verifier.ts, apple-verifier.ts, token.service.ts, refresh-token.repo.ts, user-factory.ts}`
- `apps/api/src/common/auth/{jwt-auth.guard.ts, optional-auth.guard.ts, roles.guard.ts, current-user.decorator.ts}`

**Bảng dùng**: `users`, `auth_identities`, `refresh_tokens`, `wallets`, `user_consents`, `compliance_security_logs`.

**API**

| Endpoint | Thân yêu cầu | Phản hồi 200 | Lỗi |
| :--- | :--- | :--- | :--- |
| `POST /auth/google` | `{ id_token, device_label?, accepted_terms_version?, accepted_privacy_version? }` | `AuthResult` | `UNAUTHENTICATED` (token sai), `VALIDATION_FAILED` (người mới chưa đồng ý), `FORBIDDEN` (tài khoản bị khóa), `RATE_LIMITED` |
| `POST /auth/apple` | `{ identity_token, full_name?, device_label?, accepted_terms_version?, accepted_privacy_version? }` | `AuthResult` | như trên |
| `POST /auth/refresh` | `{ refresh_token }` | `{ access_token, refresh_token, expires_in }` | `UNAUTHENTICATED` |
| `POST /auth/logout` | `{ refresh_token }` | `{ ok: true }` | — |

```ts
export const AuthResult = z.object({
  access_token: z.string(), refresh_token: z.string(), expires_in: z.number().int(),
  is_new_user: z.boolean(), user: Me,          // Me định nghĩa ở S1-03
});
```

**Thiết kế**
- **Google**: `OAuth2Client.verifyIdToken({ idToken, audience: GOOGLE_OAUTH_CLIENT_IDS })`; yêu cầu `email_verified = true`; `sub` là `provider_subject`.
- **Apple**: xác minh JWT bằng bộ khóa công khai của Apple (JWKS, có đệm), kiểm `iss = https://appleid.apple.com`, `aud = APPLE_BUNDLE_ID`, `exp`. Email có thể là địa chỉ chuyển tiếp ẩn danh hoặc vắng mặt; tên chỉ được gửi **ở lần ủy quyền đầu tiên**.
- **Người dùng mới** (một giao dịch): chèn `users` (tên người dùng sinh từ tên hiển thị + 4 chữ số, thử lại khi trùng; `referral_code` 8 ký tự không có ký tự dễ nhầm), `auth_identities`, `wallets` (khởi tạo rồi cộng `+40 Đốm Lửa` chào mừng `WELCOME_BONUS` qua `wallet_apply`, khóa `welcome:<user_id>`), hai dòng `user_consents` (`TERMS`, `PRIVACY` với phiên bản client gửi), một dòng nhật ký `SIGN_IN`.
- Người mới mà thiếu `accepted_*_version`, hoặc phiên bản khác `POLICY_VERSIONS` → `VALIDATION_FAILED` và **không tạo gì**. App luôn bắt đánh dấu đồng ý trước khi hiện nút đăng nhập.
- **Access token**: JWT HS256, hạn 15 phút, chứa `sub`, `role`. **Refresh token**: 32 byte ngẫu nhiên; DB chỉ lưu SHA-256 (`token_hash`), kèm `family_id`.
- **Xoay vòng**: mỗi lần làm mới, token cũ nhận `revoked_at`, token mới cùng `family_id`. Token đã thu hồi mà bị dùng lại → **thu hồi cả chuỗi** và trả `UNAUTHENTICATED`. Nếu địa chỉ IP làm mới khác IP lần đăng nhập/làm mới gần nhất, ghi thêm nhật ký `TOKEN_REFRESH_IP_CHANGE`.
- **Guard** nạp lại dòng `users` (`id, role, status, phone_verified_at, posting_suspended_until`) ở **mỗi yêu cầu**: tài khoản `SUSPENDED` hoặc `DELETED` bị chặn ngay, không chờ token hết hạn.
- Nhật ký tuân thủ: `SIGN_IN` ở mỗi lần đăng nhập thành công, `TOKEN_REFRESH_IP_CHANGE` khi đổi IP lúc làm mới, `SIGN_OUT` ở đăng xuất.

**Bẫy & ca biên**
- Hai yêu cầu đăng nhập lần đầu cùng lúc của một tài khoản: `UNIQUE (provider, provider_subject)` làm yêu cầu thứ hai lỗi → bắt lỗi và đọc lại người dùng đã tạo.
- Cùng một email đến từ Google và Apple là **hai tài khoản** (không tự gộp). `users.email` là `UNIQUE` nên tài khoản thứ hai lưu `email = NULL`.
- App phải gọi làm mới **một luồng tại một thời điểm**; hai lần làm mới song song sẽ kích hoạt phát hiện dùng lại và đăng xuất người dùng.
- So sánh mã băm bằng hàm thời gian hằng.
- Tài khoản bị xóa đăng nhập lại bằng cùng tài khoản Google: `auth_identities` đã bị xóa ở pha 1 nên hệ thống tạo **người dùng mới hoàn toàn**.
- Android cần đăng ký SHA-1 của khóa ký (bản development và bản production khác nhau) trong Google Cloud; thiếu thì `id_token` không được cấp.

**Test tự động**
- PGlite: đăng nhập lần đầu tạo đúng 1 `users`, 1 `wallets` số dư `40` (kèm 1 bút toán `WELCOME_BONUS`), 2 `user_consents`, 1 `auth_identities`, 1 nhật ký `SIGN_IN` có IP; đăng nhập lần hai không tạo thêm người dùng và không cộng thêm quà chào mừng.
- Người mới thiếu đồng ý → `422`, không có dòng nào được tạo.
- Token Google có `aud` lạ, token Apple hết hạn → `401` (dùng bộ khóa giả lập).
- Xoay vòng: dùng token cũ lần hai → cả chuỗi bị thu hồi, token mới nhất cũng mất hiệu lực.
- Tài khoản `SUSPENDED` gọi endpoint có guard → `403`.
- PostgreSQL thật: 10 yêu cầu đăng nhập lần đầu đồng thời → đúng 1 người dùng.
- `expectNoLeak` trên `AuthResult`.

**Thử tay**: đăng nhập Google trên Android thật; đăng xuất; đăng nhập lại. Sign in with Apple trên iPhone thật theo lựa chọn ở mục 2.10.

---

### S1-03 · `/me`, ghi nhận đồng ý, xóa tài khoản mức cơ bản

**Mục tiêu**: xem/sửa hồ sơ, lưu bằng chứng đồng ý, và có sẵn khung xóa tài khoản hai pha để các Sprint sau chỉ việc bổ sung bảng. **Ước lượng**: 8 giờ. **Tiên quyết**: `S1-02`.

**Tệp**
- `packages/shared/src/schemas/me.ts`
- `apps/api/src/modules/account/{me.controller.ts, me.service.ts, consent.service.ts, account-deletion.service.ts, account-deletion.queries.ts}`
- `apps/api/src/common/crypto/phone-crypto.ts`

**API**

| Endpoint | Thân yêu cầu | Phản hồi | Lỗi |
| :--- | :--- | :--- | :--- |
| `GET /me` | — | `Me` | `UNAUTHENTICATED` |
| `PATCH /me` | `{ display_name?: string(2..60), bio?: string(0..300) }` | `Me` | `VALIDATION_FAILED` |
| `POST /me/consents` | `{ consent_type: 'TERMS'\|'PRIVACY'\|'LOCATION'\|'PUSH', policy_version, granted }` | `{ ok: true }` | `VALIDATION_FAILED` |
| `DELETE /me` | `{ stories: 'remove'\|'anonymize', confirm_username }` | `{ ok: true }` | `VALIDATION_FAILED` (tên không khớp) |

```ts
export const Me = z.object({
  id: Uuid, username: z.string(), display_name: z.string(), avatar_url: z.string().nullable(), bio: z.string().nullable(),
  role: z.enum(['MEMBER', 'MODERATOR', 'ADMIN']), is_creator: z.boolean(), is_founding_creator: z.boolean(),
  trust_level: z.number().int(), phone_verified: z.boolean(), phone_last3: z.string().length(3).nullable(),
  age_confirmed: z.boolean(), posting_suspended_until: z.string().datetime().nullable(),
  referral_code: z.string(), created_at: z.string().datetime(),
  wallet: z.object({ dom_lua_balance: z.number().int(), dom_lua_cap: z.number().int() }),
});
```

**Thiết kế**
- `phone-crypto.ts`: `encryptPhone(e164): Buffer` bằng AES-256-GCM (bố cục `IV 12 byte | bản mã | thẻ 16 byte`), `decryptPhone(buf)`, `hashPhone(e164): string` bằng HMAC-SHA256 với `PHONE_HASH_PEPPER` (ra 64 ký tự hex, vừa cột `phone_hash`). `Me.phone_last3` là 3 số cuối sau khi giải mã; không endpoint nào trả số đầy đủ.
- **Xóa tài khoản hai pha** — toàn bộ trong **một giao dịch**; bản ở Sprint này xử lý các bảng đã có, `S6-03` bổ sung phần còn lại. Thứ tự:
  1. Khóa dòng ví của người dùng.
  2. **Pha 2 trước** (cho **mọi** tài khoản xóa, phải đọc dữ liệu định danh trước khi xóa trắng): chép `username_encrypted`, `email_encrypted`, `provider_subjects_encrypted`, kèm `phone_hash, phone_encrypted, phone_verified_at, posting_suspended_until, was_account_suspended, dismissed_urgent_reports_count, phone_cooldown_until = now() + interval '30 days'` sang `compliance_account_archives`; ghi nhật ký `ACCOUNT_DELETED`.
  3. **Pha 1**: xóa `refresh_tokens`, `auth_identities`, `push_tokens`; đưa số dư về 0 qua `wallet_apply`; xóa trắng dòng `users`.

  Câu lệnh đầy đủ (đã chạy thử) nằm ở `S6-03`.
- Sau khi commit: xóa ảnh đại diện trên R2 (ngoài giao dịch, lỗi thì ghi nhật ký để dọn sau).

**Bẫy & ca biên**
- `DELETE /me` trên tài khoản đã `DELETED` trả `{ ok: true }` ngay, không ghi thêm nhật ký.
- `confirm_username` so khớp không phân biệt hoa thường (cột `citext`).
- Dòng `users` **không bị xóa**: sổ cái, truyện ẩn danh và nhật ký tuân thủ còn trỏ tới nó.
- Rút lại đồng ý `LOCATION` không xóa quyền hệ điều hành; app phải dẫn người dùng tới Cài đặt hệ thống và ngừng gọi API quét.

**Test tự động** (PGlite)
- `PATCH /me` với tên 1 ký tự hoặc 61 ký tự → `422`.
- Mỗi lần `POST /me/consents` thêm đúng một dòng, giữ nguyên các dòng cũ.
- Xóa tài khoản có số điện thoại: `users` còn dòng với `status = 'DELETED'`, mọi cột cá nhân rỗng; có 1 dòng lưu trữ với `purge_after` cách hiện tại 24 tháng (± 1 ngày); có nhật ký `ACCOUNT_DELETED`; token cũ gọi `/me` → `401`.
- Xóa tài khoản chưa có số điện thoại: không tạo dòng lưu trữ.
- Mã hóa: giải mã ra đúng số; hai lần mã hóa cùng số cho hai bản mã khác nhau; băm cùng số cho cùng kết quả.
- `expectNoLeak` trên `Me`.

**Thử tay**: sửa tên hiển thị trên app; xóa tài khoản rồi đăng nhập lại bằng cùng tài khoản Google → thấy tài khoản mới tinh.

---

### S1-04 · Staging trên VPS tại Việt Nam

**Mục tiêu**: có môi trường chạy thật để mọi Sprint sau thử trên điện thoại, kèm sao lưu đã khôi phục thử. **Ước lượng**: 8 giờ. **Tiên quyết**: `S1-01`; một VPS nhỏ trong nước; tên miền.

**Tệp**
- `infra/docker-compose.staging.yml`, `infra/caddy/Caddyfile`, `infra/postgres/postgresql.conf`
- `infra/scripts/{deploy.sh, backup.sh, restore.sh, healthcheck.sh}`
- `.github/workflows/deploy-staging.yml`

**Thiết kế**
- Bốn dịch vụ: `postgres` (không mở cổng ra ngoài), `api`, `web`, `caddy` (80/443, tự cấp chứng chỉ). Tên miền: `staging.<miền>` cho web, `api.staging.<miền>` cho API.
- CI dựng image, đẩy lên kho image riêng, SSH vào VPS chạy `deploy.sh`: kéo image → chạy migration → khởi động lại `api`, `web` → gọi `healthcheck.sh`; thất bại thì quay về image trước.
- `backup.sh`: `pg_dump -Fc` → mã hóa bằng khóa công khai → đẩy ra kho lưu trữ ngoài VPS. `restore.sh`: giải mã → `pg_restore` vào một DB tạm → chạy vài truy vấn kiểm tra.
- Cấu hình chi tiết, tham số PostgreSQL và quy trình cho production nằm ở tài liệu `16` mục 3; staging dùng cùng tệp với tham số nhỏ hơn.

**Bẫy & ca biên**
- Tệp `.env` trên VPS: quyền `600`, không nằm trong repo, không in ra nhật ký CI.
- Khóa **bí mật** để giải mã sao lưu **không** nằm trên VPS.
- Staging chỉ chứa dữ liệu giả. Không khôi phục bản sao lưu production vào staging rồi để đó; diễn tập khôi phục xong phải xóa DB tạm.
- Chứng chỉ TLS cần cổng 80 mở và bản ghi DNS đã trỏ đúng trước khi khởi động Caddy.

**Test tự động**: `healthcheck.sh` chạy trong CI sau mỗi lần triển khai (gọi `/health`, kiểm tra phiên bản khớp commit).

**Thử tay**: triển khai một commit; chạy `backup.sh` rồi `restore.sh`; trỏ bản `preview` của app vào staging và gọi `/health` từ điện thoại.

---

### S1-05 · Công cụ nạp truyện mồi

**Mục tiêu**: nạp CSV truyện mồi thành truyện đã xuất bản, đúng đoạn đọc thử, ô lưới và phường/xã. **Ước lượng**: 8 giờ. **Tiên quyết**: `S0-02`.

**Tệp**
- `packages/shared/src/text/{normalize.ts, count-words.ts, hook-preview.ts, slug.ts}`
- `packages/shared/src/geo/{haversine.ts, h3.ts, vn-bounds.ts}`
- `packages/shared/src/data/{provinces.ts, wards.json}`
- `tools/seed-import/src/{cli.ts, read-csv.ts, validate-row.ts, import-rows.ts, create-editor.ts}`

**Thiết kế**
- Lệnh:
  - `seed-import create-editor --username ban-bien-tap --display "Ban biên tập Nghe Kể"` → tạo người dùng `is_system_account = true` kèm ví.
  - `seed-import check <file.csv>` → chỉ kiểm tra, in báo cáo lỗi theo dòng.
  - `seed-import load <file.csv> --commit` → nạp trong một giao dịch; không có `--commit` thì chạy thử rồi rollback.
- Cột CSV theo tài liệu `12` mục 6. Mỗi dòng phải qua: `editor_checked = yes`; đủ cột bắt buộc; `REAL_HISTORICAL` có `source_note`; tọa độ nằm trong khung Việt Nam (`vn-bounds.ts`); `province_code` có trong `provinces`; `ward_display_name` có trong `wards.json` và thuộc đúng tỉnh; 400–800 từ (cảnh báo, không chặn, nếu ngoài khoảng nhưng vẫn trong 250–2.500).
- Mỗi truyện ghi: `stories` (trạng thái `PUBLISHED`, `published_at = now()`), `story_bodies`, `story_locations_private` (tọa độ gốc = tọa độ trong CSV, telemetry rỗng). Truyện mồi là địa danh công cộng nên `display_geog` = tọa độ gốc; `unlock_radius_m` lấy theo tên phường/xã nếu cột để trống.
- `slug` = tiêu đề bỏ dấu, nối gạch, thêm 6 ký tự ngẫu nhiên; nạp lại cùng tệp với `--update` thì khớp theo tiêu đề + tỉnh và cập nhật thay vì tạo mới.
- Cuối cùng làm mới `map_province_clusters`.
- `wards.json` là danh mục 3.321 đơn vị cấp xã (`{ code, name, type: 'PHUONG'|'XA'|'DAC_KHU', province_code, lat, lng }`) **nạp từ danh mục hành chính chính thức**, không gõ tay. `lat`, `lng` là tâm gần đúng của đơn vị, dùng cho ô tìm địa danh (`S2-05`) và để app tự xác định tỉnh ngay trên máy (`S5-01`); nguồn tâm phải ghi trong tệp `README` của thư mục dữ liệu.
- **Thuật toán cắt đoạn đọc thử** (bản tham chiếu đã chạy thử; `S2-03` bổ sung test thuộc tính):

```ts
const CLOSERS = /["'”’»)\]]+$/u;
const ABBREVIATIONS = new Set(['tp', 'tx', 'tt', 'q', 'p', 'ths', 'ts', 'pgs', 'gs', 'bs', 'ks', 'nxb', 'tr', 'vd', 'st']);

function isSentenceEnd(token: string, next: string | undefined, gap: string): boolean {
  const core = token.replace(CLOSERS, '');
  if (!/[.!?…]$/u.test(core)) return gap.includes('\n');                 // hết đoạn cũng là điểm cắt
  if (gap.includes('\n') || next === undefined) return true;
  if (/[!?…]$/u.test(core) || core.endsWith('...')) return /^["'“‘«(\[–—-]?\p{Lu}/u.test(next);
  const stem = core.slice(0, -1);
  if (/^\d+$/u.test(stem)) return false;                                   // "1." đầu mục
  if (stem.length <= 1) return false;                                      // chữ viết tắt tên riêng "N."
  if (ABBREVIATIONS.has(stem.toLowerCase())) return false;                 // "TP.", "ThS."
  if (stem.toLowerCase().endsWith('v.v')) return false;                    // "v.v."
  return /^["'“‘«(\[–—-]?[\p{Lu}\d]/u.test(next);                        // câu mới bắt đầu bằng chữ hoa/số
}

export function cutHookPreview(raw: string): HookPreview {
  const body = raw.normalize('NFC').replace(/\r\n?/g, '\n').trim();
  const tokens = [...body.matchAll(/\S+/gu)].map((m) => ({ text: m[0], start: m.index!, end: m.index! + m[0].length }));
  const total = tokens.length;
  const target = Math.min(HOOK.MAX_WORDS, Math.max(HOOK.MIN_WORDS, Math.round(total * HOOK.RATIO)));
  const hardMax = Math.min(HOOK.MAX_WORDS, Math.floor(total * HOOK.MAX_SHARE));
  const min = Math.min(HOOK.MIN_WORDS, hardMax);

  const strong: Cut[] = [], weak: Cut[] = [];
  for (let i = 0; i < total - 1; i++) {                                    // không bao giờ lấy từ cuối cùng
    const words = i + 1;
    if (words < min || words > hardMax) continue;
    const gap = body.slice(tokens[i].end, tokens[i + 1].start);
    if (isSentenceEnd(tokens[i].text, tokens[i + 1].text, gap)) strong.push({ words, end: tokens[i].end });
    else if (/[,;:]$/u.test(tokens[i].text.replace(CLOSERS, ''))) weak.push({ words, end: tokens[i].end });
  }
  const nearest = (list: Cut[]) => list.reduce<Cut | null>((best, c) =>
    !best || Math.abs(c.words - target) < Math.abs(best.words - target) ? c : best, null);

  let pick = nearest(strong), mode: HookPreview['mode'] = 'sentence';
  if (!pick) { pick = nearest(weak); mode = 'clause'; }
  if (!pick) { const w = Math.min(target, hardMax); pick = { words: w, end: tokens[w - 1].end }; mode = 'hard'; }

  return { preview: body.slice(0, pick.end) + (mode === 'sentence' ? '' : '…'),
           previewWords: pick.words, totalWords: total, cutIndex: pick.end, mode };
}
```

- `countWords(text)` = số cụm ký tự không phải khoảng trắng. Đây là định nghĩa "từ" dùng thống nhất cho mọi giới hạn 250, 2.500, 80, 300.
- `toH3(lat, lng, res)` bọc `latLngToCell` của `h3-js`; lưu ở mức 7 và 9.

**Bẫy & ca biên**
- **Chuẩn hóa Unicode**: văn bản gõ từ một số bàn phím ở dạng tổ hợp rời (NFD). Luôn `normalize('NFC')` trước khi đếm, cắt, lưu, so khớp. Đã kiểm chứng NFD và NFC cho cùng kết quả.
- Đoạn đọc thử phải là **tiền tố chính xác** của toàn văn (`body.slice(0, cutIndex)`), để khi mở khóa app nối tiếp đúng chỗ. Toàn văn lưu vào `story_bodies` là bản **đã chuẩn hóa**.
- Dấu chấm sau `TP`, `ThS`, chữ cái đơn, số thứ tự, `v.v` **không** phải hết câu.
- CSV có dấu phẩy và xuống dòng trong ô: dùng bộ đọc CSV thật, không tách bằng `split(',')`. Tệp phải là UTF-8; phát hiện và từ chối tệp có BOM sai hoặc bảng mã khác.
- Kinh độ và vĩ độ dễ bị đảo cột: kiểm tra khung Việt Nam bắt được hầu hết.
- Công cụ này là một trong số ít nơi được ghi `story_bodies`, `story_locations_private`; nó không có đường đọc nào trả dữ liệu ra ngoài.

**Test tự động**
- Đơn vị: `cutHookPreview` với truyện 250, 400, 1.500, 2.500 từ → số từ đọc thử nằm trong [80, 300], không quá 50%, kết thúc ở cuối câu; truyện một câu 260 từ → cắt cứng ở 80 từ có "…"; truyện không có dấu chấm nhưng có dấu phẩy → cắt ở dấu phẩy; NFD = NFC; tiền tố chính xác.
- Đơn vị: `validate-row` — một ca cho mỗi luật.
- PGlite: nạp tệp mẫu 5 dòng → 5 `stories` trạng thái `PUBLISHED`, 5 `story_bodies`, 5 `story_locations_private`; chạy lại không `--update` → báo trùng, không nhân đôi; không có `--commit` → DB không đổi.

**Thử tay**: nạp 30 truyện mồi đầu tiên lên staging; mở DB kiểm tra 3 truyện bất kỳ: đoạn đọc thử dừng ở cuối câu, tỉnh và phường/xã đúng.

---

### S1-06 · App: đăng nhập và hồ sơ tối thiểu

**Mục tiêu**: đăng nhập trên điện thoại thật, phiên được giữ an toàn, tự làm mới token. **Ước lượng**: 8 giờ. **Tiên quyết**: `S0-05`, `S1-02`.

**Tệp**
- `apps/mobile/src/lib/{api-client.ts, auth-store.ts, secure-storage.ts}`
- `apps/mobile/src/features/auth/{SignInSheet.tsx, useGoogleSignIn.ts, useAppleSignIn.ts, ConsentCheckbox.tsx, requireAuth.ts}`
- `apps/mobile/src/features/profile/{ProfileScreen.tsx, EditProfileScreen.tsx, SealAvatar.tsx}`
- `apps/mobile/app/(tabs)/profile.tsx`

**Thiết kế**
- `SignInSheet` là một tấm trượt, **chỉ hiện khi người dùng làm việc cần tài khoản** (tài liệu `07` mục 5.1). `requireAuth(action)` mở tấm trượt rồi chạy tiếp `action` sau khi đăng nhập xong.
- Ô đồng ý (liên kết tới Điều khoản và Chính sách) phải được đánh dấu thì hai nút đăng nhập mới sáng; phiên bản gửi lên lấy từ `POLICY_VERSIONS`.
- Refresh token lưu trong kho bảo mật của hệ điều hành; access token chỉ nằm trong bộ nhớ.
- `api-client.ts`: gắn `Authorization`; gặp `401` thì làm mới **theo kiểu một luồng** (các yêu cầu khác chờ chung một promise), rồi phát lại yêu cầu; làm mới thất bại thì xóa phiên và mở lại `SignInSheet`. Mọi phản hồi được `parse` bằng schema zod tương ứng.
- `SealAvatar`: ảnh đại diện sinh tại chỗ từ chữ cái đầu trên nền con dấu. Tải ảnh đại diện tùy chọn dời tới `S5-05`.

**Bẫy & ca biên**
- Người dùng hủy giữa chừng hộp thoại Google/Apple: đóng tấm trượt êm, không báo lỗi.
- Nút Sign in with Apple chỉ hiện trên iOS và phải theo quy cách hiển thị của Apple.
- Mất mạng lúc làm mới token: **không** xóa phiên; chỉ xóa khi server trả `401`.
- Sau khi đăng xuất phải xóa bộ đệm truy vấn, kho ngoại tuyến của người dùng trước và token trong kho bảo mật.
- Mã lỗi từ API được dịch sang lời nhắn tiếng Việt ở **một bảng** trong `vi.ts`; không hiện mã lỗi thô cho người dùng.

**Test tự động**: test đơn vị cho `api-client` với máy chủ giả: 5 yêu cầu cùng nhận `401` → chỉ **một** lần gọi `/auth/refresh`, cả 5 được phát lại; làm mới trả `401` → phiên bị xóa.

**Thử tay**
- [ ] Mở app lần đầu: vào thẳng bản đồ, không bị bắt đăng nhập.
- [ ] Vào tab Hồ sơ → tấm đăng nhập hiện; chưa đánh dấu đồng ý thì nút mờ.
- [ ] Đăng nhập Google → thấy tên, ảnh con dấu, số dư 0 Đốm Lửa.
- [ ] Tắt hẳn app, mở lại → vẫn đăng nhập.
- [ ] Chờ quá 15 phút rồi thao tác → không bị văng ra.
- [ ] Đăng xuất → về trạng thái khách.

---

## 5. Sprint 2 — Bản Đồ, Vùng Mờ & Đọc Thử (56 giờ)

### S2-01 · MapLibre trên app & lớp nhãn chủ quyền

**Mục tiêu**: bản đồ toàn quốc mượt trên điện thoại thật, tông *Hoài Cổ Đương Đại*, vẽ được cụm, ghim, vòng tròn vùng mở khóa và luôn hiển thị đúng quần đảo Hoàng Sa, quần đảo Trường Sa ở mọi mức zoom 4–16. **Ước lượng**: 12 giờ. **Tiên quyết**: `S0-03`, `S0-05`.

**Tệp**
- `apps/mobile/src/features/map/{MapScreen.tsx, NgheKeMap.tsx, useMapViewport.ts, circle-polygon.ts, map-icons.ts}`
- `apps/mobile/src/features/map/layers/{ProvinceClusterLayer.tsx, CellClusterLayer.tsx, PinLayer.tsx, UnlockCircleLayer.tsx}`
- `apps/mobile/src/features/map/style/{ngheke-night.json, ngheke-day.json, sovereignty-labels.geojson}` (đã tạo ở `S0-03`)
- `apps/mobile/app/(tabs)/index.tsx`

**Thiết kế**
- `@maplibre/maplibre-react-native` với hai style: *Đêm Phố Cổ* (mặc định cho màn hình bản đồ, tài liệu `07` mục 1.1) và *Giấy Dó* khi người dùng chọn nền sáng.
- **Lớp nhãn chủ quyền nằm ngay trong cả hai tệp style** (nguồn GeoJSON nội tuyến, lớp ký hiệu đặt cuối danh sách lớp, `minzoom: 4`, `text-allow-overlap: true`, `text-ignore-placement: true`, nội dung và tọa độ neo theo tài liệu `10a` mục 2). Nhờ vậy app, Web Admin và trang thử `tools/tile-spike` dùng chung một nguồn sự thật, không phụ thuộc component nào được gắn hay không.
- Camera mở đầu ôm trọn Việt Nam ở zoom `5.2`; `minZoom = 4`, `maxZoom = 18`; giới hạn kéo `maxBounds = [[100.0, 5.5], [119.5, 24.5]]` đủ rộng để thấy cả hai quần đảo.
- `useMapViewport`: phát `{ bbox, zoom }` sau khi người dùng **dừng** kéo 250 ms; hủy yêu cầu cũ khi có yêu cầu mới.
- Ba lớp dữ liệu vẽ bằng **nguồn GeoJSON + lớp ký hiệu** của MapLibre (không dùng component React cho từng ghim). Lớp nào hiện là do trường `mode` của phản hồi `S2-02` quyết định.
- `circle-polygon.ts`: sinh đa giác 64 đỉnh từ tâm và bán kính để vẽ vòng tròn vùng mở khóa ở zoom ≥ 14 (lớp tô độ trong suốt `0.14` + lớp viền). Vùng mờ và địa danh công cộng dùng chung hàm, khác màu viền.
- Biểu tượng ghim theo ba danh mục (🏮 🗣️ 🕯️); ghim đã mở khóa có dấu mộc nhỏ.

**Bẫy & ca biên**
- **Bộ chữ (glyph PBF) của style phải có dải ký tự tiếng Việt** (Latin Extended Additional: ă, â, đ, ê, ô, ơ, ư và 5 thanh). Thiếu thì nhãn có dấu hiện ô vuông; thử ngay với chuỗi "Quần đảo Hoàng Sa".
- Không tạo lại đối tượng GeoJSON ở mỗi lần render; giữ tham chiếu ổn định bằng `useMemo`, nếu không bản đồ nháy và tụt khung hình.
- Trên Android, giữ màn hình bản đồ sống khi chuyển tab; nếu bị gỡ ra, MapLibre dựng lại toàn bộ cảnh mỗi lần quay về.
- Giữ nút ghi công nguồn dữ liệu bản đồ luôn nhìn thấy (điều khoản của OpenStreetMap và mọi nguồn tile).
- Khi quyền vị trí chưa được cấp, bản đồ **vẫn hoạt động đầy đủ**; chấm vị trí của người dùng chỉ hiện sau `S3-01`.

**Test tự động**
- `circle-polygon`: mọi đỉnh cách tâm đúng bán kính (sai số < 1%) ở vĩ độ 8°, 16°, 23°; đa giác khép kín.
- Test style của `S0-03` chạy trên **cả hai** tệp style: lớp `sovereignty-labels` là lớp cuối, có đủ hai điểm neo trong vùng biển Việt Nam, `text-allow-overlap = true`.

**Thử tay**
- [ ] Nạp 10.000 ghim giả lập: kéo và thu phóng không giật trên điện thoại tầm trung.
- [ ] Chụp màn hình hai quần đảo ở zoom 4, 6, 8, 10, 12, 14, 16 với cả hai style; lưu vào `docs/qa/`.
- [ ] Đặt máy sang tiếng Anh: nhãn chủ quyền vẫn là tiếng Việt.

---

### S2-02 · API gom cụm và ghim (`GET /map/clusters`)

**Mục tiêu**: một endpoint trả đúng loại dữ liệu theo mức zoom trong dưới 300 ms, không bao giờ chứa tọa độ gốc. **Ước lượng**: 12 giờ. **Tiên quyết**: `S1-01`, `S1-05`.

**Tệp**
- `packages/shared/src/schemas/map.ts`
- `apps/api/src/modules/geo/{map.controller.ts, map.service.ts, map.queries.ts, bbox.ts, map-refresh.scheduler.ts, map-cache.ts}`

**Bảng dùng**: `stories`, `provinces`, `map_province_clusters`, `story_unlocks` (khi đã đăng nhập).

**API**: `GET /map/clusters?bbox=minLng,minLat,maxLng,maxLat&zoom=<số>&category=<mã?>&sort=hot|new` (đúng chữ ký ở tài liệu `06` mục 5.2) — không bắt buộc đăng nhập. Lỗi: `VALIDATION_FAILED` (bbox sai), `RATE_LIMITED`.

```ts
export const MapPin = z.object({
  id: Uuid, slug: z.string(), title: z.string(), category: Category, origin_declaration: OriginDeclaration,
  location_type: LocationType, lat: Lat, lng: Lng, unlock_radius_m: z.number().int(),
  place_label: z.string(), ward_display_name: z.string(), province_code: ProvinceCode,
  unlock_state: z.enum(['LOCKED', 'UNLOCKED', 'OWN']),
});
export const MapClustersResponse = z.discriminatedUnion('mode', [
  z.object({ mode: z.literal('province'),
    clusters: z.array(z.object({ province_code: ProvinceCode, name: z.string(), story_count: z.number().int(), lat: Lat, lng: Lng })) }),
  z.object({ mode: z.literal('cell'),
    clusters: z.array(z.object({ h3: z.string(), story_count: z.number().int(), lat: Lat, lng: Lng, label: z.string() })) }),
  z.object({ mode: z.literal('pins'), pins: z.array(MapPin), truncated: z.boolean() }),
]);
```

**Thiết kế**

| Zoom (làm tròn xuống) | `mode` | Nguồn |
| :--- | :--- | :--- |
| < 9 | `province` | Không lọc danh mục: đọc `map_province_clusters` nối `provinces` (tối đa 34 dòng). Có lọc: `GROUP BY province_code` trực tiếp trên `stories` |
| 9–13 | `cell` | Gom theo `h3_res7` trong khung nhìn |
| ≥ 14 | `pins` | Tối đa 300 ghim; `truncated = true` nếu còn nữa |

Gom theo ô lưới (đã chạy thử):

```sql
SELECT h3_res7, count(*)::int AS story_count,
       avg(ST_Y(display_geog::geometry)) AS center_lat, avg(ST_X(display_geog::geometry)) AS center_lng,
       mode() WITHIN GROUP (ORDER BY ward_display_name) AS label
  FROM stories
 WHERE status = 'PUBLISHED'
   AND display_geog && ST_MakeEnvelope($1::float8, $2::float8, $3::float8, $4::float8, 4326)::geography
   AND ($5::varchar IS NULL OR category = $5::varchar)
 GROUP BY h3_res7;
```

Ghim (người xem có thể là khách, khi đó `$6` là `NULL`):

```sql
SELECT s.id, s.slug, s.title, s.category, s.origin_declaration, s.location_type,
       ST_Y(s.display_geog::geometry) AS lat, ST_X(s.display_geog::geometry) AS lng,
       s.unlock_radius_m, s.place_label, s.ward_display_name, s.province_code,
       CASE WHEN s.author_id = $6::uuid THEN 'OWN'
            WHEN u.id IS NOT NULL       THEN 'UNLOCKED'
            ELSE 'LOCKED' END AS unlock_state
  FROM stories s
  LEFT JOIN story_unlocks u ON u.story_id = s.id AND u.user_id = $6::uuid
 WHERE s.status = 'PUBLISHED'
   AND s.display_geog && ST_MakeEnvelope($1::float8, $2::float8, $3::float8, $4::float8, 4326)::geography
   AND ($5::varchar IS NULL OR s.category = $5::varchar)
 ORDER BY s.trending_score DESC, s.published_at DESC
 LIMIT 301;
```

- `sort=new` đổi `ORDER BY` thành `s.published_at DESC`. Điều kiện loại tác giả bị chặn (hai chiều) được thêm ở `S5-04`.
- `MapRefreshScheduler`: `markDirty()` được gọi khi một truyện được xuất bản, gỡ hoặc tạm ẩn, và sau mỗi lần nạp seed; tác vụ chạy mỗi phút, nếu có cờ thì `REFRESH MATERIALIZED VIEW CONCURRENTLY map_province_clusters`. Chạy một lần lúc khởi động.
- `map-cache.ts`: đệm trong bộ nhớ 30 giây cho `province` và `cell` (khóa: mode, danh mục, bbox làm tròn 2 chữ số thập phân). Không đệm `pins` của người đã đăng nhập.

**Bẫy & ca biên**
- **Lọc khung nhìn phải viết `display_geog && <envelope>::geography`**. Viết `display_geog::geometry && <envelope>` thì chỉ mục GIST trên cột `geography` **không được dùng** — đã kiểm chứng bằng `EXPLAIN`: bản `geography` chạy `Bitmap Index Scan` trên `idx_stories_display_geog`, bản ép `::geometry` không chạm tới chỉ mục này. Ép `::geometry` chỉ dùng ở danh sách cột trả về (`ST_Y`, `ST_X`).
- Truy vấn **chỉ đọc `display_geog`**; không nối tới `story_locations_private` ở bất kỳ nhánh nào.
- `ST_MakePoint(lng, lat)` và `ST_MakeEnvelope(minLng, minLat, maxLng, maxLat)`: **kinh độ trước, vĩ độ sau**. Viết ngược sẽ ném điểm ra Ấn Độ Dương.
- `bbox`: đúng 4 số, `min < max`, trong phạm vi hợp lệ. Ở zoom ≥ 14 mà cạnh khung nhìn rộng hơn 0,5° thì hạ xuống `cell` thay vì trả hàng nghìn ghim.
- Không làm mới materialized view trên đường xử lý yêu cầu.
- `zoom` có thể là số thực (14,7): luôn làm tròn xuống.
- Tham số `NULL` phải được ép kiểu (`$6::uuid`, `$5::varchar`), nếu không PostgreSQL không suy được kiểu.

**Test tự động**
- PGlite: ba chế độ trả đúng hình dạng; nạp 100 truyện rải 34 tỉnh → zoom 6 trả 34 cụm; lọc danh mục; khách thấy mọi ghim `LOCKED`; người đã mở khóa thấy `UNLOCKED`; tác giả thấy `OWN`; truyện chưa xuất bản không xuất hiện; 350 truyện trong khung → 300 ghim và `truncated = true`.
- **Rò rỉ**: tạo truyện vùng mờ có tọa độ gốc khác tọa độ hiển thị; `expectNoLeak` trên phản hồi cả ba chế độ khẳng định giá trị tọa độ gốc không xuất hiện.
- PostgreSQL thật (đánh dấu chạy chậm): 10.000 truyện giả lập → `province` dưới 50 ms, `cell` trong khung một thành phố dưới 150 ms, `pins` dưới 200 ms; `EXPLAIN` của truy vấn ghim có `idx_stories_display_geog`.

**Thử tay**: trên staging với 100 truyện mồi, kéo từ toàn quốc xuống một con phố ở Hà Nội trên điện thoại thật: chuyển mượt Tỉnh → Cụm phường/xã → Ghim + vòng bán kính; đối chiếu số đếm với DB.

---

### S2-03 · Hoàn thiện cắt đoạn đọc thử, thuật toán vùng mờ & `StoryWriteService`

**Mục tiêu**: một service duy nhất tạo/sửa truyện, bảo đảm ba bất biến: đoạn đọc thử đúng luật, vùng mờ đúng luật, tọa độ gốc chỉ nằm ở bảng riêng. **Ước lượng**: 10 giờ. **Tiên quyết**: `S1-05`.

**Tệp**
- `packages/shared/src/geo/fuzzy-pin.ts`, `packages/shared/src/text/reading-time.ts`
- `packages/shared/src/text/hook-preview.ts` (hoàn thiện ca biên từ `S1-05`)
- `apps/api/src/modules/stories/{story-write.service.ts, story-write.queries.ts, radius-policy.ts}`
- `packages/shared/test/{hook-preview.property.test.ts, fuzzy-pin.property.test.ts}`

**Thiết kế**

Thuật toán vùng mờ (bản tham chiếu đã chạy thử với 20.000 mẫu ở 4 vĩ độ và 3 bán kính):

```ts
const R_EARTH = 6371008.8;
export function destinationPoint(p: LatLng, distanceM: number, bearingDeg: number): LatLng {
  const d = distanceM / R_EARTH, t = rad(bearingDeg), p1 = rad(p.lat), l1 = rad(p.lng);
  const p2 = Math.asin(Math.sin(p1) * Math.cos(d) + Math.cos(p1) * Math.sin(d) * Math.cos(t));
  const l2 = l1 + Math.atan2(Math.sin(t) * Math.sin(d) * Math.cos(p1), Math.cos(d) - Math.sin(p1) * Math.sin(p2));
  return { lat: deg(p2), lng: ((deg(l2) + 540) % 360) - 180 };
}

/** rand trả số trong [0, 1). Ở API truyền nguồn ngẫu nhiên mật mã; ở test truyền bộ sinh có hạt giống. */
export function fuzzPin(raw: LatLng, radiusM: number, rand: () => number): { display: LatLng; offsetM: number } {
  const maxOffset = Math.min(RADIUS.FUZZY_OFFSET_MAX_M, radiusM - RADIUS.FUZZY_MARGIN_M);
  const offsetM = RADIUS.FUZZY_OFFSET_MIN_M + rand() * (maxOffset - RADIUS.FUZZY_OFFSET_MIN_M);
  return { display: destinationPoint(raw, offsetM, rand() * 360), offsetM };
}
```

```ts
interface StoryWriteService {
  create(trx, input: NewStoryInput & { id: string; authorId: string; status: StoryStatus }): Promise<{ id: string; slug: string }>;
  updateContent(trx, storyId: string, patch: StoryContentPatch): Promise<void>;        // không đụng tới vị trí
  updateLocation(trx, storyId: string, raw: LatLng, locationType: LocationType): Promise<void>;
  adjustFuzzyZone(trx, storyId: string, by: { radiusM?: number; display?: LatLng }): Promise<void>;  // chỉ Admin (S4-06)
}
```

- `create` làm đúng thứ tự: chuẩn hóa NFC → `countWords` → `cutHookPreview` → `reading_time_sec = ceil(số từ / 200 × 60)` → tính điểm hiển thị và bán kính → `toH3` **từ điểm hiển thị** → chèn `stories`, `story_bodies`, `story_locations_private`.
- `radius-policy.ts`: địa danh công cộng → `RADIUS.LANDMARK_WARD_M` (100 m) nếu tên phường/xã bắt đầu bằng "Phường", `RADIUS.LANDMARK_COMMUNE_M` (300 m) nếu "Xã" hoặc "Đặc khu"; vùng mờ → `RADIUS.FUZZY_RADIUS_DEFAULT_M` (300 m).
- Điểm hiển thị: địa danh công cộng → chính tọa độ gốc; vùng mờ → `fuzzPin(raw, radius, cryptoRandom)`.
- `updateContent`: tính lại đoạn đọc thử, số từ, thời gian đọc; **không** đổi `display_geog`.
- `updateLocation`: nếu tọa độ gốc mới cách tọa độ gốc cũ dưới 10 m và `location_type` không đổi thì chỉ cập nhật ghi chú; ngược lại coi là địa điểm mới và gieo độ lệch mới.
- `adjustFuzzyZone`: kiểm tra bằng PostGIS rằng `ST_Distance(gốc, hiển thị) ≤ bán kính − 50` và bán kính trong [200, 500]; không đạt thì từ chối. Thanh kéo bán kính ở `S4-06` lấy giá trị nhỏ nhất là `độ lệch hiện tại + 50 m` để Admin không thể chọn bán kính làm lộ điểm gốc ra ngoài vòng tròn.

**Bẫy & ca biên**
- Độ lệch được gieo **một lần** và lưu cố định. Gieo lại mỗi lần sửa nội dung cho phép kẻ gian sửa bài nhiều lần rồi lấy trung bình các điểm hiển thị để suy ra điểm gốc.
- Mã H3 tính từ điểm **hiển thị**. Tính từ điểm gốc sẽ làm lộ điểm gốc thuộc ô nào.
- Với bán kính 200 m, độ lệch tối đa bị ép xuống 150 m để điểm gốc luôn cách mép vòng tròn ít nhất 50 m (đã kiểm chứng: lớn nhất 150,0 m).
- Công thức cầu (ở ứng dụng) và ellipsoid (PostGIS) lệch nhau dưới 0,5%; khoảng dự phòng 50 m bao trùm sai khác này. Test so sánh bằng PostGIS dùng khoảng [79, 201].
- Nguồn ngẫu nhiên ở API phải là nguồn mật mã (`crypto.randomInt`/`getRandomValues`), không dùng `Math.random`.
- Truyện ven biển, bờ sông: tâm hiển thị có thể rơi xuống mặt nước. Chấp nhận được vì vòng tròn vẫn phủ lên bờ; Admin nhìn thấy trên màn hình duyệt và dời tâm nếu cần.

**Test tự động**
- Thuộc tính (`fast-check`, 1.000 lần lặp): với mọi tọa độ trong khung Việt Nam và mọi bán kính 200–500, độ lệch ∈ [80, 200] và ≤ bán kính − 50.
- Thuộc tính: với mọi truyện 250–2.500 từ sinh ngẫu nhiên từ kho câu mẫu, đoạn đọc thử ∈ [80, 300] từ, ≤ 50% truyện, là tiền tố của toàn văn (bỏ dấu "…" nếu có).
- PGlite: tạo truyện vùng mờ → `ST_Distance(raw_submitted_geog, display_geog)` ∈ [79, 201]; `updateContent` 5 lần → `display_geog` không đổi một bit; dời điểm gốc 5 m → không đổi; dời 500 m → đổi và vẫn đạt ràng buộc; `adjustFuzzyZone` với bán kính 150 hoặc tâm cách điểm gốc 400 m → bị từ chối.
- PGlite: truyện địa danh công cộng ở "Xã …" nhận bán kính 300, ở "Phường …" nhận 100.

**Thử tay**: tạo 5 truyện vùng mờ quanh một ngõ trên staging bằng script; vẽ cả điểm gốc và vòng tròn lên `tools/tile-spike/index.html` để nhìn trực quan; sửa nội dung một truyện và xác nhận tọa độ hiển thị không đổi.

---

### S2-04 · API đọc thử, ngăn kéo, trình đọc ba nền & cổng mở khóa

**Mục tiêu**: chạm ghim → ngăn kéo đọc 20% → cổng mở khóa chuẩn Phase 1A; phần còn lại của truyện không rời khỏi server. **Ước lượng**: 16 giờ. **Tiên quyết**: `S2-01`, `S2-02`, `S2-03`.

**Tệp**
- `packages/shared/src/schemas/story.ts`
- `apps/api/src/modules/stories/{story-read.controller.ts, story-read.service.ts, story-read.queries.ts}`
- `apps/api/src/modules/unlock/story-body.reader.ts`
- `apps/mobile/src/features/story/{PreviewSheet.tsx, ReaderScreen.tsx, StoryHeader.tsx, FadeOverlay.tsx, UnlockGate.tsx, ReaderSettingsSheet.tsx, useReaderPrefs.ts}`
- `apps/mobile/app/story/[id].tsx`

**API**

| Endpoint | Đăng nhập | Phản hồi | Lỗi |
| :--- | :--- | :--- | :--- |
| `GET /stories/:idOrSlug/preview` | Không bắt buộc | `StoryPreview` | `NOT_FOUND` |
| `GET /stories/:id/full` | Bắt buộc | `StoryFull` | `STORY_LOCKED`, `NOT_FOUND`, `UNAUTHENTICATED` |

```ts
export const AuthorCard = z.object({
  id: Uuid, username: z.string(), display_name: z.string(), avatar_url: z.string().nullable(),
  is_system_account: z.boolean(), is_founding_creator: z.boolean(), is_deleted: z.boolean(),
});
export const StoryPreview = z.object({
  id: Uuid, slug: z.string(), title: z.string(), category: Category, origin_declaration: OriginDeclaration,
  location_type: LocationType, lat: Lat, lng: Lng, unlock_radius_m: z.number().int(),
  province_code: ProvinceCode, province_name: z.string(), ward_display_name: z.string(), place_label: z.string(),
  hook_preview: z.string(), word_count: z.number().int(), reading_time_sec: z.number().int(),
  cover_image_url: z.string().nullable(), author: AuthorCard,
  reaction_count: z.number().int(), comment_count: z.number().int(), published_at: z.string().datetime(),
  viewer: z.object({
    unlock_state: z.enum(['LOCKED', 'UNLOCKED', 'OWN']), unlock_method: z.string().nullable(),
    stamp_label: z.string().nullable(), my_reaction: ReactionType.nullable(), bookmarked: z.boolean(),
  }),
  unlock_options: z.object({ dom_lua_price: z.number().int().nullable() }),
});
export const StoryFull = z.object({ id: Uuid, body: z.string(), source_note: z.string().nullable() });
```

**Thiết kế**
- `lat`, `lng` trong `StoryPreview` là tọa độ **hiển thị**. `/preview` dùng chung cho app và web (`S6-01`).
- `StoryBodyReader.readFor(viewer, storyId)` là **cửa duy nhất** đọc `story_bodies` cho người dùng cuối; quyền được kiểm tra **trong cùng câu truy vấn** lấy toàn văn:

  | Người xem | Trạng thái truyện | Kết quả |
  | :--- | :--- | :--- |
  | Tác giả | Bất kỳ trừ `REMOVED` | Toàn văn |
  | Có dòng trong `story_unlocks` | `PUBLISHED` | Toàn văn |
  | Có dòng trong `story_unlocks` | Khác `PUBLISHED` | `NOT_FOUND` (đang chờ duyệt lại, tạm ẩn hoặc đã gỡ) |
  | Chưa mở khóa | `PUBLISHED` | `STORY_LOCKED` |
  | Admin | Bất kỳ | Toàn văn, ghi `admin_audit_logs` |

- `preview` của truyện chưa xuất bản trả `NOT_FOUND` cho mọi người trừ tác giả (trả `404` chứ không `403` để không lộ sự tồn tại của bản nháp hay bài đang ẩn).
- Khách: `Cache-Control: public, max-age=60`. Người đã đăng nhập: `private, no-store`.
- **App**: ngăn kéo hiện tiêu đề, vùng đất, nhãn nguồn gốc, đoạn đọc thử với lớp mờ dần 3 dòng cuối, rồi `UnlockGate`. Ở Phase 1A cổng chỉ có **hai** lựa chọn (đến tận nơi kèm nút *Chỉ đường*; dùng 20 Đốm Lửa) và không vẽ nút bị khóa cho Xu Vàng hay VIP (quy tắc 6 của `AGENTS.md`). Hành động của hai nút được nối ở `S3-02`, `S3-03`.
- Khoảng cách "cách bạn X km" do **app tự tính** từ vị trí thiết bị tới tọa độ hiển thị; không gửi vị trí lên server chỉ để hiện con số này. Nút *Chỉ đường* mở ứng dụng bản đồ ngoài với tọa độ hiển thị.
- Trình đọc: ba nền *Giấy Dó* (`#F7F3E8`), *Sáng*, *Đêm Khuya* (`#121417`); 5 cỡ chữ (16–24 pt) và giãn dòng; lưu lựa chọn bằng MMKV; thanh tiến độ mảnh; đầu bài hiện vùng đất, danh mục, nhãn nguồn gốc (`📜 Tư liệu` / `🗣️ Lời đồn` / `✍️ Sáng tác`), thời gian đọc; cuối truyện nhãn Tư liệu hiện "Nguồn tham khảo".

**Bẫy & ca biên**
- App **không gọi `/full` trước khi mở khóa**, kể cả để "nạp sẵn".
- Khi đoạn đọc thử kết thúc bằng "…" (cắt ở dấu phẩy hoặc cắt cứng), nó không còn là tiền tố nguyên văn: sau khi mở khóa, app thay toàn bộ bằng `body` và giữ vị trí cuộn.
- Tham số có thể là UUID hoặc slug: nhận dạng bằng định dạng, không thử cả hai truy vấn.
- Truyện có tác giả đã xóa tài khoản theo lựa chọn ẩn danh: `author.is_deleted = true`, `display_name = 'Người kể ẩn danh'`; app không cho bấm vào hồ sơ.
- Số đếm (`reaction_count`, `comment_count`) đọc từ cột đếm sẵn, không `count(*)` mỗi lần.

**Test tự động**
- PGlite: fixture truyện có chuỗi đánh dấu `@@SAU-DIEM-CAT@@` nằm sau điểm cắt. `preview`, `/map/clusters` và mọi endpoint danh sách **không** chứa chuỗi này; `/full` của khách và thành viên chưa mở khóa → `403 STORY_LOCKED`; của tác giả → 200 và có chuỗi.
- Bảng quyền ở trên: một ca cho mỗi dòng.
- `preview` bằng slug và bằng UUID cho cùng kết quả; truyện `PENDING_MODERATION` → `404` với người lạ.
- `expectNoLeak` trên `StoryPreview` và `StoryFull` với truyện vùng mờ.
- Tiêu đề đệm: khách nhận `public`, người đăng nhập nhận `private`.

**Thử tay**
- [ ] Chạm ghim → ngăn kéo trượt lên, thấy đúng 20% và lớp mờ.
- [ ] Dùng công cụ soi mạng: phản hồi `preview` không có phần sau của truyện.
- [ ] Đổi ba nền, đổi cỡ chữ lớn nhất, thoát vào lại → lựa chọn được giữ.
- [ ] Truyện của chính mình (tài khoản ban biên tập) đọc được toàn văn.

---

### S2-05 · Bộ lọc, sắp xếp & tìm địa danh

**Mục tiêu**: lọc theo danh mục, theo trạng thái, đổi sắp xếp và bay tới một tỉnh/phường ngay trên bản đồ. **Ước lượng**: 6 giờ. **Tiên quyết**: `S2-02`, `S2-04`.

**Tệp**: `apps/mobile/src/features/map/{FilterChips.tsx, SortToggle.tsx, MapSearchBox.tsx, useMapFilters.ts, place-search.ts}`.

**Thiết kế**
- Hàng chip: *Tất cả · 🏮 Văn hóa – Lịch sử · 🗣️ Chuyện phố phường · 🕯️ Truyền thuyết – Bí ẩn* → tham số `category`.
- Trạng thái *Chưa mở / Đã bỏ túi*: lọc **tại app** trên `unlock_state` của ghim, chỉ có tác dụng ở zoom ≥ 14. Ở zoom thấp hơn, chip trạng thái mờ đi kèm gợi ý "Phóng to để lọc theo trạng thái".
- *Hot nhất / Mới nhất* → tham số `sort`.
- Ô tìm địa danh **chạy hoàn toàn trên máy** từ `provinces.ts` và `wards.json` (kèm tâm gần đúng của từng phường/xã, xem `S1-05`): so khớp không dấu, không phân biệt hoa thường; chọn kết quả thì camera bay tới đó. Không gọi dịch vụ tìm kiếm bên ngoài cho thao tác này.
- Lựa chọn lọc lưu trong phiên, không lưu vĩnh viễn.

**Bẫy & ca biên**
- Đổi bộ lọc phải hủy yêu cầu đang bay.
- Khách bấm lọc *Đã bỏ túi* → mở tấm đăng nhập (`requireAuth`) thay vì trả danh sách rỗng gây hiểu nhầm.
- Bỏ dấu tiếng Việt phải xử lý riêng chữ `đ/Đ` (không phải ký tự tổ hợp, `normalize('NFD')` không tách được).

**Test tự động**: test đơn vị cho `useMapFilters` (chuyển trạng thái, sinh tham số truy vấn) và `place-search` (`"hoi an"` khớp "Phường Hội An"; `"da nang"` khớp "Đà Nẵng"). Phần API đã có test ở `S2-02`.

**Thử tay**: lọc từng danh mục trên bản đồ có 100 truyện mồi và đối chiếu số cụm với DB; gõ "hue" → bay tới Huế.

---

## 6. Sprint 3 — Mở Khóa GPS, "Đi Ngang Bỏ Túi" & Đốm Lửa (58 giờ)

### S3-01 · Luồng xin quyền vị trí hai bước

**Mục tiêu**: chỉ hỏi quyền khi người dùng chủ động, có giải thích trước, và xử lý đủ các nhánh từ chối. **Ước lượng**: 5 giờ. **Tiên quyết**: `S2-01`.

**Tệp**
- `apps/mobile/src/features/location/{LocationRationaleSheet.tsx, useLocationPermission.ts, getCurrentFix.ts, LocationBlockedSheet.tsx}`
- `apps/mobile/app.config.ts` (khai báo quyền)

**Thiết kế**
- `getCurrentFix(): Promise<GpsFix>` — độ chính xác cao, trả `{ lat, lng, accuracy_m, is_mock }`; `is_mock` lấy từ cờ `mocked` của Android (iOS luôn `false`). Nếu lần đọc đầu có `accuracy_m > 100`, theo dõi thêm tối đa 4 giây để lấy mẫu tốt hơn (trong hẻm sâu GPS thường mất 5–8 giây mới chốt được); hết giờ tổng 10 giây.
- Trình tự: bấm "🧭 Quét quanh đây" → thẻ giải thích của app (tài liệu `07` mục 3.1) → "Đồng ý khám phá" → hộp thoại hệ điều hành → nếu đã đăng nhập, gọi `POST /me/consents` với `LOCATION`.
- Khai báo: iOS chỉ có `NSLocationWhenInUseUsageDescription`; Android chỉ `ACCESS_FINE_LOCATION` và `ACCESS_COARSE_LOCATION`; **không** khai báo vị trí nền (`ACCESS_BACKGROUND_LOCATION`, `UIBackgroundModes: location`).

**Bẫy & ca biên**
- Người dùng chọn **vị trí gần đúng** (iOS tắt "Chính xác", Android chọn "Gần đúng"): sai số hàng km → server sẽ trả `GPS_ACCURACY_TOO_LOW`. App phát hiện trước và hướng dẫn bật vị trí chính xác.
- Từ chối vĩnh viễn: hệ điều hành không hiện lại hộp thoại → hiện tấm hướng dẫn mở Cài đặt, kèm lời nhắn vẫn mở được truyện bằng Đốm Lửa.
- Không dùng lại vị trí cũ quá 15 giây cho việc mở khóa.
- Không bao giờ đưa tọa độ vào sự kiện đo lường hay báo lỗi.
- Không hỏi quyền lúc mở app.

**Test tự động**: test đơn vị cho `useLocationPermission` với `expo-location` giả lập: chưa hỏi → tấm giải thích → cấp quyền / từ chối / từ chối vĩnh viễn / gần đúng / hết giờ.

**Thử tay**: gỡ cài đặt rồi cài lại app trên điện thoại thật: mở app không hiện hộp thoại hệ thống; bấm *Quét quanh đây* mới hiện tấm giải thích; đi hết bốn nhánh; kiểm tra chuỗi mô tả quyền hiển thị đúng.

---

### S3-02 · Quét quanh đây, mở khóa tại chỗ, bỏ túi & chống giả mạo vị trí

**Mục tiêu**: ra đường là bỏ túi được truyện; vị trí giả, nhảy cóc liên tỉnh và vượt trần 30 truyện/ngày bị từ chối lịch sự. **Ước lượng**: 16 giờ. **Tiên quyết**: `S1-02`, `S2-02`, `S3-01`.

**Tệp**
- `packages/shared/src/schemas/unlock.ts`, `packages/shared/src/geo/velocity.ts`
- `apps/api/src/modules/unlock/{unlock.controller.ts, scan.service.ts, gps-unlock.service.ts, pocket.service.ts, location-trust.service.ts, unlock.queries.ts}`
- `apps/mobile/src/features/scan/{ScanFab.tsx, ScanResultSheet.tsx, useScanNearby.ts, usePocketClaim.ts, EmptyScanState.tsx}`

**Bảng dùng**: `stories`, `story_unlocks`, `user_last_checkins`, `wallets` (làm khóa theo người dùng), `story_bodies` (qua `StoryBodyReader`).

**API** (đều cần đăng nhập; hai endpoint ghi cần header `Idempotency-Key`)

| Endpoint | Thân yêu cầu | Phản hồi | Lỗi |
| :--- | :--- | :--- | :--- |
| `POST /unlocks/scan-nearby` | `GpsFix` | `{ stories: NearbyStory[], remaining_today, pioneer_cell_open }` | `GPS_ACCURACY_TOO_LOW`, `LOCATION_NOT_TRUSTED` |
| `POST /unlocks/gps` | `GpsFix & { story_id }` | `UnlockResult` | `OUT_OF_RANGE` (`details: { distance_m, required_m }`), `DAILY_LIMIT_REACHED`, `NOT_FOUND`, hai lỗi vị trí |
| `POST /unlocks/pocket-claim` | `GpsFix & { story_ids: Uuid[1..20] }` | `{ claimed: Uuid[], skipped: { story_id, reason }[], remaining_today }` | hai lỗi vị trí |

```ts
export const NearbyStory = z.object({
  id: Uuid, title: z.string(), category: Category, ward_display_name: z.string(), place_label: z.string(),
  unlock_radius_m: z.number().int(), distance_m: z.number(),
});
export const UnlockResult = z.object({
  story: StoryFull, unlock_method: z.string(), stamp_label: z.string().nullable(), already_unlocked: z.boolean(),
});
```

`skipped.reason` ∈ `OUT_OF_RANGE | ALREADY_UNLOCKED | DAILY_LIMIT | NOT_AVAILABLE`. `pioneer_cell_open = true` khi lần quét không ra truyện nào **và** ô H3 cấp 7 chứa vị trí hiện tại chưa có truyện `PUBLISHED` nào — app hiện lời mời làm **Người Khai Mở** (tài liệu `07` mục 4). Server chỉ trả cờ đúng/sai, không trả mã ô.

**Thiết kế — đánh giá độ tin cậy của vị trí** (`LocationTrustService.evaluate`, chạy **trong cùng giao dịch** với nghiệp vụ, sau khi khóa dòng ví):

1. `is_mock` → `LOCATION_NOT_TRUSTED` (*"Chưa xác nhận được vị trí của bạn lần này. Bạn vẫn có thể mở truyện bằng Đốm Lửa."*).
2. `accuracy_m > GPS.MAX_ACCURACY_M` (100) → `GPS_ACCURACY_TOO_LOW`.
3. Đọc lần quét trước (đã chạy thử):
   ```sql
   SELECT ST_Distance(last_geog, ST_SetSRID(ST_MakePoint($2::float8, $3::float8), 4326)::geography) / 1000.0 AS dist_km,
          EXTRACT(EPOCH FROM ($4::timestamptz - last_checked_at)) / 3600.0 AS hours
     FROM user_last_checkins WHERE user_id = $1 FOR UPDATE;
   ```
4. Quyết định bằng hàm thuần (đã chạy thử 8 ca):
   ```ts
   export function evaluateVelocity(distKm: number, hours: number): { ok: true } | { ok: false; reason: 'VELOCITY'; speedKmh?: number } {
     if (distKm <= GPS.VELOCITY_MIN_DISTANCE_KM) return { ok: true };
     if (!(hours > 0)) return { ok: false, reason: 'VELOCITY' };
     const limit = hours >= GPS.VELOCITY_FLIGHT_GAP_HOURS ? GPS.VELOCITY_FLIGHT_MAX_KMH : GPS.VELOCITY_MAX_KMH;
     const speed = distKm / hours;
     return speed > limit ? { ok: false, reason: 'VELOCITY', speedKmh: Math.round(speed) } : { ok: true };
   }
   ```
5. Đạt → ghi đè lần quét gần nhất (luôn chỉ **một dòng** cho mỗi người — quy tắc 5 của `AGENTS.md`):
   ```sql
   INSERT INTO user_last_checkins (user_id, last_geog, last_accuracy_m, last_checked_at)
   VALUES ($1, ST_SetSRID(ST_MakePoint($2::float8, $3::float8), 4326)::geography, $4::int, $5::timestamptz)
   ON CONFLICT (user_id) DO UPDATE
      SET last_geog = EXCLUDED.last_geog, last_accuracy_m = EXCLUDED.last_accuracy_m, last_checked_at = EXCLUDED.last_checked_at;
   ```
   Không đạt vì vận tốc → `UPDATE user_last_checkins SET spoof_flag_count = spoof_flag_count + 1`, **giữ nguyên** vị trí cũ, trả `LOCATION_NOT_TRUSTED`.

**Thiết kế — quét**: truy vấn 4.1 của tài liệu `06` thêm `AND s.author_id <> $3` (không quét ra truyện của chính mình), giới hạn `GPS.SCAN_RESULT_LIMIT`. `remaining_today = POCKET_DAILY_LIMIT −` số lượt mở khóa thực địa từ đầu ngày:

```sql
SELECT count(*)::int AS n FROM story_unlocks
 WHERE user_id = $1 AND unlock_method IN ('GPS_DIRECT', 'WALK_BY_POCKET') AND unlocked_at >= $2::timestamptz;   -- $2 = vnDayStartUtc(clock.now())
```

**Thiết kế — bỏ túi** (một câu lệnh, đã chạy thử; `$4` = `GPS.TOLERANCE_M`, `$5` = hạn mức còn lại, `$7` = `vnStampDate(clock.now())`):

```sql
WITH eligible AS (
    SELECT s.id, s.ward_display_name
      FROM stories s
     WHERE s.id = ANY($1::uuid[])
       AND s.status = 'PUBLISHED'
       AND s.author_id <> $6::uuid
       AND ST_DWithin(s.display_geog, ST_SetSRID(ST_MakePoint($2::float8, $3::float8), 4326)::geography, s.unlock_radius_m + $4::int)
       AND NOT EXISTS (SELECT 1 FROM story_unlocks u WHERE u.user_id = $6::uuid AND u.story_id = s.id)
     ORDER BY ST_Distance(s.display_geog, ST_SetSRID(ST_MakePoint($2::float8, $3::float8), 4326)::geography)
     LIMIT $5::int
), ins AS (
    INSERT INTO story_unlocks (user_id, story_id, unlock_method, stamp_label)
    SELECT $6::uuid, e.id, 'WALK_BY_POCKET', 'Đã thu thập thực địa tại ' || e.ward_display_name || ' – ' || $7::text
      FROM eligible e
    ON CONFLICT (user_id, story_id) DO NOTHING
    RETURNING story_id
), bump AS (
    UPDATE stories SET unlock_count = unlock_count + 1
     WHERE id IN (SELECT story_id FROM ins)
)
SELECT story_id FROM ins;
```

Trình tự giao dịch của `pocket-claim` và `gps`: khóa dòng ví → đánh giá vị trí → đếm lượt trong ngày → câu lệnh trên (với `gps`: mảng một phần tử và phương thức `GPS_DIRECT`) → commit → đọc toàn văn (chỉ với `gps`). Nếu `gps` không chèn được dòng nào vì ngoài tầm, tính khoảng cách thật để điền `details` của `OUT_OF_RANGE`. Truyện đã mở khóa từ trước trong danh sách bỏ túi được bỏ qua êm (`ALREADY_UNLOCKED`), không tính vào hạn mức.

**Bẫy & ca biên**
- Bù sai số là **hằng số +30 m**, không cộng theo `accuracy_m` do thiết bị báo.
- Chỉ dùng **giờ của server**; không tin mốc thời gian từ thiết bị.
- Vị trí bị từ chối **không** được ghi đè lần quét gần nhất. Nếu ghi đè, kẻ giả mạo "đi bộ" được tới nơi giả bằng hai lần nhảy.
- `pocket-claim` **kiểm tra lại từng truyện ở server** với vị trí hiện tại; danh sách từ lần quét chỉ là gợi ý của app.
- Hạn mức 30 tính gộp `GPS_DIRECT` và `WALK_BY_POCKET`, theo ngày Việt Nam.
- Dấu mộc chỉ ghi tên phường/xã và ngày; không có tọa độ, không có giờ.
- Không ghi `lat`, `lng` vào nhật ký ứng dụng.
- Lời nhắn khi bị từ chối theo tài liệu `07` mục 5.7: không buộc tội, luôn nhắc còn cách mở bằng Đốm Lửa.
- Người đi máy bay chặng dưới 2 giờ sẽ bị từ chối cho tới khi đủ 2 giờ kể từ lần quét trước; đây là đánh đổi có chủ ý.

**Test tự động**
- Đơn vị: `evaluateVelocity` — 4 km trong 1 phút (đạt); 6 km trong 3 phút (đạt); 20 km trong 5 phút (từ chối); 1.138 km trong 5 phút (từ chối); 1.138 km sau 1 giờ 59 (từ chối); sau đúng 2 giờ (đạt); 1.900 km sau 2 giờ (từ chối); thời gian ≤ 0 (từ chối).
- PGlite:
  - Đứng cách `unlock_radius_m + 25 m` → mở được; cách `unlock_radius_m + 35 m` → `409 OUT_OF_RANGE` với `required_m = unlock_radius_m + 30`.
  - `accuracy_m = 105` → `422`; `is_mock = true` → `409`.
  - Quét ở Hà Nội, 5 phút sau (đổi `Clock`) quét ở TP.HCM → `409`; dòng `user_last_checkins` **không đổi**, `spoof_flag_count = 1`. Sau 2 giờ → đạt. Sau 5 lần quét hợp lệ bảng vẫn chỉ có 1 dòng cho người đó.
  - Năm phép thử của câu lệnh bỏ túi: hạn mức còn 2 chỉ lấy 2 truyện gần nhất; gọi lại chỉ thêm truyện còn thiếu; gọi lần ba không thêm; `unlock_count` tăng đúng một lần; dấu mộc đúng định dạng.
  - Truyện thứ 31 trong ngày bị bỏ qua với lý do `DAILY_LIMIT`; đổi `Clock` qua 17:00:00Z → hạn mức đầy lại.
  - Truyện của chính mình không xuất hiện khi quét; quét ở ô chưa có truyện → `pioneer_cell_open = true`.
- PostgreSQL thật: 10 yêu cầu `pocket-claim` đồng thời khi hạn mức ngày chỉ còn 2 suất → tổng truyện mở mới đúng bằng 2, không dòng trùng.
- `expectNoLeak` trên cả ba phản hồi.

**Thử tay**
- [ ] Nạp 3 truyện thử quanh nhà bằng `seed-import` trên staging; ra ngõ bấm quét → thấy đúng 3 truyện → "Bỏ túi tất cả" → thấy dấu mộc thực địa.
- [ ] Đứng trong hẻm sâu (sai số ~35 m) vẫn bỏ túi được.
- [ ] Bật ứng dụng giả lập vị trí trên Android → nhận lời nhắn lịch sự, vẫn mở được bằng Đốm Lửa.
- [ ] Quét ở nơi không có truyện → thấy lời mời "Người Khai Mở".

---

### S3-03 · Ví Đốm Lửa & mở khóa từ xa

**Mục tiêu**: mở khóa từ xa trừ đúng 20 Đốm Lửa đúng một lần, trong mọi kịch bản bấm lặp và đồng thời. **Ước lượng**: 10 giờ. **Tiên quyết**: `S2-04`, `S1-02`.

**Tệp**
- `apps/api/src/modules/wallet/{wallet.controller.ts, wallet.service.ts, wallet.queries.ts}`
- `apps/api/src/modules/unlock/remote-unlock.service.ts`
- `apps/mobile/src/features/wallet/{DomLuaBadge.tsx, InsufficientSheet.tsx, useWallet.ts}`, `apps/mobile/src/features/story/useRemoteUnlock.ts`

**API**

| Endpoint | Thân yêu cầu | Phản hồi | Lỗi |
| :--- | :--- | :--- | :--- |
| `GET /wallet` | — | `{ dom_lua_balance, dom_lua_cap }` | `UNAUTHENTICATED` |
| `GET /wallet/ledger?cursor=` | — | `Page(LedgerEntry)` | `UNAUTHENTICATED` |
| `POST /unlocks/remote` *(cần `Idempotency-Key`)* | `{ story_id, method: 'DOM_LUA' }` | `UnlockResult & { balance }` | `INSUFFICIENT_BALANCE` (402), `NOT_FOUND`, `IDEMPOTENCY_KEY_REQUIRED` |

**Thiết kế**

```ts
interface WalletService {
  /** Cửa DUY NHẤT thay đổi số dư. Bọc SELECT wallet_apply(...). Phải được gọi trong giao dịch của nghiệp vụ. */
  apply(trx, a: { userId: string; currency: 'DOM_LUA'; delta: number; txType: TxType; refType: string; refId: string; idempotencyKey: string }): Promise<number>;
}
type TxType = 'WELCOME_BONUS' | 'QUEST_REWARD' | 'UNLOCK_SPEND' | 'REFERRAL_REWARD' | 'PIONEER_REWARD' | 'ACCOUNT_DELETED' | 'ADMIN_ADJUST';
```

Trình tự của `RemoteUnlockService.unlock` — một giao dịch, đúng trình tự ghi ở `06a` mục A7 (khối chú thích "Trình tự mở khóa từ xa bằng Đốm Lửa"):

1. Đọc truyện (`status`, `author_id`, `price_dom_lua`, `is_premium`). Không phải `PUBLISHED` → `NOT_FOUND`. Là tác giả → trả toàn văn, không tạo dòng mở khóa, không trừ điểm.
2. `INSERT INTO story_unlocks (user_id, story_id, unlock_method, amount_paid) VALUES ($1, $2, 'DOM_LUA', $3) ON CONFLICT (user_id, story_id) DO NOTHING RETURNING id` — `$3` là giá vừa đọc ở bước 1.
3. Không trả về dòng → đã mở khóa từ trước (bằng GPS, bỏ túi hoặc lần bấm trước) → commit, trả toàn văn với `already_unlocked: true`, **không gọi `wallet_apply`**.
4. Có dòng → `wallet.apply(−price, 'UNLOCK_SPEND', 'STORY', storyId, key)` với `key = 'unlock:' + userId + ':' + storyId` **dựng sẵn ở ứng dụng** và truyền thành một tham số riêng. Lỗi `INSUFFICIENT_BALANCE` → rollback toàn bộ (dòng mở khóa biến mất).
5. `UPDATE stories SET unlock_count = unlock_count + 1 WHERE id = $1`.
6. Commit, **rồi mới** đọc toàn văn qua `StoryBodyReader` để trình đọc nối tiếp phần còn lại ngay tại chỗ.

**Bẫy & ca biên**
- **Không viết** `wallet_apply($1, …, 'unlock:' || $1::text || …)`: dùng `$1` vừa làm `uuid` vừa ép `::text` trong cùng câu lệnh khiến PostgreSQL báo `inconsistent types deduced for parameter $1` (đã tái hiện khi chạy thử). Khóa chống trùng luôn dựng ở TypeScript.
- Giá đọc **trong giao dịch từ DB**; không nhận giá từ client.
- Khóa chống trùng của sổ cái do **server dựng** từ người dùng và truyện, không lấy từ header.
- Ở Phase 1A `method` chỉ nhận `'DOM_LUA'`; schema zod là enum một giá trị để Phase 1B chỉ việc mở rộng.
- Truyện `is_premium` (Phase 1B) không mở được bằng Đốm Lửa.
- Không đủ điểm: app hiện tấm trượt dẫn tới Trạm Đốm Lửa, không hiện lỗi đỏ.
- Hai giao dịch cùng mở một truyện: giao dịch sau **chờ** ở chỉ mục duy nhất tới khi giao dịch trước xong, rồi nhận "đã mở khóa". Không có thứ tự khóa chéo vì dòng ví chỉ bị khóa sau bước chèn.

**Test tự động**
- PGlite: số dư 20 → mở một truyện → số dư 0, một dòng sổ cái `−20`, một dòng mở khóa, `unlock_count = 1`; gọi lại → cùng kết quả, không trừ thêm; số dư 15 → `402`, không có dòng mở khóa, số dư giữ 15; tác giả mở truyện mình → không trừ, không có dòng mở khóa; truyện chưa xuất bản → `404`.
- PGlite: `DOM_LUA.CAP` bằng trần thật của `wallet_apply` (cộng 400 vào ví rỗng ra đúng `DOM_LUA.CAP`); giá mặc định của cột `price_dom_lua` bằng `DOM_LUA.UNLOCK_PRICE`.
- **PostgreSQL thật — hai kịch bản 20 yêu cầu đồng thời**:
  1. Hai mươi truyện khác nhau, số dư 20 → đúng 1 phản hồi 200, 19 phản hồi `402`, số dư 0, đúng 1 dòng mở khóa, đúng 1 dòng sổ cái.
  2. Cùng một truyện, số dư 100 → đúng 1 dòng sổ cái, số dư 80, cả 20 phản hồi đều 200.
- `expectNoLeak`; sổ cái của người A không đọc được bằng tài khoản B.

**Thử tay**
- [ ] Bấm thật nhanh 10 lần vào "Dùng 20 Đốm Lửa" → chỉ bị trừ 20.
- [ ] Hết điểm → tấm trượt dẫn tới nhiệm vụ.
- [ ] Mở khóa xong, phần còn lại của truyện hiện liền mạch tại chỗ.

---

### S3-04 · Nhiệm vụ hằng ngày, chuỗi điểm danh & tiến độ đọc

**Mục tiêu**: người dùng kiếm được Đốm Lửa đúng luật; "ngày" tính theo giờ Việt Nam. **Ước lượng**: 10 giờ. **Tiên quyết**: `S3-02`, `S3-03`.

**Tệp**
- `packages/shared/src/schemas/quest.ts`
- `apps/api/src/modules/quests/{quests.controller.ts, quests.service.ts, quest-eligibility.ts, streak.service.ts, quests.queries.ts}`
- `apps/api/src/modules/stories/{reading-progress.controller.ts, reading-progress.service.ts}`
- `apps/mobile/src/features/quests/{QuestStation.tsx, StreakBar.tsx, QuestRow.tsx}`, `apps/mobile/src/features/story/useReadingProgress.ts`

**Bảng dùng**: `quest_definitions`, `user_quest_claims`, `user_streaks`, `reading_progress`, `story_unlocks`, `stories`, `wallets`.

**API**

| Endpoint | Thân yêu cầu | Phản hồi | Lỗi |
| :--- | :--- | :--- | :--- |
| `GET /quests/daily` | — | `{ date, quests: QuestState[], streak, wallet }` | `UNAUTHENTICATED` |
| `POST /quests/:questCode/claim` *(cần `Idempotency-Key`)* | `{ story_id? }` | `{ reward_granted, capped, balance, streak?, bonus? }` | `QUEST_ALREADY_CLAIMED`, `QUEST_NOT_ELIGIBLE` |
| `POST /stories/:id/progress` | `{ max_scroll_pct: 0..100, dwell_seconds: ≥0 }` | `{ completed }` | `STORY_LOCKED`, `NOT_FOUND` |

**Thiết kế — điều kiện từng nhiệm vụ** (server tự kiểm, không tin app; thưởng lấy từ `quest_definitions`)

| Mã | Điều kiện |
| :--- | :--- |
| `DAILY_CHECKIN` | Luôn đủ, một lần mỗi ngày |
| `READ_COMPLETE` | Có dòng `reading_progress.completed_at ≥` đầu ngày hôm nay |
| `WALK_BY_SCAN` | Có dòng `story_unlocks` phương thức `GPS_DIRECT` hoặc `WALK_BY_POCKET` từ đầu ngày hôm nay |
| `SHARE_CARD` | Có sự kiện chia sẻ hợp lệ hôm nay (ghi ở `S5-06`; không kiểm chứng được việc chia sẻ thật nên giữ thưởng nhỏ, một lần mỗi ngày) |
| `STREAK_7_BONUS` | Không nhận trực tiếp được (`QUEST_NOT_ELIGIBLE`); hệ thống tự cấp |
| `REWARDED_AD` | `is_active = false` ở Phase 1A → `QUEST_NOT_ELIGIBLE` |

**Trình tự nhận thưởng** (một giao dịch; `today = vnDateOf(clock.now())`):

1. Khóa dòng ví.
2. Đọc `quest_definitions`; không có hoặc không bật → `QUEST_NOT_ELIGIBLE`.
3. Kiểm điều kiện ở bảng trên.
4. `n =` số lần đã nhận hôm nay; `n ≥ daily_limit` → `QUEST_ALREADY_CLAIMED`.
5. Chèn `user_quest_claims` với `seq = n + 1`.
6. `wallet.apply(+reward, 'QUEST_REWARD', 'QUEST', code, 'quest:<user>:<code>:<today>:<seq>')`. `reward_granted` = số dư sau trừ số dư trước; `capped = reward_granted < reward`.
7. Riêng `DAILY_CHECKIN`: cập nhật chuỗi (đã chạy thử):
   ```sql
   INSERT INTO user_streaks (user_id, current_streak, last_checkin_date) VALUES ($1, 1, $2::date)
   ON CONFLICT (user_id) DO UPDATE SET
       current_streak = CASE WHEN user_streaks.last_checkin_date = $2::date - 1 THEN user_streaks.current_streak + 1 ELSE 1 END,
       last_checkin_date = $2::date
    WHERE user_streaks.last_checkin_date IS DISTINCT FROM $2::date
   RETURNING current_streak;
   ```
   Nếu kết quả bằng `DOM_LUA.STREAK_LENGTH` (7): chèn thêm một dòng nhận thưởng `STREAK_7_BONUS`, cộng thưởng của nó (+25), rồi `UPDATE user_streaks SET current_streak = 0` để chu kỳ sau tính lại từ đầu.

**Thiết kế — tiến độ đọc** (đã chạy thử)

```sql
INSERT INTO reading_progress (user_id, story_id, max_scroll_pct, dwell_seconds, updated_at)
VALUES ($1, $2, $3::smallint, LEAST($4::int, 30), now())
ON CONFLICT (user_id, story_id) DO UPDATE SET
    max_scroll_pct = GREATEST(reading_progress.max_scroll_pct, EXCLUDED.max_scroll_pct),
    dwell_seconds  = LEAST(GREATEST(reading_progress.dwell_seconds, $4::int),
                           reading_progress.dwell_seconds + CEIL(EXTRACT(EPOCH FROM (now() - reading_progress.updated_at)))::int + 5),
    updated_at     = now()
RETURNING max_scroll_pct, dwell_seconds;

UPDATE reading_progress SET completed_at = now()
 WHERE user_id = $1 AND story_id = $2 AND completed_at IS NULL
   AND max_scroll_pct >= $3::int AND dwell_seconds >= $4::int     -- $3 = 95, $4 = max(60, ceil(0,4 × reading_time_sec))
RETURNING completed_at;
```

Câu thứ hai trả về dòng thì `UPDATE stories SET complete_read_count = complete_read_count + 1`. App gửi giá trị **lũy kế** mỗi 15 giây khi màn hình đọc đang hiện và một lần khi rời màn hình.

**Bẫy & ca biên**
- "Hôm nay" luôn là `vnDateOf(clock.now())` truyền vào SQL. Sai một chỗ là người dùng nhận thưởng hai lần quanh 0 giờ, hoặc mất chuỗi oan.
- Ví đã gần đầy: ví ở 295 nhận +10 → số dư 300, sổ cái ghi `+5`, phản hồi `reward_granted = 5, capped = true`; nhiệm vụ **vẫn tính là đã nhận**. App báo trước "Túi Đốm Lửa sắp đầy" để người dùng tiêu bớt.
- Thời gian đọc bị chặn theo đồng hồ thật: lần báo đầu không quá 30 giây, các lần sau không tăng nhanh hơn thời gian trôi qua cộng 5 giây. Không thể khai khống để "đọc xong" tức thì.
- Chỉ tính tiến độ cho truyện **đã mở khóa**; tác giả đọc truyện của mình không làm tăng `complete_read_count`.
- Chuỗi về 0 sau khi thưởng ngày thứ 7; ngày kế tiếp bắt đầu lại từ 1.

**Test tự động**
- PGlite: mỗi nhiệm vụ nhận được đúng một lần; lần hai → `409`. Đổi `Clock` từ `16:59:59Z` sang `17:00:00Z` → nhận được tiếp.
- Chuỗi: 7 ngày liên tiếp → `[1..7]`, ngày 7 có `bonus` và số dư tăng thêm 25; ngày 8 → chuỗi 1; cách 3 ngày → chuỗi 1; điểm danh hai lần một ngày không làm tăng chuỗi.
- Trần: số dư 298, thưởng 5 → số dư 300, `reward_granted = 2`, `capped = true`, sổ cái ghi `+2`.
- `READ_COMPLETE` khi chưa đọc xong truyện nào hôm nay → `QUEST_NOT_ELIGIBLE`; `STREAK_7_BONUS` và `REWARDED_AD` gọi trực tiếp → `QUEST_NOT_ELIGIBLE`.
- Tiến độ: lần đầu báo 9.999 giây → lưu 30; báo khống lần hai → bị chặn; đủ cuộn và đủ thời gian → `completed` đúng một lần, bộ đếm tăng một.
- PostgreSQL thật: 10 yêu cầu nhận `DAILY_CHECKIN` đồng thời lúc `00:00:00+07:00` → đúng 1 thành công, số dư +5.

**Thử tay**
- [ ] Mở *Trạm Đốm Lửa* ở Tab 4: điểm danh, đọc trọn một truyện, bỏ túi ngoài đường → nhận đủ ba phần thưởng; thanh chuỗi sáng ngày 1.
- [ ] Chỉnh giờ máy chủ staging qua 0 giờ Việt Nam → nhiệm vụ đặt lại.
- [ ] Cuộn thật nhanh tới cuối truyện → **chưa** được tính đọc xong.

---

### S3-05 · Túi Ký Ức & đọc ngoại tuyến

**Mục tiêu**: truyện đã mở khóa đọc được khi mất mạng; truyện bị gỡ biến mất khỏi máy ở lần đồng bộ kế tiếp. **Ước lượng**: 12 giờ. **Tiên quyết**: `S3-02`, `S3-03`.

**Tệp**
- `apps/api/src/modules/unlock/pocket.controller.ts`
- `apps/mobile/src/offline/{sqlite.ts, pocket-repo.ts, pocket-sync.ts}`
- `apps/mobile/src/features/pocket/{PocketScreen.tsx, PocketCard.tsx, StampSeal.tsx, OfflineBanner.tsx}`
- `apps/mobile/app/(tabs)/pocket.tsx`

**API** (đúng tên ở tài liệu `06` mục 5.2)

| Endpoint | Phản hồi |
| :--- | :--- |
| `GET /me/pocket?cursor=` | `Page(PocketItem)` — `{ story: { id, slug, title, category, origin_declaration, place_label, ward_display_name, province_code, author_display_name, word_count }, unlock_method, stamp_label, unlocked_at }` |
| `GET /me/pocket/ids` | `{ ids: Uuid[] }` — toàn bộ mã truyện đang đọc được (đã mở khóa **và** còn `PUBLISHED`) |

**Thiết kế**
- Bảng SQLite trên máy: `pocket_stories(story_id PRIMARY KEY, owner_user_id, title, category, origin_declaration, place_label, ward, province_code, author_name, body NULL, source_note, unlock_method, stamp_label, unlocked_at, saved_at, scroll_pct)`.
- **Lưu toàn văn ngay** khi mở khóa thành công (phản hồi `gps`, `remote` đã có toàn văn; với `pocket-claim` tải toàn văn ngay sau đó).
- `pocket-sync` chạy khi app trở lại tiền cảnh và có mạng:
  1. Gọi `/me/pocket/ids`.
  2. **Xóa** khỏi máy mọi truyện không còn trong danh sách.
  3. Với mã có trong danh sách mà máy chưa có: lấy thông tin từ `/me/pocket`; tự tải toàn văn bằng `/stories/:id/full` cho **50 truyện mở khóa gần nhất** (tối đa 3 yêu cầu song song); truyện cũ hơn hiện nút "Tải để đọc ngoại tuyến".
- Dấu mộc đỏ kiểu triện xưa (`StampSeal`, nghiêng `-8deg`) hiện với phương thức `GPS_DIRECT`, `WALK_BY_POCKET`.

**Bẫy & ca biên**
- **Bước 2 là nghĩa vụ pháp lý, không phải tối ưu**: truyện bị gỡ theo yêu cầu 24 giờ của cơ quan chức năng hoặc bị tạm ẩn do báo cáo phải biến mất khỏi máy người dùng ở lần đồng bộ kế tiếp.
- Dữ liệu ngoại tuyến gắn với `owner_user_id`; đăng xuất, đổi tài khoản, xóa tài khoản đều chạy `DELETE FROM pocket_stories` ngay trong hàm `logout()` để người sau trên máy dùng chung không đọc được truyện của người trước.
- Mất mạng giữa lúc đồng bộ: không xóa gì; chỉ xóa khi đã nhận được danh sách mã hoàn chỉnh.
- Truyện đang chờ duyệt lại (tác giả sửa) cũng rời khỏi máy cho tới khi được duyệt.
- Không tự tải toàn văn khi hệ điều hành báo đang tiết kiệm dữ liệu; chờ Wi-Fi.

**Test tự động**
- Đơn vị (`pocket-sync` với API giả): truyện mới được thêm; truyện vắng trong danh sách bị xóa; lỗi mạng ở bước 1 → không đổi gì; đăng xuất → bảng rỗng; chỉ 50 truyện mới nhất được tự tải.
- PGlite: `/me/pocket/ids` không chứa truyện `REMOVED`, `HIDDEN_PENDING_REVIEW`, `PENDING_MODERATION`; phân trang `/me/pocket` không trùng, không sót.

**Thử tay**
- [ ] Bỏ túi 2 truyện → bật **Chế độ máy bay** → tắt hẳn app rồi mở lại → vào *Túi Ký Ức* đọc trọn cả 2 truyện.
- [ ] Đổi trạng thái một truyện thành `REMOVED` trong DB staging → mở app có mạng → truyện biến mất khỏi Túi.
- [ ] Đăng xuất → Túi rỗng.

---

### S3-06 · Hộ chiếu Vùng Đất

**Mục tiêu**: lưới 34 tỉnh/thành trên hồ sơ của chính người dùng, tỉnh nào đã mở khóa thực địa thì sáng dấu mộc. **Ước lượng**: 5 giờ. **Tiên quyết**: `S3-02`.

**Tệp**
- `apps/api/src/modules/account/passport.controller.ts`
- `apps/mobile/src/features/profile/{PassportGrid.tsx, PassportCell.tsx}`

**API**: `GET /me/passport` → `{ visited, total: 34, provinces: { province_code, name, stamped, count, first_stamped_at }[] }`.

```sql
SELECT p.code, p.name, COALESCE(x.n, 0) AS count, x.first_at
  FROM provinces p
  LEFT JOIN (SELECT s.province_code, count(*)::int AS n, min(u.unlocked_at) AS first_at
               FROM story_unlocks u JOIN stories s ON s.id = u.story_id
              WHERE u.user_id = $1 AND u.unlock_method IN ('GPS_DIRECT', 'WALK_BY_POCKET')
              GROUP BY s.province_code) x ON x.province_code = p.code
 ORDER BY p.code;
```

**Bẫy & ca biên**
- **Chỉ chủ tài khoản xem được** (quyết định thiết kế số 3 ở mục 0). Không có endpoint công khai nào trả hộ chiếu của người khác: danh sách tỉnh đã đặt chân là dữ liệu suy ra từ vị trí.
- Mở khóa bằng Đốm Lửa **không** đóng dấu.
- Đây là mục thứ hai trong danh sách cắt giảm của tài liệu `08`; nếu Sprint 3 trễ thì bỏ mã việc này trước.

**Test tự động**: PGlite — mở khóa bằng `DOM_LUA` ở Huế và bằng `GPS_DIRECT` ở Đà Nẵng → chỉ Đà Nẵng sáng dấu (`visited = 1`); luôn trả đủ 34 dòng; không có đường nào lấy hộ chiếu theo `username`.

**Thử tay**: bỏ túi một truyện ở tỉnh đang đứng → ô tương ứng sáng dấu mộc, dòng đếm tăng; chạm vào ô đã sáng xem danh sách truyện thu thập tại tỉnh đó.

---

## 7. Sprint 4 — Đăng Truyện & Kiểm Duyệt (60 giờ)

### S4-01 · Xác thực số điện thoại qua `OtpProvider` & xác nhận đủ 16 tuổi

**Mục tiêu**: đáp ứng quy định bắt buộc của Nghị định 147/2024 trước khi cho người dùng đăng truyện hoặc bình luận, giữ chi phí OTP tối thiểu. **Ước lượng**: 9 giờ. **Tiên quyết**: `S1-03`.

**Tệp**
- `packages/shared/src/schemas/phone-verification.ts`
- `apps/api/src/modules/auth/otp/{otp.provider.ts, console-otp.provider.ts, zalo-zns-otp.provider.ts, phone-verification.controller.ts, phone-verification.service.ts}`
- `apps/mobile/src/features/auth/PhoneVerifySheet.tsx`

**API**

| Endpoint | Thân yêu cầu | Phản hồi 200 | Lỗi |
| :--- | :--- | :--- | :--- |
| `POST /me/phone/request-otp` | `{ phone: string, age_confirmed: true, device_id: string }` | `{ resend_after_sec: 60, expires_in_sec: 300 }` | `VALIDATION_FAILED` (`age_confirmed` khác `true` hoặc SĐT sai định dạng VN), `PHONE_ALREADY_USED`, `POSTING_SUSPENDED`, `DAILY_LIMIT_REACHED`, `RATE_LIMITED` |
| `POST /me/phone/verify` | `{ phone: string, code: string(6), age_confirmed: true }` | `Me` (`phone_verified: true`) | `OTP_INVALID`, `PHONE_ALREADY_USED` |

**Thiết kế**
- Chuẩn hóa số điện thoại di động Việt Nam về dạng `+84xxxxxxxxx` (9 chữ số sau `+84`, đầu `3|5|7|8|9`). Tính `phoneHash = hashPhone(e164)`.
- **Kiểm tra chống trùng, cooldown 30 ngày & chống xóa nick lách phạt**:
  1. Nếu tồn tại dòng trong `users` có `phone_hash = $1` (khác người dùng hiện tại) → `409 PHONE_ALREADY_USED`.
  2. Kiểm tra thêm trong `compliance_account_archives` (mục A11):
     - Nếu có dòng `phone_hash = $1` mà `was_account_suspended = true` hoặc `posting_suspended_until > now()` → từ chối với `403 POSTING_SUSPENDED` (ngăn kẻ vi phạm xóa tài khoản rồi lập tài khoản mới bằng cùng SIM để lách án phạt).
     - Nếu có dòng `phone_hash = $1` mà `phone_cooldown_until > now()` → từ chối với `403 FORBIDDEN` (hoặc `429 RATE_LIMITED`) kèm thông báo số điện thoại vừa gắn với tài khoản đã xóa cần chờ đủ `BUSINESS_RULES.DELETED_PHONE_COOLDOWN_DAYS` (30 ngày) mới dùng lại được.
     - Nếu qua hết các chốt trên (sau 30 ngày) và `dismissed_urgent_reports_count > 0`, kế thừa số đếm báo cáo khẩn bị bác vào hồ sơ kiểm soát lạm dụng (`S5-04`).
- Giới hạn gửi mã: tối đa `3` lần/số/ngày và `5` lần/thiết bị/ngày (`ACCOUNT.OTP_PER_PHONE_PER_DAY`, `OTP_PER_DEVICE_PER_DAY`). Mã 6 chữ số ngẫu nhiên (nguồn ngẫu nhiên mật mã) lưu băm trong bộ nhớ tiến trình kèm hạn 5 phút, tối đa 5 lần đoán sai là hủy mã. Mã mất khi API khởi động lại — người dùng chỉ việc gửi lại; chấp nhận được khi chạy một instance (KT-06).
- `OtpProvider`: `OTP_PROVIDER=console` in mã ra log dev; trên production dùng `ZaloZnsOtpProvider` (gửi ZNS OTP ~300 đ/tin, nếu thuê bao không nhận được qua Zalo thì gọi kênh SMS dự phòng — tài liệu `09a` mục 1 & `14` mục 2.3).
- Khi `POST /me/phone/verify` đúng: cập nhật `phone_hash`, `phone_encrypted = encryptPhone(e164)`, `phone_verified_at = now()`, `age_confirmed_at = now()` và ghi một dòng `compliance_security_logs` (`PHONE_VERIFIED`) trong cùng giao dịch.

**Bẫy & ca biên**: không tiết lộ một số điện thoại đang thuộc về ai; `request-otp` khi chạm ngưỡng 3 lần/ngày trả lỗi rõ ràng thời điểm đặt lại vào 00:00 hôm sau.

**Test tự động** (PGlite): xác thực thành công trên tài khoản A → tài khoản B dùng cùng số (dù viết `0912…` hay `+84912…`) bị chặn `409 PHONE_ALREADY_USED`; lần gửi mã thứ 4 trong ngày bị chặn `429 DAILY_LIMIT_REACHED`; đoán sai 5 lần làm mã đúng ở lần 6 cũng bị từ chối; tài khoản cũ đang bị khóa đăng bài xóa nick rồi xác thực lại cùng SĐT bị chặn `POSTING_SUSPENDED`.

**Thử tay**: tài khoản mới bấm tab *Kể Chuyện* → tấm xác thực SĐT bật lên → nhập số và mã từ log → vào thẳng trình soạn thảo.

---

### S4-02 · Trình soạn thảo ba bước, tự lưu nháp & thu chỉ số soạn thảo

**Mục tiêu**: viết truyện thoải mái trên điện thoại không sợ mất bài, đồng thời thu thập minh bạch chỉ số hành vi để chống spam rác AI. **Ước lượng**: 10 giờ. **Tiên quyết**: `S4-01`.

**Tệp**
- `apps/mobile/src/features/composer/{ComposeWizard.tsx, Step1PickLocation.tsx, Step2OriginType.tsx, Step3WriteStory.tsx, draft-store.ts, useEditorTelemetry.ts}`
- `apps/mobile/app/(tabs)/compose.tsx`

**Thiết kế**
- Ba bước theo PRD Phân hệ 5:
  - **Bước 1**: ghim điểm trên bản đồ hoặc tìm địa danh; chọn `PUBLIC_LANDMARK` hoặc `FUZZY_ZONE` (nếu chọn vùng mờ, vẽ ngay vòng tròn minh họa để tác giả yên tâm điểm thật không lộ); tự điền tỉnh và gợi ý phường/xã gần nhất từ `wards.json`.
  - **Bước 2**: chọn 1 trong 3 nhãn nguồn gốc (`REAL_HISTORICAL` hiện ô bắt buộc nhập `source_note`).
  - **Bước 3**: tiêu đề (`<= 120` ký tự), nội dung (`250–2.500` từ, có bộ đếm từ trực tiếp), danh mục, ảnh bìa tùy chọn.
- `draft-store.ts` tự lưu vào MMKV mỗi 5 giây và khi ứng dụng chuyển xuống nền.
- `useEditorTelemetry`: chỉ đếm tổng ký tự tăng thêm qua các lần thay đổi lớn (`delta > 30` ký tự trong 1 sự kiện coi là thao tác dán) chia cho tổng độ dài cuối cùng để ra `paste_ratio ∈ [0, 1]`, cộng thời gian màn hình soạn thảo thực sự mở (`compose_seconds`). **Tuyệt đối không ghi lại từng phím gõ** (đúng cam kết trong Chính sách quyền riêng tư mục 2).

**Bẫy & ca biên**: tác giả tự viết nháp ngoài ứng dụng Ghi chú rồi dán vào vẫn hoàn toàn hợp lệ (`paste_ratio` cao chỉ bị tự từ chối khi đi kèm điểm `ai_slop >= 85` và `trust_level = 0` — tài liệu `11` mục 3.2).

**Test tự động**: test đơn vị cho `useEditorTelemetry` (gõ từng chữ → `paste_ratio ~ 0`; dán nguyên khối 1.200 ký tự → `paste_ratio > 0.9`) và lưu/khôi phục bản nháp.

**Thử tay**: gõ dở một bài 300 từ, vuốt tắt hẳn app, mở lại vào tab *Kể Chuyện* → hiện hỏi khôi phục đúng bản nháp.

---

### S4-03 · Luật cứng Tầng 1, `POST /stories`, vòng đời trạng thái & "Truyện của tôi"

**Mục tiêu**: chặn tức thì thông tin nhạy cảm trước khi nhận bài; tạo việc kiểm duyệt an toàn. **Ước lượng**: 9 giờ. **Tiên quyết**: `S2-03`, `S4-02`.

**Tệp**
- `packages/shared/src/moderation/hard-rules.ts`
- `apps/api/src/modules/stories/{author-stories.controller.ts, author-stories.service.ts}`
- `apps/mobile/src/features/profile/MyStoriesScreen.tsx`

**API**

| Endpoint | Thân yêu cầu | Phản hồi 200/201 | Lỗi |
| :--- | :--- | :--- | :--- |
| `POST /stories` *(cần `Idempotency-Key`)* | `CreateStoryBody` | `{ id, status: 'PENDING_MODERATION' }` | `PHONE_VERIFICATION_REQUIRED`, `POSTING_SUSPENDED`, `DAILY_LIMIT_REACHED` (quá 3 bài/ngày), `CONTENT_RULE_VIOLATION` (trả kèm mảng vị trí lỗi để tô màu trên trình soạn thảo) |
| `PATCH /stories/:id` | `UpdateStoryBody` | `{ id, status: 'PENDING_MODERATION' }` | như trên, `FORBIDDEN` |
| `GET /me/stories` | — | danh sách truyện của tác giả kèm trạng thái và lời nhắn kiểm duyệt | `UNAUTHENTICATED` |
| `DELETE /stories/:id` | — | `{ ok: true }` (tác giả tự gỡ truyện: `status = 'REMOVED'`, xóa `story_bodies`) | `FORBIDDEN`, `NOT_FOUND` |

**Thiết kế**
- `checkHardRules` chạy **cả ở app** (để tô nền cảnh báo ngay lúc bấm Gửi theo tài liệu `07` mục 5.4) **lẫn ở API** (không tin client): phát hiện SĐT Việt Nam, CCCD 12 số, biển số xe, đường dẫn web lạ, từ khóa trục lợi mê tín, và tổ hợp *số nhà cụ thể + vùng mờ hoặc từ khóa điều tiếng*. Vi phạm trả `422 CONTENT_RULE_VIOLATION` kèm `details.spans`, **chưa ghi gì vào DB**.
- Qua được luật cứng (trong một giao dịch khóa dòng `wallets` của tác giả):
  1. Kiểm tra `phone_verified_at IS NOT NULL`, `posting_suspended_until`, và số bài gửi trong ngày giờ Việt Nam `< 3`.
  2. Gọi `StoryWriteService` ghi `stories` (`status = 'PENDING_MODERATION'`), `story_bodies`, `story_locations_private` (kèm `editor_telemetry`), tạo một dòng `moderation_jobs` (`job_status = 'QUEUED'`), ghi nhật ký tuân thủ `STORY_SUBMITTED`.
- Khi sửa truyện đã đăng (`PATCH /stories/:id`): theo quyết định thiết kế số 2 ở mục 0, **không** rút truyện khỏi bản đồ hay Túi Ký Ức; bản sửa được lưu vào `story_bodies.pending_revision_json` (giữ bản `PUBLISHED` hiện tại hiển thị bình thường cho tới khi duyệt), tạo `moderation_jobs` mới và ghi `STORY_UPDATED`. Chỉ khi truyện đang ở `DRAFT` hoặc `NEEDS_REVISION` mới ghi thẳng vào `stories`/`story_bodies`.
- Khi tác giả tự xóa truyện (`DELETE /stories/:id`): nếu truyện chưa có người dùng khác mở khóa trả phí (`DOM_LUA` / `XU_VANG`), chuyển `status = 'REMOVED'`; nếu đã có người đọc mở khóa trả phí, thông báo không thể gỡ mất nội dung của người đã mua (chỉ gỡ được toàn bộ tác giả thông qua quy trình ẩn danh khi xóa tài khoản hoặc báo cáo Admin nếu có lỗi nghiêm trọng).
- **Khiếu nại quyết định kiểm duyệt** (quyết định thiết kế số 9 ở mục 0): Phase 1A không có endpoint và không có bảng lưu khiếu nại. Truyện ở trạng thái *Bị từ chối* có nút **Khiếu nại**, mở trình soạn thư của máy, điền sẵn mã truyện và gửi tới email liên hệ của công ty ghi trong Điều khoản sử dụng mục 8; Founder trả lời trong 48 giờ và ghi kết quả vào `admin_audit_logs` khi đổi quyết định.

**Bẫy & ca biên**: dùng chính UUID trong `Idempotency-Key` làm `stories.id`; mạng chập chờn gửi lại lần hai thì trả lại dòng đã tạo, không tính mất 2 suất trong giới hạn 3 bài/ngày.

**Test tự động** (PGlite): bài chứa `"nhà số 14 ngõ nhỏ có người treo cổ"` → `422 CONTENT_RULE_VIOLATION`, `0` dòng trong `stories`; bài hợp lệ thứ 4 trong ngày → `429 DAILY_LIMIT_REACHED`; chưa xác thực SĐT → `403 PHONE_VERIFICATION_REQUIRED`; có nhật ký `STORY_SUBMITTED`.

**Thử tay**: cố tình gõ số điện thoại vào bài nháp trên điện thoại → thấy đoạn chữ được tô màu kèm gợi ý sửa; xóa số điện thoại rồi gửi → bài vào danh sách *Truyện của tôi* ở trạng thái *Đang chờ duyệt*.

---

### S4-04 · Worker Node kiểm duyệt local & đường dự phòng cloud sau 30 phút

**Mục tiêu**: máy Founder bật thì chấm miễn phí trên GPU nhà; máy Founder tắt quá 30 phút thì API tự chấm qua model dự phòng mà không để lộ dữ liệu cá nhân. **Ước lượng**: 12 giờ. **Tiên quyết**: `S0-04`, `S4-03`.

**Tệp**
- `apps/api/src/modules/moderation/{worker-internal.controller.ts, worker-internal.service.ts, fallback-moderation.job.ts}`
- `workers/moderator/src/{index.ts, api-client.ts, embedder.ts, scorer.ts}`

**API nội bộ** (đúng ba endpoint ở tài liệu `06` mục 5.7; bảo vệ bằng header `X-Worker-Secret-Key` khớp `WORKER_SHARED_SECRET`, so sánh hằng thời gian bằng `timingSafeEqual`, giới hạn tần suất nhóm `worker`):

| Endpoint | Thân yêu cầu | Phản hồi |
| :--- | :--- | :--- |
| `POST /internal/moderation-worker/lease-batch` | `{ worker_id, max: 1..10 }` | `{ jobs: LeasedJob[] }` |
| `POST /internal/moderation-worker/similarity` | `{ job_id?, story_id, model_name: 'bge-m3', embedding: number[1024] }` | `{ max_similarity, top: { story_id, similarity }[] }` (tối đa 3) |
| `POST /internal/moderation-worker/submit-result` | `{ job_id, worker_id, ai_model, scores: RubricJson, prompt_tokens?, tier_flags?: ("calibration_uncertain" \| "fallback_uncalibrated")[] }` | `{ job_id, story_id, decision, story_status }` |

```ts
export const ModerationInput = z.object({
  title: z.string(), body: z.string(), word_count: z.number().int(),
  province_name: z.string(), ward_display_name: z.string(),
  location_type: LocationType, origin_declaration: OriginDeclaration, category: Category,
  source_note: z.string().nullable(),
  telemetry: z.object({ paste_ratio: z.number(), compose_minutes: z.number(), posts_24h: z.number().int(), provinces_24h: z.number().int() }),
});   // KHÔNG có author_id, username, display_name, số điện thoại, raw_submitted_geog
export const LeasedJob = z.object({ job_id: Uuid, story_id: Uuid, attempts: z.number().int(), input: ModerationInput });
```

- `lease-batch` chạy câu lệnh nhận khoán ở `06a` mục A6 (`FOR UPDATE SKIP LOCKED`, `lease_until = now() + 5 phút`, `attempts + 1`), rồi ghép `ModerationInput` từ `stories`, `story_bodies`, `editor_telemetry` của `story_locations_private` và hai số đếm 24 giờ của tác giả. Phản hồi đi qua `serialize(LeasedJob, …)` nên không trường định danh nào lọt được sang máy local.
- `similarity` upsert `story_embeddings` rồi chạy truy vấn 4.4 của tài liệu `06` (chỉ so với truyện của **tác giả khác**), lưu `max_similarity` vào việc kiểm duyệt nếu có `job_id`.
- `submit-result` kiểm JSON bằng `rubric-schema`, lưu `ai_scores_json`, `ai_verdict`, `ai_model`, rồi gọi `S4-05`. Việc không còn do worker này giữ (đã hết hạn và bị bên khác nhận) → `409`, worker bỏ kết quả.

**Thiết kế**
- **Vòng lặp worker trên máy 8 GB VRAM** (xử lý lô 2 pha / 3 bước để 0 VRAM swap giữa Pha 2A và Pha 2B):
  - **Pha 1 (Embedding)**: kéo lô tối đa `10` bài (`lease-batch`) → gọi Ollama `/api/embed` với `bge-m3` (`num_ctx=8192, num_batch=8192`) cho toàn bộ lô (gồm bài bù `backfill_embeddings`) → gửi `POST /similarity` lấy `max_similarity` cho từng bài → gọi một lệnh `keep_alive: 0` để xả hẳn `bge-m3` khỏi VRAM.
  - **Pha 2A (LLM chấm rubric JSON)**: nạp model đã chọn ở `S0-04` (`ngheke-moderator`, dựng từ `qwen3.5:4b` — xem `docs/11` mục 9.2, `format` = JSON Schema, `temperature = 0`, `think = false`), chạy lần lượt từng bài trong lô với `max_similarity` gắn vào prompt (`11` mục 6).
  - **Pha 2B (Cổng hiệu chỉnh bất định System-1 kiểu Jev/OpenJev — `TD-39`)**: CHỈ chạy khi quyết định sơ bộ sau Pha 2A + Bảng 3.2 (bỏ qua chế độ Bóng) là `APPROVE` — tận dụng ngay model `ngheke-moderator` đang giữ ấm trong VRAM (**0 GB VRAM thêm, 0s VRAM swap**), gọi `/api/chat` với `logprobs: true, top_logprobs: 20, think: false, options: { temperature: 0, num_ctx, num_predict: 1 }` (không gắn `format`) cùng prompt `v2_choice` (`docs/11` mục 5.1). Chuẩn hóa BPE (`"A"`/`"[A"` → `"A"`), nếu $M_{\mathcal{O}} < 0,50$ hoặc $p_{\text{risk}} = 1 - \text{softmax}(\tilde{\ell}/T^*)_A \ge \tau^*$ (`T*=2,134, τ*=0,65595`) thì đính kèm cờ `calibration_uncertain` vào `tier_flags` khi gửi `submit-result`. Hết lô gọi `keep_alive: 0` nhả VRAM rồi ngủ 20 giây nếu hàng đợi trống. *(Nếu Sprint 4 trễ tiến độ, áp dụng phương án tinh gọn ở `08` mục 3: tạm gọi API LLM trả phí rẻ trong chế độ Bóng và dời Pull-Worker sang sau.)*
- Cửa sổ ngữ cảnh: `num_ctx = 8192` mặc định; bài có `word_count > 1800` gửi `options.num_ctx = 12288` (đường `/api/chat` gốc của Ollama nhận tham số này theo từng yêu cầu; đổi cỡ ngữ cảnh làm Ollama nạp lại model một lần). Sau mỗi lần gọi, so `prompt_eval_count` với `num_ctx`: chạm trần thì coi là bị cắt, không gửi kết quả, để việc quay lại hàng đợi.
- **Đường dự phòng trên API (`FallbackModerationJob`)**: chạy mỗi 5 phút. Nhận khoán dưới tên `api-fallback` bằng chính cơ chế `SKIP LOCKED` (đã chạy thử), để worker local bật lên cùng lúc không chấm trùng:
  ```sql
  UPDATE moderation_jobs
     SET job_status = 'LEASED', leased_by = 'api-fallback', lease_until = now() + interval '5 minutes', attempts = attempts + 1
   WHERE id IN (SELECT id FROM moderation_jobs
                 WHERE ai_scores_json IS NULL
                   AND created_at < now() - make_interval(mins => $1::int)      -- $1 = MODERATION.FALLBACK_AFTER_MINUTES
                   AND (job_status = 'QUEUED' OR (job_status = 'LEASED' AND lease_until < now()))
                 ORDER BY created_at LIMIT 5
                 FOR UPDATE SKIP LOCKED)
  RETURNING id;
  ```
  Gọi endpoint tương thích OpenAI (`MODERATION_FALLBACK_BASE_URL`) bằng cùng hàm `buildModerationMessages` của `packages/shared` — **chỉ gửi tiêu đề, nội dung, tên tỉnh/phường, nhãn; tuyệt đối không gửi `author_id`, tên người dùng, SĐT hay tọa độ gốc** (tài liệu `11` mục 3.4). Vì nhiều nhà cung cấp OpenRouter ZDR không trả `logprobs` để chạy Pha 2B, đường dự phòng gắn cờ **`fallback_uncalibrated`** (chỉ leo thang 1 chiều `APPROVE → REVIEW`, không làm thay đổi các lệnh `REJECT`/`REVISE` rõ).
- **VPS không có GPU nên đường dự phòng không tính embedding**: `max_similarity` để trống và bài luôn ra `REVIEW` cho người duyệt. Khi worker local bật lại, việc đầu tiên nó làm là **bù embedding** cho mọi truyện `PUBLISHED` hoặc `PENDING_MODERATION` chưa có dòng `story_embeddings` (dùng chung endpoint `similarity`), để kiểm tra trùng lặp không bỏ sót những bài đã đi đường dự phòng.

**Bẫy & ca biên**: worker đang chấm giữa chừng mà sập điện → sau 5 phút `lease_until < now()`, câu lệnh nhận khoán tự thu hồi việc để chấm lại; quá `MAX_ATTEMPTS = 3` thì chuyển `FAILED` và đưa thẳng vào hàng duyệt tay để không kẹt vĩnh viễn.

**Test tự động**
- PGlite: gửi khóa bí mật sai hoặc lệch 1 ký tự → `401`; `expectNoLeak` trên phản hồi `lease-batch` với fixture tác giả có SĐT và truyện vùng mờ; `submit-result` cho việc đã bị nhận lại → `409`.
- PGlite: đặt `created_at` của một việc lùi 31 phút (truy vấn dự phòng dùng giờ của DB nên không tua bằng `Clock` được) → `FallbackModerationJob` nhận đúng việc đó, gọi model giả lập với payload **không** chứa trường định danh nào, việc ra `REVIEW` với `max_similarity` trống; việc mới tạo chưa đủ 30 phút không bị nhận.
- PGlite: truyện đi đường dự phòng chưa có embedding → worker giả lập khởi động → gọi `similarity` bù đúng truyện đó.
- PostgreSQL thật: 2 worker và tác vụ dự phòng cùng nhận khoán → không bao giờ trùng một `job_id`.

**Thử tay**: bật Ollama trên laptop, chạy worker, gửi 1 bài từ điện thoại → thấy worker kéo việc, chấm điểm trong ~10 giây và trả về server; tắt worker, gửi bài thứ hai, đặt `MODERATION_FALLBACK_AFTER_MINUTES=1` ở môi trường dev để kiểm chứng đường dự phòng.

---

### S4-05 · Bảng quyết định ở server & chế độ Bóng

**Mục tiêu**: quyền quyết định nằm ở server (không tin `verdict` thô của model), mặc định chạy chế độ Bóng an toàn pháp lý tuyệt đối khi ra mắt. **Ước lượng**: 6 giờ. **Tiên quyết**: `S4-04`.

**Tệp**
- `apps/api/src/modules/moderation/moderation-decision.service.ts`

**Thiết kế**
- Nhận điểm số từ worker hoặc job dự phòng, tính `tier_flags` (`high_paste`, `multi_province_burst` nếu đăng `> 3` tỉnh trong 24h) và `max_similarity`, rồi gọi `decide()` của `packages/shared`.
- Đọc biến môi trường `MODERATION_MODE` (`SHADOW` mặc định):
  - Nếu kết quả là `REJECT` do trùng lặp `>= 0.92` (hoặc ở các chế độ sau là `REJECT`/`REVISE`/`APPROVE` tự động): cập nhật luôn `stories.status`, đóng `job_status = 'DONE'`, phát sự kiện thông báo cho tác giả.
  - Nếu kết quả là `REVIEW` (trong chế độ Bóng là mọi bài không trùng lặp): đặt `job_status = 'SCORED'`, `stories.status` giữ `PENDING_MODERATION` chờ Founder duyệt ở `S4-06`.

**Test tự động** (PGlite): kiểm chứng đủ 7 nhánh của bảng 3.2 tài liệu `11`; bài tương đồng `0.93` với truyện của chính tác giả đó (sửa bài/đăng lại) không bị đánh dấu đạo văn của người khác; bài tương đồng `0.93` với tác giả khác bị tự `REJECT` kèm mã `Q1`.

**Thử tay**: gửi lại nguyên văn một truyện mồi đã có bằng tài khoản thử → bị từ chối tự động vì trùng lặp.

---

### S4-06 · Web Admin: hàng duyệt truyện, chỉnh vùng mờ & ghi dữ liệu huấn luyện

**Mục tiêu**: Founder duyệt một bài trong dưới 30 giây trên máy tính hoặc điện thoại, đồng thời tự tích lũy bộ dữ liệu chuẩn để sau này fine-tune model. **Ước lượng**: 10 giờ. **Tiên quyết**: `S4-05`.

**Tệp**
- `apps/api/src/modules/admin/{admin-moderation.controller.ts, admin-totp.guard.ts}`
- `apps/api/src/modules/moderation/admin-review.service.ts` (đọc điểm gốc và toàn văn nên phải nằm trong `modules/moderation` — danh sách cho phép ở mục 2.5; controller ở `modules/admin` chỉ gọi service này)
- `apps/web/app/admin/{layout.tsx, login/page.tsx, queue/page.tsx, queue/[jobId]/page.tsx}`

**Bảng dùng**: `moderation_jobs`, `stories`, `story_bodies`, `story_locations_private`, `moderation_training_samples`, `admin_audit_logs`, `pioneer_rewards`, `wallets`.

**Thiết kế**
- **Bảo mật trang Admin** (tài liệu `10` mục 9): yêu cầu tài khoản có `role IN ('ADMIN', 'MODERATOR')` **cộng** mã xác thực hai lớp TOTP 6 số (`ADMIN_TOTP_SECRET` cấu hình cho Founder) lưu phiên quản trị ngắn hạn 8 giờ.
- Giao diện 3 cột theo tài liệu `07` mục 5.8 (tự thu về 1 cột trên màn hình dọc điện thoại):
  1. Nội dung toàn văn, nhãn khai báo, nguồn tham khảo.
  2. Bản đồ MapLibre hiển thị **cả điểm gốc (`raw_submitted_geog` chấm đỏ) lẫn vòng tròn vùng mờ (`display_geog` + thanh kéo chỉnh `unlock_radius_m` từ `max(200, độ lệch hiện tại + 50)` tới 500 m, lưu qua `StoryWriteService.adjustFuzzyZone`)**.
  3. Bốn trục điểm AI, mã vi phạm gợi ý, cờ hành vi, 3 truyện có độ tương đồng vector cao nhất.
- Bốn thao tác quyết định (trong một giao dịch):
  - **Duyệt** / **Duyệt & chỉnh bán kính**: nếu truyện đang có `story_bodies.pending_revision_json` (bản sửa của truyện đã xuất bản), ghi đè nội dung/vùng đất từ `pending_revision_json` sang `stories`/`story_bodies` và đặt `pending_revision_json = NULL`, giữ nguyên `published_at` gốc (không nhảy lên đầu luồng *Mới nhất*). Với truyện mới: chuyển `stories.status = 'PUBLISHED'`, `published_at = now()`, nâng `users.is_creator = true`, cập nhật `trust_level` theo tài liệu `11` mục 3.3, làm mới `map_province_clusters`, kiểm tra thưởng **Người Khai Mở** (`S5-06`).
  - **Trả về sửa (`NEEDS_REVISION`)** / **Từ chối (`REJECTED`)**: bắt buộc chọn mã lý do và lời nhắn lịch sự gửi tác giả.
  - **Mọi quyết định** đều ghi **1 dòng `moderation_training_samples`** (ảnh chụp bài đã loại bỏ định danh tác giả và tọa độ gốc, `ai_output`, `human_verdict`, `ai_agreed`) và **1 dòng `admin_audit_logs`**. Nếu `human_verdict` khác `ai_verdict` thì bắt buộc nhập `human_reason`.

**Test tự động** (PGlite): tài khoản thường gọi `/admin/*` → `403`; tài khoản `ADMIN` thiếu phiên TOTP → `403`; duyệt một bài sinh đúng 1 dòng `moderation_training_samples` không chứa `author_id` hay tọa độ gốc, 1 dòng `admin_audit_logs`, và truyện xuất hiện trên `GET /map/clusters`.

**Thử tay**: mở `/admin/queue` trên cả trình duyệt máy tính lẫn trình duyệt điện thoại, duyệt bài vừa gửi ở `S4-04` và thấy bài hiện ngay lên bản đồ app.

---

### S4-07 · Thông báo đẩy kết quả kiểm duyệt

**Mục tiêu**: tác giả nhận thông báo ngay khi truyện được duyệt hoặc cần chỉnh sửa, tuân thủ nguyên tắc tiết chế thông báo của tài liệu `13` mục 7. **Ước lượng**: 4 giờ. **Tiên quyết**: `S4-06`.

**Tệp**
- `apps/api/src/modules/notifications/{push.service.ts, push-tokens.controller.ts}`
- `apps/mobile/src/features/notifications/usePushRegistration.ts`

**Thiết kế**
- Dùng dịch vụ Expo Push (`https://exp.host/--/api/v2/push/send`), không cần quản lý riêng hai kết nối FCM/APNs ở API.
- Chỉ xin quyền thông báo trên điện thoại **sau khi người dùng mở khóa/bỏ túi truyện đầu tiên hoặc vừa gửi truyện đầu tiên** (tài liệu `13` mục 7), kèm ghi `user_consents` (`PUSH`).
- Kết quả duyệt truyện luôn được gửi ngay lập tức và không tính vào trần 3 thông báo giữ chân/tuần. Khi Expo báo token không còn hợp lệ (`DeviceNotRegistered`), tự xóa dòng tương ứng trong `push_tokens`.

**Bẫy & ca biên**
- **Dịch vụ đẩy của Expo là bên nhận dữ liệu ở nước ngoài** (mã thông báo đẩy của thiết bị và nội dung thông báo đi qua máy chủ của Expo trước khi tới Apple, Google). Phải có trong Chính sách quyền riêng tư và hồ sơ CTIA trước beta kín (quyết định thiết kế số 7 ở mục 0). Nếu muốn tránh hẳn bên nhận này, phương án thay thế là gửi thẳng qua FCM và APNs — tốn thêm khoảng 4 giờ cấu hình chứng chỉ.
- Nội dung thông báo chỉ gồm tiêu đề truyện và lời nhắn trạng thái; không chứa tên người khác, số điện thoại hay vị trí.
- Đăng xuất và xóa tài khoản phải xóa dòng `push_tokens` tương ứng.

**Test tự động** (PGlite): duyệt truyện gọi đúng cổng gửi thông báo giả lập; token báo `DeviceNotRegistered` bị xóa khỏi bảng `push_tokens`.

**Thử tay**: gửi truyện trên điện thoại thật, khóa màn hình, vào Web Admin bấm *Duyệt* → điện thoại sáng thông báo *"Câu chuyện của bạn đã lên bản đồ!"*, chạm vào mở thẳng truyện.

---

## 8. Sprint 5 — Mạng Xã Hội (56 giờ)

### S5-01 · Bảng tin ba luồng & tác vụ tính điểm thịnh hành mỗi giờ

**Mục tiêu**: mở tab *Dòng Chảy* luôn có truyện hấp dẫn để lướt đọc theo vùng đất, theo tác giả yêu thích hoặc theo độ cuốn hút toàn quốc. **Ước lượng**: 10 giờ. **Tiên quyết**: `S3-04`.

**Tệp**
- `packages/shared/src/schemas/feed.ts`
- `apps/api/src/modules/feed/{feed.controller.ts, feed.service.ts, feed.queries.ts, trending.job.ts}`
- `apps/mobile/src/features/feed/{FeedScreen.tsx, StoryFeedCard.tsx}`
- `apps/mobile/app/(tabs)/feed.tsx`

**API**

| Endpoint | Tham số | Phản hồi 200 |
| :--- | :--- | :--- |
| `GET /feed` (đúng tài liệu `06` mục 5.3) | `tab=nearby\|following\|trending`, `province_code?` (bắt buộc với `nearby`), `cursor?`, `limit=20` | `Page<FeedStory>` |

**Thiết kế**
- **Luồng *Quanh bạn***: **app tự xác định tỉnh ngay trên máy** — lấy vị trí của lần quét gần nhất mà app còn giữ trong bộ nhớ máy, tìm phường/xã có tâm gần nhất trong `wards.json` rồi lấy `province_code` của nó; chưa từng quét hoặc không cấp quyền vị trí thì dùng tỉnh người dùng tự chọn. Server chỉ nhận `province_code` và **không đọc `user_last_checkins` cho bảng tin** (dòng đó chỉ được dùng cho mục đích đã khai báo: kiểm tra vùng mở khóa và chống giả mạo — quyết định thiết kế số 10 ở mục 0). Xếp theo `trending_score DESC, published_at DESC`.
- **Luồng *Đang theo dõi***: truyện `PUBLISHED` của các `followee_id` trong `social_follows`, xếp theo `published_at DESC`, phân trang con trỏ theo cặp `(published_at, id)` (đã chạy thử: 3 truyện qua 2 trang không trùng, không sót):
  ```sql
  SELECT s.id, s.published_at FROM stories s
    JOIN social_follows f ON f.followee_id = s.author_id AND f.follower_id = $1
   WHERE s.status = 'PUBLISHED'
     AND NOT EXISTS (SELECT 1 FROM user_blocks b WHERE b.blocker_id = $1 AND b.blocked_id = s.author_id)
     AND ($2::timestamptz IS NULL OR (s.published_at, s.id) < ($2::timestamptz, $3::uuid))
   ORDER BY s.published_at DESC, s.id DESC LIMIT $4::int;
  ```
- **Luồng *Thịnh hành*** và *Quanh bạn* phân trang theo cặp `(trending_score, id)`. Điểm được tính lại mỗi giờ nên một truyện có thể đổi chỗ giữa hai trang; app loại trùng theo `id` khi nối trang.
- **Công thức điểm thịnh hành 7 ngày (`TrendingJob`, chạy mỗi giờ qua `@nestjs/schedule`)** theo PRD Phân hệ 3 mục 1:
  ```sql
  WITH recent_reads AS (
      SELECT story_id, count(DISTINCT user_id) AS c
        FROM reading_progress
       WHERE completed_at >= now() - interval '7 days'
       GROUP BY story_id
  ),
  recent_unlocks AS (
      SELECT story_id, count(DISTINCT user_id) AS c
        FROM story_unlocks
       WHERE unlocked_at >= now() - interval '7 days'
       GROUP BY story_id
  ),
  recent_comments AS (
      SELECT story_id, count(DISTINCT user_id) AS c
        FROM comments
       WHERE status = 'VISIBLE' AND created_at >= now() - interval '7 days'
       GROUP BY story_id
  ),
  recent_reactions AS (
      SELECT story_id, count(DISTINCT user_id) AS c
        FROM story_reactions
       WHERE created_at >= now() - interval '7 days'
       GROUP BY story_id
  )
  UPDATE stories s
     SET trending_score = COALESCE(r.c, 0) * 3
                        + COALESCE(u.c, 0) * 2
                        + COALESCE(cm.c, 0) * 2
                        + COALESCE(rx.c, 0) * 1
    FROM (SELECT id FROM stories WHERE status = 'PUBLISHED') pub
    LEFT JOIN recent_reads     r  ON r.story_id  = pub.id
    LEFT JOIN recent_unlocks   u  ON u.story_id  = pub.id
    LEFT JOIN recent_comments  cm ON cm.story_id = pub.id
    LEFT JOIN recent_reactions rx ON rx.story_id = pub.id
   WHERE s.id = pub.id
     AND s.trending_score IS DISTINCT FROM
         (COALESCE(r.c, 0) * 3 + COALESCE(u.c, 0) * 2 + COALESCE(cm.c, 0) * 2 + COALESCE(rx.c, 0) * 1)::double precision;
  ```
  `count(DISTINCT user_id)` đảm bảo mỗi người chỉ tính tối đa một lần cho mỗi hạng mục trên một truyện (chống bơm bình luận để đẩy bài). Điều kiện `IS DISTINCT FROM` ở cuối là bắt buộc: không có nó, câu lệnh ghi lại **mọi** truyện đã xuất bản mỗi giờ (đã đo: 3.000/3.000 dòng mỗi lần chạy, so với 0 dòng khi không có tương tác mới), làm phình bảng và tốn I/O trên VPS 4 GB.
- Mọi câu truy vấn bảng tin đều lọc `NOT EXISTS (SELECT 1 FROM user_blocks b WHERE (b.blocker_id = $me AND b.blocked_id = s.author_id) OR (b.blocker_id = s.author_id AND b.blocked_id = $me))`.

**Test tự động** (PGlite): một người đăng 5 bình luận dưới cùng một truyện chỉ cộng `+2` vào `trending_score` (không phải `+10`); tương tác cũ hơn 7 ngày không tính; truyện của người đã chặn biến mất khỏi cả 3 luồng; `expectNoLeak` trên `FeedStory`.

**Thử tay**: lướt phân trang con trỏ qua 40 truyện trên điện thoại thật không bị lặp hay hụt bài.

---

### S5-02 · Theo dõi, biểu cảm & lưu truyện

**Mục tiêu**: tương tác một chạm mượt mà (cập nhật lạc quan trên giao diện), lặp lại an toàn. **Ước lượng**: 7 giờ. **Tiên quyết**: `S2-04`.

**Tệp**
- `apps/api/src/modules/social/{follows.controller.ts, reactions.controller.ts, bookmarks.controller.ts, social.service.ts}`
- `apps/mobile/src/features/social/{ReactionBar.tsx, FollowButton.tsx, BookmarkButton.tsx}`

**API**
- `PUT /social/follow/:userId` / `DELETE /social/follow/:userId` (đúng tài liệu `06` mục 5.3; không cho tự theo dõi chính mình — đã có `CHECK (follower_id <> followee_id)`; không theo dõi được người đang chặn mình hoặc bị mình chặn, và tài khoản đã xóa → `NOT_FOUND`).
- `PUT /stories/:id/reaction` (`{ reaction_type: 'CAPTIVATING' | 'NOSTALGIC' | 'CHILLING' }`) / `DELETE /stories/:id/reaction` → cập nhật `stories.reaction_count` nhất quán từ `count(*)` trong cùng giao dịch.
- `PUT /stories/:id/bookmark` / `DELETE /stories/:id/bookmark` và `GET /me/bookmarks`.

**Test tự động** (PGlite): đổi biểu cảm từ `CAPTIVATING` sang `CHILLING` giữ `reaction_count = 1`; gọi `PUT` hai lần liên tiếp trả `200`, không nhân đôi số đếm.

**Thử tay**: thả biểu cảm và lưu truyện trên màn hình đọc, vào Hồ sơ kiểm tra danh sách *Truyện đã lưu*.

---

### S5-03 · Bình luận hai tầng chống lộ kết

**Mục tiêu**: người chưa mở khóa đọc được cảm nhận chung mà không bao giờ bị lộ kết truyện (cả trên giao diện lẫn gói tin mạng), chống spam bình luận. **Ước lượng**: 12 giờ. **Tiên quyết**: `S3-03`, `S4-01`.

**Tệp**
- `packages/shared/src/schemas/comment.ts`
- `apps/api/src/modules/social/{comments.controller.ts, comments.service.ts, comments.queries.ts}`
- `apps/mobile/src/features/comments/{TwoTierComments.tsx, CommentComposer.tsx}`

**API**

| Endpoint | Quyền | Phản hồi 200/201 | Lỗi |
| :--- | :--- | :--- | :--- |
| `GET /stories/:id/comments?zone=public\|spoiler&cursor=` | `zone=public`: mọi người; `zone=spoiler`: chỉ tác giả hoặc người đã có dòng `story_unlocks` | `Page<CommentItem>` | `STORY_LOCKED` (403 khi gọi `zone=spoiler` lúc chưa mở khóa) |
| `POST /stories/:id/comments` *(cần `Idempotency-Key`)* | Đã xác thực SĐT | `CommentItem` | `PHONE_VERIFICATION_REQUIRED`, `STORY_LOCKED` (nếu gửi vào `spoiler` khi chưa mở), `CONTENT_RULE_VIOLATION`, `RATE_LIMITED` (quá 10 bình luận/giờ) |
| `POST /comments/:id/hide` | Chính tác giả của truyện | `{ ok: true }` | `FORBIDDEN` |
| `DELETE /comments/:id` | Người viết bình luận | `{ ok: true }` | `FORBIDDEN` |

**Thiết kế**
- Cây tối đa 2 cấp: nếu `parent_id` được gửi lên mà bản thân dòng cha đã có `parent_id IS NOT NULL` thì gán về gốc cấp 1 và buộc cùng `is_spoiler_zone` với dòng cha.
- Trước khi lưu: chạy hàm `checkCommentHardRules` từ `@nghe-ke/shared` (chặn SĐT, địa chỉ, đường dẫn web ngoài `EXTERNAL_URL`, từ ngữ chửi thề/thô tục, miệt thị, kích động — vì bình luận không qua LLM), kiểm tra giới hạn `10` bình luận trong 60 phút gần nhất của người dùng, lưu `compliance_security_logs` (`COMMENT_POSTED`), cập nhật `stories.comment_count` (chỉ đếm `status = 'VISIBLE'`).
- Tác giả ẩn bình luận dưới truyện của mình: đặt `status = 'HIDDEN_MOD'`, giảm `comment_count`, ghi một dòng vào `admin_audit_logs` để lưu vết.
- Đọc bình luận (đã chạy thử phần lọc tầng, lọc chặn và phân trang; `$3` là người xem, có thể `NULL` với khách):
  ```sql
  SELECT c.id, c.user_id, c.parent_id, c.body, c.created_at
    FROM comments c
   WHERE c.story_id = $1 AND c.is_spoiler_zone = $2::boolean AND c.status = 'VISIBLE'
     AND NOT EXISTS (SELECT 1 FROM user_blocks b
                      WHERE (b.blocker_id = $3::uuid AND b.blocked_id = c.user_id)
                         OR (b.blocker_id = c.user_id AND b.blocked_id = $3::uuid))
     AND ($4::timestamptz IS NULL OR (c.created_at, c.id) < ($4::timestamptz, $5::uuid))
   ORDER BY c.created_at DESC, c.id DESC LIMIT $6::int;
  ```
  Quyền xem tầng `spoiler` được kiểm **trước** câu lệnh này (tác giả hoặc có dòng `story_unlocks`); không đủ quyền thì trả `STORY_LOCKED`, không chạy truy vấn.

**Test tự động** (PGlite): tài khoản chưa mở khóa gọi `GET /stories/:id/comments?zone=spoiler` → `403 STORY_LOCKED`; tài khoản chưa xác thực SĐT bấm gửi → `403 PHONE_VERIFICATION_REQUIRED`; bình luận thứ 11 trong 1 giờ → `429 RATE_LIMITED`.

**Thử tay**: mở một truyện chưa mở khóa trên điện thoại, chuyển sang tab *Bàn luận sau khi đọc* → thấy khung khóa mời mở truyện; mở khóa xong → thấy ngay danh sách bàn luận sâu.

---

### S5-04 · Báo cáo, Chặn & tự động tạm ẩn khẩn cấp

**Mục tiêu**: bảo vệ cư dân ngoài đời thực trước điều tiếng và đáp ứng trọn vẹn điều kiện bắt buộc của Apple App Store / Google Play về nội dung do người dùng tạo (UGC). **Ước lượng**: 10 giờ. **Tiên quyết**: `S4-06`, `S5-03`.

**Tệp**
- `packages/shared/src/schemas/report.ts`
- `apps/api/src/modules/reports/{reports.controller.ts, reports.service.ts, blocks.controller.ts, admin-reports.controller.ts}`
- `apps/mobile/src/features/safety/{ReportSheet.tsx, BlockConfirmDialog.tsx}`
- `apps/web/app/admin/reports/page.tsx`

**Thiết kế**
- **Báo cáo (`POST /reports`)**: yêu cầu đã xác thực SĐT để chống phá hoại bằng tài khoản rác (PRD Phân hệ 1). Khách hoặc thành viên chưa xác thực muốn phản ánh khẩn về nhà ở của mình dùng trang web `/lien-he-khan`: trang hiện email liên hệ của công ty kèm thư điền sẵn đường dẫn truyện; Founder tạm ẩn truyện bằng thao tác Admin. Không lưu loại báo cáo này vào bảng `reports` vì `reporter_id` là bắt buộc (quyết định thiết kế số 9 ở mục 0).
  - **Quy tắc khẩn cấp số 1 (`reason_code = 'ABOUT_ME_OR_MY_PLACE'` trên `STORY`)**: ngay trong cùng giao dịch nhận báo cáo, đặt `stories.status = 'HIDDEN_PENDING_REVIEW'`, làm mới `map_province_clusters` để truyện **biến mất ngay khỏi bản đồ và bảng tin**, đồng thời bắn cảnh báo tức thì cho Founder (PRD Phân hệ 3 mục 7 & tài liệu `14` mục 6.3). Ghim trên bản đồ biến mất ngay vì truy vấn ghim lọc theo `status`; số đếm cụm tỉnh cập nhật trong vòng một phút qua `MapRefreshScheduler`.
  - **Chống lạm dụng nút khẩn cấp**: mỗi tài khoản tối đa `SOCIAL.URGENT_REPORTS_PER_DAY` (3) báo cáo loại này mỗi ngày Việt Nam (vượt → `DAILY_LIMIT_REACHED`). Tài khoản đã có `SOCIAL.URGENT_REPORT_DISMISSALS_TO_REVOKE` (2) báo cáo loại này bị bác (`RESOLVED_DISMISSED`) — kể cả kế thừa từ tài khoản đã xóa cùng số điện thoại trong `compliance_account_archives` — thì báo cáo mới vẫn vào đầu hàng duyệt nhưng **không** tự ẩn truyện. Thiếu hai giới hạn này, một tài khoản có thể dùng nút khẩn để ẩn hàng loạt truyện của người khác.
  - **Quy tắc tự ẩn bình luận**: khi một bình luận nhận đủ `3` dòng `reports` từ 3 tài khoản đã xác thực khác nhau (`SOCIAL.AUTO_HIDE_REPORTS`), đặt `comments.status = 'HIDDEN_AUTO'` và cập nhật lại `comment_count`. Đếm lại trong cùng giao dịch nhận báo cáo (đã chạy thử: báo cáo của tài khoản chưa xác thực không tính, báo cáo lặp không tính, đủ 3 thì ẩn):
    ```sql
    UPDATE comments c
       SET report_count = x.n,
           status = CASE WHEN x.n >= $2::int AND c.status = 'VISIBLE' THEN 'HIDDEN_AUTO' ELSE c.status END
      FROM (SELECT count(*)::int AS n
              FROM reports r JOIN users u ON u.id = r.reporter_id
             WHERE r.target_type = 'COMMENT' AND r.target_id = $1 AND u.phone_verified_at IS NOT NULL) x
     WHERE c.id = $1
    RETURNING c.status, c.report_count;
    ```
- **Chặn (`PUT /blocks/:userId`, `DELETE /blocks/:userId`, `GET /me/blocks` — đúng tài liệu `06` mục 5.3)**: khi A chặn B, xóa luôn quan hệ theo dõi hai chiều giữa A và B trong `social_follows`; mọi truy vấn bản đồ, bảng tin, bình luận, hồ sơ đều ẩn nội dung hai chiều.
- **Hàng báo cáo trên Web Admin (`/admin/reports`)**: xếp ưu tiên `ABOUT_ME_OR_MY_PLACE` và `ILLEGAL` lên đầu kèm đồng hồ đếm ngược hạn 24 giờ; thao tác xử lý ghi `admin_audit_logs`.

**Test tự động** (PGlite): gửi 1 báo cáo `ABOUT_ME_OR_MY_PLACE` → truyện lập tức chuyển sang `HIDDEN_PENDING_REVIEW`, gọi `GET /stories/:id/preview` trả `404`; 3 người khác nhau báo cáo 1 bình luận → bình luận chuyển `HIDDEN_AUTO` (cùng 1 người gửi 3 lần chỉ tính là 1 nhờ `UNIQUE (reporter_id, target_type, target_id)`); sau khi A chặn B, A không thấy truyện/bình luận của B ở bất kỳ endpoint nào (và ngược lại); báo cáo khẩn thứ 4 trong ngày → `429 DAILY_LIMIT_REACHED`; tài khoản đã có 2 báo cáo khẩn bị bác gửi báo cáo mới → truyện **không** bị ẩn nhưng báo cáo vào đầu hàng duyệt.

**Thử tay**: bấm menu `⋯` trên truyện → *Báo cáo* → chọn *"Liên quan đến tôi/nơi ở của tôi"* → kiểm tra truyện biến mất ngay trên bản đồ và hiện đầu hàng chờ Admin.

---

### S5-05 · Hồ sơ công khai, ảnh đại diện R2 & thống kê tác giả

**Mục tiêu**: trang cá nhân ấm áp, tôn vinh *Người Giữ Lửa*, không lộ dữ liệu riêng tư. **Ước lượng**: 8 giờ. **Tiên quyết**: `S5-02`.

**Tệp**
- `apps/api/src/modules/account/{public-profile.controller.ts, creator-stats.controller.ts, media-upload.controller.ts}`
- `apps/mobile/src/features/profile/{PublicProfileScreen.tsx, CreatorStatsCard.tsx}`

**Thiết kế**
- `GET /users/:username` trả thông tin công khai: `display_name`, `username`, `avatar_url`, `bio`, huy hiệu *Người Giữ Lửa* (tính từ số truyện `PUBLISHED`: 1+, 5+, 20+ theo `SOCIAL.KEEPER_BADGE_THRESHOLDS`, ghi ở PRD mục 7; hoặc cờ `is_founding_creator`), số người theo dõi, và danh sách truyện đã xuất bản của họ (**không** trả email, SĐT, số dư ví hay Hộ chiếu Vùng Đất).
- **Ảnh đại diện và ảnh bìa đi qua API, không tải thẳng lên R2** (quyết định thiết kế số 8 ở mục 0): `POST /media/avatar` và `POST /media/cover` nhận multipart `<= 2 MB` (`image/jpeg`, `image/png`, `image/webp`, `image/heic`). API dùng `sharp` đọc ảnh, xoay theo hướng EXIF rồi **mã hóa lại sang WebP và bỏ toàn bộ siêu dữ liệu** (đặc biệt thẻ tọa độ GPS của ảnh chụp điện thoại), thu về tối đa 1080 px, ghi lên R2 với tên tệp ngẫu nhiên, trả URL công khai. Với URL ký sẵn cho client tự đẩy lên R2, server không có cách nào bảo đảm ảnh đã được xóa thẻ GPS. App vẫn nén trước để tiết kiệm băng thông nhưng không dựa vào bước đó.
- Giới hạn thân yêu cầu 256 KB của API (`S1-01`) được nới riêng cho hai route này lên 2 MB; Caddy cũng phải cho phép (tài liệu `16` mục 3.4).
- `GET /me/creator-stats`: tổng số truyện đã đăng, tổng lượt mở khóa, tổng lượt đọc trọn vẹn, phân bổ 3 loại biểu cảm (không có bất kỳ con số tiền/Ngọc Kể nào ở Phase 1A).

**Test tự động**: tải lên ảnh mẫu có thẻ GPS → tệp ghi ra R2 giả lập là WebP và không còn khối EXIF/XMP nào (đọc lại bằng `sharp().metadata()`); ảnh 3 MB → `422 VALIDATION_FAILED`; tệp giả dạng ảnh (đuôi `.jpg` nhưng nội dung khác) → `422`; `expectNoLeak` trên `GET /users/:username` (không có email, SĐT, số dư, hộ chiếu).

**Thử tay**: đổi ảnh đại diện từ thư viện điện thoại, mở trang hồ sơ công khai bằng một tài khoản khác để kiểm tra.

---

### S5-06 · Thưởng mời bạn, Người Khai Mở & chia sẻ thẻ truyện

**Mục tiêu**: kích hoạt ba động cơ tăng trưởng tự nhiên của Phase 1A mà không tạo kẽ hở cày điểm ảo. **Ước lượng**: 9 giờ. **Tiên quyết**: `S3-03`, `S4-06`.

**Tệp**
- `apps/api/src/modules/quests/{referrals.service.ts, pioneer.service.ts, share-reward.controller.ts}`
- `apps/mobile/src/features/share/{ShareCardModal.tsx, ReferralInviteCard.tsx}`

**Thiết kế**
- **Mời bạn (`POST /me/referral/apply`, `{ referral_code }`)**:
  - Chỉ nhận mã trong vòng `7` ngày kể từ khi tạo tài khoản (`DOM_LUA.REFERRAL_WINDOW_DAYS`), không tự nhập mã của mình, không tạo vòng tròn A mời B rồi B mời A. Ghi dòng `referrals` với `rewarded_at = NULL`.
  - Hàm `tryGrantReferralReward(trx, inviteeId)` được gọi ở cuối luồng mở khóa truyện: chỉ khi người được mời **đã xác thực SĐT (`phone_verified_at IS NOT NULL`) VÀ vừa hoàn tất mở khóa truyện đầu tiên**, đồng thời người mời chưa vượt `10` lượt thưởng trong tháng giờ Việt Nam hiện tại (`DOM_LUA.REFERRAL_MONTHLY_LIMIT`) và người mời còn `status = 'ACTIVE'` (người mời đã xóa tài khoản thì chỉ người được mời nhận thưởng), hệ thống mới cộng `+40` Đốm Lửa cho cả hai qua `wallet_apply` (khóa `referral:<invitee>:invitee` và `referral:<invitee>:inviter`) rồi đặt `rewarded_at = now()`.
- **Người Khai Mở (`+30` Đốm Lửa)**: trong giao dịch *Duyệt truyện* của `S4-06`, thực hiện:
  ```sql
  INSERT INTO pioneer_rewards (h3_res7, story_id, user_id)
  SELECT s.h3_res7, s.id, s.author_id
    FROM stories s JOIN users u ON u.id = s.author_id
   WHERE s.id = $1 AND NOT u.is_system_account
     AND NOT EXISTS (SELECT 1 FROM stories o
                      WHERE o.h3_res7 = s.h3_res7 AND o.status = 'PUBLISHED' AND o.id <> s.id)
  ON CONFLICT (h3_res7) DO NOTHING
  RETURNING h3_res7, user_id;
  ```
  Chỉ khi câu lệnh trả về dòng, gọi `wallet_apply` cộng `+30` với khóa `pioneer:<h3_res7>`.
  **Vì sao không chỉ dùng `ON CONFLICT`**: truyện mồi nạp bằng `seed-import` không đi qua bước duyệt nên không tạo dòng `pioneer_rewards`. Bản chỉ dựa vào `ON CONFLICT` sẽ thưởng nhầm cho truyện đầu tiên **của người dùng** trong một ô đã có sẵn truyện mồi — đã tái hiện lỗi này khi chạy thử. Điều kiện `NOT EXISTS` kiểm tra ô thật sự chưa có truyện nào đang hiển thị; `ON CONFLICT` vẫn giữ để hai truyện cùng ô được duyệt đồng thời chỉ một truyện nhận thưởng.
- **Chia sẻ thẻ truyện**: dựng ảnh thẻ trích dẫn trên máy (`react-native-view-shot`, nền Giấy Dó, tiêu đề, vùng đất, 3 dòng mở đầu, mã QR dẫn về `/truyen/[slug]`), mở bảng chia sẻ hệ thống; gọi `POST /stories/:id/share-event` mở điều kiện nhận nhiệm vụ `SHARE_CARD` (`+5` Đốm Lửa, tối đa 1 lần/ngày).

**Test tự động** (PGlite): người được mời mở khóa truyện khi chưa xác thực SĐT → chưa ai được cộng điểm; xác thực SĐT xong mở truyện → cả hai nhận `+40`; người thứ 11 trong tháng → người mời không nhận vượt trần tháng; hai truyện cùng ô `h3_res7` được duyệt cùng lúc trên PostgreSQL thật → đúng 1 tác giả nhận thưởng Người Khai Mở; truyện của người dùng được duyệt trong ô đã có truyện mồi → **không** thưởng; truyện của tài khoản hệ thống mở một ô mới → không thưởng; duyệt lại cùng truyện → không thưởng lần hai.

**Thử tay**: tạo ảnh thẻ chia sẻ một truyện và gửi thử qua Zalo, kiểm tra bố cục chữ tiếng Việt đẹp, sắc nét.

---

## 9. Sprint 6 — Web, Hoàn Thiện & Beta (58 giờ)

> **Thứ tự thực hiện bắt buộc trong Sprint 6** (theo mục 1.4): làm `S6-03 → S6-05 → S6-04` trước để đủ điều kiện pháp lý và an toàn mở **Beta kín (mốc M1)**, sau đó làm tiếp `S6-01 → S6-02 → S6-06 → S6-07`.

### S6-01 · Trang đọc thử SEO `/truyen/[slug]`, trang tỉnh/phường & Sitemap

**Mục tiêu**: mỗi truyện công khai là một cửa ngõ thu hút độc giả tự nhiên từ Google và mạng xã hội về ứng dụng. **Ước lượng**: 10 giờ. **Tiên quyết**: `S1-04`, `S2-04`.

**Tệp**
- `apps/api/src/modules/stories/public-web.controller.ts`
- `apps/web/src/app/{truyen/[slug]/page.tsx, truyen/[slug]/opengraph-image.tsx, tinh/[provinceSlug]/page.tsx, tinh/[provinceSlug]/[wardSlug]/page.tsx, sitemap.ts, robots.ts}`

**Thiết kế**
- Web Next.js **chỉ gọi API NestJS**, không kết nối thẳng PostgreSQL (KT-07), đệm ISR `revalidate = 300` giây. Dùng `GET /stories/:idOrSlug/preview` (chung với app, không cần endpoint riêng cho web) và endpoint công khai `GET /places/:provinceCode/stories?ward_code=&cursor=` cho trang tổng hợp tỉnh, phường/xã (route `/tinh/[provinceSlug]/[wardSlug]` dùng `ward_code` từ `stories` để không bị xung đột giữa các phường/xã trùng tên ở nhiều tỉnh khác nhau; đã bổ sung vào tài liệu `06` mục 5.3).
- Webhook làm mới đệm (`POST /api/revalidate` trên `apps/web`) yêu cầu khóa bí mật dùng chung giữa API và web; API gọi nó ngay khi một truyện đổi khỏi trạng thái `PUBLISHED`.
- Trang `/truyen/[slug]` hiển thị tiêu đề, vùng đất, nhãn nguồn gốc, đúng **20% đoạn đọc thử (`hook_preview_content`)**, lớp mờ dần và khung kêu gọi tải/mở ứng dụng Nghe Kể để đọc trọn vẹn. Nhúng dữ liệu có cấu trúc `Article` (JSON-LD).
- `opengraph-image.tsx` (Next.js `ImageResponse`): sinh ảnh xem trước `1200×630` tông Giấy Dó + tiêu đề + tên vùng đất để chia sẻ lên Facebook/Zalo luôn hiện thẻ đẹp.
- Khi truyện bị ẩn (`HIDDEN_PENDING_REVIEW`) hoặc gỡ (`REMOVED`), API trả `404` và gọi webhook nội bộ `revalidatePath('/truyen/' + slug)` trên `apps/web` để xóa bản đệm ngay lập tức.

**Test tự động**: kiểm tra HTML xuất ra của `/truyen/[slug]` chỉ chứa `hook_preview_content`, không bao giờ chứa phần còn lại, có đủ thẻ `og:title`, `og:image` và JSON-LD.

**Thử tay**: dán đường dẫn thử trên staging vào công cụ kiểm tra thẻ chia sẻ của Zalo/Facebook.

---

### S6-02 · Thẻ chia sẻ & liên kết mở thẳng vào ứng dụng (Universal Links / App Links)

**Mục tiêu**: người đã cài app bấm vào link `/truyen/[slug]` trên Zalo/Facebook thì nhảy thẳng vào màn hình đọc truyện đó trong app; người chưa cài thì vào trang đọc thử web. **Ước lượng**: 6 giờ. **Tiên quyết**: `S6-01`.

**Tệp**
- `apps/web/app/.well-known/{apple-app-site-association/route.ts, assetlinks.json/route.ts}`
- `apps/mobile/app/truyen/[slug].tsx`

**Thiết kế**
- Phục vụ `/.well-known/apple-app-site-association` (`Content-Type: application/json`, không có đuôi `.json`) và `/.well-known/assetlinks.json` khớp chứng chỉ ký ứng dụng của EAS.
- Trong `apps/mobile`, định tuyến `app/truyen/[slug].tsx` gọi API đổi `slug` sang `id` rồi chuyển tới màn hình đọc.

**Bẫy & ca biên**: trình duyệt nhúng trong ứng dụng Zalo/Facebook đôi khi chặn tự nhảy sang app — trên trang web `/truyen/[slug]` luôn đặt thêm một nút rõ ràng *"Mở trong ứng dụng Nghe Kể"* dùng lược đồ dự phòng `ngheke://truyen/<slug>`.

**Test tự động**: test kiểm tra 2 endpoint `.well-known` trả đúng cấu trúc JSON và header `Content-Type`.

**Thử tay**: gửi link lên cuộc trò chuyện Zalo trên điện thoại thật đã cài bản `preview`, chạm vào kiểm tra mở thẳng vào truyện.

---

### S6-03 · Trang pháp lý công khai, cài đặt quyền riêng tư, Xóa tài khoản hai pha hoàn chỉnh & tác vụ dọn dữ liệu

**Mục tiêu**: hoàn tất 100% nghĩa vụ của Luật Bảo vệ dữ liệu cá nhân 91/2025, Nghị định 356/2025, Nghị định 147/2024 và yêu cầu xóa tài khoản của Apple/Google. **Ước lượng**: 10 giờ. **Tiên quyết**: `S1-03`, `S5-04`, `S5-06`.

**Tệp**
- `apps/web/app/{phap-ly/[slug]/page.tsx, xoa-tai-khoan/page.tsx, gioi-thieu/page.tsx, lien-he-khan/page.tsx}`
- `apps/api/src/modules/account/{account-deletion.service.ts, account-deletion.queries.ts}`
- `apps/api/src/modules/compliance/purge.job.ts`
- `apps/mobile/src/features/settings/{PrivacySettingsScreen.tsx, DeleteAccountScreen.tsx}`

**Thiết kế**
- Ba trang công khai trên tên miền `.vn`: `/phap-ly/chinh-sach-quyen-rieng-tu`, `/phap-ly/dieu-khoan-su-dung`, `/phap-ly/quy-tac-cong-dong`, cộng trang hướng dẫn `/xoa-tai-khoan` (URL bắt buộc phải điền vào mục *Data Safety — Delete account URL* trên Google Play Console).
- Trang `/gioi-thieu`: thông tin công ty, người chịu trách nhiệm nội dung, liên hệ, và **ô gắn biểu tượng xác nhận Mẫu 21**. Màn hình Giới thiệu trong app mở chính trang này, để gắn biểu tượng ở ngày G không cần bản build mới (tài liệu `16` mục 8.1).
- Trang `/lien-he-khan`: dành cho khách chưa có tài khoản muốn phản ánh một truyện nói về nhà mình — hiện email liên hệ của công ty và thư điền sẵn đường dẫn truyện (`S5-04`).
- **Giao dịch `DELETE /me` hoàn chỉnh** (thân yêu cầu `{ stories: 'remove' | 'anonymize', confirm_username }`), bổ sung mọi bảng đã có từ Sprint 1 tới Sprint 5. Toàn bộ chạy trong **một giao dịch**, đúng thứ tự dưới đây. Bản này **đã chạy thử** trên schema hiện hành với 10 phép kiểm: dữ liệu cá nhân sạch ở mọi bảng; một bản lưu trữ với `purge_after` cách 24 tháng; nhật ký cũ còn nguyên và có thêm dòng `ACCOUNT_DELETED`; truyện đã gỡ mất toàn văn nhưng tọa độ gốc còn tới hạn 24 tháng; việc kiểm duyệt đang mở được đóng; sổ cái giữ nguyên và có thêm đúng một bút toán; bộ đếm biểu cảm và bình luận của truyện người khác giảm đúng; gọi lần hai không lỗi và không nhân đôi bản lưu trữ; số điện thoại được giải phóng cho tài khoản mới; lựa chọn ẩn danh giữ truyện dưới tên "Người kể ẩn danh".

  ```sql
  -- $1 = user_id, $2 = ip, $3 = user_agent
  -- <tập gỡ> = SELECT s.id FROM stories s
  --             WHERE s.author_id = $1 AND s.status <> 'REMOVED'
  --               AND (
  --                 s.status <> 'PUBLISHED'
  --                 OR (
  --                   <lựa chọn> = 'remove'
  --                   AND NOT EXISTS (
  --                     SELECT 1 FROM story_unlocks u
  --                      WHERE u.story_id = s.id AND u.user_id <> $1
  --                        AND u.unlock_method IN ('DOM_LUA', 'XU_VANG')
  --                   )
  --                 )
  --               )
  --   (bản nháp, đang chờ duyệt, cần sửa, bị từ chối, tạm ẩn: luôn gỡ;
  --    đã xuất bản: gỡ khi chọn 'remove' VÀ chưa có người khác mở khóa trả phí —
  --    truyện đã có người trả điểm/Xu mở khóa tự động giữ lại dưới tên "Người kể ẩn danh")

  -- 0. Khóa người dùng
  SELECT 1 FROM wallets WHERE user_id = $1 FOR UPDATE;

  -- 1. Pha 2 làm trước cho MỌI tài khoản xóa: lưu thông tin định danh pháp lý tối thiểu (mã hóa) + trạng thái khóa
  INSERT INTO compliance_account_archives (
      user_id, username_encrypted, email_encrypted, provider_subjects_encrypted,
      phone_hash, phone_encrypted, phone_verified_at, posting_suspended_until,
      was_account_suspended, dismissed_urgent_reports_count, phone_cooldown_until
  )
  SELECT u.id, $4::bytea, $5::bytea, $6::bytea,
         u.phone_hash, u.phone_encrypted, u.phone_verified_at, u.posting_suspended_until,
         (u.status = 'SUSPENDED'),
         (SELECT count(*)::int FROM reports r
           WHERE r.reporter_id = u.id AND r.reason_code = 'ABOUT_ME_OR_MY_PLACE' AND r.status = 'RESOLVED_DISMISSED'),
         CASE WHEN u.phone_hash IS NOT NULL THEN now() + interval '30 days' ELSE NULL END
    FROM users u WHERE u.id = $1 AND u.status <> 'DELETED';
  INSERT INTO compliance_security_logs (user_id, action_type, ip_address, user_agent)
  VALUES ($1, 'ACCOUNT_DELETED', $2::inet, $3::varchar);

  -- 2. Pha 1: phiên đăng nhập, vị trí, dấu vết đọc và nhiệm vụ
  DELETE FROM refresh_tokens     WHERE user_id = $1;
  DELETE FROM auth_identities    WHERE user_id = $1;
  DELETE FROM push_tokens        WHERE user_id = $1;
  DELETE FROM user_last_checkins WHERE user_id = $1;
  DELETE FROM reading_progress   WHERE user_id = $1;
  DELETE FROM bookmarks          WHERE user_id = $1;
  DELETE FROM story_unlocks      WHERE user_id = $1;
  DELETE FROM user_quest_claims  WHERE user_id = $1;
  DELETE FROM user_streaks       WHERE user_id = $1;

  -- 3. Quan hệ xã hội, tương tác — giữ đúng bộ đếm của truyện người khác
  DELETE FROM social_follows WHERE follower_id = $1 OR followee_id = $1;
  DELETE FROM user_blocks    WHERE blocker_id  = $1 OR blocked_id  = $1;
  UPDATE stories s SET reaction_count = GREATEST(s.reaction_count - 1, 0)
    FROM story_reactions r WHERE r.user_id = $1 AND r.story_id = s.id;
  DELETE FROM story_reactions WHERE user_id = $1;
  UPDATE stories s SET comment_count = GREATEST(s.comment_count - x.n, 0)
    FROM (SELECT story_id, count(*)::int AS n FROM comments
           WHERE user_id = $1 AND status = 'VISIBLE' GROUP BY story_id) x
   WHERE x.story_id = s.id;
  UPDATE comments SET status = 'DELETED', body = '' WHERE user_id = $1;
  UPDATE reports  SET note = NULL WHERE reporter_id = $1 AND status <> 'OPEN';
  DELETE FROM referrals WHERE (invitee_id = $1 OR inviter_id = $1) AND rewarded_at IS NULL;
  UPDATE users SET referred_by = NULL WHERE referred_by = $1;
  UPDATE analytics_events SET user_id = NULL WHERE user_id = $1;

  -- 4. Truyện cần gỡ: xóa toàn văn, embedding, mẫu huấn luyện; đóng việc kiểm duyệt;
  --    giữ story_locations_private tới khi PurgeJob xóa (nhật ký xử lý đăng tải 24 tháng)
  DELETE FROM story_bodies     WHERE story_id IN (<tập gỡ>);
  DELETE FROM story_embeddings WHERE story_id IN (<tập gỡ>);
  DELETE FROM moderation_training_samples
   WHERE job_id IN (SELECT j.id FROM moderation_jobs j WHERE j.story_id IN (<tập gỡ>));
  UPDATE moderation_jobs SET job_status = 'DONE', human_note = 'ACCOUNT_DELETED'
   WHERE job_status IN ('QUEUED', 'LEASED', 'SCORED') AND story_id IN (<tập gỡ>);
  UPDATE stories SET status = 'REMOVED', removed_reason = 'ACCOUNT_DELETED', title = '(Truyện đã gỡ)',
                     hook_preview_content = '', source_note = NULL, cover_image_url = NULL, updated_at = now()
   WHERE id IN (<tập gỡ>);

  -- 5. Số dư về 0 qua cửa duy nhất; sổ cái chỉ-ghi-thêm nên chỉ thêm một bút toán
  SELECT wallet_apply(w.user_id, 'DOM_LUA', -w.dom_lua_balance, 'ACCOUNT_DELETED', 'USER', w.user_id::text,
                      'account-deleted:' || w.user_id::text)
    FROM wallets w WHERE w.user_id = $1 AND w.dom_lua_balance > 0;

  -- 6. Xóa trắng dòng users — giữ dòng để sổ cái, truyện ẩn danh, nhật ký tuân thủ còn trỏ tới được
  UPDATE users
     SET username = 'deleted_' || substr(replace(id::text, '-', ''), 1, 12),
         display_name = 'Người kể ẩn danh', email = NULL, avatar_url = NULL, bio = NULL,
         role = 'MEMBER', status = 'DELETED', is_creator = false, is_founding_creator = false, trust_level = 0,
         phone_hash = NULL, phone_encrypted = NULL, phone_verified_at = NULL, age_confirmed_at = NULL,
         posting_suspended_until = NULL, referral_code = 'X' || substr(md5(random()::text || id::text), 1, 11),
         referred_by = NULL, last_active_at = NULL, deleted_at = now()
   WHERE id = $1;
  ```

  Ghi chú triển khai: (a) bước 5 lấy giá trị từ cột `w.user_id` thay vì tham số, vì dùng `$1` vừa làm `uuid` vừa ép `::text` sẽ lỗi kiểu tham số; (b) giữ các dòng `referrals` **đã thưởng** để người mời không "lấy lại" suất thưởng tháng bằng cách cho tài khoản được mời tự xóa; (c) `user_consents` giữ làm bằng chứng đồng ý, `PurgeJob` xóa sau 24 tháng; (d) sau khi commit: xóa ảnh đại diện và ảnh bìa trên R2, gọi `MapRefreshScheduler.markDirty()` và webhook làm mới đệm web; lỗi ở các bước này ghi nhật ký để thử lại, không rollback.
- **Tác vụ dọn dẹp định kỳ hằng đêm (`PurgeJob`, 03:15 giờ Việt Nam, sau bản sao lưu 02:30)** thực thi cam kết "Thu ít, Giữ ngắn" ở tài liệu `09` mục 4.2. Mọi câu nhận `$1 = clock.now()` thay cho `now()` để test tua thời gian được (đã chạy thử từng câu):
  1. `DELETE FROM user_last_checkins WHERE last_checked_at < $1::timestamptz - interval '30 days';`
  2. `UPDATE story_locations_private p SET editor_telemetry = '{}'::jsonb FROM stories s WHERE s.id = p.story_id AND s.created_at < $1::timestamptz - interval '180 days' AND p.editor_telemetry <> '{}'::jsonb;`
  3. `DELETE FROM compliance_account_archives WHERE purge_after < $1;`
  4. `DELETE FROM compliance_security_logs WHERE id IN (SELECT id FROM compliance_security_logs WHERE purge_after < $1 ORDER BY id LIMIT 5000);` — lặp tới khi không còn dòng, để không giữ khóa lâu khi bảng lớn.
  5. `DELETE FROM story_locations_private p USING stories s WHERE s.id = p.story_id AND s.status = 'REMOVED' AND s.updated_at < $1::timestamptz - interval '24 months';`
  6. `DELETE FROM user_consents c USING users u WHERE u.id = c.user_id AND u.status = 'DELETED' AND u.deleted_at < $1::timestamptz - interval '24 months';`
  7. `DELETE FROM refresh_tokens WHERE expires_at < $1::timestamptz - interval '7 days' OR revoked_at < $1::timestamptz - interval '7 days';`
- Bản sao lưu đêm vẫn chứa dữ liệu đã xóa cho tới khi bản đó hết vòng giữ (tối đa 6 tháng theo tài liệu `14` mục 3.3). Ghi rõ điều này trong Chính sách quyền riêng tư mục 6 và **không** khôi phục dữ liệu của tài khoản đã xóa từ bản sao lưu, trừ khi khôi phục toàn bộ hệ thống sau sự cố (khi đó chạy lại `DELETE /me` cho những tài khoản đã xóa sau thời điểm của bản sao lưu — danh sách lấy từ `compliance_security_logs`).

**Test tự động** (PGlite): tạo một người dùng đã xác thực SĐT, có vị trí quét, có truyện đã đăng, bình luận, biểu cảm, theo dõi, số dư Đốm Lửa → gọi `DELETE /me` ở cả hai chế độ `'remove'` và `'anonymize'` → kiểm tra từng bảng không còn bất kỳ thông tin nhận diện nào ngoài đúng 1 dòng đóng băng trong `compliance_account_archives` và dòng nhật ký tuân thủ; tua `FakeClock` +24 tháng 1 ngày chạy `PurgeJob` → dòng đóng băng bị xóa cứng hoàn toàn. Thêm: số điện thoại vừa xóa xác thực lại cho tài khoản mới khi án phạt còn hiệu lực → `403 POSTING_SUSPENDED` (`S4-01`); sổ cái còn đủ dòng cũ cộng đúng một bút toán `ACCOUNT_DELETED`; bộ đếm biểu cảm và bình luận của truyện người khác giảm đúng; `/me/pocket/ids` của người khác không còn truyện đã gỡ; gọi `DELETE /me` lần hai trả `200` và không tạo bản lưu trữ thứ hai.

**Thử tay**: thực hiện luồng *Cài đặt → Xóa tài khoản* ngay trên điện thoại thật.

---

### S6-04 · Đo lường nội bộ & màn hình Chỉ số trong Admin

**Mục tiêu**: đo đủ bảng chỉ số Sao Bắc Đẩu và phễu chuyển đổi của tài liệu `13` mục 5–6 mà không gửi hành vi người dùng cho bên thứ ba nước ngoài. **Ước lượng**: 6 giờ. **Tiên quyết**: `S4-06`.

**Tệp**
- `packages/shared/src/schemas/analytics.ts`
- `apps/api/src/modules/analytics/{analytics.controller.ts, analytics.service.ts, admin-metrics.controller.ts}`
- `apps/mobile/src/lib/analytics-queue.ts`
- `apps/web/app/admin/metrics/page.tsx`

**Thiết kế**
- `POST /analytics/events` nhận lô tối đa `50` sự kiện từ danh sách cố định 20 tên sự kiện ở tài liệu `13` mục 6; tên lạ bị bỏ qua (không báo lỗi, để bản app cũ không làm hỏng lô). Bộ lọc schema **tự động loại bỏ mọi khóa có tên `lat`, `lng`, `latitude`, `longitude`, `phone`, `email`** nếu client vô tình gửi lên — chỉ chấp nhận `province_code` và `distance_bucket` (`'in_zone' | 'under_1km' | '1_to_10km' | 'over_10km'`).
- Trang `/admin/metrics` hiển thị: Truyện đọc trọn vẹn mỗi tuần (Sao Bắc Đẩu), DAU/MAU, tỷ lệ mở khóa ngày đầu, tỷ lệ cấp quyền vị trí, tỷ lệ mở khóa thực địa, số bài cộng đồng chờ duyệt và thời gian chờ duyệt trung vị.

**Test tự động** (PGlite): gửi sự kiện có gắn kèm `lat: 21.02` → trường `lat` bị cắt bỏ trước khi vào bảng `analytics_events`.

**Thử tay**: thao tác mở app → chạm ghim → mở khóa → đọc hết trên điện thoại, vào `/admin/metrics` thấy số liệu nhảy đúng.

---

### S6-05 · Báo lỗi, giám sát & cảnh báo vận hành

**Mục tiêu**: Solo Founder ngủ yên vì hệ thống tự báo qua điện thoại ngay khi ổ đĩa đầy, lỗi 5xx tăng, sao lưu đêm hỏng hoặc có bài chờ duyệt quá 12 giờ. **Ước lượng**: 5 giờ. **Tiên quyết**: `S1-04`.

**Tệp**
- `apps/api/src/common/sentry/sentry.init.ts`
- `apps/api/src/modules/health/ops-alert.job.ts`
- `apps/mobile/src/lib/sentry.ts`

**Thiết kế**
- Khởi tạo Sentry ở API, Web, Mobile với `sendDefaultPii: false` và hàm `beforeSend` xóa sạch header xác thực, thân yêu cầu, tọa độ, số điện thoại.
- `OpsAlertJob` chạy mỗi 15 phút trên API, bắn tin nhắn cảnh báo về kênh riêng của Founder (Telegram Bot / Email cảnh báo) khi gặp một trong 4 ngưỡng của tài liệu `14` mục 3.4:
  1. Có dòng `moderation_jobs` chưa duyệt quá `12` giờ, hoặc có báo cáo `OPEN` loại `ABOUT_ME_OR_MY_PLACE` chưa xử lý quá `30` phút.
  2. Tỷ lệ phản hồi HTTP 5xx trong 5 phút qua `> 2%`.
  3. Tệp dấu thời gian của bản sao lưu đêm gần nhất cũ hơn `26` giờ.
  4. Dung lượng ổ đĩa VPS vượt `80%`.

**Bẫy & ca biên**
- `OpsAlertJob` chạy **bên trong** API nên không báo được khi chính API chết. Trường hợp đó do dịch vụ kiểm tra sống bên ngoài (gọi `/api/v1/health` mỗi phút) đảm nhận — cấu hình ở tài liệu `16` mục 3.8.
- Tin cảnh báo chỉ chứa số đếm và mã sự kiện; không chứa tên người dùng, nội dung truyện, số điện thoại hay tọa độ (kênh cảnh báo là dịch vụ bên ngoài).
- Dấu thời gian sao lưu là một tệp do `backup.sh` ghi trên máy chủ; gắn thư mục đó vào container `api` ở chế độ chỉ đọc.
- Mỗi loại cảnh báo chỉ gửi lại sau 60 phút nếu tình trạng chưa hết, để không bị dội tin lúc nửa đêm.

**Test tự động**: test đơn vị cho `beforeSend` của Sentry đảm bảo không lọt dữ liệu nhạy cảm; test `OpsAlertJob` phát cảnh báo khi có bài chờ quá 12 giờ.

**Thử tay**: gọi thử một route gây lỗi giả ở staging → nhận thông báo trên Sentry không kèm PII và tin nhắn cảnh báo trên điện thoại.

---

### S6-06 · Tổng duyệt QA toàn diện & tối ưu hiệu năng

**Mục tiêu**: vượt qua 100% danh mục kiểm thử bắt buộc ở mục 5 tài liệu `08` trước khi nộp Store. **Ước lượng**: 14 giờ. **Tiên quyết**: `S6-01`, `S6-02`, `S6-03`, `S6-04`, `S6-05`.

**Tệp**
- `apps/api/test/e2e/launch-readiness.e2e.test.ts`
- `docs/qa/s6-06-bien-ban-nghiem-thu.md`

**Thiết kế**
- Chuyển toàn bộ các gạch đầu dòng có thể tự động hóa của mục 5.1, 5.2, 5.3 tài liệu `08` thành một bộ test hồi quy chạy tự động `launch-readiness.e2e.test.ts`.
- Nạp thử 10.000 truyện giả lập lên staging, đo trên điện thoại Android tầm trung qua mạng 4G thật: tải bản đồ + cụm ghim `< 1,2 giây`, mở đoạn đọc thử `< 300 ms` (PRD mục 5.1).
- Chạy `bakeoff` kiểm duyệt lần cuối với prompt thực tế, lưu kết quả đạt ngưỡng vào hồ sơ.

**Thử tay**: đi hết từng ô vuông trong mục 5.1 → 5.4 của tài liệu `08` và ký xác nhận vào `s6-06-bien-ban-nghiem-thu.md`.

---

### S6-07 · Tài khoản thẩm định, hồ sơ Store & nộp TestFlight / Google Play

**Mục tiêu**: vượt qua vòng xét duyệt khắt khe của Apple và Google ngay từ lần đầu, mở Beta kín tiến tới Cổng B. **Ước lượng**: 7 giờ. **Tiên quyết**: `S6-06`.

**Tệp**
- `apps/api/src/modules/auth/review-login.controller.ts`
- `apps/mobile/src/features/auth/ReviewerSignInModal.tsx`
- `tools/seed-reviewer-account.ts`

**Thiết kế**
- Giải quyết bài toán đăng nhập cho nhân viên thẩm định Store (quyết định số 4 ở mục 0):
  - App đọc cờ từ `GET /config` (endpoint công khai mới, trả `{ review_login: boolean }` và sau này các cờ của Phase 1B). Khi biến môi trường `APP_REVIEW_LOGIN_ENABLED=true`, tấm Đăng nhập hiện **một liên kết nhỏ, nhìn thấy được**: *"Đăng nhập tài khoản thẩm định (App Review)"*. Không dùng thao tác ẩn kiểu nhấn giữ: Apple coi tính năng ẩn, không được mô tả là lý do từ chối (Guideline 2.3.1).
  - Liên kết mở ô nhập email `reviewer@ngheke.vn` và mã thẩm định. `POST /auth/reviewer-login` so khớp bằng hàm thời gian hằng với **bản băm** của mã lưu trong biến môi trường `APP_REVIEW_CODE_HASH`, giới hạn 5 lần/giờ/IP, chỉ cấp phiên cho đúng một tài khoản. Ngay khi bản cập nhật được duyệt, đổi `APP_REVIEW_LOGIN_ENABLED=false` trên máy chủ là đóng cửa này mà không phải build lại app; bật lại trước mỗi lần nộp bản mới.
  - Tài khoản thẩm định có tên người dùng cố định `app_reviewer`, bị loại khỏi màn hình Chỉ số; truyện và bình luận nó gửi vẫn vào hàng duyệt như mọi người, Founder gỡ sau mỗi đợt thẩm định.
  - Script `seed-reviewer-account.ts` tạo sẵn tài khoản `reviewer@ngheke.vn` đã đánh dấu `phone_verified_at = now()`, `age_confirmed_at = now()` và nạp sẵn `200` Đốm Lửa qua `wallet_apply`.
- Chuẩn bị ảnh chụp màn hình 6.7", 6.1" (iOS) và điện thoại Android, biểu tượng ứng dụng, bảng khai báo *App Privacy* / *Data Safety* khớp từng mục với `phap-ly/chinh-sach-quyen-rieng-tu.md`, và ghi chú *App Review Notes* (bản mẫu đầy đủ, tiếng Anh và tiếng Việt, ở tài liệu `16` mục 5.4).

**Test tự động** (PGlite): khi `APP_REVIEW_LOGIN_ENABLED=false`, gọi `POST /auth/reviewer-login` trả `404 NOT_FOUND`; khi `true` và đúng mã, đăng nhập ra đúng tài khoản có 200 Đốm Lửa.

**Thử tay**: dùng chính thao tác trong *App Review Notes* trên bản build `production` để tự đóng vai người duyệt Apple ở nước ngoài: đăng nhập tài khoản demo → mở khóa 1 truyện bằng Đốm Lửa → thử nút Báo cáo, Chặn, Xóa tài khoản.

---

## 10. Điểm Nối Mở Rộng Sang Phase 1B (Sprint 7–8)

Thiết kế Phase 1A ở trên đã chừa sẵn các chốt cắm để khi đạt **Cổng C** và cầm trên tay **Giấy phép cung cấp dịch vụ mạng xã hội**, việc mở Phase 1B không phải sửa lại bất kỳ bảng hay API cũ nào:

1. **Chạy migration Phần B không gián đoạn**: chỉ cần chép `packages/db/migrations-phase-1b/0100_phase_1b.sql` sang `packages/db/migrations/0003_phase_1b.sql` rồi triển khai; 5 bảng mới (`iap_transactions`, `vip_subscriptions`, `vip_read_logs`, `royalty_accruals`, `creator_payouts`) nối khóa ngoại sạch vào `users` và `stories`, còn 3 cột số dư `xu_vang_balance`, `ngoc_ke_balance`, `ngoc_ke_pending` cùng hàm `wallet_apply` đã có sẵn từ ngày đầu.
2. **Webhook RevenueCat chống lặp (`Sprint 7`)**: dùng `store_transaction_id UNIQUE` trong `iap_transactions` và truyền khóa `iap:<store>:<store_transaction_id>` vào `wallet_apply`. Khi nhận sự kiện hoàn tiền (`REFUND`), đảo trạng thái `iap_transactions.status = 'REFUNDED'`, trừ lại `XU_VANG` (nếu `xu_vang_balance < xu_granted` thì chỉ trừ số dư còn lại về `0` qua `wallet_apply` để không vỡ constraint, đồng thời thu hồi các dòng `story_unlocks` mở bằng `XU_VANG` tương ứng và gắn cờ cảnh báo gian lận). Với tác giả: các dòng `royalty_accruals` đang `PENDING` chuyển sang `REVERSED` và trừ `ngoc_ke_pending`; nếu đã quá 14 ngày (`AVAILABLE` hoặc đã rút), trừ vào `ngoc_ke_balance` (nếu còn) hoặc chuyển phần thiếu sang `CLAWBACK_OWED` (`clawback_remaining_ngoc`) để khấu trừ vào kỳ chi trả kế tiếp.
3. **Chia quỹ VIP theo từng hội viên (`Sprint 8`)**: tác vụ cuối tháng duyệt từng hội viên `u` có gói hoạt động trong tháng, đếm số dòng hợp lệ của `u` trong `vip_read_logs` (chỉ tính truyện có tác giả `is_system_account = false`), trích `40%` doanh thu ròng thực nhận của gói `u` chia tỷ lệ cho từng tác giả; nếu mẫu số bằng `0` thì hạch toán vào tài khoản Quỹ Khuyến Khích Sáng Tác (PRD mục 3.3).
4. **Lệnh rút tiền & khấu trừ thuế TNCN tự động (`Sprint 8`, khớp Luật Thuế TNCN 109/2025/QH15 ở tài liệu `09` mục 7)**:
   - Tác vụ hằng ngày chuyển các dòng `royalty_accruals` có `status = 'PENDING' AND available_at <= now()` (đã qua 14 ngày giữ) từ `NGOC_KE_PENDING` sang `NGOC_KE` qua hai lệnh `wallet_apply` trong cùng một giao dịch.
   - Khi chốt lô chi trả hằng tháng cho mỗi tác giả có tổng rút `gross_vnd = ngoc_amount * 100`:
     - Nếu `gross_vnd >= 5_000_000` (từ 5 triệu đồng/lần chi trả trở lên): `tax_withheld_vnd = round(gross_vnd * 0.10)`, `net_vnd = gross_vnd - tax_withheld_vnd`.
     - Nếu `gross_vnd < 5_000_000`: `tax_withheld_vnd = 0`, `net_vnd = gross_vnd`.
   - Sổ cái giao dịch tiền thật và bảng `creator_payouts` không bao giờ bị tác vụ dọn dẹp xóa trước mốc **10 năm** theo Luật Kế toán.
5. **Bật Phase 1B bằng một bản app mới, không bằng cờ ẩn**: SDK RevenueCat và AdMob là module gốc nên phải nằm trong một bản build mới và qua duyệt Store. **Không** đưa hai SDK này vào bản 1A dù để ẩn (quy tắc 6 của `AGENTS.md`; tài liệu `09` mục 3 mốc M2 yêu cầu không có tính năng thu tiền khi chỉ có Giấy xác nhận thông báo). Server bật song song bằng `GET /config` → `{ phase: '1B', unlock_methods: ['DOM_LUA', 'XU_VANG', 'VIP_PASS'] }`; bản app 1A cũ vẫn chạy bình thường vì chỉ đọc `dom_lua_price`.
6. **Các chỗ mở rộng đã chừa sẵn trong code 1A**:

   | Chỗ | Ở Phase 1A | Thêm ở Phase 1B |
   | :--- | :--- | :--- |
   | `RemoteUnlockBody.method` (`S3-03`) | enum một giá trị `'DOM_LUA'` | `'XU_VANG'`, `'VIP_PASS'` |
   | `StoryPreview.unlock_options` (`S2-04`) | `{ dom_lua_price }` | `xu_vang_price`, `vip_included`, `is_premium` |
   | `UnlockGate` (`S2-04`) | 2 lựa chọn | vẽ thêm lựa chọn theo `unlock_options`, không đổi bố cục |
   | `WalletService.apply` (`S3-03`) | `currency: 'DOM_LUA'` | `'XU_VANG' \| 'NGOC_KE' \| 'NGOC_KE_PENDING'` |
   | `TxType` (`S3-03`) | 6 giá trị | `IAP_PURCHASE`, `IAP_REFUND`, `TIP_SENT`, `ROYALTY_ACCRUED`, `ROYALTY_RELEASED`, `ROYALTY_REVERSED`, `PAYOUT` |
   | `quest_definitions.REWARDED_AD` | `is_active = false` | bật bằng một câu `UPDATE` |
   | `DELETE /me` (`S6-03`) | xóa theo mục trên | **không** xóa `iap_transactions`, `creator_payouts`, sổ cái tiền thật (giữ 10 năm); gọi API xóa khách hàng của RevenueCat |

7. **Danh tính trên RevenueCat**: `app_user_id = users.id` (UUID). Không gửi email, tên, số điện thoại sang RevenueCat.
8. **Thủ tục bắt buộc trước khi phát hành bản 1B**: đã có Giấy phép MXH; nộp hồ sơ CTIA bổ sung RevenueCat và Google AdMob cho A05; cập nhật Chính sách quyền riêng tư và nhãn dữ liệu trên Store (thêm *Purchases*; AdMob thêm *Device ID / Advertising ID*); trên iOS, AdMob chỉ hiển thị quảng cáo không cá nhân hóa để không phải bật hộp thoại xin phép theo dõi (ATT), hoặc thêm luồng ATT nếu muốn quảng cáo cá nhân hóa.
9. **Test hồi quy giữ nguyên luật 1A**: Đốm Lửa không bao giờ sinh Ngọc Kể; tác giả tự mở truyện mình bằng Xu không sinh nhuận bút; truyện `is_premium` không mở được bằng Đốm Lửa; 20 yêu cầu mở khóa bằng Xu đồng thời khi chỉ đủ 1 lần → đúng 1 thành công.

---

## 11. Bộ Thẻ Giao Việc Chuẩn Cho AI Agent (Sprint 0 & Sprint 1)

Chép nguyên thẻ tương ứng dưới đây khi giao từng việc cho AI Agent để giữ chặt phạm vi và tiêu chí nghiệm thu:

### Thẻ `S0-01` — Repo, Monorepo & CI
```text
Sprint: 0 — Việc: S0-01 (Repo, monorepo, CI)
Đọc trước: AGENTS.md, docs/04 mục 7, docs/10 mục 3–6, docs/15 mục 1.1, 2.1–2.4 và S0-01
Phạm vi: cấu hình gốc tại C:\dev\nghe-ke, .github/workflows/ci.yml, tools/check-*.mjs, packages/shared (business-rules, error-codes, schemas)
Không đụng tới: nghiệp vụ của apps/api, apps/mobile, apps/web ngoài khung cấu hình tối thiểu để kiểm tra kiểu
Tiêu chí nghiệm thu:
- Monorepo nằm ở đường dẫn không dấu ngoài OneDrive; có đủ script lint, typecheck, test, check:restricted, check:deps.
- Hằng số nghiệp vụ ở packages/shared/src/business-rules.ts khớp từng con số với PRD mục 7.
- Hai script kiểm tra chặn đúng truy cập trái phép vào story_bodies / story_locations_private và vi phạm phụ thuộc giữa các package.
Xong khi: pnpm lint && pnpm typecheck && pnpm test && pnpm check:restricted && pnpm check:deps chạy xanh 100%.
```

### Thẻ `S0-02` — Database, Migration đầu tiên & Bộ dựng test
```text
Sprint: 0 — Việc: S0-02 (Database, migration Phần A, PGlite & test wallet_apply)
Đọc trước: docs/06a-schema-postgresql.sql (Phần A tới hết A11), docs/10 mục 6, docs/15 mục 2.5, 2.9 và S0-02
Phạm vi: infra/postgres/, docker-compose.dev.yml, packages/db/
Không đụng tới: apps/*, workers/*, Phần B của schema (để riêng ở migrations-phase-1b, chưa chạy)
Tiêu chí nghiệm thu:
- Migration 0001 tạo đủ 32 bảng của Phần A (gồm 2 bảng A11 compliance_*; 5 bảng Phần B để riêng, chưa chạy), 34 tỉnh/thành, 6 định nghĩa nhiệm vụ (5 đang bật), chỉ mục GIST/HNSW và materialized view map_province_clusters.
- Migration 0002 tạo vai trò ngheke_app (không phải superuser) chỉ được INSERT/SELECT trên wallet_ledger_entries và không được SELECT compliance_security_logs.
- Test tự động kiểm chứng wallet_apply: chống trùng idempotency, số dư không âm (INSUFFICIENT_BALANCE), trần 300 Đốm Lửa, cấm UPDATE/DELETE sổ cái, và 20 kết nối đồng thời trên PostgreSQL thật khi chỉ đủ 1 lần mở khóa.
Xong khi: toàn bộ test PGlite và PostgreSQL thật của packages/db chạy xanh.
```

### Thẻ `S0-03` — Chọn nguồn Tile bản đồ & Lớp nhãn chủ quyền
```text
Sprint: 0 — Việc: S0-03 (Thử nghiệm nguồn tile & lớp nhãn chủ quyền Hoàng Sa, Trường Sa)
Đọc trước: docs/10 mục 2, docs/10a-danh-gia-nguon-tile-ban-do.md, docs/15 S0-03
Phạm vi: tools/tile-spike/, apps/mobile/src/features/map/style/, docs/qa/s0-03-chon-tile/
Không đụng tới: packages/db, apps/api
Tiêu chí nghiệm thu:
- Hiển thị đúng và đủ "Quần đảo Hoàng Sa (Việt Nam)" và "Quần đảo Trường Sa (Việt Nam)" ở mọi mức zoom 4–16, không có đường ranh giới biển trái quy định.
- Có test đơn vị khóa cứng lớp sovereignty-labels nằm trên cùng style bản đồ với text-allow-overlap = true.
Xong khi: test style chạy xanh + lưu đủ ảnh chụp nghiệm thu từng mức zoom vào docs/qa/s0-03-chon-tile/.
```

### Thẻ `S0-04` — Bộ đề chuẩn 60 mẫu & Bake-off Model Kiểm duyệt
```text
Sprint: 0 — Việc: S0-04 (Bộ đề chuẩn 60 mẫu & chọn LLM_MODEL trên máy 8 GB VRAM)
Đọc trước: docs/11 mục 2–7 và mục 9, docs/15 S0-04
Phạm vi: packages/shared/src/moderation/, workers/moderator/
Không đụng tới: apps/*, packages/db
Tiêu chí nghiệm thu:
- Đủ 60 mẫu JSONL (20 đạt, 20 nghi vấn, 20 vi phạm phủ đủ P1, P2, L2, L4, L5, S2, Q1, Q2, Q3, Q4).
- Hàm decide() khớp 100% bảng 3.2 và chế độ Bóng mục 3.3 của tài liệu 11.
- Bake-off ghi RESULTS.md: JSON hợp lệ 100%, recall P/L/S/M >= 95%, trùng nhãn >= 80%, false REJECT bài đạt <= 5%, thời gian <= 30s.
Xong khi: test đơn vị của moderation chạy xanh + có RESULTS.md thực tế trên Ollama.
```

### Thẻ `S0-05` — App khung Expo 5 Tab
```text
Sprint: 0 — Việc: S0-05 (App khung Expo + Design System Hoài Cổ Đương Đại)
Đọc trước: docs/07 mục 1–2, docs/10 KT-02, docs/15 S0-05
Phạm vi: apps/mobile/
Không đụng tới: apps/api, apps/web, packages/db
Tiêu chí nghiệm thu:
- Đủ 5 tab rỗng (Bản Đồ, Dòng Chảy, Kể Chuyện, Túi Ký Ức, Hồ Sơ — theo docs/07 mục 2), mọi cặp màu chữ thường/nền của Giấy Dó và Đêm Phố Cổ đạt tương phản WCAG >= 4,5:1 (chữ nhấn trên nền sáng dùng biến thể #9A4F12), phông Lora & Be Vietnam Pro, chuỗi tiếng Việt tập trung ở vi.ts.
- Không hiển thị bất kỳ mục tiền thật (Xu Vàng, VIP, Ngọc Kể) hay chữ "63 tỉnh/thành", "quận/huyện" nào.
Xong khi: typecheck + test tương phản màu chạy xanh + mở được development build trên điện thoại thật.
```

### Thẻ `S0-06` — Trang đích Giai đoạn 0
```text
Sprint: 0 — Việc: S0-06 (Trang đích nhận liên hệ chờ app & gửi câu chuyện)
Đọc trước: docs/13 mục 2, docs/15 S0-06
Phạm vi: apps/web/
Không đụng tới: apps/api, packages/db
Tiêu chí nghiệm thu:
- Trang tĩnh tông Giấy Dó giới thiệu Nghe Kể, nhận liên hệ chờ ra mắt (email/Zalo) và biểu mẫu gửi chuyện "Hỏi ông bà một chuyện", không gắn bộ theo dõi hành vi bên thứ ba.
Xong khi: pnpm --filter web build chạy xanh + gửi thử 1 liên hệ thành công.
```

### Thẻ `S1-01` — Khung API NestJS
```text
Sprint: 1 — Việc: S1-01 (Khung NestJS, khuôn lỗi, giới hạn tần suất, nhật ký che PII)
Đọc trước: docs/06 mục 6, docs/10 mục 5 & 7, docs/15 mục 2.3–2.8 và S1-01
Phạm vi: apps/api/src/{main.ts, app.module.ts, config/, common/, db/, modules/health/, modules/compliance/}
Không đụng tới: apps/mobile, apps/web
Tiêu chí nghiệm thu:
- Mọi lỗi trả đúng khuôn { error: { code, message, details } }, không lộ lỗi thô của PostgreSQL.
- Nhật ký tự động che authorization, token, phone, lat, lng, body; GET /api/v1/health trả 200 khi DB sống và 503 khi DB ngắt.
Xong khi: toàn bộ test tích hợp PGlite của S1-01 chạy xanh.
```

### Thẻ `S1-02` — Đăng nhập Google & Apple, xoay vòng Refresh Token
```text
Sprint: 1 — Việc: S1-02 (Đăng nhập Google/Apple, tạo ví +40 Đốm Lửa chào mừng, xoay vòng & thu hồi chuỗi token)
Đọc trước: docs/04 Phân hệ 6, docs/09 mục 3–4, docs/10 KT-08 & mục 9, docs/15 S1-02
Phạm vi: packages/shared/src/schemas/auth.ts, apps/api/src/modules/auth/, apps/api/src/common/auth/
Không đụng tới: apps/mobile, modules/unlock
Tiêu chí nghiệm thu:
- Xác minh chuẩn ID token Google và Apple; lần đăng nhập đầu tạo đồng bộ users + wallets (cộng +40 Đốm Lửa WELCOME_BONUS qua wallet_apply) + 2 user_consents + nhật ký SIGN_IN.
- JWT 15 phút; refresh token 30 ngày lưu băm SHA-256; dùng lại refresh token cũ lập tức thu hồi toàn bộ chuỗi family_id.
Xong khi: test PGlite + test 10 yêu cầu đồng thời trên PostgreSQL thật + expectNoLeak chạy xanh.
```

### Thẻ `S1-03` — `/me`, Đồng ý & Xóa tài khoản hai pha cơ bản
```text
Sprint: 1 — Việc: S1-03 (GET/PATCH /me, ghi nhận đồng ý, xóa tài khoản hai pha mức Sprint 1)
Đọc trước: docs/04 Phân hệ 6, docs/09 mục 4.2 & 4.4, docs/15 S1-03
Phạm vi: packages/shared/src/schemas/me.ts, apps/api/src/modules/account/, apps/api/src/common/crypto/phone-crypto.ts
Không đụng tới: apps/mobile
Tiêu chí nghiệm thu:
- Mã hóa SĐT AES-256-GCM + băm HMAC-SHA256; GET /me chỉ trả 3 số cuối SĐT.
- `DELETE /me` thực hiện trong 1 giao dịch: đóng băng định danh tối thiểu vào compliance_account_archives (24 tháng, kèm cooldown SĐT 30 ngày), ghi nhật ký ACCOUNT_DELETED, đưa ví về 0 qua wallet_apply, xóa phiên và xóa trắng dòng users.
Xong khi: toàn bộ test PGlite và expectNoLeak của S1-03 chạy xanh.
```

### Thẻ `S1-04` — Dựng Staging trên VPS Việt Nam & Sao lưu khôi phục thử
```text
Sprint: 1 — Việc: S1-04 (Docker Compose staging, Caddy TLS, sao lưu mã hóa & khôi phục thử)
Đọc trước: docs/10 KT-10 & mục 9, docs/14 mục 3, docs/15 S1-04, docs/16 mục 3
Phạm vi: infra/, .github/workflows/deploy-staging.yml
Không đụng tới: logic nghiệp vụ trong apps/*
Tiêu chí nghiệm thu:
- PostgreSQL không mở cổng ra Internet; Caddy cấp TLS tự động cho staging; deploy tự chạy migration và kiểm tra /health.
- Script backup.sh mã hóa bản pg_dump đẩy ra ngoài VPS và restore.sh khôi phục thử thành công trên DB tạm.
Xong khi: staging trả /api/v1/health xanh + hoàn tất 1 lần khôi phục thử có ghi biên bản.
```

### Thẻ `S1-05` — Công cụ `seed-import` nạp truyện mồi
```text
Sprint: 1 — Việc: S1-05 (CLI nạp truyện mồi CSV, cắt đọc thử NFC & tính ô lưới H3)
Đọc trước: docs/04 mục 2.1, docs/12 mục 5–6, docs/15 S1-05
Phạm vi: packages/shared/src/{text/, geo/, data/}, tools/seed-import/
Không đụng tới: apps/mobile, apps/web
Tiêu chí nghiệm thu:
- Kiểm tra chặt độ dài 250–2.500 từ, mã 34 tỉnh/thành, nguồn tham khảo bắt buộc cho REAL_HISTORICAL, tọa độ trong khung Việt Nam.
- Chuẩn hóa NFC, cắt đọc thử 20% trong [80, 300] từ không vượt 50% truyện và dừng đúng cuối câu, tính h3_res7/h3_res9, làm mới map_province_clusters.
Xong khi: test đơn vị + tích hợp PGlite chạy xanh + nạp thử lô 30 truyện mồi đầu tiên không lỗi.
```

### Thẻ `S1-06` — Màn hình Đăng nhập & Hồ sơ trên App
```text
Sprint: 1 — Việc: S1-06 (Tấm đăng nhập Google/Apple đúng lúc cần, lưu phiên bảo mật, tự xoay vòng token)
Đọc trước: docs/07 mục 5.1, docs/15 S1-06
Phạm vi: apps/mobile/src/{lib/, features/auth/, features/profile/}, apps/mobile/app/(tabs)/profile.tsx
Không đụng tới: apps/api, packages/db
Tiêu chí nghiệm thu:
- Mở app vào thẳng bản đồ không ép đăng nhập; chỉ hiện tấm đăng nhập khi thực hiện thao tác cần tài khoản; bắt buộc tích đồng ý Điều khoản & Chính sách trước khi bấm.
- Nhiều yêu cầu gặp 401 cùng lúc chỉ gọi /auth/refresh đúng một lần; đăng xuất xóa sạch token và dữ liệu ngoại tuyến trên máy.
Xong khi: test đơn vị api-client chạy xanh + kiểm thử tay 6 gạch đầu dòng của S1-06 trên điện thoại thật đạt đủ.
```

