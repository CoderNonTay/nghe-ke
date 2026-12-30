# QUYẾT ĐỊNH KỸ THUẬT ĐÃ CHỐT & QUY ƯỚC LÀM VIỆC — DỰ ÁN "NGHE KỂ"

- **Phiên bản**: 1.0 (16/11/2026)
- **Mục đích**: Tài liệu `05` còn để ngỏ nhiều lựa chọn kiểu "A hoặc B". AI Agent gặp chữ "hoặc" sẽ tự chọn, và mỗi phiên làm việc có thể chọn một kiểu khác nhau. Tài liệu này chốt **một** đáp án cho từng lựa chọn, kèm lý do và điều kiện để xem xét lại.
- **Quy tắc ưu tiên**: nếu tài liệu này mâu thuẫn với `05`, tài liệu này thắng. Muốn đổi một quyết định thì sửa ở đây trước, rồi mới sửa code.

---

## 1. Bảng Quyết Định Kỹ Thuật

| Mã | Quyết định | Lý do | Xem xét lại khi |
| :-- | :--- | :--- | :--- |
| **KT-01** | **TypeScript cho toàn bộ** mobile, web, API, worker. Python chỉ dùng ngoại tuyến lúc fine-tune model. | Một ngôn ngữ, một bộ công cụ, dùng chung kiểu dữ liệu giữa app và server. Một người không nên bảo trì hai hệ sinh thái. | Không dự kiến. |
| **KT-02** | **Mobile: Expo (React Native) + Expo Router**, chạy bằng development build, build trên EAS. | Build iOS từ Windows không cần máy Mac; cập nhật OTA. Loại Flutter để giữ KT-01. | Không dự kiến. |
| **KT-03** | **Bản đồ: MapLibre** (`@maplibre/maplibre-react-native`). Ở Phase 1A ưu tiên Vector Tile của nhà cung cấp Việt Nam đã thẩm định đo đạc bản đồ (Vietmap / Goong / TrackAsia) kèm lớp nhãn chủ quyền riêng (`sovereignty-labels`). Chốt bằng thử nghiệm Sprint 0 (`S0-03`); chỉ tự dựng PMTiles từ OSM lên Cloudflare R2 khi vượt >10.000 MAU (bắt buộc lọc chủ quyền lúc build `.pmtiles`). | Loại bỏ rủi ro sai sót nhãn/ranh giới Biển Đông của OSM quốc tế khi ra mắt và tiết kiệm công dựng pipeline tile/glyph ở MVP. | Khi MAU vượt 10.000 hoặc nhà cung cấp đổi giá. |
| **KT-04** | **API: NestJS**, kiến trúc modular monolith, REST, kiểm tra đầu vào bằng zod. | Chia module rõ (`auth`, `stories`, `geo`, `unlock`, `wallet`, `quests`, `social`, `moderation`, `admin`), dễ viết test cho phần tiền. Loại FastAPI để giữ KT-01. | Không dự kiến. |
| **KT-05** | **PostgreSQL + PostGIS + pgvector, một instance.** Migration viết SQL thuần; truy vấn dùng Kysely. | Schema dùng nhiều kiểu `geography`, `vector`, hàm PL/pgSQL — ORM sinh migration tự động xử lý kém các kiểu này. | Không dự kiến. |
| **KT-06** | **Không dùng Redis/BullMQ ở MVP.** Hàng đợi kiểm duyệt là bảng `moderation_jobs` với `FOR UPDATE SKIP LOCKED`; việc định kỳ dùng `@nestjs/schedule`; giới hạn tần suất lưu trong bộ nhớ tiến trình. | Bớt một dịch vụ phải vận hành, sao lưu, giám sát. Lưu lượng MVP không cần. | Chạy từ 2 instance API trở lên, hoặc hàng đợi vượt 1.000 việc/giờ. |
| **KT-07** | **Web: Next.js (App Router)** cho trang đọc thử SEO, trang pháp lý và Admin. Web chỉ gọi API NestJS, không truy cập DB trực tiếp. | Một nơi duy nhất chứa luật nghiệp vụ. | Không dự kiến. |
| **KT-08** | **Đăng nhập: chỉ Google và Apple.** Server xác minh ID token rồi cấp JWT 15 phút + refresh token 30 ngày có xoay vòng. **Không làm email/mật khẩu.** OTP số điện thoại đi qua interface `OtpProvider`. Ngoại lệ duy nhất: một tài khoản thẩm định Store đăng nhập bằng mã, bật/tắt bằng `APP_REVIEW_LOGIN_ENABLED` (`15` `S6-07`). | Bỏ được quên mật khẩu, xác minh email, hạ tầng gửi mail. Có Google thì Apple bắt buộc phải có Sign in with Apple. | Người dùng yêu cầu nhiều. |
| **KT-09** | **Worker kiểm duyệt: tiến trình Node chạy trực tiếp trên máy Founder**, gọi endpoint gốc `/api/embed` và `/api/chat` của Ollama. Địa chỉ model là biến môi trường. Embedding dùng `bge-m3` (1024 chiều). Đường dự phòng cloud trên API đi qua adapter tương thích OpenAI riêng (`MODERATION_FALLBACK_BASE_URL`). | Máy đã có Ollama; không cần Docker và GPU passthrough; giữ nguyên prompt dùng chung giữa hai đường. | Hàng đợi thường xuyên chờ quá 24 giờ. |
| **KT-10** | **Hạ tầng production: 1 VPS đặt tại Việt Nam** (2 vCPU, 4 GB RAM) chạy Docker Compose gồm `postgres`, `api`, `web`, `caddy`. Ảnh bìa và ảnh đại diện để trên Cloudflare R2. | Đáp ứng yêu cầu lưu dữ liệu trong nước, chi phí vài trăm nghìn đồng/tháng. | CPU trung bình trên 60% hoặc DB vượt 20 GB. |
| **KT-11** | **Đo lường: bảng `analytics_events` nội bộ.** Báo lỗi dùng Sentry, tắt gửi thông tin định danh. | Không chuyển dữ liệu hành vi ra nước ngoài, không tốn phí, đủ cho các chỉ số ở tài liệu `13`. | Cần phân tích phễu phức tạp. |
| **KT-12** | **Thanh toán (Phase 1B): RevenueCat. Quảng cáo thưởng (Phase 1B): AdMob.** Không cài hai SDK này trong Phase 1A. | Giảm phạm vi 1A, giảm khai báo dữ liệu với Store. | — |
| **KT-13** | **Lưu ngoại tuyến: `expo-sqlite`** cho Túi Ký Ức, MMKV cho cài đặt và nháp. | Đọc truyện đã bỏ túi khi mất mạng. | — |
| **KT-14** | **Khóa chính: UUID** sinh bằng `gen_random_uuid()`. | Có sẵn trong PostgreSQL, không cần extension. Lên PostgreSQL 18 thì đổi mặc định sang `uuidv7()`. | Nâng cấp PostgreSQL 18. |
| **KT-15** | **Thời gian: lưu `timestamptz` (UTC).** "Ngày" của nhiệm vụ và điểm danh tính theo `Asia/Ho_Chi_Minh`. | Tránh lệch ngày lúc 0 giờ. | — |
| **KT-16** | **Tiền và điểm: số nguyên.** Mọi biến động số dư phải đi qua hàm `wallet_apply` trong DB, không `UPDATE wallets` trực tiếp. | Một điểm duy nhất bảo đảm khóa dòng, chống trùng, không âm. | — |

