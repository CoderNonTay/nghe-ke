# BÁO CÁO MỐC CHUẨN KỸ THUẬT, MÃ NGUỒN & TOÀN VẸN ML (TECHNICAL BASELINE)

- **Người thực hiện**: `qc-technical` (Technical, Codebase & ML Integrity Verifier — báo cáo trực tiếp `@qc-lead`)
- **Thời điểm đo**: `2026-11-29 22:37–22:42 (+07:00)`
- **Môi trường xác minh**: CPU-only trên Windows (`Node.js v24.19.0`, `pnpm@12.21.0`, PGlite nhúng cho kiểm thử DB/API). **Tuyệt đối không chạm GPU cục bộ (RTX 2080 Super Max-Q) hay Ollama** (đã kiểm tra trước toàn bộ `package.json` và 44 tệp test: mọi lời gọi Ollama trong `workers/moderator/test/*` đều dùng `vi.stubGlobal("fetch", ...)` hoặc mock client).

---

## 1. Xác minh Script An toàn CPU-Only (`package.json`)

| Lệnh gốc (`package.json`) | Hành động thực thi | Đụng GPU / Ollama? |
| :--- | :--- | :---: |
| `pnpm check:restricted` | `node tools/check-restricted-tables.mjs` (quét tĩnh `story_bodies`, `story_locations_private`) | Không |
| `pnpm check:deps` | `node tools/check-dependency-rules.mjs` (quét tĩnh 3 luật ranh giới package) | Không |
| `pnpm lint` | `biome lint . && pnpm typecheck && pnpm check:restricted && pnpm check:deps` | Không |
| `pnpm test` | Build `@nghe-ke/shared`, `@nghe-ke/db` rồi `pnpm -r test` (`vitest run` trên 7/8 workspace; `wallet-concurrency.pg.test.ts` tự bỏ qua khi không có `TEST_DATABASE_URL`) | Không |

---

## 2. Kết quả Kiểm tra Tĩnh & Kiểm thử Tự động (CPU-Only)

### 2.1. Lint, Typecheck & Quy tắc Bảo vệ Mã nguồn

| Hạng mục | Lệnh | Mã thoát | Kết quả thực đo |
| :--- | :--- | :---: | :--- |
| Truy cập bảng nhạy cảm | `pnpm check:restricted` | `0` | **ĐẠT** — quét **242 tệp**, **0** vi phạm truy cập `story_bodies` / `story_locations_private` ngoài danh sách cho phép |
| Ranh giới phụ thuộc package | `pnpm check:deps` | `0` | **ĐẠT** — hợp lệ cả 3 luật phụ thuộc (`docs/15` mục 1.1) |
| Lint + Typecheck tổng hợp | `pnpm lint` | `0` | **ĐẠT** — `biome lint .` kiểm **326 tệp** (**0 lỗi**, 143 cảnh báo, 20 thông tin gồm `biome.json:31` dùng khóa `recommended` đã deprecated); `pnpm typecheck` xanh **7/7 workspace** (`shared`, `db`, `mobile`, `web`, `moderator`, `api`, `seed-import`) |

### 2.2. Kết quả `pnpm test` theo Từng Workspace

| Workspace | Tệp test | Kết quả chạy song song `pnpm test` | Thời lượng | Ghi chú xác minh |
| :--- | :---: | :--- | :---: | :--- |
| `packages/shared` | 4/4 đạt | **115 đạt** / 0 lỗi | 1,50 s | Gồm `business-rules`, `moderation`, `moderation-rules`, `shared` |
| `packages/db` | 4 đạt, 1 bỏ qua | **24 đạt** / 4 bỏ qua (tổng 28) | 43,68 s | `wallet-concurrency.pg.test.ts` (4 test) tự bỏ qua vì chưa có `TEST_DATABASE_URL` (chờ Docker `TD-07`) |
| `workers/moderator` | 7/7 đạt | **115 đạt** / 0 lỗi | 6,18 s | Gồm `golden.test.ts` (84 đạt), `dev-set.test.ts` (3 đạt — khóa chống rò 4-gram) |
| `apps/web` | 3/3 đạt | **23 đạt** / 0 lỗi | 8,24 s | `public-forms` (7), `admin-moderation` (5), `web-seo-legal-admin` (11) |
| `apps/mobile` | 10/10 đạt | **123 đạt** / 0 lỗi | 9,19 s | Đủ 10 suite từ `app-config` tới `social-analytics-privacy` |
| `tools/seed-import` | 1/1 đạt | **2 đạt** / 0 lỗi | 48,74 s | `importer.test.ts` (2 đạt) |
| `apps/api` (chạy song song `pnpm test`) | 13 đạt, **1 lỗi timeout** | **84 đạt** / 6 bỏ qua (tổng 90) | 57,57 s | **FAIL (exit 1)** do `test/stories-moderation.test.ts` hết hạn `beforeAll` (`30_000 ms`) khi 14 suite PGlite khởi động đồng thời |
| `apps/api` (chạy riêng 1 tệp `stories-moderation.test.ts`) | 1/1 đạt | **6 đạt** / 0 lỗi | 11,32 s | Xác nhận 100% logic của cả 6 test `TD-21/S4-03..S4-06` đều **ĐẠT** khi không bị tranh chấp CPU lúc nạp PGlite |
| **TỔNG HỢP** | **43 đạt · 1 bỏ qua (PG)** *(42 đạt + 1 timeout khi chạy song song)* | **492/492 test chạy được ĐẠT** *(486/492 trong 1 lượt `pnpm test` song song + 6/6 chạy riêng; + 4 bỏ qua `pg.test`)* | — | Khớp con số 492 test ở `CHECKLIST-TON-DONG.md` (`TD-38`), nhưng phát hiện 1 lỗi flaky timeout ở baseline (xem Mục 5) |

