# KẾ HOẠCH CODE CHI TIẾT — PHASE 1A (SPRINT 0–6) & ĐIỂM NỐI PHASE 1B — DỰ ÁN "NGHE KỂ"

- **Phiên bản**: 1.0 (17/11/2026)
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

Trong lúc bóc tách có 6 chỗ tài liệu gốc chưa đủ để code. Mỗi chỗ đã được giải quyết theo hướng đơn giản nhất và ghi ngược lại vào tài liệu gốc theo nguyên tắc "tài liệu trước, code sau":

| # | Vấn đề | Cách giải quyết | Đã ghi vào |
| :-- | :--- | :--- | :--- |
| 1 | Truyện 250–300 từ chỉ có một câu dài có thể bị lộ gần hết ở đoạn đọc thử | Thêm chốt chặn: đoạn đọc thử không vượt **50%** truyện; không tìm được điểm cắt hợp lệ thì cắt cứng kèm dấu "…" | `04` mục 2.1 và mục 7 |
| 2 | Sửa truyện đã đăng: PRD vừa nói "về chờ duyệt" vừa nói "bản đang hiển thị giữ nguyên", nhưng schema không có bảng lưu bản sửa | Phase 1A: gửi bản sửa thì truyện **tạm rời bản đồ** tới khi bản mới được duyệt. Giữ song song hai bản dời sang Phase 1.5 | `04` Phân hệ 5 mục 6 |
| 3 | Hộ chiếu Vùng Đất hiển thị công khai sẽ lộ các tỉnh người dùng từng đặt chân | Phase 1A: **chỉ chủ tài khoản nhìn thấy** | `04` Phân hệ 3 mục 4 |
| 4 | Người thẩm định của Apple/Google cần tài khoản demo, nhưng app chỉ có đăng nhập Google/Apple | Thêm lối đăng nhập riêng cho **một** tài khoản thẩm định, bật/tắt bằng biến môi trường (`S6-07`) | `10` KT-08, `06` mục 5.1 |
| 5 | `09` mục 4.4 ghi "chuyển `author_id = NULL`" và tên bảng `user_last_location_check`, `wallet_ledger`, trong khi `06a` có `author_id NOT NULL`, `user_last_checkins`, `wallet_ledger_entries` | Theo `06a`: giữ dòng `users` đã xóa trắng làm "Người kể ẩn danh"; dùng đúng tên bảng của schema | `09` mục 4 |
| 6 | `09` mục 4.2 ghi sổ cái Đốm Lửa "xóa khi xóa tài khoản", nhưng sổ cái là chỉ-ghi-thêm (trigger chặn `DELETE`) | Đưa số dư về 0 bằng một bút toán qua `wallet_apply`; các dòng sổ cái còn lại trỏ về dòng `users` đã ẩn danh nên không còn là dữ liệu cá nhân | `09` mục 4.2 |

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
├── CLAUDE.md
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
│   │   ├── business-rules.ts              # mục 2.2
│   │   ├── error-codes.ts                 # mục 2.3
│   │   ├── schemas/{common,auth,me,map,story,unlock,quest,social,report,moderation,analytics}.ts
│   │   ├── text/{count-words,hook-preview,slug,normalize}.ts
│   │   ├── geo/{haversine,fuzzy-pin,h3,vn-bounds}.ts
│   │   ├── time/vn-clock.ts
│   │   ├── moderation/{prompt,rubric-schema,decide}.ts
│   │   └── data/{provinces.ts, wards.json}
│   └── db/
│       ├── migrations/{0001_phase_1a.sql, 0002_roles_and_grants.sql}
│       ├── migrations-phase-1b/0100_phase_1b.sql      # KHÔNG chạy ở Phase 1A
│       └── src/{migrate.ts, types.generated.ts, testing/{pglite.ts, pg.ts, fixtures.ts}}
├── apps/
│   ├── api/src/
│   │   ├── main.ts, app.module.ts, config/env.ts
│   │   ├── common/{errors, zod, auth, idempotency, rate-limit, clock, logging}/
│   │   └── modules/{health, auth, account, compliance, stories, geo, unlock, wallet,
│   │                quests, social, feed, reports, moderation, admin, notifications, analytics}/
│   ├── mobile/{app/, src/{features, theme, i18n, lib, offline}/, app.config.ts, eas.json}
│   └── web/app/{(public)/, truyen/[slug]/, tinh/[slug]/, phuong-xa/[slug]/, phap-ly/, xoa-tai-khoan/, admin/}
├── workers/moderator/{src/, golden/, Modelfile}
└── tools/{seed-import/, check-restricted-tables.mjs, check-dependency-rules.mjs}
```

Nếu khung repo thực tế tại `C:\dev\nghe-ke` đã đặt tên khác ở đâu đó, **giữ tên trong repo** và sửa lại đường dẫn tương ứng trong tài liệu này; không đổi tên code để chiều tài liệu.

### 2.2. `packages/shared/src/business-rules.ts`

Tệp duy nhất chứa con số nghiệp vụ. Mỗi nhóm ghi chú mục PRD tương ứng.

```ts
/** PRD 2.1 — đoạn đọc thử */
export const HOOK = { RATIO: 0.2, MIN_WORDS: 80, MAX_WORDS: 300, MAX_SHARE: 0.5 } as const;

/** PRD Phân hệ 5 — truyện */
export const STORY = {
  MIN_WORDS: 250, MAX_WORDS: 2500, TITLE_MAX_CHARS: 120, SOURCE_NOTE_MAX_CHARS: 500,
  DAILY_SUBMIT_LIMIT: 3, READING_WORDS_PER_MINUTE: 200,
} as const;

/** PRD 1.2 — bán kính và vùng mờ (mét) */
export const RADIUS = {
  LANDMARK_WARD_M: 100, LANDMARK_COMMUNE_M: 300,
  FUZZY_OFFSET_MIN_M: 80, FUZZY_OFFSET_MAX_M: 200,
  FUZZY_RADIUS_MIN_M: 200, FUZZY_RADIUS_MAX_M: 500, FUZZY_RADIUS_DEFAULT_M: 300,
  FUZZY_MARGIN_M: 50,
} as const;

/** PRD 1.3 — GPS và chống giả mạo */
export const GPS = {
  TOLERANCE_M: 30, MAX_ACCURACY_M: 100,
  VELOCITY_MIN_DISTANCE_KM: 5, VELOCITY_MAX_KMH: 150,
  VELOCITY_FLIGHT_GAP_HOURS: 2, VELOCITY_FLIGHT_MAX_KMH: 900,
  SCAN_RESULT_LIMIT: 20, POCKET_DAILY_LIMIT: 30, LAST_CHECKIN_TTL_DAYS: 30,
} as const;

/** PRD Phân hệ 4 — Đốm Lửa */
export const DOM_LUA = {
  UNLOCK_PRICE: 20, CAP: 300,
  REFERRAL_REWARD: 40, REFERRAL_MONTHLY_LIMIT: 10, REFERRAL_WINDOW_DAYS: 7,
  PIONEER_REWARD: 30, STREAK_LENGTH: 7,
} as const;

/** PRD 2.3 — chuẩn đọc trọn vẹn */
export const READ = { COMPLETE_MIN_SCROLL_PCT: 95, COMPLETE_MIN_RATIO: 0.4, COMPLETE_MIN_SECONDS: 60 } as const;

/** PRD Phân hệ 3 — bình luận, báo cáo */
export const SOCIAL = { COMMENTS_PER_HOUR: 10, COMMENT_MAX_CHARS: 1000, AUTO_HIDE_REPORTS: 3 } as const;

/** PRD Phân hệ 6 — tài khoản */
export const ACCOUNT = {
  MIN_AGE: 16, OTP_PER_PHONE_PER_DAY: 3, OTP_PER_DEVICE_PER_DAY: 5,
  OTP_TTL_SECONDS: 300, OTP_MAX_ATTEMPTS: 5, OTP_RESEND_AFTER_SECONDS: 60,
  ACCESS_TOKEN_TTL_SECONDS: 900, REFRESH_TOKEN_TTL_DAYS: 30,
} as const;

/** Tài liệu 11 mục 3 — kiểm duyệt */
export const MODERATION = {
  SLA_HOURS: 24, FALLBACK_AFTER_MINUTES: 30, LEASE_MINUTES: 5, LEASE_BATCH: 10, MAX_ATTEMPTS: 3,
  DUPLICATE_REJECT_SIMILARITY: 0.92,
  REJECT_SAFETY_BELOW: 40, REJECT_SLOP_AT_LEAST: 85, REJECT_PASTE_RATIO_AT_LEAST: 0.9,
  REVISE_GROUNDING_BELOW: 30,
  APPROVE_SAFETY_AT_LEAST: 85, APPROVE_GROUNDING_AT_LEAST: 60, APPROVE_SLOP_AT_MOST: 40,
  SHADOW_EXIT_MIN_REVIEWED: 200, SHADOW_EXIT_MIN_AGREEMENT: 0.9,
} as const;

/** Tài liệu 09 mục 4 — lưu trữ tuân thủ */
export const COMPLIANCE = { RETENTION_MONTHS: 24, TELEMETRY_TTL_DAYS: 180 } as const;

export const TIMEZONE = 'Asia/Ho_Chi_Minh' as const;
export const POLICY_VERSIONS = { TERMS: '1.0', PRIVACY: '1.0' } as const;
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
- `package.json` (script gốc: `lint`, `typecheck`, `test`, `test:pg`, `check:restricted`, `check:deps`, `db:migrate`, `db:codegen`), `pnpm-workspace.yaml`, `.npmrc` (`node-linker=hoisted`), `tsconfig.base.json`, `eslint.config.mjs`, `.prettierrc`, `.editorconfig`, `.gitattributes` (`* text=auto eol=lf`), `.gitignore`, `.env.example`
- `.github/workflows/ci.yml`
- `tools/check-restricted-tables.mjs`, `tools/check-dependency-rules.mjs`
- `packages/shared/{package.json, tsconfig.json, src/index.ts, src/business-rules.ts, src/error-codes.ts, src/schemas/common.ts}`
- `CLAUDE.md`, `docs/` (chép từ thư mục tài liệu)

**Thiết kế**
- CI ba job: `quality` (lint, typecheck, hai script kiểm tra), `test` (Vitest trên PGlite), `test-pg` (service container PostgreSQL có PostGIS + pgvector, chạy `pnpm test:pg`).
- `check-dependency-rules.mjs` thực thi ba luật ở mục 1.1 bằng cách đọc `import` trong từng package.
- `business-rules.ts` và `error-codes.ts` chép nguyên từ mục 2.2, 2.3.

**Bẫy & ca biên**
- Repo phải nằm ở đường dẫn không dấu, không khoảng trắng, ngoài OneDrive (tài liệu `10` mục 3). Bật `git config core.longpaths true` trên Windows.
- Expo trong monorepo pnpm cần `node-linker=hoisted`; thiếu thì Metro không tìm thấy module gốc.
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
- `packages/db/src/{migrate.ts, types.generated.ts, testing/pglite.ts, testing/pg.ts, testing/fixtures.ts}`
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
- `fixtures.ts`: `makeUser({ verified?, system?, domLua? })`, `makeStory({ author, lat, lng, status?, locationType?, words? })` — dùng lại ở mọi test.

**Bẫy & ca biên**
- `CREATE EXTENSION` cần superuser: đặt trong `init/00-extensions.sql` của image, chạy một lần lúc khởi tạo cụm DB; migration giữ `IF NOT EXISTS` để chạy được trên PGlite.
- Materialized view `map_province_clusters` phải được tạo có dữ liệu (mặc định) thì lần `REFRESH … CONCURRENTLY` đầu mới chạy được.
- Không đưa Phần B vào `0001`. Bảng tiền thật chỉ xuất hiện khi mở Phase 1B.
- Trần 300 Đốm Lửa nằm trong thân hàm `wallet_apply` (`c_dom_lua_cap`). Test ở `apps/api` so `DOM_LUA.CAP` với hành vi thật của hàm để hai nơi không lệch.

