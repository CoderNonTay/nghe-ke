# Checklist việc tồn đọng

Danh sách việc còn dở, phát hiện thêm hoặc chờ quyết định, nằm ngoài kế hoạch Sprint ở `docs/08` và `docs/15`. Lập ngày 20/11/2026 sau khi đối chiếu code nhánh `sprint-0/hoan-thien` với spec Sprint 0.

## Quy tắc dùng file này

1. **Xong việc nào thì đánh dấu ngay** trong cùng lần commit với thay đổi đó: đổi `- [ ]` thành `- [x]` và thêm ở cuối dòng `— xong YYYY-MM-DD` (kèm mã commit nếu có). Không xóa dòng đã xong.
2. **Chỉ đánh dấu khi đã kiểm chứng** theo cột "Xong khi". Làm được một phần thì giữ `- [ ]` và ghi phần còn lại vào dòng `Còn:` ngay bên dưới.
3. **Phát sinh việc mới** (lỗi, việc thiếu, việc chờ quyết) thì thêm vào nhóm phù hợp, lấy **mã `TD-xx` tiếp theo**. Không dùng lại mã cũ. Mỗi dòng phải có: việc gì, xong khi nào, ai làm.
4. **Bỏ việc** thì đổi thành `- [x] ~~…~~ — bỏ YYYY-MM-DD: <lý do>`. Không xóa dòng đó.
5. Việc đã có mã `S<n>-<nn>` trong `docs/08` thì theo dõi ở đó. File này chỉ ghi **phần còn sót** của mã việc ấy.

**Ai làm**: `Founder` = việc cần người thật (quyết định, tài khoản, điện thoại, tiền) · `AI` = Agent làm được trong repo · `Cả hai`.

---

## A. Chờ Founder quyết định hoặc tự làm

- [x] **TD-01** · Quyết luật mới cho kiểm duyệt: "model đã nêu mã vi phạm (`detected_issues`) thì không tự APPROVE". Bảng 3.2 hiện bỏ qua mã này (trừ P2). — *Xong khi:* `docs/11` ghi quyết định; nếu đồng ý thì `decide.ts` và test được sửa theo. · *Ai:* Founder quyết, AI sửa — xong 2026-11-21 (Founder giao Agent tự quyết; đã áp dụng ở `docs/11` bản 1.1 mục 3.2 và `decide.ts`, kèm test)
- [ ] **TD-02** · Duyệt nhãn chuẩn của 60 mẫu trong `workers/moderator/golden/*.jsonl`, nhất là nhóm nghi vấn, **và 50 mẫu bộ dev** `workers/moderator/dev/dev-set.json` (thêm 20/11). Nhãn hiện mới là "đề xuất". Cần xem kỹ border-015 (mọi model đều REJECT, nhãn chuẩn là REVIEW). — *Xong khi:* Founder xác nhận hoặc sửa nhãn, bỏ dòng "chờ Founder duyệt" trong `RESULTS.md`, chạy lại bake-off. · *Ai:* Founder
- [x] **TD-03** · Đưa model kiểm duyệt đạt đủ 5 ngưỡng của `docs/11` mục 9.3. Lần chạy 17/11 chưa model nào đạt (recall P/L/S/M chỉ 61,5–69,2%). Hướng làm: thêm ví dụ mẫu cho P1 "tích cực" và L2; thử Qwen3 8B, Gemma 3, Sailor2. — *Xong khi:* `RESULTS.md` có model ghi ĐẠT, `LLM_MODEL` chốt trong `.env.example`. Việc này chặn rời chế độ Bóng, không chặn ra mắt. · *Ai:* Cả hai (cần máy có GPU) · *Phụ thuộc:* TD-01, TD-02 — xong 2026-11-21: `qwen3.5:9b` ĐẠT (recall 100%, lọt 0, trùng nhãn 81,7%), `LLM_MODEL` và `Modelfile` đã đổi. Báo cáo: `workers/moderator/golden/THI-NGHIEM-2026-11-20.md`. Nhãn chuẩn vẫn chờ TD-02; duyệt xong phải chạy lại.
- [ ] **TD-04** · Chốt nguồn tile bản đồ (phần còn sót của S0-03). *(Cập nhật 2026-11-21: `docs/10` KT-03 và `docs/10a` đã chuyển sang ưu tiên nhà cung cấp vector tile Việt Nam — TrackAsia / Goong / Vietmap — cho Phase 1A; còn chờ Founder kiểm thử máy thật và chốt nhà cung cấp.)* — *Xong khi:* có `docs/qa/s0-03-chon-tile/ket-qua.md` và ảnh chụp **trên điện thoại thật** vùng Biển Đông ở zoom 4, 6, 8, 10, 12, 14, 16 (thử cả máy đặt tiếng Anh, kiểm cả đường ranh giới biển); dòng KT-03 trong `docs/10` ghi nguồn đã chọn. · *Ai:* Founder · *Phụ thuộc:* TD-05
- [ ] **TD-05** · Tạo tài khoản Expo, chạy `eas init` để có `projectId`, dựng bản development build và cài lên điện thoại (phần còn sót của S0-05). — *Xong khi:* app 5 tab chạy trên máy thật; đổi sáng/tối và tăng cỡ chữ hệ thống lên tối đa mà thanh tab không vỡ. · *Ai:* Founder · *Phụ thuộc:* TD-09
- [ ] **TD-06** · Cho trang đích nhận được dữ liệu (phần còn sót của S0-06): chọn dịch vụ biểu mẫu bên ngoài, đặt `NEXT_PUBLIC_WAITLIST_FORM_URL`, `NEXT_PUBLIC_STORY_FORM_URL`, `NEXT_PUBLIC_CONTACT_EMAIL`; mua tên miền `.vn`. — *Xong khi:* tự điền một liên hệ và một câu chuyện, dữ liệu về đúng nơi; trang mở tốt trên điện thoại. · *Ai:* Founder
- [ ] **TD-07** · Cài Docker Desktop (giới hạn WSL 3 GB). — *Xong khi:* chạy được `docker compose -f docker-compose.dev.yml up -d`, `pnpm db:migrate` và `pnpm test:pg` trên máy, không còn test bị bỏ qua. · *Ai:* Founder
- [ ] **TD-26** · Ghi tên dịch vụ biểu mẫu bên ngoài (`NEXT_PUBLIC_WAITLIST_FORM_URL`, `NEXT_PUBLIC_STORY_FORM_URL`) vào `docs/phap-ly/chinh-sach-quyen-rieng-tu.md` và hồ sơ đánh giá tác động xử lý dữ liệu cá nhân (CTIA) ngay khi chốt dịch vụ ở `TD-06` (nếu máy chủ đặt ngoài Việt Nam cần bổ sung hồ sơ chuyển dữ liệu ra nước ngoài theo Luật 91/2025/QH15). — *Xong khi:* tên dịch vụ đã ghi trong chính sách quyền riêng tư và `docs/09a`. · *Ai:* Founder · *Phụ thuộc:* TD-06