---

## 3. Xác minh 7 Tệp Uncommitted Được Bảo Vệ của Founder (`VETO-08`)

Đối chiếu trực tiếp bằng `Get-FileHash -Algorithm SHA256` với bảng mốc `rubric-cham-cheo.md` mục 5.1:

| # | Đường dẫn tệp | SHA-256 Baseline (`rubric-cham-cheo.md` 5.1) | SHA-256 Thực đo | Kết luận |
| :-: | :--- | :--- | :--- | :---: |
| 1 | `AGENTS.md` | `BCE8C8AAAF89CDA3879DBD4D568ED168248FC7B694701EBF259751E604D2E8AA` | `BCE8C8AAAF89CDA3879DBD4D568ED168248FC7B694701EBF259751E604D2E8AA` | **KHỚP 100%** |
| 2 | `apps/mobile/src/features/map/style/ngheke-day.json` | `F5ABA3E756B885242063BCB56F3477838F3E4C612849ACCD41E9E2F38FC9F592` | `F5ABA3E756B885242063BCB56F3477838F3E4C612849ACCD41E9E2F38FC9F592` | **KHỚP 100%** |
| 3 | `apps/mobile/src/features/map/style/ngheke-night.json` | `D009DCB9E924381DD68C675F296BADA9EBD0F28800FA04828286119A577FA5B7` | `D009DCB9E924381DD68C675F296BADA9EBD0F28800FA04828286119A577FA5B7` | **KHỚP 100%** |
| 4 | `package.json` | `A4C8A14B0E5A9246B6FA252D59C4B81D18894A1A6C3D06B9DAC8BFA86D16832D` | `A4C8A14B0E5A9246B6FA252D59C4B81D18894A1A6C3D06B9DAC8BFA86D16832D` | **KHỚP 100%** |
| 5 | `packages/db/package.json` | `78CCD9D0886F8B0FB1735C20825E03901E1F82746ADEB8B2358230AC2E7B2A65` | `78CCD9D0886F8B0FB1735C20825E03901E1F82746ADEB8B2358230AC2E7B2A65` | **KHỚP 100%** |
| 6 | `packages/db/src/migrate.ts` | `D75A6F40F35B88BA3FCBC1F5E45CA1FD3CD773F09A1085704F96F0D4A6220F09` | `D75A6F40F35B88BA3FCBC1F5E45CA1FD3CD773F09A1085704F96F0D4A6220F09` | **KHỚP 100%** |
| 7 | `tools/tile-spike/index.html` | `55AFD4CE17BE4CFF0942BB64C8D4129BF670494285BAE6C5EE70E3C31A8EFE6E` | `55AFD4CE17BE4CFF0942BB64C8D4129BF670494285BAE6C5EE70E3C31A8EFE6E` | **KHỚP 100%** |

*Ghi nhận hiện trạng `git status --short` tại mốc khởi tạo*: ngoài 7 tệp được bảo vệ ở trên, cây làm việc có sẵn `M CHECKLIST-TON-DONG.md`, `M workers/moderator/training/train_qlora.py`, và các thư mục/tệp chưa theo dõi của công việc AI/ML trước đó (`workers/tts/`, `workers/moderator/src/{eval-candidate,export-prompt-spec,train-embed-expanded,validate-sft-corpus,verify-sft-corpus}.ts`, `workers/moderator/training/{build_dataset,export_ollama}.py`).

---

## 4. Xác minh Toàn vẹn ML Baseline (`VETO-09`)

### 4.1. Bộ đề chuẩn đóng băng `golden-v2` & Bộ phát triển `dev-set.json`

Tính theo đúng hàm `goldenVersion()` trong `workers/moderator/src/bakeoff.ts:106-114` (sắp xếp `*.jsonl` theo tên tệp, nối `<filename>\0<raw bytes>`, lấy 12 ký tự đầu SHA-256 hex):