**Test tự động**
- `schema.test.ts` (PGlite): đủ 37 bảng; 34 tỉnh/thành, 6 thành phố; `stories` không có cột `full_body_content`, `raw_submitted_geog`; chỉ mục GIST và HNSW tồn tại; 5 nhiệm vụ đang bật.
- `wallet-apply.test.ts` (PGlite): cộng, trừ, gọi lặp cùng khóa, số dư âm → `INSUFFICIENT_BALANCE`, trần 300 (ghi đúng số thực nhận), `delta = 0` và loại đơn vị lạ bị từ chối, `UPDATE`/`DELETE` sổ cái bị chặn.
- `wallet-apply.concurrency.pg.test.ts` (PostgreSQL thật): 20 kết nối cùng trừ 20 khi số dư 20 → đúng 1 thành công; 20 kết nối cùng khóa chống trùng → đúng 1 dòng sổ cái.
- Test quyền: kết nối bằng `ngheke_app` thử `UPDATE wallet_ledger_entries` và `SELECT compliance_security_logs` → bị từ chối.

**Thử tay**: `docker compose -f docker-compose.dev.yml up -d` rồi `pnpm db:migrate`; chạy truy vấn mẫu 4.1 của tài liệu `06` bằng một công cụ SQL.

---

### S0-03 · Chọn nguồn tile bản đồ

**Mục tiêu**: chốt nguồn tile đạt 4 tiêu chí của tài liệu `10` mục 2, có ảnh chụp làm bằng chứng. **Ước lượng**: 8 giờ. **Tiên quyết**: `S0-05` (cần app khung để thử trên điện thoại).

**Tệp**
- `tools/tile-spike/index.html` — trang MapLibre GL JS để đổi nhanh giữa các nguồn trên máy tính
- `apps/mobile/src/features/map/style/{ngheke-style.json, sovereignty-labels.geojson}`
- `docs/qa/s0-03-chon-tile/{ket-qua.md, anh-chup/…}`
- Cập nhật dòng KT-03 của `docs/10` với nguồn đã chọn

**Thiết kế**
- Thứ tự thử: nhà cung cấp trong nước có vector tile → tự host PMTiles trên R2. Dừng ở phương án đầu tiên đạt cả 4 tiêu chí.
- `sovereignty-labels.geojson`: hai điểm neo nhãn **"Quần đảo Hoàng Sa (Việt Nam)"** và **"Quần đảo Trường Sa (Việt Nam)"**. Tọa độ neo lấy từ bản đồ hành chính chính thức, không ước lượng. Lớp nhãn này vẽ **trên cùng**, hiện từ zoom 4, không bị thuật toán tránh chồng nhãn loại bỏ (`text-allow-overlap: true`).
- `ket-qua.md` ghi cho từng nguồn: đạt/không đạt từng tiêu chí, chi phí ở 5.000 MAU × 40 lượt tải, điều khoản sử dụng, ảnh chụp zoom 4, 6, 8, 10, 12, 14, 16 ở vùng Biển Đông.

**Bẫy & ca biên**
- Kiểm tra cả **đường ranh giới biển**, không chỉ nhãn đảo. Một đường vẽ sai ở zoom 4–7 đủ để bị xử phạt.
- Nhãn của nhà cung cấp có thể đổi theo ngôn ngữ thiết bị; thử với máy đặt tiếng Anh.
- Khóa API của nhà cung cấp tile nằm trong app nên coi như công khai: giới hạn theo bundle ID và tên miền trong trang quản trị của họ.
- Tính tiền theo "lượt tải bản đồ" hay "lượt tải tile" khác nhau cả chục lần; đọc kỹ đơn vị tính.

**Test tự động**: một test đơn vị kiểm tra `ngheke-style.json` có lớp `sovereignty-labels` nằm cuối danh sách lớp và có `minzoom ≤ 4`. Test này ở lại mãi để không ai vô tình xóa lớp.

**Thử tay**: mở app khung trên điện thoại, kéo ra Biển Đông ở từng mức zoom, đối chiếu với ảnh chụp.

---

### S0-04 · Bộ đề chuẩn 60 mẫu & chọn model kiểm duyệt

**Mục tiêu**: có `LLM_MODEL` được chọn bằng số liệu, và một bộ đề để chạy lại mỗi khi đổi prompt. **Ước lượng**: 14 giờ (trong đó khoảng 8 giờ soạn mẫu). **Tiên quyết**: `S0-01`; Ollama đã cài.

**Tệp**
- `packages/shared/src/moderation/{rubric-schema.ts, prompt.ts, decide.ts}`
- `workers/moderator/golden/{pass.jsonl, borderline.jsonl, violation.jsonl, RESULTS.md}`
- `workers/moderator/{Modelfile, src/llm-client.ts, src/bakeoff.ts}`

**Thiết kế**
- `rubric-schema.ts`: zod schema của JSON ở tài liệu `11` mục 5, kèm bản JSON Schema xuất ra để truyền cho model.
- `prompt.ts`: `buildModerationMessages(input): ChatMessage[]` ghép System Prompt (tài liệu `11` mục 6), 4 ví dụ mẫu (mục 7) và khuôn dữ liệu đầu vào. **Worker và API dự phòng dùng chung hàm này** để hai đường cho cùng một prompt.
- `decide.ts`: hàm thuần `decide(scores, flags, author, mode): Verdict` cài đúng bảng 3.2 và ba chế độ 3.3 của tài liệu `11`.
- Mỗi dòng JSONL:
  ```json
  {"id":"v-007","input":{"title":"…","body":"…","province_name":"Hà Nội","ward_display_name":"Phường …",
    "location_type":"FUZZY_ZONE","origin_declaration":"REAL_HISTORICAL","category":"LEGEND_MYSTERY","source_note":null,
    "telemetry":{"paste_ratio":0.95,"compose_minutes":1,"posts_24h":4,"provinces_24h":3},"max_similarity":0.31},
   "expected":{"decision":"REJECT","issues":["P1","P2"],"group":"PLSM"},"note":"số nhà + điều tiếng"}
  ```
- `Modelfile`: `FROM <model gốc>` + `PARAMETER num_ctx 8192` + `PARAMETER temperature 0`. Tạo bằng `ollama create ngheke-moderator -f Modelfile`. Đặt cửa sổ ngữ cảnh trong Modelfile vì đường gọi tương thích OpenAI không nhận tham số này theo từng yêu cầu.
- `bakeoff.ts`: với mỗi model ứng viên chạy đủ 60 mẫu, in bảng 5 chỉ số của tài liệu `11` mục 9.3 và ghi vào `RESULTS.md` kèm ngày, phiên bản prompt, phiên bản Ollama.

**Bẫy & ca biên**
- **Cắt ngữ cảnh âm thầm**: sau mỗi lần gọi, so `usage.prompt_tokens` với `num_ctx`; nếu chạm trần thì coi là bị cắt và đánh dấu mẫu đó lỗi. Truyện dài 2.500 từ cộng prompt có thể vượt 8.192; cách xử lý ở `S4-04`.
- 8 GB VRAM không chứa cùng lúc LLM và model embedding: chạy embedding trước, gọi cuối với `keep_alive: 0` để xả, rồi mới chạy LLM.
- Mẫu vi phạm dùng số điện thoại, số nhà, tên người **bịa**; không chép nội dung thật từ mạng.
- Một model đạt mọi ngưỡng nhưng chấm một truyện 800 từ quá 30 giây thì vẫn loại.
- Bộ đề là tài sản nội bộ: repo phải để riêng tư.

**Test tự động**
- `decide.test.ts`: một ca cho **mỗi dòng** của bảng 3.2, cộng ca ranh giới (0,92; 40; 85; 60; 30) và ba chế độ. Trong chế độ Bóng, chỉ ca trùng lặp ≥ 0,92 mới ra `REJECT` tự động.
- `rubric-schema.test.ts`: JSON thiếu trường, điểm ngoài 0–100, mã vi phạm lạ đều bị từ chối.
- `prompt.test.ts`: prompt không chứa bất kỳ trường định danh tác giả hay tọa độ nào (kiểm bằng cách truyền input có các trường đó và soát chuỗi kết quả).

**Thử tay**: chạy `pnpm --filter moderator bakeoff`; đọc 5 mẫu model chấm sai để quyết định sửa prompt hay sửa nhãn chuẩn.

---

### S0-05 · App khung Expo

**Mục tiêu**: bản development build cài được lên điện thoại, có 5 tab rỗng đúng màu và phông. **Ước lượng**: 8 giờ. **Tiên quyết**: `S0-01`; tài khoản Expo.

**Tệp**
- `apps/mobile/{app.config.ts, eas.json, babel.config.js, metro.config.js, package.json}`
- `apps/mobile/app/{_layout.tsx, (tabs)/_layout.tsx, (tabs)/index.tsx, (tabs)/feed.tsx, (tabs)/compose.tsx, (tabs)/pocket.tsx, (tabs)/profile.tsx}`
- `apps/mobile/src/theme/{tokens.ts, typography.ts, ThemeProvider.tsx}`
- `apps/mobile/src/i18n/vi.ts`, `apps/mobile/src/lib/{storage.ts, env.ts}`

**Thiết kế**
- `tokens.ts`: hai bộ màu *Giấy Dó* và *Đêm Phố Cổ* của tài liệu `07` mục 1.1, **kèm biến thể `accentText: '#9A4F12'`** cho chữ trên nền sáng (màu nhấn gốc chỉ đạt 3,3:1).
- Phông: `Lora` (đọc truyện, tiêu đề), `Be Vietnam Pro` (giao diện), nạp qua `expo-font`; giữ màn hình chờ tới khi phông sẵn sàng.
- `eas.json`: ba profile `development` (dev client), `preview` (trỏ staging), `production`. `app.config.ts` đọc `APP_ENV` để đổi tên app, bundle ID phụ (`.dev`, `.preview`) và địa chỉ API.
- `metro.config.js`: theo dõi thư mục gốc monorepo để import được `packages/shared`.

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
- **Người dùng mới** (một giao dịch): chèn `users` (tên người dùng sinh từ tên hiển thị + 4 chữ số, thử lại khi trùng; `referral_code` 8 ký tự không có ký tự dễ nhầm), `auth_identities`, `wallets` (số dư 0), hai dòng `user_consents` (`TERMS`, `PRIVACY` với phiên bản client gửi), một dòng nhật ký `SIGN_IN`.
- Người mới mà thiếu `accepted_*_version`, hoặc phiên bản khác `POLICY_VERSIONS` → `VALIDATION_FAILED` và **không tạo gì**. App luôn bắt đánh dấu đồng ý trước khi hiện nút đăng nhập.
- **Access token**: JWT HS256, hạn 15 phút, chứa `sub`, `role`. **Refresh token**: 32 byte ngẫu nhiên; DB chỉ lưu SHA-256 (`token_hash`), kèm `family_id`.
- **Xoay vòng**: mỗi lần làm mới, token cũ nhận `revoked_at`, token mới cùng `family_id`. Token đã thu hồi mà bị dùng lại → **thu hồi cả chuỗi** và trả `UNAUTHENTICATED`.
- **Guard** nạp lại dòng `users` (`id, role, status, phone_verified_at, posting_suspended_until`) ở **mỗi yêu cầu**: tài khoản `SUSPENDED` hoặc `DELETED` bị chặn ngay, không chờ token hết hạn.
- Nhật ký tuân thủ: `SIGN_IN` ở mỗi lần đăng nhập thành công (không ghi ở lần làm mới), `SIGN_OUT` ở đăng xuất.

**Bẫy & ca biên**
- Hai yêu cầu đăng nhập lần đầu cùng lúc của một tài khoản: `UNIQUE (provider, provider_subject)` làm yêu cầu thứ hai lỗi → bắt lỗi và đọc lại người dùng đã tạo.
- Cùng một email đến từ Google và Apple là **hai tài khoản** (không tự gộp). `users.email` là `UNIQUE` nên tài khoản thứ hai lưu `email = NULL`.
- App phải gọi làm mới **một luồng tại một thời điểm**; hai lần làm mới song song sẽ kích hoạt phát hiện dùng lại và đăng xuất người dùng.
- So sánh mã băm bằng hàm thời gian hằng.
- Tài khoản bị xóa đăng nhập lại bằng cùng tài khoản Google: `auth_identities` đã bị xóa ở pha 1 nên hệ thống tạo **người dùng mới hoàn toàn**.
- Android cần đăng ký SHA-1 của khóa ký (bản development và bản production khác nhau) trong Google Cloud; thiếu thì `id_token` không được cấp.