---

## 2. Tiêu Chí Chọn Nguồn Tile Bản Đồ (Thử Ở Sprint 0)

Thử lần lượt theo thứ tự ưu tiên, dừng ở phương án đầu tiên đạt cả 4 tiêu chí:

1. Nhà cung cấp trong nước có vector tile dùng được với MapLibre và đã qua thẩm định đo đạc bản đồ tại Việt Nam (Vietmap, Goong, TrackAsia) — **ưu tiên số 1 cho Phase 1A** để an toàn chủ quyền tuyệt đối và giảm công vận hành MVP.
2. Tự host PMTiles dựng từ dữ liệu OpenStreetMap, đặt trên Cloudflare R2 (phương án mở rộng khi >10.000 MAU; bắt buộc có script lọc bỏ toàn bộ nhãn và ranh giới biển tranh chấp ngay từ bước build tệp `.pmtiles`, không chỉ dựa vào filter phía client).

Đánh giá trên giấy ở `10a` chưa thay được bước thử thật: phương án chỉ được chốt khi có ảnh chụp trên điện thoại đạt cả 4 tiêu chí. Nếu chọn PMTiles trên R2 thì Cloudflare thành bên nhận địa chỉ IP và vùng bản đồ người dùng đang xem, phải có trong hồ sơ CTIA (`09a` mục 5).