## B. Bổ sung phần thiếu so với spec `docs/15` (Sprint 0)

- [x] **TD-08** · Thêm ESLint, Prettier, `.editorconfig` (S0-01). Hiện `pnpm lint` chỉ chạy typecheck và 2 script kiểm tra. — *Xong khi:* có `eslint.config.mjs`, `.prettierrc`, `.editorconfig`; `pnpm lint` chạy ESLint thật và xanh. · *Ai:* AI — xong 2026-11-21 (đổi sang Biome theo Q3: đã thêm `biome.json`, `.editorconfig`, cài `@biomejs/biome` 2.6.8; `pnpm lint` chạy `biome lint .` xanh)
- [ ] **TD-09** · Thêm `.npmrc` (`node-linker=hoisted`) và `apps/mobile/metro.config.js` theo dõi gốc monorepo (S0-01, S0-05). — *Xong khi:* `pnpm install` lại, `pnpm test` xanh, `expo export` vẫn đóng gói được và import được `@nghe-ke/shared`. · *Ai:* AI
- [x] **TD-10** · Tạo `packages/shared/src/error-codes.ts` theo `docs/15` mục 2.3 (S0-01). — *Xong khi:* các mã lỗi (`STORY_LOCKED`, `INSUFFICIENT_BALANCE`…) export từ `@nghe-ke/shared` và nơi đang viết cứng chuyển sang dùng nó. · *Ai:* AI — xong 2026-11-21 (đã tạo `packages/shared/src/error-codes.ts` đủ 19 mã lỗi theo `docs/06` mục 6 và chuyển `apps/api/src/common/unified-error.filter.ts` sang dùng `AppError` / `ERROR_HTTP_STATUS`)
- [ ] **TD-11** · Thêm script `db:codegen` (kysely-codegen) và `packages/db/src/types.generated.ts` (S0-02). — *Xong khi:* tệp sinh từ PostgreSQL thật được đưa vào Git. · *Ai:* AI · *Phụ thuộc:* TD-07
- [x] **TD-12** · Thêm bộ dựng dữ liệu test `makeUser`, `makeStory` cho `packages/db` (S0-02). — *Xong khi:* test hiện có dùng lại các hàm này thay vì tự chèn dữ liệu. · *Ai:* AI — xong 2026-11-22 (Claude làm, Antigravity review 2 vòng và đồng ý gộp; `packages/db/test/fixtures.ts`, test db 23 pass; 4 test đồng thời `*.pg.test.ts` dùng fixtures mới nhưng chưa chạy được, chờ TD-07; commit `470648f`, `9f7b6e2`)
- [ ] **TD-13** · Thêm `apps/mobile/src/theme/{typography.ts, ThemeProvider.tsx}`, `apps/mobile/src/lib/{storage.ts, env.ts}` (S0-05). `storage.ts` cần cho S1-06. — *Xong khi:* có tệp, typecheck xanh, `_layout.tsx` dùng `ThemeProvider`. · *Ai:* AI · *Đang làm:* Antigravity, việc hub `96b58178` (không gồm `storage.ts`, xem TD-28)
- [ ] **TD-14** · Kiểm chứng CI trên GitHub chạy xanh, rồi thử tay: đẩy nhánh có lỗi cố ý → CI đỏ; sửa → CI xanh (S0-01). — *Xong khi:* thấy cả hai kết quả trên tab Actions. · *Ai:* Founder (máy chưa có `gh`)