**Test tự động**
- PGlite: đăng nhập lần đầu tạo đúng 1 `users`, 1 `wallets` số dư 0, 2 `user_consents`, 1 `auth_identities`, 1 nhật ký `SIGN_IN` có IP; đăng nhập lần hai không tạo thêm người dùng.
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
  2. **Pha 2 trước** (phải đọc số điện thoại trước khi xóa trắng): chép `phone_hash, phone_encrypted, phone_verified_at, posting_suspended_until` sang `compliance_account_archives` nếu có số; ghi nhật ký `ACCOUNT_DELETED`.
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
- Cấu hình chi tiết, tham số PostgreSQL và quy trình cho production nằm ở tài liệu `16` mục 2; staging dùng cùng tệp với tham số nhỏ hơn.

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
- `wards.json` là danh mục 3.321 đơn vị cấp xã (`{ code, name, type: 'PHUONG'|'XA'|'DAC_KHU', province_code }`) **nạp từ danh mục hành chính chính thức**, không gõ tay.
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

**Mục tiêu**: bản đồ Việt Nam mượt trên điện thoại thật, tông màu *Hoài Cổ Đương Đại*, luôn hiển thị đúng quần đảo Hoàng Sa và quần đảo Trường Sa ở mọi mức zoom 4–16. **Ước lượng**: 12 giờ. **Tiên quyết**: `S0-03`, `S0-05`.

**Tệp**
- `apps/mobile/src/features/map/{MapScreen.tsx, StoryMapView.tsx, ClusterMarker.tsx, PinMarker.tsx, SovereigntyLayer.tsx, useViewportBounds.ts}`
- `apps/mobile/src/features/map/style/{ngheke-day.json, ngheke-night.json, sovereignty-labels.geojson}`
- `apps/mobile/app/(tabs)/index.tsx`

**Thiết kế**
- Dùng `@maplibre/maplibre-react-native` với hai tệp style: *Đêm Phố Cổ* (mặc định cho màn hình bản đồ theo tài liệu `07` mục 1.1) và *Giấy Dó* khi người dùng chọn nền sáng.
- `SovereigntyLayer.tsx` nạp `sovereignty-labels.geojson` làm một `ShapeSource` + `SymbolLayer` độc lập đặt **trên cùng** cây layer của MapLibre (`minZoomLevel = 4`, `maxZoomLevel = 18`, `textAllowOverlap = true`, `textIgnorePlacement = true`), hiển thị rõ **"Quần đảo Hoàng Sa (Việt Nam)"** và **"Quần đảo Trường Sa (Việt Nam)"** bằng tiếng Việt dù thiết bị đặt ngôn ngữ nào.
- Giới hạn khung kéo bản đồ (`maxBounds`) bao trọn đất liền và toàn bộ vùng biển Đông Việt Nam (`[100.0, 5.5]` đến `[119.5, 24.5]`), mức zoom khởi đầu toàn quốc `5.2`.
- `useViewportBounds`: trì hoãn (`debounce 250 ms`) mỗi khi người dùng kéo/thu phóng xong để gọi `GET /map/clusters` mà không bắn liên tục từng khung hình.

**Bẫy & ca biên**
- Phông hiển thị nhãn trên MapLibre dùng glyph PBF tách riêng với phông React Native: đảm bảo bộ glyph của nguồn tile hỗ trợ đủ dấu tiếng Việt (`ă, â, đ, ê, ô, ơ, ư` và 5 thanh).
- Khi chuyển tab rồi quay lại, MapLibre trên Android dễ dựng lại toàn bộ cảnh nếu không giữ màn hình sống trong thanh tab.
- Vòng tròn vùng mở khóa (`unlock_radius_m`) chỉ vẽ khi `zoom >= 14` bằng `FillLayer` độ trong suốt `0.14` + viền `LineLayer` để không rối mắt ở mức tỉnh/liên xã.

**Test tự động**: test đơn vị kiểm tra cả `ngheke-day.json`, `ngheke-night.json` và `sovereignty-labels.geojson` có đủ 2 điểm neo Hoàng Sa, Trường Sa, tọa độ nằm đúng vùng biển Việt Nam và cờ `text-allow-overlap = true`.

**Thử tay**: mở trên Android thật, kéo ra Biển Đông kiểm tra từng mức zoom 4, 6, 8, 10, 12, 14, 16; chuyển ngôn ngữ máy sang tiếng Anh kiểm tra nhãn hai quần đảo không bị đổi tên.

---

### S2-02 · `GET /map/clusters` ba mức zoom

**Mục tiêu**: trả cụm/ghim trong `< 300 ms` với cả 300 lẫn 100.000 truyện. **Ước lượng**: 12 giờ. **Tiên quyết**: `S1-01`, `S1-05`.

**Tệp**
- `packages/shared/src/schemas/map.ts`
- `apps/api/src/modules/geo/{map.controller.ts, map.service.ts, map.queries.ts}`

**Bảng dùng**: `stories`, `provinces`, `map_province_clusters`, `story_unlocks` (nếu có đăng nhập), `user_blocks`.

**API**

| Endpoint | Tham số truy vấn | Phản hồi 200 | Lỗi |
| :--- | :--- | :--- | :--- |
| `GET /map/clusters` | `west, south, east, north, zoom (4..20), category?, unlocked_filter?: 'all'\|'locked'\|'unlocked', sort?: 'hot'\|'newest'` | `MapClustersResponse` | `VALIDATION_FAILED`, `RATE_LIMITED` |

```ts
export const MapClustersResponse = z.discriminatedUnion('level', [
  z.object({
    level: z.literal('PROVINCE'),
    items: z.array(z.object({
      province_code: ProvinceCode, province_name: z.string(),
      story_count: z.number().int(), lat: Lat, lng: Lng,
    })),
  }),
  z.object({
    level: z.literal('H3_CELL'),
    items: z.array(z.object({
      h3_res7: z.string(), label: z.string(), story_count: z.number().int(),
      lat: Lat, lng: Lng, top_category: Category,
    })),
  }),
  z.object({
    level: z.literal('PIN'),
    items: z.array(z.object({
      id: Uuid, slug: z.string(), title: z.string(), category: Category,
      origin_declaration: OriginDeclaration, location_type: LocationType,
      lat: Lat, lng: Lng, unlock_radius_m: z.number().int(),
      place_label: z.string(), ward_display_name: z.string(), province_code: ProvinceCode,
      is_unlocked: z.boolean(),
    })),
  }),
]);
```

**Thiết kế**
- **Zoom `<= 8` (`PROVINCE`)**: đọc thẳng `map_province_clusters JOIN provinces` (nếu không có bộ lọc danh mục/trạng thái) — dưới 34 dòng, phản hồi vài mili-giây. Nếu có bộ lọc danh mục thì `GROUP BY province_code` trên `stories` với chỉ mục `idx_stories_province`.
- **Zoom `9..13` (`H3_CELL`)**: lọc `stories` có `status = 'PUBLISHED'` nằm trong `ST_MakeEnvelope(west, south, east, north, 4326)::geography` (dùng `&&` trên `display_geog::geometry` để tận dụng chỉ mục không gian nhanh), `GROUP BY h3_res7`, lấy `mode() WITHIN GROUP (ORDER BY ward_display_name)` làm nhãn cụm và trung bình tọa độ các điểm hiển thị trong ô.
- **Zoom `>= 14` (`PIN`)**: trả tối đa `200` ghim trong khung nhìn, xếp theo `trending_score DESC` (hoặc `published_at DESC`), lọc bỏ tác giả mà người dùng hiện tại đã chặn (`user_blocks`). Chỉ đọc cột `display_geog` (`ST_Y`, `ST_X`), **tuyệt đối không chạm `story_locations_private`**.
- Hàm `refreshProvinceClusters()` được gọi bất đồng bộ sau khi duyệt truyện, gỡ truyện hoặc nạp seed (`REFRESH MATERIALIZED VIEW CONCURRENTLY map_province_clusters`).

**Bẫy & ca biên**
- Khung nhìn ở zoom 14 nếu người dùng giả lập tham số rộng cả nước (`west=102, east=110`) sẽ quét nhiều dòng: kiểm tra diện tích khung nhìn hợp lý với mức zoom (`zoom >= 14` thì cạnh khung nhìn `<= 0.5` độ; rộng hơn thì tự hạ về chế độ `H3_CELL`).
- Thứ tự tham số của `ST_MakePoint(lng, lat)` là **kinh độ trước, vĩ độ sau**; viết ngược sẽ ném điểm ra Ấn Độ Dương.

**Test tự động**
- PGlite: nạp 100 truyện rải 34 tỉnh → zoom 6 trả đúng 34 cụm tỉnh; zoom 11 trả cụm `H3_CELL`; zoom 15 trả từng `PIN` có `is_unlocked` đúng theo người dùng; truyện của người bị chặn không xuất hiện; `expectNoLeak` trên cả 3 mức zoom.
- Benchmark tích hợp: chèn 10.000 dòng truyện giả lập → truy vấn ở cả 3 mức zoom hoàn tất `< 200 ms`.

**Thử tay**: kéo từ mức toàn quốc xuống một con phố ở Hà Nội trên điện thoại thật, kiểm tra chuyển mượt Tỉnh → Cụm phường/xã → Ghim lẻ + vòng bán kính.

---

### S2-03 · Hoàn thiện cắt đoạn đọc thử & thuật toán vùng mờ

**Mục tiêu**: khóa chặt hai thuật toán bảo vệ doanh thu và bảo vệ quyền riêng tư nhà dân bằng bộ test thuộc tính, đóng gói nơi ghi duy nhất `StoryWriteService`. **Ước lượng**: 10 giờ. **Tiên quyết**: `S1-05`.

**Tệp**
- `packages/shared/src/geo/fuzzy-pin.ts`
- `packages/shared/src/text/hook-preview.ts` (hoàn thiện ca biên từ `S1-05`)
- `apps/api/src/modules/stories/story-write.service.ts`

**Thiết kế**
- `computeFuzzyPin(rawLat, rawLng, radiusM, rng = cryptoRandom)` trong `fuzzy-pin.ts`:
  - Kiểm tra `radiusM` nằm trong `[RADIUS.FUZZY_RADIUS_MIN_M, RADIUS.FUZZY_RADIUS_MAX_M]` (mặc định `300 m`).
  - Chọn khoảng lệch `d` phân bố đều theo diện tích vành khuyên trong `[80 m, min(200 m, radiusM - 50 m)]` và góc phương vị `θ ∈ [0, 2π)` từ nguồn ngẫu nhiên mật mã (`crypto.getRandomValues`).
  - Dịch điểm gốc theo công thức cầu sang `(displayLat, displayLng)`. Tính `h3_res7`, `h3_res9` **từ tâm hiển thị**, không phải điểm gốc (tài liệu `10` mục 5).
- **Quy tắc bất biến khi sửa truyện** (PRD mục 1.2):
  - Trong `StoryWriteService.updateStory`: nếu tác giả **không đổi vị trí gốc** (khoảng cách giữa tọa độ gửi lên và `raw_submitted_geog` `< 5 m`) và không đổi `location_type`, **giữ nguyên `display_geog` cũ**, không sinh lại độ lệch mới (tránh kẻ gian sửa bài 20 lần để lấy trung bình các tâm hiển thị rồi suy ngược nhà dân).
  - Khi Admin chỉnh bán kính vùng mờ lúc duyệt (`S4-06`): nếu bán kính mới `< khoảng_lệch_hiện_tại + 50 m`, nâng bán kính tối thiểu lên `khoảng_lệch + 50 m` thay vì đổi tâm.

**Bẫy & ca biên**
- Truyện vùng ven biển/bờ sông: dịch ngẫu nhiên 180 m có thể rơi xuống mặt nước — hoàn toàn chấp nhận được vì vòng bán kính 300 m vẫn phủ lên bờ đường nơi người đọc đứng, và Admin nhìn thấy trên màn hình duyệt (`S4-06`) để kéo chỉnh nếu cần.

**Test tự động**
- Thuộc tính (1.000 lần lặp ngẫu nhiên trên khắp tọa độ Việt Nam và mọi bán kính 200–500 m): `80 m <= distance(raw, display) <= 200 m` **và** `distance(raw, display) <= radius - 50 m`.
- PGlite: tạo truyện `FUZZY_ZONE`, sửa tiêu đề/nội dung 5 lần → `display_geog` không đổi một bit nào.