| Tiêu chí | Cách kiểm tra |
| :--- | :--- |
| Hiển thị đúng **quần đảo Hoàng Sa** và **quần đảo Trường Sa** kèm tên tiếng Việt ở mọi mức zoom từ 4 đến 16 | Chụp màn hình từng mức zoom, lưu vào hồ sơ QA |
| Không có đường ranh giới biển trái quy định | Rà vùng Biển Đông ở zoom 4–7 |
| Chi phí ở 5.000 MAU bằng 0 hoặc dưới 500.000 đ/tháng | Đọc bảng giá hiện hành, tính theo 40 lượt tải bản đồ/người/tháng |
| Điều khoản cho phép dùng trong app thương mại và tùy biến style | Đọc điều khoản dịch vụ |

Dù chọn nguồn nào, app vẫn tự thêm **một lớp nhãn riêng** cho hai quần đảo để không phụ thuộc dữ liệu bên ngoài.

---

## 3. Thực Tế Phần Cứng & Môi Trường Của Founder

Kiểm tra trực tiếp trên máy ngày 16/11/2026:

| Hạng mục | Hiện trạng | Hệ quả |
| :--- | :--- | :--- |
| GPU | NVIDIA RTX 2080 Super Max-Q, **8 GB VRAM** (đang dùng sẵn ~1,3 GB cho Windows) | Chạy được LLM cỡ 4B–8B lượng tử hóa 4-bit. Không chạy đồng thời LLM và embedding ở cấu hình lớn; để Ollama nạp/xả lần lượt. |
| RAM | 16 GB | Không mở cùng lúc Docker Desktop + máy ảo Android + Ollama. **Dùng điện thoại thật** để thử app thay cho máy ảo. |
| Loại máy | Laptop | Không trực 24/7. Phải có đường dự phòng cloud cho kiểm duyệt và cam kết thời gian duyệt tính bằng giờ, không phải giây. |
| Đã có | Node 24, Git, Ollama (đã có `qwen2.5-coder:7b`) | Dùng ngay cho worker. |
| Chưa có | Docker, pnpm, PostgreSQL | Cài ở Sprint 0. |
| Vị trí thư mục | `C:\Users\…\OneDrive\Máy tính\no_name` | **Phải chuyển mã nguồn ra khỏi OneDrive** (xem dưới). |

### Việc phải làm trước khi viết dòng code đầu tiên

1. **Tạo repo ở đường dẫn không dấu, không khoảng trắng, ngoài OneDrive**, ví dụ `C:\dev\nghe-ke`, rồi chép thư mục `docs/` sang. Lý do: Gradle của Android báo lỗi với đường dẫn có ký tự ngoài ASCII; OneDrive đồng bộ hàng trăm nghìn tệp trong `node_modules` làm khóa tệp và chậm máy. Sao lưu mã nguồn bằng Git + GitHub riêng tư, không dựa vào OneDrive.
2. Cài `pnpm` (`npm i -g pnpm`) và Docker Desktop. Giới hạn bộ nhớ WSL ở 3 GB trong `%UserProfile%\.wslconfig`.
3. `ollama pull bge-m3` và các model ứng viên ở tài liệu `11` mục 9.
4. Tạo tài khoản Expo (EAS), mua tên miền, thuê VPS staging.

---

## 4. Cấu Trúc Monorepo

```text
nghe-ke/
├── AGENTS.md                 # Ngữ cảnh cho AI Agent, trỏ về docs/
├── docs/                     # Bộ tài liệu này
├── apps/
│   ├── mobile/               # Expo + Expo Router
│   ├── api/                  # NestJS
│   │   └── src/modules/      # auth, users, stories, geo, unlock, wallet,
│   │                         # quests, social, moderation, admin, analytics
│   └── web/                  # Next.js: /truyen/[slug], /phap-ly/*, /admin/*
├── workers/
│   └── moderator/            # Tiến trình Node kéo việc kiểm duyệt
├── packages/
│   ├── shared/               # zod schema, hằng số nghiệp vụ, kiểu dùng chung
│   └── db/                   # migrations/*.sql, kiểu Kysely sinh tự động
├── tools/
│   └── seed-import/          # Nạp truyện mồi từ CSV
├── docker-compose.dev.yml
└── pnpm-workspace.yaml
```

**Hằng số nghiệp vụ** (giá mở khóa, trần Đốm Lửa, bán kính, ngưỡng vận tốc, giới hạn ngày) đặt ở **một tệp duy nhất** `packages/shared/src/business-rules.ts`, mỗi hằng số ghi chú mục PRD tương ứng. Không rải số trong code.

---

## 5. Quy Ước Code

