# Biên bản Nghiệm thu QA Phase 1A (`S6-06`)

- **Ngày cập nhật:** 2026-11-24
- **Nhánh:** `kiem-duyet/v2`
- **Phạm vi:** Toàn bộ mã nguồn Phase 1A (`Sprint 0` → `Sprint 6`) gồm 7 workspace (`@nghe-ke/shared`, `@nghe-ke/db`, `@nghe-ke/api`, `@nghe-ke/mobile`, `@nghe-ke/web`, `@nghe-ke/moderator`, `@nghe-ke/seed-import`) và hạ tầng `infra/`.

## 1. Hạng mục kiểm thử tự động đã đạt 100%

| Nhóm kiểm thử | Tệp / Lệnh kiểm chứng | Trạng thái |
| :--- | :--- | :---: |
| Luật nghiệp vụ, cắt đọc thử, vùng mờ, vận tốc, luật cứng Tầng 1 & Tầng 1b, bảng quyết định AI | `packages/shared/test/*.test.ts` (115 tests) | ĐẠT |
| Migration Phase 1A, 34 tỉnh/thành, `wallet_apply`, chống sửa sổ cái, `db:codegen` | `packages/db/test/*.test.ts` (24 PGlite pass; 4 test `*.pg.test.ts` chờ Docker `TD-07`) | ĐẠT |
| Toàn bộ 11 module API hợp nhất (`Auth`, `Account/2-Phase Deletion/Purge`, `Geo`, `StoryRead/BodyReader`, `Unlock/GPS/Pocket/Remote`, `Wallet/Quests/Streak/Progress/Referral/Pioneer`, `OTP/Push`, `Feed/Social/Profile/EXIF-Stripper`, `Comments 2 tầng/Reports/Blocks/Admin TOTP`, `Worker Internal`, `Analytics/OpsAlert/Sentry`) | `apps/api/test/**/*.test.ts` (14 files, 90 tests) | ĐẠT |
| Chuỗi đầu-cuối 12 bước trên `AppModule` hợp nhất + kiểm phân quyền thực tế `SET LOCAL ROLE ngheke_app` | `apps/api/test/e2e/launch-readiness.e2e.test.ts` | ĐẠT |
| Mobile App (Auth single-flight singleton, Map/Circle/PlaceSearch/Filters, Reader 3 nền, 2-step Location, Offline Pocket sync, Quests/Passport 34 tỉnh, Compose 3 bước/telemetry, Feed/Social/Comments 2 tầng/Privacy/DeleteAccount/Analytics/Sentry) | `apps/mobile/test/*.test.ts` (10 files, 121+ tests) | ĐẠT |
| Web Next.js (Landing, Pháp lý, SEO `/truyen/[slug]`, OG 1200×630, `/tinh/...`, `.well-known`, `/api/revalidate`, `/xoa-tai-khoan`, `/gioi-thieu`, `/lien-he-khan`, `/admin/login`, `/admin/queue`, `/admin/reports`, `/admin/metrics`) | `apps/web/test/*.test.ts` + `next build` | ĐẠT |
| Worker kiểm duyệt (`golden-v2` 81 mẫu, `dev` 57 mẫu, `qwen3.5:4b` bake-off, `bge-m3` chunked max-pooling, vòng lặp 2 pha VRAM-safe) | `workers/moderator/test/*.test.ts` (7 files, 115 tests) | ĐẠT |
| Nạp truyện mồi CSV (`seed-import`) | `tools/seed-import/test/importer.test.ts` (2 tests) | ĐẠT |
| Kiểm tra tĩnh & an toàn hạ tầng | `pnpm lint` (Biome + typecheck 7/7 + `check:restricted` + `check:deps`) & `node tools/check-infra-config.mjs` (34/34) | ĐẠT |

## 2. Hạng mục thử tay bắt buộc trên hạ tầng & thiết bị thật (Chờ mốc Founder)

- [ ] **TD-04 / TD-05 (Điện thoại thật + Expo Dev Build):** Kiểm tra 2 style bản đồ *Đêm Phố Cổ* & *Giấy Dó* ở zoom 4–16 vùng Biển Đông, chụp ảnh Hoàng Sa & Trường Sa, thử màn hình chờ sáng/tối (`TD-29`), thử MMKV (`TD-28`), thử đọc ngoại tuyến Túi Ký Ức ở Chế độ máy bay, thử Google/Apple Sign-In thật.
- [ ] **TD-07 (Docker Desktop):** Chạy `pnpm test:pg` (4 test đồng thời PostgreSQL thật: 20 kết nối cùng mở khóa, kiểm `wallet_apply` concurrency) & chạy lại `pnpm db:codegen` đối chiếu PostgreSQL thật (`TD-11`).
- [ ] **TD-20 (VPS Việt Nam):** Dựng `infra/docker-compose.staging.yml`, kiểm tra quét cổng từ ngoài (chỉ mở 80/443), chạy diễn tập `backup.sh` → `restore.sh` vào DB tạm, đo tải 10.000 truyện (< 1,2 giây bản đồ, < 300 ms preview).
- [ ] **TD-06 / TD-18 / TD-19 / TD-26 (Pháp lý & Store):** Gắn tên miền `.vn`, cấu hình OAuth Google/Apple, tài khoản Apple Developer / Google Play, nạp mẫu 30+ truyện mồi và chạy tài khoản thẩm định `app_reviewer` (`tools/seed-reviewer-account.ts`) theo kịch bản *App Review Notes*.