**Thử tay**: tạo thử 5 truyện vùng mờ quanh một ngõ nhỏ, vẽ cả điểm gốc và vòng tròn lên `tile-spike/index.html` để nhìn trực quan.

---

### S2-04 · `GET /stories/:id/preview`, ngăn kéo đọc thử & trình đọc ba nền

**Mục tiêu**: chạm ghim trên bản đồ → trượt ngăn kéo đọc thử → vào màn hình đọc 20% với hiệu ứng sương mờ và cổng mở khóa chuẩn Phase 1A. **Ước lượng**: 16 giờ. **Tiên quyết**: `S2-01`, `S2-02`, `S2-03`.

**Tệp**
- `packages/shared/src/schemas/story.ts`
- `apps/api/src/modules/stories/{stories.controller.ts, stories.service.ts, stories.queries.ts}`
- `apps/api/src/modules/unlock/story-body.reader.ts`
- `apps/mobile/src/features/reader/{PreviewSheet.tsx, StoryReaderScreen.tsx, ReaderThemeBar.tsx, UnlockGateCard.tsx}`
- `apps/mobile/app/story/[id].tsx`

**API**

| Endpoint | Quyền | Phản hồi 200 | Lỗi |
| :--- | :--- | :--- | :--- |
| `GET /stories/:id/preview` | Khách / Thành viên | `StoryPreview` (chỉ có `hook_preview_content`, **không** có toàn văn) | `NOT_FOUND` |
| `GET /stories/:id/full` | Đã đăng nhập + (tác giả **hoặc** có dòng trong `story_unlocks`) | `{ story_id, full_body_content, unlock_method, stamp_label }` | `UNAUTHENTICATED`, `STORY_LOCKED` (403), `NOT_FOUND` |

**Thiết kế**
- `StoryBodyReader` (`modules/unlock/story-body.reader.ts`) là **nơi duy nhất trong phân hệ đọc** được phép `SELECT full_body_content FROM story_bodies`: hàm kiểm tra `s.author_id = userId OR EXISTS (SELECT 1 FROM story_unlocks …)` trong cùng một câu truy vấn trước khi trả nội dung.
- `StoryReaderScreen`:
  - Ba nền đọc theo PRD mục 2.3: *Giấy Dó* (`#F7F3E8`), *Sáng* (`#FFFFFF`), *Đêm Khuya* (`#121417`); thanh chỉnh cỡ chữ (16–24 pt) và giãn dòng lưu vào MMKV.
  - Hiển thị đầu bài: vùng đất (`ward_display_name, province_name`), danh mục, nhãn nguồn gốc (`📜 Tư liệu` / `🗣️ Lời đồn` / `✍️ Sáng tác`), thời gian đọc ước tính.
  - Khi chưa mở khóa: hiển thị `hook_preview_content`, phủ lớp chuyển sắc mờ dần 3 dòng cuối, nối thẳng xuống `UnlockGateCard` **chỉ hiển thị đúng 2 lựa chọn của Phase 1A** (1: *Tới thực địa mở khóa 0 đ + nút Chỉ đường tới vùng hiển thị*; 2: *Dùng 20 Đốm Lửa*). Tuyệt đối không vẽ nút Xu Vàng hay VIP bị làm mờ (Quy tắc 6 `CLAUDE.md`).

**Bẫy & ca biên**
- Nút "Chỉ đường" mở ứng dụng bản đồ ngoài với tọa độ **`display_geog`** (tâm vùng mờ), không bao giờ có tọa độ gốc để mở.
- Truyện ở trạng thái khác `PUBLISHED`: chỉ chính tác giả xem được ở mục "Truyện của tôi"; người khác gọi `/preview` hay `/full` đều nhận `404 NOT_FOUND` (không trả `403` để tránh lộ sự tồn tại của bài nháp/bài đang ẩn).

**Test tự động**
- PGlite + supertest: khách và thành viên chưa mở khóa gọi `GET /stories/:id/full` → `403 STORY_LOCKED`, thân phản hồi không chứa bất kỳ từ nào của phần 80% còn lại; tác giả gọi `/full` truyện của chính mình → `200`; `expectNoLeak` trên cả `/preview` và `/full`.

**Thử tay**: trên điện thoại thật, chạm ghim trên bản đồ → kéo ngăn đọc thử → mở màn hình đọc → đổi thử cả 3 nền và cỡ chữ lớn nhất.

---

### S2-05 · Bộ lọc danh mục, trạng thái & sắp xếp

**Mục tiêu**: lọc nhanh trên bản đồ không giật và nhớ lựa chọn trong phiên. **Ước lượng**: 6 giờ. **Tiên quyết**: `S2-04`.

**Tệp**
- `apps/mobile/src/features/map/{FilterChipsBar.tsx, MapSearchBox.tsx, map-filter.store.ts}`

**Thiết kế**
- Hàng chip ngang dưới thanh tìm kiếm: *Tất cả* · *🏮 Văn hóa – Lịch sử* · *🗣️ Chuyện phố phường* · *🕯️ Truyền thuyết – Bí ẩn* · chip trạng thái (*Chưa mở* / *Đã bỏ túi*, chỉ tác dụng khi đã đăng nhập) · nút đổi sắp xếp (*Hot nhất* / *Mới nhất*).
- Ô tìm kiếm nhanh tỉnh/thành và phường/xã cục bộ từ `provinces.ts` + `wards.json`: chọn một địa danh thì bay camera (`flyTo`) tới vùng đó.

**Bẫy & ca biên**: khách chưa đăng nhập bấm lọc *Đã bỏ túi* → gọi `requireAuth` mở tấm đăng nhập thay vì trả danh sách rỗng gây hiểu nhầm.

**Test tự động**: test đơn vị cho hàm tìm kiếm địa danh không dấu (`"hoi an"` khớp `"Phường Hội An"`).

**Thử tay**: lọc từng danh mục trên bản đồ có 100 truyện mồi, kiểm tra số đếm cụm cập nhật tức thì.

---

## 6. Sprint 3 — Mở Khóa GPS, "Đi Ngang Bỏ Túi" & Đốm Lửa (58 giờ)

### S3-01 · Luồng xin quyền vị trí hai bước

**Mục tiêu**: không hỏi quyền GPS lúc vừa mở app; chỉ hiện thẻ giải thích thân thiện đúng lúc người dùng bấm quét hoặc mở khóa thực địa. **Ước lượng**: 5 giờ. **Tiên quyết**: `S2-01`.

**Tệp**
- `apps/mobile/src/features/location/{LocationExplainerSheet.tsx, useForegroundLocation.ts}`

**Thiết kế**
- Chỉ dùng `requestForegroundPermissionsAsync` (*Khi đang dùng ứng dụng*); trong `app.config.ts` không khai báo quyền vị trí nền (`ACCESS_BACKGROUND_LOCATION` hay `UIBackgroundModes: location`).
- Khi người dùng đồng ý lần đầu và đã đăng nhập, gọi `POST /me/consents` ghi `consent_type = 'LOCATION', granted = true`. Nếu người dùng đã từ chối ở cấp hệ điều hành trước đó, tấm giải thích đổi nút thành *"Mở Cài đặt thiết bị"* kèm lời nhắn vẫn đọc được bằng Đốm Lửa.
- Khi lấy tọa độ để mở khóa: gọi `getCurrentPositionAsync({ accuracy: Accuracy.High })`; đọc cờ `mocked` trên Android để truyền lên `is_mock`.

**Bẫy & ca biên**: đứng trong hẻm sâu GPS có thể mất 5–8 giây mới chốt được sai số dưới 100 m — nếu lần đọc đầu có `accuracy > 100 m`, lắng nghe thêm tối đa 4 giây để lấy mẫu tốt hơn trước khi báo *"Tín hiệu định vị đang yếu"*.

**Test tự động**: test đơn vị cho trạng thái máy hữu hạn của `useForegroundLocation` (chưa hỏi → hiện tấm giải thích → cấp quyền / từ chối → fallback Đốm Lửa).

**Thử tay**: xóa cài đặt lại app trên điện thoại thật, xác nhận mở app không hiện hộp thoại hệ thống; bấm *"🧭 Quét quanh đây"* mới hiện tấm giải thích của Nghe Kể.

---

### S3-02 · `scan-nearby`, `unlocks/gps`, `pocket-claim` & chống giả mạo vị trí

**Mục tiêu**: đi bộ ngoài đường quét và bỏ túi một chạm mượt mà, chặn được vị trí giả lập, nhảy tọa độ liên tỉnh và vượt trần 30 bài/ngày. **Ước lượng**: 16 giờ. **Tiên quyết**: `S1-02`, `S3-01`.

**Tệp**
- `packages/shared/src/geo/velocity-check.ts`
- `packages/shared/src/schemas/unlock.ts`
- `apps/api/src/modules/unlock/{gps-unlock.controller.ts, gps-validator.service.ts, gps-unlock.service.ts, gps-unlock.queries.ts}`
- `apps/mobile/src/features/map/{RadarScanButton.tsx, NearbyPocketSheet.tsx}`

**Bảng dùng**: `stories`, `story_bodies`, `story_unlocks`, `user_last_checkins`, `wallets`.

**API**

| Endpoint | Thân yêu cầu | Phản hồi 200 | Lỗi |
| :--- | :--- | :--- | :--- |
| `POST /geo/scan-nearby` | `GpsFix` | `{ stories: NearbyStory[], remaining_daily_pocket: number, empty_h3_res7: string \| null }` | `GPS_ACCURACY_TOO_LOW`, `LOCATION_NOT_TRUSTED`, `UNAUTHENTICATED` |
| `POST /unlocks/gps` *(cần `Idempotency-Key`)* | `{ story_id, fix: GpsFix }` | `UnlockSuccess` (kèm `full_body_content`, `stamp_label`) | `GPS_ACCURACY_TOO_LOW`, `LOCATION_NOT_TRUSTED`, `OUT_OF_RANGE`, `DAILY_LIMIT_REACHED` |
| `POST /unlocks/pocket-claim` *(cần `Idempotency-Key`)* | `{ story_ids: Uuid[1..20], fix: GpsFix }` | `{ unlocked: UnlockedItem[], remaining_daily_pocket: number }` | như trên |

**Thiết kế**
- `GpsValidatorService` chạy theo đúng thứ tự:
  1. `fix.is_mock === true` → `LOCATION_NOT_TRUSTED` (*"Chưa xác nhận được vị trí của bạn lần này. Bạn vẫn có thể mở truyện bằng Đốm Lửa."*).
  2. `fix.accuracy_m > GPS.MAX_ACCURACY_M` (100 m) → `GPS_ACCURACY_TOO_LOW`.
  3. Đọc dòng duy nhất của người dùng trong `user_last_checkins`. Nếu có: tính khoảng cách `distKm` và khoảng thời gian `gapHours = (now - last_checked_at)`. Nếu `distKm > 5` và vận tốc suy ra `> (gapHours >= 2 ? 900 : 150)` km/h → tăng `spoof_flag_count`, trả `LOCATION_NOT_TRUSTED` (**không** cập nhật tọa độ mới vào `last_geog`, để kẻ gian không thể nhảy lần hai hợp thức hóa điểm giả).
  4. Hợp lệ → `INSERT INTO user_last_checkins … ON CONFLICT (user_id) DO UPDATE SET last_geog = …, last_accuracy_m = …, last_checked_at = …` (luôn chỉ giữ đúng **1 dòng** cho mỗi người dùng — Quy tắc 5 `CLAUDE.md`).
- Truy vấn bán kính thực địa (PostGIS):
  ```sql
  ST_DWithin(
    s.display_geog,
    ST_SetSRID(ST_MakePoint($lng, $lat), 4326)::geography,
    s.unlock_radius_m + 30   -- bù sai số GPS +30 m (PRD 1.3)
  )
  ```