| Bộ dữ liệu | Tệp cấu thành & Số lượng mẫu | SHA-256 Đóng băng / Thực đo | Trạng thái |
| :--- | :--- | :--- | :---: |
| **`golden-v2`** | `borderline.jsonl` (**20**) · `pass.jsonl` (**24**) · `violation.jsonl` (**37**) → Tổng **81 mẫu** | Đóng băng: **`c261b64cb665`**<br>Thực đo: **`c261b64cb665`** (`c261b64cb6651111c26fb505cbef80e258ef0c2c183e7ccb864c481b037ce2d7`) | **NGUYÊN VẸN (KHỚP 100%)** |
| **`dev-set.json`** | `workers/moderator/dev/dev-set.json` → Tổng **57 mẫu** (`PASS`: 15 · `BORDERLINE`: 12 · `VIOLATION`: 30) | Thực đo mốc: **`4cb8bb849112`** (`4cb8bb849112b2b8367696310eb7d02c256e93aedb885afec7205c3db09e6019`) | **NGUYÊN VẸN** |

- `workers/moderator/test/golden.test.ts` (**84/84 đạt**) và `workers/moderator/test/dev-set.test.ts` (**3/3 đạt**) xác nhận 0 lặp đoạn, 0 trùng tiêu đề và 0 rò rỉ 4-gram giữa `dev`, `golden-v2` và 8 ví dụ mẫu.

### 4.2. Ảnh chụp Mốc Artifacts ML Hiện có trên `D:\nghe-ke-ml\`

- **Kiểm duyệt (`TD-39`)**:
  - `workers/moderator/golden/RESULTS.md`: mô hình quán quân hiện hành `qwen3.5:4b` đạt **87,7%** trùng nhãn, 100% JSON, 28/28 recall P/L/S/M, 21/21 model thuần, 0 lọt lưới, 0/24 REJECT/REVISE nhầm bài đạt, bài 800 từ `10,1 s`.
  - Hiện có sẵn trên `D:\nghe-ke-ml\runs\moderator\`: `r1_qwen35_4b`, `r2_qwen35_4b`, `bge-m3-expanded.json`, `bge-m3-expanded.weights.json`, `r0_baseline_dev.json`, `r1_eval_dev.json`, `r1_eval_dev_0shot.json`, `r1_eval_golden.json`. Chưa có `workers/moderator/training/TRAINING-LOG.md`.
- **TTS Podcast (`TD-40`)**:
  - `workers/tts/TRAINING-LOG.md` hiện có: quán quân `nam_r2_all_r32` (`WER 10,68%`, `CER 4,16%`, `cos 0,9359`, `RTF 0,258`, 0 clip), á quân `nam_r4_ultra_gold` (`WER 11,06%`, `CER 4,90%`, `cos 0,9406`, `RTF 0,226`, 0 clip).
  - Hiện có sẵn trên `D:\nghe-ke-ml\runs\tts\` (8 thư mục vòng chạy) và `D:\nghe-ke-ml\samples\tts\BEST_SHOWCASE\` (`01_nam_champion_r2`, `02_nam_runnerup_r4`, `03_nu_zeroshot_clean`). Khi `@ai-lead` nộp báo cáo, `qc-technical` sẽ đối chiếu trực tiếp toàn bộ log JSON, trọng số, kiểm tra rò rỉ 4-gram và thông số tệp `.wav` 48 kHz thật trên ổ `D:\`.

---

## 5. Ghi nhận Kỹ thuật Baseline (Chuyển `@qc-lead` lưu ý khi thẩm định `@tech-lead`)

| Mã | File & Dòng | Mức độ | Cổng/Quy tắc | Lý do & Bằng chứng đối chiếu | Hành động khắc phục |
| :--- | :--- | :---: | :---: | :--- | :--- |
| `QC-BASE-01` | `apps/api/test/stories-moderation.test.ts:L103-L125` | `Nên sửa` | `TC-3` / Độ ổn định CI | `beforeAll` đặt hạn chờ `30_000 ms`, thấp nhất trong 13 suite PGlite của `apps/api` (12 suite còn lại đặt `45_000`–`120_000 ms`). Khi chạy `pnpm test` hoặc `pnpm --filter @nghe-ke/api test` (14 tệp song song trên CPU nhiều tải), `beforeAll` mất ~38–48 s nên riêng tệp này timeout (`exit 1`, bỏ qua 6 test), dù chạy đơn lẻ qua sạch **6/6** trong 11,32 s. | Khuyến nghị `@tech-lead` (nếu thuộc phạm vi tối ưu kỹ thuật) nâng timeout `beforeAll` lên `90_000`–`120_000 ms` cho đồng bộ với các suite PGlite còn lại. |
| `QC-BASE-02` | `biome.json:L31-L36` | `Gợi ý` | `TC-3` / Bảo trì | `biome lint .` báo cảnh báo `DEPRECATED` cho khóa `linter.rules.recommended` và 143 warning (`noNonNullAssertion` trong test, 1 import `React` thừa ở `apps/mobile/app/(tabs)/_layout.tsx:L1`). Không gây lỗi (`exit 0`). | Ghi nhận vào nợ kỹ thuật nhẹ, không chặn nghiệm thu. |