- **Tên trong code bằng tiếng Anh**; chuỗi hiển thị cho người dùng bằng tiếng Việt, gom ở `apps/mobile/src/i18n/vi.ts`.
- **Tên bảng, cột** theo đúng `06a-schema-postgresql.sql`. Không đặt lại tên trong code.
- **Mã ô lưới H3** (`h3_res7`, `h3_res9`) do API tính bằng thư viện `h3-js` lúc lưu truyện, từ tâm hiển thị (không phải điểm gốc).
- **API** trả lỗi theo một khuôn: `{ "error": { "code": "INSUFFICIENT_BALANCE", "message": "…" } }`. Danh sách mã lỗi ở tài liệu `06` mục 6.
- **Không bao giờ** `SELECT *` trên `stories` kèm bảng `story_bodies` hay `story_locations_private`. Hai bảng này chỉ được đọc trong đúng hai nơi: service mở khóa và service kiểm duyệt.
- **Mọi thao tác ghi có thể bị bấm lặp** (mở khóa, nhận thưởng, bỏ túi) nhận `Idempotency-Key` từ client.
- **Ảnh người dùng tải lên** luôn đi qua API để mã hóa lại và bỏ toàn bộ siêu dữ liệu (EXIF, tọa độ GPS) trước khi ghi lên R2; không cấp URL ký sẵn cho client tự tải thẳng lên.
- **Không dùng một tham số SQL với hai kiểu** (ví dụ `$1` vừa là `uuid` vừa ép `$1::text`): PostgreSQL báo lỗi suy kiểu. Khóa chống trùng và chuỗi ghép dựng sẵn ở TypeScript.
- **Commit** theo Conventional Commits (`feat:`, `fix:`, `docs:`…), mỗi commit một việc.
- **Nhánh**: `main` luôn chạy được; làm việc trên nhánh ngắn `sprint-N/ten-viec`.

---

## 6. Chiến Lược Kiểm Thử

Một người không thể kiểm thử tay mọi thứ sau mỗi thay đổi, nên những phần sai là mất tiền hoặc lộ dữ liệu **bắt buộc có test tự động** trước khi coi là xong:

| Phần | Loại test | Tình huống tối thiểu |
| :--- | :--- | :--- |
| `wallet_apply` và mở khóa | Tích hợp với PostgreSQL thật | Lặp cùng khóa chống trùng; 20 yêu cầu đồng thời khi chỉ đủ 1 lần; số dư không âm; trần 300 Đốm Lửa |
| Cắt đoạn đọc thử | Đơn vị | Truyện 250, 400, 1.500, 2.500 từ; cắt đúng cuối câu; không lộ quá 300 từ |
| Vùng mờ | Đơn vị + thuộc tính | Tâm hiển thị lệch 80–200 m; điểm gốc luôn nằm trong vòng tròn; phản hồi API không chứa tọa độ gốc |
| Kiểm tra bán kính và vận tốc | Tích hợp | Trong/ngoài bán kính ± sai số; nhảy liên tỉnh trong 5 phút bị từ chối; cách nhau 3 giờ bay được chấp nhận |
| Quyền đọc nội dung | Tích hợp API | `GET /stories/:id/full` trả 403 khi chưa mở khóa; bình luận vùng spoiler bị ẩn |
| Quyết định kiểm duyệt | Đơn vị | Bảng ngưỡng ở tài liệu `11` mục 3; bổ sung 4 nhóm test bắt buộc cho cổng System-1 Jev: (a) gộp logprob biến thể BPE (`"A"`/`"[A"`) + fail-safe `M_O < 0,50 → calibration_uncertain`, (b) hàm Temperature Scaling $T^*$ và ngưỡng $\tau^*$, (c) `evaluateModerationDecision` leo thang 1 chiều `APPROVE → REVIEW` khi có `calibration_uncertain` hoặc `fallback_uncalibrated` (không hạ bậc `REJECT`/`REVISE`), (d) bảo toàn `pureModelVerdict` độc lập (`pass-013` & `21/21` model thuần) và đường dự phòng cloud thiếu `logprobs` gắn `fallback_uncalibrated` |
| Luồng chính trên app | Thử tay theo checklist tài liệu `08` | Cuối mỗi Sprint, trên điện thoại thật |

CI (GitHub Actions) chạy lint, kiểm tra kiểu và toàn bộ test ở mỗi lần đẩy code.