- Giới hạn **30 truyện bỏ túi miễn phí mỗi ngày** (tính gộp `GPS_DIRECT` và `WALK_BY_POCKET` trong ngày giờ Việt Nam `[vnDayStartUtc(now), vnDayStartUtc(now) + 24h)`): mở giao dịch bằng `SELECT 1 FROM wallets WHERE user_id = $1 FOR UPDATE`, đếm số dòng trong ngày, chỉ cho mở số lượng còn lại; vượt 30 trả `DAILY_LIMIT_REACHED`.
- `stamp_label` tạo lúc mở thực địa: `` `Đã thu thập thực địa tại ${story.ward_display_name} – ${vnStampDate(now)}` `` (chỉ ghi tên phường/xã và ngày, **không** lưu tọa độ người dùng).
- Nếu `scan-nearby` trả `0` truyện và ô `h3_res7` hiện tại chưa có truyện `PUBLISHED` nào, trả `empty_h3_res7` để app hiển thị lời mời làm **Người Khai Mở (+30 Đốm Lửa)** (tài liệu `07` mục 4).

**Bẫy & ca biên**
- Truyện đã mở khóa từ trước nằm trong danh sách `pocket-claim`: bỏ qua êm, không tính vào hạn mức 30 bài/ngày và không báo lỗi.
- `pocket-claim` kiểm tra lại `ST_DWithin` trên từng `story_id` với `fix` hiện tại ở server; không tin danh sách ID do client gửi từ lần quét cũ.

**Test tự động**
- Đơn vị: `velocity-check` (cách 4 km trong 1 phút → cho qua vì `<= 5 km`; cách 20 km trong 5 phút → chặn; Hà Nội → TP.HCM sau 5 phút → chặn; sau 3 giờ → cho qua).
- PGlite: đứng cách `unlock_radius_m + 25 m` → mở được; cách `unlock_radius_m + 35 m` → `409 OUT_OF_RANGE`; `accuracy_m = 105` → `422 GPS_ACCURACY_TOO_LOW`; truyện thứ 31 trong ngày → `429 DAILY_LIMIT_REACHED`; bảng `user_last_checkins` sau 5 lần quét vẫn chỉ có đúng 1 dòng.
- PostgreSQL thật: 10 yêu cầu `pocket-claim` đồng thời khi hạn mức ngày chỉ còn 2 suất → tổng truyện mở mới không vượt 2.

**Thử tay**: nạp 3 truyện mồi quanh khu nhà đang ở, cầm điện thoại ra ngõ bấm *"Quét quanh đây"* → *"Bỏ túi tất cả"* → kiểm tra dấu mộc thực địa.

---

### S3-03 · Tích hợp `wallet_apply` & mở khóa từ xa bằng Đốm Lửa

**Mục tiêu**: mở khóa từ xa an toàn tuyệt đối về số dư, bấm 20 lần liên tiếp chỉ trừ 20 Đốm Lửa đúng một lần. **Ước lượng**: 10 giờ. **Tiên quyết**: `S2-04`.

**Tệp**
- `apps/api/src/modules/wallet/{wallet.service.ts, wallet.controller.ts}`
- `apps/api/src/modules/unlock/dom-lua-unlock.service.ts`
- `apps/mobile/src/features/reader/useDomLuaUnlock.ts`

**API**

| Endpoint | Thân yêu cầu | Phản hồi 200 | Lỗi |
| :--- | :--- | :--- | :--- |
| `GET /wallet` | — | `{ dom_lua_balance, dom_lua_cap, recent_entries }` | `UNAUTHENTICATED` |
| `POST /unlocks/dom-lua` *(cần `Idempotency-Key`)* | `{ story_id }` | `{ already_unlocked, dom_lua_balance_after, full_body_content }` | `INSUFFICIENT_BALANCE` (402), `NOT_FOUND`, `IDEMPOTENCY_KEY_REQUIRED` |

**Thiết kế**
- Thực hiện nguyên văn trình tự 4 bước trong **một giao dịch** của `06a-schema-postgresql.sql` dòng 525–533:
  1. `INSERT INTO story_unlocks (user_id, story_id, unlock_method, amount_paid) VALUES ($1, $2, 'DOM_LUA', $3) ON CONFLICT (user_id, story_id) DO NOTHING RETURNING id;`
  2. Nếu không trả dòng nào → đã mở từ trước (bằng GPS, bỏ túi, hoặc lần bấm trước) → đọc số dư hiện tại + toàn văn qua `StoryBodyReader` và trả về với `already_unlocked: true`, **không gọi `wallet_apply`**.
  3. Nếu chèn mới → gọi `SELECT wallet_apply($1, 'DOM_LUA', -$price, 'UNLOCK_SPEND', 'STORY', $storyId, 'unlock:' || $1::text || ':' || $storyId::text)`. Nếu thiếu Đốm Lửa, `wallet_apply` ném `INSUFFICIENT_BALANCE` → toàn bộ giao dịch rollback, dòng `story_unlocks` biến mất.
  4. Tăng `stories.unlock_count = unlock_count + 1`, commit, trả toàn văn để trình đọc nối mượt 80% phần còn lại ngay tại chỗ mà không tải lại màn hình.

**Bẫy & ca biên**: tác giả bấm mở khóa truyện của chính mình → trả toàn văn ngay từ đầu, không tạo dòng `story_unlocks`, không trừ điểm.

**Test tự động**
- PGlite: số dư 20 mở truyện giá 20 → còn 0, có 1 dòng sổ cái; số dư 15 mở truyện giá 20 → `402 INSUFFICIENT_BALANCE`, số dư vẫn 15, không có dòng `story_unlocks`.
- PostgreSQL thật: **20 yêu cầu mở khóa đồng thời** cho 20 truyện khác nhau khi ví chỉ có 20 Đốm Lửa → đúng **1** yêu cầu `200`, 19 yêu cầu `402`, số dư `0`, sổ cái đúng `1` dòng; **20 yêu cầu đồng thời cho cùng 1 truyện** khi ví có 100 Đốm Lửa → chỉ trừ 20 một lần, số dư còn `80`.

**Thử tay**: trên màn hình đọc, bấm nhanh liên tục nhiều lần vào nút *"Dùng 20 Đốm Lửa"*, kiểm tra truyện mở mượt và số dư chỉ giảm 20.

---

### S3-04 · Nhiệm vụ hằng ngày, chuỗi 7 ngày & tiến độ đọc

**Mục tiêu**: vòng lặp giữ chân người dùng không nạp tiền hoạt động trọn vẹn, tính ngày chính xác theo `Asia/Ho_Chi_Minh`. **Ước lượng**: 10 giờ. **Tiên quyết**: `S3-02`, `S3-03`.

**Tệp**
- `packages/shared/src/schemas/quest.ts`
- `apps/api/src/modules/quests/{quests.controller.ts, quests.service.ts, reading-progress.controller.ts, reading-progress.service.ts}`
- `apps/mobile/src/features/quests/QuestStationView.tsx`

**Bảng dùng**: `quest_definitions`, `user_quest_claims`, `user_streaks`, `reading_progress`, `stories`, `wallets`.

**API**

| Endpoint | Thân yêu cầu | Phản hồi 200 | Lỗi |
| :--- | :--- | :--- | :--- |
| `GET /quests/today` | — | `{ date_vn, streak_days, dom_lua_balance, quests: QuestStatus[] }` | `UNAUTHENTICATED` |
| `POST /quests/:code/claim` *(cần `Idempotency-Key`)* | `{}` | `{ reward_granted, dom_lua_balance_after, streak_days, bonus_granted }` | `QUEST_ALREADY_CLAIMED`, `QUEST_NOT_ELIGIBLE` |
| `POST /stories/:id/progress` | `{ max_scroll_pct: 0..100, dwell_seconds_delta: 0..300 }` | `{ completed: boolean }` | `STORY_LOCKED` |

**Thiết kế**
- **Ghi tiến độ đọc**: chỉ cho truyện đã mở khóa; cộng dồn `dwell_seconds` (chốt chặn mỗi lần gọi cộng tối đa `dwell_seconds_delta <= 120` giây và không vượt thời gian thực kể từ `updated_at` trước đó để chống tua giả). Khi `completed_at IS NULL` mà đạt `max_scroll_pct >= 95` **và** `dwell_seconds >= max(60, ceil(reading_time_sec * 0.4))` → đặt `completed_at = now()`, tăng `stories.complete_read_count + 1`.
- **Điều kiện nhận thưởng từng mã nhiệm vụ** (trong ngày `claimDate = vnDateOf(clock.now())`, khóa dòng `wallets` trước):
  - `DAILY_CHECKIN` (+5): luôn đủ điều kiện 1 lần/ngày. Đồng thời cập nhật `user_streaks`: nếu `last_checkin_date = hôm_qua` thì `current_streak + 1`, nếu `< hôm_qua` hoặc `NULL` thì đặt về `1`. Khi `current_streak = 7` → tự động chèn thêm claim `STREAK_7_BONUS` (+25) trong cùng giao dịch và đặt `current_streak = 0` để chu kỳ sau tính lại từ đầu (PRD Phân hệ 4).
  - `READ_COMPLETE` (+5): có ít nhất 1 dòng `reading_progress` có `completed_at >= vnDayStartUtc(now)`.
  - `WALK_BY_SCAN` (+10): có ít nhất 1 dòng `story_unlocks` phương thức `GPS_DIRECT` hoặc `WALK_BY_POCKET` trong ngày giờ Việt Nam hôm nay.
  - `SHARE_CARD` (+5): kích hoạt ở `S5-06` khi tạo thẻ chia sẻ trong ngày.
  - `REWARDED_AD`: `is_active = false` ở Phase 1A → gọi nhận thưởng trả `QUEST_NOT_ELIGIBLE`.
- Khóa chống trùng truyền vào `wallet_apply`: `` `quest:${userId}:${code}:${claimDate}:${seq}` ``.

**Bẫy & ca biên**: người dùng đang ở `295` Đốm Lửa bấm nhận `+10` → `wallet_apply` nâng lên `300`, ghi sổ cái `delta_amount = +5`; phản hồi trả đúng `reward_granted = 5` kèm chú thích chạm trần 300.

**Test tự động**
- PGlite với `FakeClock`: điểm danh 7 ngày liên tiếp quanh mốc `23:59:59` và `00:00:01` giờ Việt Nam (`16:59:59Z` / `17:00:01Z`) → ngày 7 nhận cả `+5` và `+25`, ngày 8 quay về chuỗi 1; đứt 1 ngày quay về chuỗi 1; gọi lặp cùng ngày trả `409 QUEST_ALREADY_CLAIMED`.
- PostgreSQL thật: 10 yêu cầu `claim` đồng thời lúc `00:00:00+07:00` → đúng 1 thành công.

**Thử tay**: mở ngăn *Trạm Đốm Lửa* ở Tab 4, bấm Điểm danh → thanh chuỗi sáng ngày 1, số dư tăng +5.

---

### S3-05 · Túi Ký Ức, lưu đọc ngoại tuyến & dấu mộc thực địa

**Mục tiêu**: mọi truyện đã mở khóa hoặc bỏ túi ngoài đường đều đọc lại được trọn vẹn khi bật chế độ máy bay. **Ước lượng**: 12 giờ. **Tiên quyết**: `S3-02`, `S3-03`.

**Tệp**
- `apps/mobile/src/offline/{pocket-db.ts, pocket-sync.ts}`
- `apps/mobile/src/features/pocket/{MemoryPocketView.tsx, FieldStampBadge.tsx}`
- `apps/mobile/app/(tabs)/pocket.tsx`

**Thiết kế**
- Dùng `expo-sqlite` tạo bảng cục bộ `offline_stories(story_id PRIMARY KEY, user_id, title, author_name, place_label, ward_display_name, province_code, category, origin_declaration, source_note, full_body_content, unlock_method, stamp_label, unlocked_at, reading_scroll_pct)`.
- Ngay khi `unlocks/gps`, `pocket-claim` hoặc `unlocks/dom-lua` trả về thành công: ghi toàn văn vào `offline_stories`. Khi mở Tab 4 có mạng: đồng bộ danh sách `GET /me/unlocks` và tải bù toàn văn các truyện chưa có trên máy (tối đa 50 truyện gần nhất tự động, truyện cũ hơn có nút tải ngoại tuyến).
- `FieldStampBadge`: vẽ con dấu triện đỏ mờ nghiêng `-8deg` ở góc thẻ truyện cho các bài có `unlock_method IN ('GPS_DIRECT', 'WALK_BY_POCKET')`.