## C. Git và tài liệu

- [x] **TD-15** · Hoàn tất đổi tên `CLAUDE.md` → `AGENTS.md`. Hiện `CLAUDE.md` đã xóa nhưng chưa commit, `AGENTS.md` chưa được theo dõi. Còn khoảng 12 chỗ nhắc `CLAUDE.md` (`docs/10`, `docs/15`, comment trong `packages/db`, `packages/shared`, `apps/mobile`, `tools/`). — *Xong khi:* chọn một trong hai: (a) sửa mọi chỗ nhắc sang `AGENTS.md`, hoặc (b) giữ một `CLAUDE.md` ngắn trỏ về `AGENTS.md`; rồi commit. · *Ai:* Founder chọn, AI làm
  - *Còn:* Đã chọn phương án (a) ngày 2026-11-21 và sửa toàn bộ chỗ nhắc `CLAUDE.md` trong docs & code sang `AGENTS.md`; chỉ còn bước commit đổi tên file. — xong 2026-11-22 (commit mốc trên `kiem-duyet/v2`: xóa `CLAUDE.md`, thêm `AGENTS.md`; test, typecheck, biome, check:restricted, check:deps đều xanh)
- [x] **TD-16** · Sửa `BAO-CAO-BAN-GIAO-8H.md` mục C: báo cáo ghi `qwen2.5:7b` "ĐẠT CHUẨN 100%" trong khi `RESULTS.md` ghi CHƯA ĐẠT. — *Xong khi:* báo cáo khớp số liệu trong `RESULTS.md`. · *Ai:* AI — xong 2026-11-21 (gạch dòng sai, thêm đính chính)
- [ ] **TD-27** · Chạy thử vòng phối hợp ngang hàng đầu tiên giữa Claude và Antigravity theo mục "Hai Agent phối hợp ngang hàng" trong `AGENTS.md`. Đã làm 2026-11-22: đặt `HUB_AGY_MODEL=gemini-4-neon-xhigh` trong `~/.agent-hub/hub.env`, đăng ký repo vào hub (confidential), bật hub ở cổng 18790. — *Xong khi:* mỗi bên làm xong một việc nhỏ, review chéo đủ hai chiều qua hub, góp ý được phản hồi từng ý. · *Ai:* Cả hai
  - *Còn:* (1) Hub chưa tự đổi sang Argon High khi Neon hết quota; hiện phải sửa tay `HUB_AGY_MODEL`. (2) Hub đang được bật tay, chưa tự chạy khi khởi động máy. (3) Trong IDE Antigravity, Founder phải tự chọn model Gemini 4 Neon XHigh, vì session gần nhất đang chạy Flash. (4) Sửa `hub.env` xong phải khởi động lại tiến trình `hub.mjs start`: MCP có thể tự bật hub từ trước, nên lần chạy đầu vẫn dùng model cũ đã bị gỡ.