**Chạy test có database mà không cần Docker**: PGlite (PostgreSQL nhúng chạy trong Node) có sẵn extension PostGIS và pgvector, khởi động trong vài giây và không chiếm RAM nền. Schema `06a` đã được kiểm chứng theo cách này (gói `@electric-sql/pglite`, `@electric-sql/pglite-postgis`, `@electric-sql/pglite-pgvector`). Dùng PGlite cho test đơn vị và tích hợp chạy thường xuyên trên máy; riêng test **nhiều kết nối đồng thời** (20 yêu cầu mở khóa cùng lúc) phải chạy trên PostgreSQL thật vì PGlite chỉ có một kết nối.

---

## 7. Biến Môi Trường

```dotenv
# API
DATABASE_URL=postgres://…
JWT_ACCESS_SECRET=…
JWT_REFRESH_SECRET=…
GOOGLE_OAUTH_CLIENT_IDS=…           # iOS, Android, Web
APPLE_BUNDLE_ID=…
OTP_PROVIDER=console                # console | <nhà cung cấp>
OTP_API_KEY=…
PHONE_HASH_PEPPER=…
PHONE_ENCRYPTION_KEY=…
WORKER_SHARED_SECRET=…              # 64 ký tự
R2_ACCOUNT_ID=… R2_ACCESS_KEY_ID=… R2_SECRET_ACCESS_KEY=… R2_BUCKET=…
MODERATION_FALLBACK_AFTER_MINUTES=30
MODERATION_FALLBACK_BASE_URL=…      # endpoint tương thích OpenAI
MODERATION_FALLBACK_API_KEY=…
SENTRY_DSN=…
MODERATION_MODE=SHADOW              # SHADOW | SEMI_AUTO | LOW_RISK_AUTO (tài liệu 11 mục 3.3)
ADMIN_TOTP_SECRET=…
APP_REVIEW_LOGIN_ENABLED=false      # chỉ bật trong thời gian Store thẩm định (15 S6-07)
APP_REVIEW_CODE_HASH=…
OTP_FALLBACK_SMS_ENABLED=true       # tắt khi bị bơm OTP (16 mục 9.2)
ZNS_APP_ID=… ZNS_SECRET_KEY=… ZNS_TEMPLATE_ID=…
WEB_REVALIDATE_SECRET=…             # API gọi web làm mới đệm khi truyện bị gỡ

# Worker (máy Founder)
API_BASE_URL=https://api.…
WORKER_SHARED_SECRET=…
LLM_BASE_URL=http://localhost:11434 # đường /api/chat gốc của Ollama (nhận options.num_ctx, format JSON Schema)
LLM_MODEL=ngheke-moderator          # tạo từ Modelfile với model thắng bake-off (S0-04)
EMBEDDING_MODEL=bge-m3
LLM_NUM_CTX=8192
```

Tệp `.env` không bao giờ đưa vào Git. Giữ một tệp `.env.example` chỉ có tên biến.

---

## 8. Cách Giao Việc Cho AI Agent

Mỗi lần giao việc dùng một khuôn cố định:

```text
Sprint: <số> — Việc: <mã việc trong tài liệu 08>
Đọc trước: docs/04 mục <…>, docs/06 mục <…>, docs/10
Phạm vi: <thư mục được sửa>
Không đụng tới: <thư mục/tệp>
Tiêu chí nghiệm thu: <chép nguyên văn từ PRD>
Xong khi: test liên quan chạy xanh + tự chạy thử được theo các bước <…>
```

**Định nghĩa "Xong"** cho mọi việc:
1. Đạt đủ tiêu chí nghiệm thu trong PRD.
2. Có test theo mục 6 nếu thuộc phần bắt buộc.
3. Lint và kiểm tra kiểu không lỗi.
4. Hằng số nghiệp vụ lấy từ `business-rules.ts`.
5. Nếu thay đổi hành vi so với tài liệu, tài liệu đã được sửa trước.

---

## 9. Bảo Mật Tối Thiểu

- VPS: chỉ mở cổng 80/443; SSH bằng khóa, tắt đăng nhập mật khẩu; tường lửa mặc định chặn.
- PostgreSQL không mở ra Internet; API là cửa duy nhất.
- Endpoint `/internal/moderation-worker/*` yêu cầu `WORKER_SHARED_SECRET`, so sánh hằng thời gian, giới hạn tần suất.
- Trang Admin yêu cầu tài khoản có vai trò `ADMIN` và xác thực hai lớp.
- Refresh token lưu dạng băm; phát hiện dùng lại token cũ thì thu hồi cả chuỗi.
- Sao lưu DB hằng đêm, mã hóa trước khi đẩy lên kho lưu trữ; thử khôi phục mỗi tháng một lần (tài liệu `14`).