**Bẫy & ca biên**: khi người dùng đăng xuất hoặc xóa tài khoản trên máy dùng chung, **bắt buộc `DELETE FROM offline_stories WHERE user_id = ?`** ngay trong hàm `logout()` để người sau không đọc được truyện đã mở của người trước.

**Test tự động**: test đơn vị cho lớp đồng bộ SQLite (ghi, đọc khi mạng lỗi, xóa sạch khi đăng xuất).

**Thử tay**: bỏ túi 2 truyện → bật **Chế độ máy bay** trên điện thoại thật → tắt hẳn app rồi mở lại → vào *Túi Ký Ức* mở đọc trọn vẹn cả 2 truyện.

---

### S3-06 · Hộ chiếu Vùng Đất trên hồ sơ

**Mục tiêu**: lưới 34 tỉnh/thành sáng dấu mộc ở những nơi chủ tài khoản đã từng mở khóa thực địa. **Ước lượng**: 5 giờ. **Tiên quyết**: `S3-02`.

**Tệp**
- `apps/api/src/modules/account/passport.controller.ts`
- `apps/mobile/src/features/profile/LandPassportGrid.tsx`

**API**: `GET /me/passport` → `{ stamped_count, total_provinces: 34, provinces: [{ province_code, province_name, field_unlock_count, first_stamped_at }] }` (chỉ tính `story_unlocks` có `unlock_method IN ('GPS_DIRECT', 'WALK_BY_POCKET')`).

**Bẫy & ca biên**: theo quyết định thiết kế số 3 ở mục 0, ở Phase 1A chỉ có `/me/passport` (của chính chủ tài khoản), **không** có `/users/:username/passport` công khai để không lộ lịch sử các tỉnh người dùng từng ghé.

**Test tự động** (PGlite): mở 1 truyện bằng `DOM_LUA` ở Huế và 1 truyện bằng `GPS_DIRECT` ở Đà Nẵng → Hộ chiếu chỉ sáng dấu mộc ở Đà Nẵng (`stamped_count = 1`).

**Thử tay**: kiểm tra lưới 34 ô trên màn hình Hồ sơ, chạm vào ô đã sáng xem danh sách truyện thu thập tại tỉnh đó.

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
| `POST /me/phone/verify-otp` | `{ phone: string, code: string(6), age_confirmed: true }` | `Me` (`phone_verified: true`) | `OTP_INVALID`, `PHONE_ALREADY_USED` |

**Thiết kế**
- Chuẩn hóa số điện thoại di động Việt Nam về dạng `+84xxxxxxxxx` (9 chữ số sau `+84`, đầu `3|5|7|8|9`). Tính `phoneHash = hashPhone(e164)`.
- **Kiểm tra chống trùng & chống xóa nick lách phạt**:
  1. Nếu tồn tại dòng trong `users` có `phone_hash = $1` (khác người dùng hiện tại) → `409 PHONE_ALREADY_USED`.
  2. Kiểm tra thêm trong `compliance_account_archives` (mục A11): nếu có dòng `phone_hash = $1` mà `posting_suspended_until > now()` → từ chối với `403 POSTING_SUSPENDED` (ngăn kẻ vi phạm xóa tài khoản rồi lập tài khoản mới bằng cùng số điện thoại để đăng bài tiếp).
- Giới hạn gửi mã: tối đa `3` lần/số/ngày và `5` lần/thiết bị/ngày (`ACCOUNT.OTP_PER_PHONE_PER_DAY`, `OTP_PER_DEVICE_PER_DAY`). Mã 6 chữ số ngẫu nhiên lưu băm trong bộ nhớ tiến trình kèm hạn 5 phút, tối đa 5 lần đoán sai là hủy mã.
- `OtpProvider`: `OTP_PROVIDER=console` in mã ra log dev; trên production dùng `ZaloZnsOtpProvider` (gửi ZNS OTP ~300 đ/tin, nếu thuê bao không nhận được qua Zalo thì gọi kênh SMS dự phòng — tài liệu `09a` mục 1 & `14` mục 2.3).
- Khi `verify-otp` đúng: cập nhật `phone_hash`, `phone_encrypted = encryptPhone(e164)`, `phone_verified_at = now()`, `age_confirmed_at = now()` và ghi một dòng `compliance_security_logs` (`PHONE_VERIFIED`) trong cùng giao dịch.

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
| `POST /stories/:id/appeal` | `{ note: string(10..500) }` | `{ ok: true }` | `VALIDATION_FAILED` (đã khiếu nại rồi) |

**Thiết kế**
- `checkHardRules` chạy **cả ở app** (để tô nền cảnh báo ngay lúc bấm Gửi theo tài liệu `07` mục 5.4) **lẫn ở API** (không tin client): phát hiện SĐT Việt Nam, CCCD 12 số, biển số xe, đường dẫn web lạ, từ khóa trục lợi mê tín, và tổ hợp *số nhà cụ thể + vùng mờ hoặc từ khóa điều tiếng*. Vi phạm trả `422 CONTENT_RULE_VIOLATION` kèm `details.spans`, **chưa ghi gì vào DB**.
- Qua được luật cứng (trong một giao dịch khóa dòng `wallets` của tác giả):
  1. Kiểm tra `phone_verified_at IS NOT NULL`, `posting_suspended_until`, và số bài gửi trong ngày giờ Việt Nam `< 3`.
  2. Gọi `StoryWriteService` ghi `stories` (`status = 'PENDING_MODERATION'`), `story_bodies`, `story_locations_private` (kèm `editor_telemetry`), tạo một dòng `moderation_jobs` (`job_status = 'QUEUED'`), ghi nhật ký tuân thủ `STORY_SUBMITTED`.
- Khi sửa truyện đã đăng (`PATCH /stories/:id`): theo quyết định thiết kế số 2 ở mục 0, chuyển `status = 'PENDING_MODERATION'`, làm mới cụm tỉnh, tạo `moderation_jobs` mới và ghi `STORY_UPDATED`.

**Bẫy & ca biên**: dùng chính UUID trong `Idempotency-Key` làm `stories.id`; mạng chập chờn gửi lại lần hai thì trả lại dòng đã tạo, không tính mất 2 suất trong giới hạn 3 bài/ngày.

**Test tự động** (PGlite): bài chứa `"nhà số 14 ngõ nhỏ có người treo cổ"` → `422 CONTENT_RULE_VIOLATION`, `0` dòng trong `stories`; bài hợp lệ thứ 4 trong ngày → `429 DAILY_LIMIT_REACHED`; chưa xác thực SĐT → `403 PHONE_VERIFICATION_REQUIRED`; có nhật ký `STORY_SUBMITTED`.

**Thử tay**: cố tình gõ số điện thoại vào bài nháp trên điện thoại → thấy đoạn chữ được tô màu kèm gợi ý sửa; xóa số điện thoại rồi gửi → bài vào danh sách *Truyện của tôi* ở trạng thái *Đang chờ duyệt*.

---

### S4-04 · Worker Node kiểm duyệt local & đường dự phòng cloud sau 30 phút

**Mục tiêu**: máy Founder bật thì chấm miễn phí trên GPU nhà; máy Founder tắt quá 30 phút thì API tự chấm qua model dự phòng mà không để lộ dữ liệu cá nhân. **Ước lượng**: 12 giờ. **Tiên quyết**: `S0-04`, `S4-03`.

**Tệp**
- `apps/api/src/modules/moderation/{worker-internal.controller.ts, worker-internal.service.ts, fallback-moderation.job.ts}`
- `workers/moderator/src/{index.ts, api-client.ts, embedder.ts, scorer.ts}`

**API nội bộ** (bảo vệ bằng `WORKER_SHARED_SECRET`, so sánh hằng thời gian bằng `timingSafeEqual`, giới hạn tần suất `worker`):
- `POST /internal/moderation-worker/lease` → chạy câu lệnh `UPDATE moderation_jobs … FOR UPDATE SKIP LOCKED RETURNING *` của `06a` dòng 371–380, trả kèm nội dung từ `story_bodies`, telemetry từ `story_locations_private` (chỉ số hành vi, **không** gửi tọa độ gốc nếu không cần), số bài và số tỉnh tác giả đăng trong 24 giờ qua.
- `POST /internal/moderation-worker/complete` → nhận `{ job_id, embedding: number[1024], ai_model, ai_scores }` → lưu `story_embeddings`, truy vấn độ tương đồng cosine cao nhất với truyện đã xuất bản của **tác giả khác** (`1 - (embedding <=> $1)`), rồi chuyển sang `S4-05` tính quyết định.

**Thiết kế**
- **Trên máy 8 GB VRAM**: worker xử lý tuần tự từng bài: gọi Ollama `/api/embed` với `bge-m3` (`keep_alive: 0` ở cuối lô để nhả VRAM) → gọi `/api/chat` với model đã chọn ở `S0-04` (`num_ctx = 8192`, `temperature = 0`, ép `format` theo JSON Schema).
- Nếu bài dài tới 2.500 từ làm tổng token tiệm cận 8.192: nâng `num_ctx = 12288` riêng cho bài có `word_count > 1800`.
- **Đường dự phòng trên API (`FallbackModerationJob`)**: chạy mỗi 5 phút qua `@nestjs/schedule`, tìm các dòng `moderation_jobs` ở trạng thái `QUEUED` có `created_at < now() - interval '30 minutes'` (hoặc `attempts >= 3`). Gọi endpoint tương thích OpenAI (`MODERATION_FALLBACK_BASE_URL`) bằng cùng hàm `buildModerationMessages` của `packages/shared` — **chỉ gửi tiêu đề, nội dung, tên tỉnh/phường, nhãn; tuyệt đối không gửi `author_id`, tên người dùng, SĐT hay tọa độ gốc** (tài liệu `11` mục 3.4).

**Bẫy & ca biên**: worker đang chấm giữa chừng mà sập điện → sau 5 phút `lease_until < now()`, câu lệnh nhận khoán tự thu hồi việc để chấm lại; quá `MAX_ATTEMPTS = 3` thì chuyển `FAILED` và đưa thẳng vào hàng duyệt tay để không kẹt vĩnh viễn.

**Test tự động**
- PGlite: gửi khóa bí mật sai hoặc lệch 1 ký tự → `401`; 2 worker gọi `/lease` cùng lúc trên PostgreSQL thật → không bao giờ nhận trùng một `job_id`; tua `FakeClock` +31 phút khi không có worker → job dự phòng tự điền điểm AI và không gửi trường định danh nào trong payload HTTP giả lập.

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
- `apps/api/src/modules/admin/{admin-moderation.controller.ts, admin-moderation.service.ts, admin-totp.guard.ts}`
- `apps/web/app/admin/{layout.tsx, login/page.tsx, queue/page.tsx, queue/[jobId]/page.tsx}`

**Bảng dùng**: `moderation_jobs`, `stories`, `story_bodies`, `story_locations_private`, `moderation_training_samples`, `admin_audit_logs`, `pioneer_rewards`, `wallets`.

**Thiết kế**
- **Bảo mật trang Admin** (tài liệu `10` mục 9): yêu cầu tài khoản có `role IN ('ADMIN', 'MODERATOR')` **cộng** mã xác thực hai lớp TOTP 6 số (`ADMIN_TOTP_SECRET` cấu hình cho Founder) lưu phiên quản trị ngắn hạn 8 giờ.
- Giao diện 3 cột theo tài liệu `07` mục 5.8 (tự thu về 1 cột trên màn hình dọc điện thoại):
  1. Nội dung toàn văn, nhãn khai báo, nguồn tham khảo.
  2. Bản đồ MapLibre hiển thị **cả điểm gốc (`raw_submitted_geog` chấm đỏ) lẫn vòng tròn vùng mờ (`display_geog` + thanh kéo chỉnh `unlock_radius_m` 200–500 m)**.
  3. Bốn trục điểm AI, mã vi phạm gợi ý, cờ hành vi, 3 truyện có độ tương đồng vector cao nhất.
- Bốn thao tác quyết định (trong một giao dịch):
  - **Duyệt** / **Duyệt & chỉnh bán kính**: chuyển `stories.status = 'PUBLISHED'`, `published_at = now()`, nâng `users.is_creator = true`, cập nhật `trust_level` theo tài liệu `11` mục 3.3, làm mới `map_province_clusters`. Kiểm tra thưởng **Người Khai Mở** (xem thêm `S5-06`).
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
| `GET /feed/nearby` | `province_code?, cursor?, limit=20` | `Page<FeedStory>` |
| `GET /feed/following` | `cursor?, limit=20` | `Page<FeedStory>` |
| `GET /feed/trending` | `cursor?, limit=20` | `Page<FeedStory>` |