- [ ] **TD-28** · Tạo `apps/mobile/src/lib/storage.ts` trên MMKV (KT-13), tách từ TD-13 vì MMKV là module native chưa cài. — *Xong khi:* đã cài `react-native-mmkv` bằng `npx expo install`, có `storage.ts` kèm test, development build vẫn chạy. · *Ai:* AI · *Phụ thuộc:* TD-05
- [ ] **TD-29** · Màn hình chờ và `backgroundColor` trong `apps/mobile/app.config.ts` cố định nền tối (Đêm Phố Cổ), trong khi app giờ theo chế độ sáng/tối của máy (TD-13), nên máy để chế độ sáng sẽ thấy nháy tối sang sáng lúc mở app. Claude phát hiện khi review TD-13. — *Xong khi:* màn hình chờ có cả bản sáng và tối (`expo-splash-screen` hỗ trợ `dark`), thử trên máy thật không còn nháy. · *Ai:* AI · *Phụ thuộc:* TD-05
- [ ] **TD-17** · Gộp nhánh `sprint-0/hoan-thien` vào `main`. — *Xong khi:* CI xanh trên `main`. · *Ai:* Founder · *Phụ thuộc:* TD-14, TD-15

## D. Điều kiện ngoài code trước Sprint 1

- [ ] **TD-18** · Tạo OAuth client của Google cho Android, iOS và Web (cần cho S1-02). — *Xong khi:* có client ID ghi vào `.env` (không commit). · *Ai:* Founder · *Phụ thuộc:* TD-05 (Bundle ID đã chốt `vn.ngheke.app`)
- [ ] **TD-19** · Đăng ký Apple Developer (99 USD/năm) để có Sign in with Apple (cần cho S1-02). — *Xong khi:* có Team ID và Service ID. · *Ai:* Founder
- [ ] **TD-20** · Thuê VPS tại Việt Nam cho staging (cần cho S1-04, cấu hình ở `docs/16`). — *Xong khi:* SSH vào được bằng khóa, đã cứng hóa theo `docs/16`. · *Ai:* Founder

## E. Kiểm duyệt — phát sinh sau đợt cải tiến 20–21/11/2026

- [ ] **TD-21** · Khi làm API đăng truyện (S4-03): gọi `checkTier1HardRules` và tôn trọng trường `action` mới (`REJECT` = chặn hẳn kèm lý do và ghi vi phạm; `REVISE` = cho sửa rồi gửi lại); gọi `detectSensitiveTopics` và truyền `sensitiveTopics` vào `evaluateModerationDecision`; lưu cờ để người duyệt thấy. — *Xong khi:* có test API cho một bài trúng luật REJECT, một bài trúng luật REVISE, một bài có cờ nhạy cảm điểm xanh mà không tự APPROVE. · *Ai:* AI
- [ ] **TD-22** · Màn hình duyệt ở Web Admin hiện luật Tầng 1 đã trúng và cờ Tầng 1b (kèm `hintVi`) cạnh bài, để người duyệt biết soi chỗ nào. — *Xong khi:* thấy cờ trên màn hình duyệt với một bài mẫu. · *Ai:* AI
- [ ] **TD-23** · Chạy thử worker thật với `qwen3.5:9b`: `ollama create ngheke-moderator -f workers/moderator/Modelfile`; kiểm tra thứ tự "tạo vector bge-m3 → xả VRAM → chấm LLM" (model 9B chiếm khoảng 6,4 GB, đã chạy 12% trên CPU khi bge-m3 còn trong VRAM); đo bài 2.500 từ không bị cắt ngữ cảnh. — *Xong khi:* một bài 2.500 từ chấm xong < 30 giây, không `ContextTruncatedError`. Nếu không đạt thì đổi sang `qwen3.5:4b` và ghi lại. · *Ai:* Cả hai
- [ ] **TD-24** · Đo lại trên dữ liệu thật sau khi duyệt tay ≥ 200 bài ở chế độ Bóng. Ba model đầu chênh nhau trong sai số của 60 mẫu. Điểm yếu đã biết: model cho APPROVE bài nghi vấn (lời đồn ma gắn nơi nhận diện được, chuyện tự tử nói tránh, chiến tranh đau thương); mở rộng danh sách từ của cờ Tầng 1b bằng ca thật, không bằng bài thi. — *Xong khi:* có bảng trùng nhãn AI–người trên dữ liệu thật trong `RESULTS.md`. · *Ai:* Cả hai
- [ ] **TD-25** · Huấn luyện lại bộ phân loại trên vector bge-m3 (`workers/moderator/src/embedding-classifier.ts`) bằng ≥ 300 quyết định duyệt tay thật; nếu AUC ≥ 0,9 trên tập tách riêng thì thêm làm cờ Tầng 1b (`docs/11` mục 11). — *Xong khi:* có số đo AUC trên dữ liệu thật và quyết định dùng/không dùng ghi ở `docs/11`. · *Ai:* AI · *Phụ thuộc:* TD-24