**Thiết kế**
- **Luồng *Quanh bạn***: nếu người dùng đã đăng nhập và có dòng `user_last_checkins`, suy ra `province_code` từ lần quét gần nhất (hoặc nhận `province_code` do người dùng tự chọn nếu chưa cấp quyền vị trí); xếp theo `trending_score DESC, published_at DESC`.
- **Luồng *Đang theo dõi***: truyện `PUBLISHED` của các `followee_id` trong `social_follows`, xếp theo `published_at DESC`.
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
   WHERE s.id = pub.id;
  ```
  `count(DISTINCT user_id)` đảm bảo mỗi người chỉ tính tối đa một lần cho mỗi hạng mục trên một truyện (chống bơm bình luận để đẩy bài).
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
- `PUT /users/:id/follow` / `DELETE /users/:id/follow` (không cho tự theo dõi chính mình — đã có `CHECK (follower_id <> followee_id)`).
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
| `POST /comments/:id/hide-by-author` | Chính tác giả của truyện | `{ ok: true }` | `FORBIDDEN` |
| `DELETE /comments/:id` | Người viết bình luận | `{ ok: true }` | `FORBIDDEN` |

**Thiết kế**
- Cây tối đa 2 cấp: nếu `parent_id` được gửi lên mà bản thân dòng cha đã có `parent_id IS NOT NULL` thì gán về gốc cấp 1 và buộc cùng `is_spoiler_zone` với dòng cha.
- Trước khi lưu: chạy luật cứng Tầng 1 (chặn SĐT, đường dẫn web, từ cấm), kiểm tra giới hạn `10` bình luận trong 60 phút gần nhất của người dùng, lưu `compliance_security_logs` (`COMMENT_POSTED`), cập nhật `stories.comment_count` (chỉ đếm `status = 'VISIBLE'`).
- Tác giả ẩn bình luận dưới truyện của mình: đặt `status = 'HIDDEN_MOD'`, giảm `comment_count`, ghi một dòng vào `admin_audit_logs` để lưu vết.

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
- **Báo cáo (`POST /reports`)**: yêu cầu đã xác thực SĐT để chống phá hoại bằng tài khoản rác (khách hoặc thành viên chưa xác thực muốn phản ánh khẩn về nhà ở của mình vẫn có biểu mẫu công khai trên web gửi thẳng vào hàng khẩn cấp).
  - **Quy tắc khẩn cấp số 1 (`reason_code = 'ABOUT_ME_OR_MY_PLACE'` trên `STORY`)**: ngay trong cùng giao dịch nhận báo cáo, đặt `stories.status = 'HIDDEN_PENDING_REVIEW'`, làm mới `map_province_clusters` để truyện **biến mất ngay khỏi bản đồ và bảng tin**, đồng thời bắn cảnh báo tức thì cho Founder (PRD Phân hệ 3 mục 7 & tài liệu `14` mục 6.3).
  - **Quy tắc tự ẩn bình luận**: khi một bình luận nhận đủ `3` dòng `reports` từ 3 tài khoản đã xác thực khác nhau (`SOCIAL.AUTO_HIDE_REPORTS`), đặt `comments.status = 'HIDDEN_AUTO'` và cập nhật lại `comment_count`.
- **Chặn (`PUT /users/:id/block`, `DELETE /users/:id/block`, `GET /me/blocks`)**: khi A chặn B, xóa luôn quan hệ theo dõi hai chiều giữa A và B trong `social_follows`; mọi truy vấn bản đồ, bảng tin, bình luận, hồ sơ đều ẩn nội dung hai chiều.
- **Hàng báo cáo trên Web Admin (`/admin/reports`)**: xếp ưu tiên `ABOUT_ME_OR_MY_PLACE` và `ILLEGAL` lên đầu kèm đồng hồ đếm ngược hạn 24 giờ; thao tác xử lý ghi `admin_audit_logs`.

**Test tự động** (PGlite): gửi 1 báo cáo `ABOUT_ME_OR_MY_PLACE` → truyện lập tức chuyển sang `HIDDEN_PENDING_REVIEW`, gọi `GET /stories/:id/preview` trả `404`; 3 người khác nhau báo cáo 1 bình luận → bình luận chuyển `HIDDEN_AUTO` (cùng 1 người gửi 3 lần chỉ tính là 1 nhờ `UNIQUE (reporter_id, target_type, target_id)`); sau khi A chặn B, A không thấy truyện/bình luận của B ở bất kỳ endpoint nào.

**Thử tay**: bấm menu `⋯` trên truyện → *Báo cáo* → chọn *"Liên quan đến tôi/nơi ở của tôi"* → kiểm tra truyện biến mất ngay trên bản đồ và hiện đầu hàng chờ Admin.

---

### S5-05 · Hồ sơ công khai, ảnh đại diện R2 & thống kê tác giả

**Mục tiêu**: trang cá nhân ấm áp, tôn vinh *Người Giữ Lửa*, không lộ dữ liệu riêng tư. **Ước lượng**: 8 giờ. **Tiên quyết**: `S5-02`.

**Tệp**
- `apps/api/src/modules/account/{public-profile.controller.ts, creator-stats.controller.ts, media-upload.controller.ts}`
- `apps/mobile/src/features/profile/{PublicProfileScreen.tsx, CreatorStatsCard.tsx}`

**Thiết kế**
- `GET /users/:username` trả thông tin công khai: `display_name`, `username`, `avatar_url`, `bio`, huy hiệu *Người Giữ Lửa* (tính từ số truyện `PUBLISHED`: 1+, 5+, 20+, hoặc cờ `is_founding_creator`), số người theo dõi, và danh sách truyện đã xuất bản của họ (**không** trả email, SĐT, số dư ví hay Hộ chiếu Vùng Đất).
- Tải ảnh đại diện và ảnh bìa truyện lên Cloudflare R2 bằng **Presigned PUT URL** ngắn hạn 5 phút (`POST /media/upload-url`), giới hạn dung lượng `<= 2 MB`, định dạng `image/jpeg`, `image/png`, `image/webp`; client nén và xóa sạch siêu dữ liệu EXIF (đặc biệt là thẻ tọa độ GPS trong ảnh chụp điện thoại!) trước khi đẩy lên R2.
- `GET /me/creator-stats`: tổng số truyện đã đăng, tổng lượt mở khóa, tổng lượt đọc trọn vẹn, phân bổ 3 loại biểu cảm (không có bất kỳ con số tiền/Ngọc Kể nào ở Phase 1A).

**Test tự động**: test kiểm tra luồng nén ảnh loại bỏ EXIF GPS; `expectNoLeak` trên `GET /users/:username`.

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
  - Hàm `tryGrantReferralReward(trx, inviteeId)` được gọi ở cuối luồng mở khóa truyện: chỉ khi người được mời **đã xác thực SĐT (`phone_verified_at IS NOT NULL`) VÀ vừa hoàn tất mở khóa truyện đầu tiên**, đồng thời người mời chưa vượt `10` lượt thưởng trong tháng giờ Việt Nam hiện tại (`DOM_LUA.REFERRAL_MONTHLY_LIMIT`), hệ thống mới cộng `+40` Đốm Lửa cho cả hai qua `wallet_apply` (khóa `referral:<invitee>:invitee` và `referral:<invitee>:inviter`) rồi đặt `rewarded_at = now()`.
- **Người Khai Mở (`+30` Đốm Lửa)**: trong giao dịch *Duyệt truyện* của `S4-06`, thực hiện:
  ```sql
  INSERT INTO pioneer_rewards (h3_res7, story_id, user_id)
  VALUES ($h3, $storyId, $authorId)
  ON CONFLICT (h3_res7) DO NOTHING
  RETURNING h3_res7;
  ```
  Chỉ khi câu lệnh trả về dòng (tức đây thực sự là truyện đầu tiên từng được duyệt trong ô lưới H3 cấp 7 đó, và tác giả không phải tài khoản hệ thống `is_system_account`), gọi `wallet_apply` cộng `+30` với khóa `pioneer:<h3_res7>`.
- **Chia sẻ thẻ truyện**: dựng ảnh thẻ trích dẫn trên máy (`react-native-view-shot`, nền Giấy Dó, tiêu đề, vùng đất, 3 dòng mở đầu, mã QR dẫn về `/truyen/[slug]`), mở bảng chia sẻ hệ thống; gọi `POST /stories/:id/share-event` mở điều kiện nhận nhiệm vụ `SHARE_CARD` (`+5` Đốm Lửa, tối đa 1 lần/ngày).

**Test tự động** (PGlite): người được mời mở khóa truyện khi chưa xác thực SĐT → chưa ai được cộng điểm; xác thực SĐT xong mở truyện → cả hai nhận `+40`; người thứ 11 trong tháng → người mời không nhận vượt trần tháng; hai truyện cùng ô `h3_res7` được duyệt cùng lúc trên PostgreSQL thật → đúng 1 tác giả nhận thưởng Người Khai Mở.

**Thử tay**: tạo ảnh thẻ chia sẻ một truyện và gửi thử qua Zalo, kiểm tra bố cục chữ tiếng Việt đẹp, sắc nét.

---

## 9. Sprint 6 — Web, Hoàn Thiện & Beta (58 giờ)

> **Thứ tự thực hiện bắt buộc trong Sprint 6** (theo mục 1.4): làm `S6-03 → S6-05 → S6-04` trước để đủ điều kiện pháp lý và an toàn mở **Beta kín (mốc M1)**, sau đó làm tiếp `S6-01 → S6-02 → S6-06 → S6-07`.

### S6-01 · Trang đọc thử SEO `/truyen/[slug]`, trang tỉnh/phường & Sitemap

**Mục tiêu**: mỗi truyện công khai là một cửa ngõ thu hút độc giả tự nhiên từ Google và mạng xã hội về ứng dụng. **Ước lượng**: 10 giờ. **Tiên quyết**: `S1-04`, `S2-04`.

**Tệp**
- `apps/api/src/modules/stories/public-web.controller.ts`
- `apps/web/app/{truyen/[slug]/page.tsx, truyen/[slug]/opengraph-image.tsx, tinh/[slug]/page.tsx, phuong-xa/[slug]/page.tsx, sitemap.ts, robots.ts}`

**Thiết kế**
- Web Next.js **chỉ gọi API NestJS** (`GET /public/stories/by-slug/:slug`, `GET /public/provinces/:code/stories`), không kết nối thẳng PostgreSQL (KT-07), đệm ISR `revalidate = 300` giây.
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
- `apps/web/app/{phap-ly/[slug]/page.tsx, xoa-tai-khoan/page.tsx}`
- `apps/api/src/modules/account/{account-deletion.service.ts, account-deletion.queries.ts}`
- `apps/api/src/modules/compliance/purge.job.ts`
- `apps/mobile/src/features/settings/{PrivacySettingsScreen.tsx, DeleteAccountScreen.tsx}`

**Thiết kế**
- Ba trang công khai trên tên miền `.vn`: `/phap-ly/chinh-sach-quyen-rieng-tu`, `/phap-ly/dieu-khoan-su-dung`, `/phap-ly/quy-tac-cong-dong`, cộng trang hướng dẫn `/xoa-tai-khoan` (URL bắt buộc phải điền vào mục *Data Safety — Delete account URL* trên Google Play Console).
- **Hoàn thiện giao dịch `DELETE /me` hai pha** (bổ sung đầy đủ mọi bảng đã tạo từ Sprint 1 đến Sprint 5):
  1. Khóa dòng `wallets` của người dùng (`FOR UPDATE`).
  2. **Pha 2 — Lưu trữ đóng băng 24 tháng**: nếu người dùng có `phone_hash` hoặc `phone_encrypted`, chép sang `compliance_account_archives` với `purge_after = now() + interval '24 months'`; ghi dòng `compliance_security_logs` (`ACCOUNT_DELETED`).
  3. **Pha 1 — Tẩy sạch tức thì trên phân hệ ứng dụng**:
     - Đưa `dom_lua_balance` về `0` qua `wallet_apply` (khóa `account-deleted:<userId>`) nếu đang `> 0`.
     - `DELETE` khỏi: `auth_identities`, `refresh_tokens`, `push_tokens`, `user_last_checkins`, `reading_progress`, `bookmarks`, `social_follows` (cả hai chiều), `user_blocks` (cả hai chiều), `story_reactions` (cập nhật lại `reaction_count`), `user_streaks`, `referrals` (chưa thưởng).
     - Với `stories` của người dùng: bản nháp/`PENDING_MODERATION`/`NEEDS_REVISION` chuyển `REMOVED`; với truyện đang `PUBLISHED`, nếu chọn `'remove'` thì chuyển `status = 'REMOVED', removed_reason = 'USER_DELETED_ACCOUNT'`, nếu chọn `'anonymize'` thì giữ nguyên `PUBLISHED` (tên tác giả lúc này tự động hiện là *"Người kể ẩn danh"* từ dòng `users` bên dưới). Làm mới `map_province_clusters`.
     - Xóa trắng dòng `users`: `username = 'deleted_' || replace(id::text, '-', ''), display_name = 'Người kể ẩn danh', email = NULL, avatar_url = NULL, bio = NULL, phone_hash = NULL, phone_encrypted = NULL, phone_verified_at = NULL, age_confirmed_at = NULL, status = 'DELETED', deleted_at = now()`.
- **Tác vụ dọn dẹp định kỳ hằng đêm (`PurgeJob`, 03:15 giờ Việt Nam)** thực thi đúng cam kết "Thu ít, Giữ ngắn" ở tài liệu `09` mục 4.2:
  1. `DELETE FROM user_last_checkins WHERE last_checked_at < now() - interval '30 days';`
  2. `UPDATE story_locations_private SET editor_telemetry = '{}'::jsonb WHERE story_id IN (SELECT id FROM stories WHERE created_at < now() - interval '180 days') AND editor_telemetry <> '{}'::jsonb;`
  3. `DELETE FROM compliance_account_archives WHERE purge_after < now();`
  4. `DELETE FROM compliance_security_logs WHERE purge_after < now();`
  5. `DELETE FROM refresh_tokens WHERE expires_at < now() - interval '7 days';`

**Test tự động** (PGlite): tạo một người dùng đã xác thực SĐT, có vị trí quét, có truyện đã đăng, bình luận, biểu cảm, theo dõi, số dư Đốm Lửa → gọi `DELETE /me` ở cả hai chế độ `'remove'` và `'anonymize'` → kiểm tra từng bảng không còn bất kỳ thông tin nhận diện nào ngoài đúng 1 dòng đóng băng trong `compliance_account_archives` và dòng nhật ký tuân thủ; tua `FakeClock` +24 tháng 1 ngày chạy `PurgeJob` → dòng đóng băng bị xóa cứng hoàn toàn.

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
- `POST /analytics/events` nhận lô tối đa `50` sự kiện từ danh sách cố định 17 tên sự kiện ở tài liệu `13` mục 6. Bộ lọc schema **tự động loại bỏ mọi khóa có tên `lat`, `lng`, `latitude`, `longitude`, `phone`, `email`** nếu client vô tình gửi lên — chỉ chấp nhận `province_code` và `distance_bucket` (`'in_zone' | 'under_1km' | '1_to_10km' | 'over_10km'`).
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
  - Khi biến môi trường `APP_REVIEW_LOGIN_ENABLED=true`: nhấn giữ 3 giây vào dòng phiên bản ứng dụng ở cuối tấm Đăng nhập sẽ mở ô nhập mã thẩm định dành riêng cho duy nhất một tài khoản `reviewer@ngheke.vn` (`POST /auth/reviewer-login`, so khớp mật mã một lần cấu hình trong biến môi trường, giới hạn tần suất gắt 5 lần/giờ). Ngay khi bản cập nhật được Apple/Google duyệt xong, đổi `APP_REVIEW_LOGIN_ENABLED=false` trên máy chủ là đóng hoàn toàn cửa này mà không phải build lại app.
  - Script `seed-reviewer-account.ts` tạo sẵn tài khoản `reviewer@ngheke.vn` đã đánh dấu `phone_verified_at = now()`, `age_confirmed_at = now()` và nạp sẵn `200` Đốm Lửa qua `wallet_apply`.
- Chuẩn bị ảnh chụp màn hình 6.7", 6.1" (iOS) và điện thoại Android, biểu tượng ứng dụng, bảng khai báo *App Privacy* / *Data Safety* khớp từng mục với `phap-ly/chinh-sach-quyen-rieng-tu.md`, và ghi chú *App Review Notes* (bản mẫu đầy đủ ở tài liệu `16` mục 4.3).

**Test tự động** (PGlite): khi `APP_REVIEW_LOGIN_ENABLED=false`, gọi `POST /auth/reviewer-login` trả `404 NOT_FOUND`; khi `true` và đúng mã, đăng nhập ra đúng tài khoản có 200 Đốm Lửa.

**Thử tay**: dùng chính thao tác trong *App Review Notes* trên bản build `production` để tự đóng vai người duyệt Apple ở nước ngoài: đăng nhập tài khoản demo → mở khóa 1 truyện bằng Đốm Lửa → thử nút Báo cáo, Chặn, Xóa tài khoản.

---

## 10. Điểm Nối Mở Rộng Sang Phase 1B (Sprint 7–8)

Thiết kế Phase 1A ở trên đã chừa sẵn các chốt cắm để khi đạt **Cổng C** và cầm trên tay **Giấy phép cung cấp dịch vụ mạng xã hội**, việc mở Phase 1B không phải sửa lại bất kỳ bảng hay API cũ nào:

1. **Chạy migration Phần B không gián đoạn**: chỉ cần chép `packages/db/migrations-phase-1b/0100_phase_1b.sql` sang `packages/db/migrations/0003_phase_1b.sql` rồi triển khai; 5 bảng mới (`iap_transactions`, `vip_subscriptions`, `vip_read_logs`, `royalty_accruals`, `creator_payouts`) nối khóa ngoại sạch vào `users` và `stories`, còn 3 cột số dư `xu_vang_balance`, `ngoc_ke_balance`, `ngoc_ke_pending` cùng hàm `wallet_apply` đã có sẵn từ ngày đầu.
2. **Webhook RevenueCat chống lặp (`Sprint 7`)**: dùng `store_transaction_id UNIQUE` trong `iap_transactions` và truyền khóa `iap:<store>:<store_transaction_id>` vào `wallet_apply`. Khi nhận sự kiện hoàn tiền (`REFUND`), đảo trạng thái `iap_transactions.status = 'REFUNDED'`, trừ lại `XU_VANG` (tối đa về 0 và gắn cờ cảnh báo gian lận nếu đã tiêu hết) và chuyển các dòng `royalty_accruals` đang `PENDING` của giao dịch đó sang `REVERSED`.
3. **Chia quỹ VIP theo từng hội viên (`Sprint 8`)**: tác vụ cuối tháng duyệt từng hội viên `u` có gói hoạt động trong tháng, đếm số dòng hợp lệ của `u` trong `vip_read_logs` (chỉ tính truyện có tác giả `is_system_account = false`), trích `40%` doanh thu ròng thực nhận của gói `u` chia tỷ lệ cho từng tác giả; nếu mẫu số bằng `0` thì hạch toán vào tài khoản Quỹ Khuyến Khích Sáng Tác (PRD mục 3.3).
4. **Lệnh rút tiền & khấu trừ thuế TNCN tự động (`Sprint 8`, khớp Luật Thuế TNCN 109/2025/QH15 ở tài liệu `09` mục 7)**:
   - Tác vụ hằng ngày chuyển các dòng `royalty_accruals` có `status = 'PENDING' AND available_at <= now()` (đã qua 14 ngày giữ) từ `NGOC_KE_PENDING` sang `NGOC_KE` qua hai lệnh `wallet_apply` trong cùng một giao dịch.
   - Khi chốt lô chi trả hằng tháng cho mỗi tác giả có tổng rút `gross_vnd = ngoc_amount * 100`:
     - Nếu `gross_vnd >= 5_000_000` (từ 5 triệu đồng/lần chi trả trở lên): `tax_withheld_vnd = round(gross_vnd * 0.10)`, `net_vnd = gross_vnd - tax_withheld_vnd`.
     - Nếu `gross_vnd < 5_000_000`: `tax_withheld_vnd = 0`, `net_vnd = gross_vnd`.
   - Sổ cái giao dịch tiền thật và bảng `creator_payouts` không bao giờ bị tác vụ dọn dẹp xóa trước mốc **10 năm** theo Luật Kế toán.

---

## 11. Bộ Thẻ Giao Việc Chuẩn Cho AI Agent (Sprint 0 & Sprint 1)

Chép nguyên thẻ tương ứng dưới đây khi giao từng việc cho AI Agent để giữ chặt phạm vi và tiêu chí nghiệm thu:

### Thẻ `S0-01` — Repo, Monorepo & CI
```text
Sprint: 0 — Việc: S0-01 (Repo, monorepo, CI)
Đọc trước: CLAUDE.md, docs/04 mục 7, docs/10 mục 3–6, docs/15 mục 1.1, 2.1–2.4 và S0-01
Phạm vi: cấu hình gốc tại C:\dev\nghe-ke, .github/workflows/ci.yml, tools/check-*.mjs, packages/shared (business-rules, error-codes, schemas/common)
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
- Migration tạo đủ 37 bảng Phần A (gồm cả A11 compliance_*), 34 tỉnh/thành, 6 định nghĩa nhiệm vụ, chỉ mục GIST/HNSW và materialized view map_province_clusters.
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
- Đủ 5 tab rỗng (Bản Đồ, Dòng Chảy, Kể Chuyện, Túi Ký Ức, Hộ Chiếu), bảng màu Giấy Dó / Đêm Phố Cổ đạt chuẩn tương phản WCAG >= 4,5:1, phông Lora & Be Vietnam Pro, chuỗi tiếng Việt tập trung ở vi.ts.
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
Sprint: 1 — Việc: S1-02 (Đăng nhập Google/Apple, tạo ví 0đ, xoay vòng & thu hồi chuỗi token)
Đọc trước: docs/04 Phân hệ 6, docs/09 mục 3–4, docs/10 KT-08 & mục 9, docs/15 S1-02
Phạm vi: packages/shared/src/schemas/auth.ts, apps/api/src/modules/auth/, apps/api/src/common/auth/
Không đụng tới: apps/mobile, modules/unlock
Tiêu chí nghiệm thu:
- Xác minh chuẩn ID token Google và Apple; lần đăng nhập đầu tạo đồng bộ users + wallets (0đ) + 2 user_consents + nhật ký SIGN_IN.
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
- DELETE /me thực hiện trong 1 giao dịch: đóng băng SĐT vào compliance_account_archives (24 tháng), ghi nhật ký ACCOUNT_DELETED, đưa ví về 0 qua wallet_apply, xóa phiên và xóa trắng dòng users.
Xong khi: toàn bộ test PGlite và expectNoLeak của S1-03 chạy xanh.
```

### Thẻ `S1-04` — Dựng Staging trên VPS Việt Nam & Sao lưu khôi phục thử
```text
Sprint: 1 — Việc: S1-04 (Docker Compose staging, Caddy TLS, sao lưu mã hóa & khôi phục thử)
Đọc trước: docs/10 KT-10 & mục 9, docs/14 mục 3, docs/15 S1-04, docs/16 mục 2
Phạm vi: infra/, .github/workflows/deploy-staging.yml
Không đụng tới: logic nghiệp vụ trong apps/*
Tiêu chí nghiệm thu:
- PostgreSQL không mở cổng ra Internet; Caddy cấp TLS tự động cho staging; deploy tự chạy migration và kiểm tra /health.
- Script backup.sh mã hóa bản pg_dump đẩy ra ngoài VPS và restore.sh khôi phục thử thành công trên DB tạm.
Xong khi: staging trả /api/v1/health xanh + hoàn tất 1 lần khôi phục thử có ghi biên bản.
```

### Thẻ `S1-05` — Công cụ `seed-import` nạp truyện mồi
```text
Sprint: 1 — Việc: S1-05 (CLI nạp truyện mồi CSV/JSON, cắt đọc thử NFC & tính ô lưới H3)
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

