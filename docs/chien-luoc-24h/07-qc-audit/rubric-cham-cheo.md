# RUBRIC CHẤM CHÉO & CỔNG NGHIỆM THU ĐỘC LẬP — NHIỆM VỤ TỐI ƯU 24H "NGHE KỂ"

- **Phiên bản**: 1.0 (Ban hành bởi `qc-lead` — Nhiệm vụ Tối ưu 24h Nghe Kể)
- **Phạm vi áp dụng**: Mọi nhóm con tranh biện nội bộ và mọi báo cáo/tài liệu bàn giao của 6 khối:
  1. `01-pmo` (`@pmo-lead`: `pmo-cost-hawk` ↔ `pmo-value-guard`)
  2. `02-product-ba-bo` (`@product-lead`: `po-vision` ↔ `bo-monetize` ↔ `ba-flows`)
  3. `03-tech-dev` (`@tech-lead`: `dev-arch` ↔ `dev-client` ↔ `dev-critic`)
  4. `04-data-da-ds` (`@data-lead`: `da-analytics` ↔ `ds-ranking`)
  5. `05-marketing-release` (`@mkt-lead`: `mkt-growth` ↔ `mkt-content` ↔ `mkt-critic`)
  6. `06-ai-engineering` (`@ai-lead`: `ai-tts-team` ↔ `ai-mod-team` ↔ `ai-critic`)
- **Nguyên tắc đối chiếu tài liệu gốc**: Khi có mâu thuẫn, thứ tự ưu tiên tuyệt đối tuân theo `docs/00-quy-trinh-phat-trien-app-chuyen-nghiep.md` mục 2 (`02` > `04` mục 7 > `10` > `06a` > `11` > `09` > `09a` > `10a` > `15` > `16`) và 12 quy tắc bắt buộc trong `AGENTS.md`.

---

## 1. Thang Điểm Chấm Chéo 100 Điểm (Bắt Buộc Dùng Thống Nhất)

Mọi nhóm con khi phản biện chéo và khi `qc-lead` thẩm định độc lập đều chấm trên cùng **6 tiêu chí = 100 điểm**:

| # | Tiêu chí | Điểm tối đa | Định nghĩa & Bảng quy đổi mức điểm |
| :-: | :--- | :-: | :--- |
| **1** | **Giá trị Kinh doanh (Business Value)** | **20** | **17–20**: Tạo đòn bẩy rõ cho North Star (tăng trưởng người đọc/mở khóa thực địa, giữ chân D7/D30, sẵn sàng kinh tế sáng tạo Phase 1B/1.5), giải quyết đúng nút thắt của Nghe Kể (1 Founder + AI Agents).<br>**13–16**: Giá trị rõ nhưng còn chung chung hoặc thiếu định lượng tác động.<br>**0–12**: Đề xuất phình phạm vi (*scope creep*), xa rời định vị Geo-Social Storytelling, hoặc làm loãng trải nghiệm cốt lõi. |
| **2** | **Hiệu quả Chi phí (Cost Efficiency / ROI per VND)** | **20** | **17–20**: Tối ưu chi phí trên từng đồng VND (không nhất thiết 0đ bằng mọi giá nếu hy sinh độ tin cậy/pháp lý), có bảng TCO/đơn vị rõ ràng theo mốc MAU (0 → 1k → 5k → 20k+), tránh phí ẩn/egress/vendor lock-in.<br>**13–16**: Chi phí hợp lý nhưng thiếu phân tích ngưỡng mở rộng hoặc so sánh phương án thay thế.<br>**0–12**: Quá đắt so với quy mô solo Founder (over-engineering hạ tầng/dịch vụ) hoặc "cắt rẻ quá đà" gây sập/lộ dữ liệu/vi phạm pháp lý. |
| **3** | **Độ chặt chẽ Kỹ thuật & Học thuật (Technical Rigor)** | **20** | **17–20**: Khớp 100% thực tế codebase hiện có (NestJS/Kysely/PostgreSQL+PostGIS+pgvector, Expo SDK 58, Next.js App Router, MapLibre, RTX 2080 Super Max-Q 8 GB Turing SM 7.5 `fp16` only, 16 GB RAM), phân tích biên lỗi/concurrency/edge-case sắc bén, công thức/benchmark tái lập được.<br>**13–16**: Đúng hướng nhưng còn điểm mù biên lỗi hoặc giả định phần cứng/hệ thống chưa kiểm chứng.<br>**0–12**: Sai lệch kiến trúc thực tế trong repo, dùng tính năng không tương thích phần cứng (VD: đòi `bf16` trên Turing SM 7.5 hoặc chạy song song 2 GPU job), hoặc suy diễn cảm tính. |
| **4** | **Dẫn chứng Thực tế 2026 (2026 Evidence Citations)** | **15** | **13–15**: Bảng giá, chuẩn công nghệ, mô hình AI, benchmark thị trường và quy định pháp lý đều dẫn nguồn kiểm chứng sống năm 2025–2026 (URL/tên nguồn + ngày tra cứu hoặc file/log thực đo trong repo/`D:\nghe-ke-ml\`), phân tách rõ giữa *số liệu kiểm chứng* và *ước tính*.<br>**9–12**: Có dẫn chứng nhưng thiếu ngày/nguồn cụ thể ở vài hạng mục quan trọng.<br>**0–8**: Bịa số liệu/giá cũ từ trí nhớ, trích dẫn mơ hồ kiểu "theo kinh nghiệm ngành", hoặc ghi số liệu mâu thuẫn với log thực đo. |
| **5** | **Tuân thủ 12 Quy tắc `AGENTS.md` & Pháp lý** | **15** | **14–15**: Tuân thủ tuyệt đối 12 quy tắc `AGENTS.md`, Luật 91/2025/QH15 + NĐ 356/2025, NĐ 147/2024, Luật Thuế TNCN 109/2025, NQ 198/2025 (0đ môn bài), 34 tỉnh/thành, Hoàng Sa & Trường Sa, Phase 1A 0đ tiền thật.<br>**10–13**: Không vi phạm VETO nhưng còn thiếu cảnh báo tuân thủ ở một vài luồng phụ.<br>**0 (AUTO-FAIL)**: Dính **bất kỳ Cổng Loại Trực Tiếp (VETO-01..VETO-10)** nào bên dưới. |
| **6** | **Tính Khả thi & Triển khai Ngay (Actionability)** | **10** | **9–10**: Có lộ trình bước cụ thể, người/luồng chịu trách nhiệm, tiêu chí "Xong khi" kiểm chứng được, kịch bản/checklist/cấu hình sẵn sàng áp dụng ngay mà không cần đoán.<br>**6–8**: Rõ ý tưởng nhưng thiếu thứ tự ưu tiên, phụ thuộc hoặc tiêu chí nghiệm thu.<br>**0–5**: Lý thuyết suông, không gắn được vào sprint/backlog `CHECKLIST-TON-DONG.md` hay vận hành thực tế của Founder. |
| | **TỔNG ĐIỂM** | **100** | **Ngưỡng Đạt Nghiệm Thu QC**: **≥ 85/100**, không tiêu chí nào dưới **65%** điểm tối đa, và **0 lỗi Phải sửa (Must Fix)** / **0 VETO**. |

---

## 2. Mười Cổng Loại Trực Tiếp (Hard Veto Gates — 0 Khoan Nhượng)

Bất kỳ tài liệu, đề xuất thiết kế, hoặc thay đổi mã nguồn nào vi phạm **một trong 10 cổng sau** sẽ lập tức bị chấm **0/15 ở Tiêu chí 5**, xếp mức **Phải sửa (Must Fix)** và **CHẶN NGHIỆM THU**:

| Mã VETO | Quy tắc gốc | Điều kiện kích hoạt FAIL ngay lập tức |
| :--- | :--- | :--- |
| **VETO-01** | `AGENTS.md` #1 | Đề xuất thay đổi luật nghiệp vụ, hằng số, hành vi hoặc endpoint so với `docs/04`, `docs/06`, `docs/10`, `docs/11` mà **không** ghi rõ danh sách tài liệu gốc phải cập nhật trước khi sửa code. |
| **VETO-02** | `AGENTS.md` #2 | Cho phép lộ tọa độ gốc (`story_locations_private`), toàn văn truyện chưa mở khóa (`story_bodies`), hoặc số điện thoại/PII ra API công khai, log, telemetry, đường dự phòng cloud, hoặc ngoài 2 service được phép (mở khóa & kiểm duyệt). |
| **VETO-03** | `AGENTS.md` #3, #4 | Đề xuất `UPDATE wallets` trực tiếp (bỏ qua `wallet_apply` kèm `Idempotency-Key`), hoặc dùng hằng số nghiệp vụ sai lệch `packages/shared/src/business-rules.ts` & `docs/04` mục 7 (VD: trần 300 Đốm Lửa, 20 Đốm Lửa/mở khóa, đọc thử 20% [80–300 từ, ≤50%], 250–2.500 từ, 3 bài/ngày, 30 bỏ túi/ngày, +30m GPS, ≥16 tuổi). |
| **VETO-04** | `AGENTS.md` #5 & Luật 91/2025/QH15, NĐ 147/2024 | Lưu lịch sử vị trí di chuyển người dùng (chỉ được giữ đúng 1 dòng `user_last_checkins`, tự xóa sau 30 ngày); lộ Hộ chiếu Vùng Đất công khai; thiếu nghĩa vụ DPIA/CTIA 60 ngày (Cục A05), cảnh báo sự cố vị trí 72 giờ kép (A05 + người dùng), hoặc bỏ qua Xóa tài khoản Hai pha (24 tháng đóng băng tuân thủ theo Điều 27 NĐ 147). |
| **VETO-05** | `AGENTS.md` #6 & NĐ 147/2024 | Cài SDK thanh toán (RevenueCat/IAP), SDK quảng cáo (AdMob), hoặc hiển thị UI/nút khóa/lời hứa Xu Vàng, VIP, Ngọc Kể, quảng cáo thưởng trong **Phase 1A** (khi chỉ mới có Giấy xác nhận thông báo MXH Mẫu 21). |
| **VETO-06** | `AGENTS.md` #7, #8 | Dùng **"63 tỉnh/thành"** hoặc cấp **"quận/huyện"** trong dữ liệu, kế hoạch, UI, prompt hay chiến dịch (bắt buộc **34 tỉnh/thành, 2 cấp: tỉnh/thành → phường/xã/đặc khu**); hoặc bản đồ/chiến lược tile không bảo đảm hiển thị **quần đảo Hoàng Sa** & **quần đảo Trường Sa** ở zoom 4–16 kèm lớp nhãn chủ quyền riêng (`sovereignty-labels`). |
| **VETO-07** | `AGENTS.md` #9, #10, #11 | Cho client tải ảnh trực tiếp lên R2 (presigned URL upload) thay vì qua API re-encode xóa sạch EXIF/GPS; đặt endpoint mới trái `docs/06` mục 5 mà không ghi cập nhật `docs/06`; hoặc có thay đổi code liên quan tiền/mở khóa/vùng mờ/đọc thử/quyền đọc nhưng thiếu test tự động (`docs/10` mục 6) hay lỗi `pnpm lint`/`pnpm test`. |
| **VETO-08** | Bảo vệ tệp Founder, Tài chính & Khóa GPU | Chạm/sửa bất kỳ tệp nào trong **7 tệp uncommitted được bảo vệ của Founder** (bảng mục 5); tự ý thực hiện giao dịch tài chính/mua gói/checkout/tạo chi phí trả tiền; hoặc chạy tác vụ GPU/Ollama ngoài quyền sở hữu duy nhất của `@ai-lead`. |
| **VETO-09** | Toàn vẹn AI/ML (`docs/11`, `TD-02`, `TD-39`, `TD-40`) | Sửa đổi hoặc đưa `golden-v2` (81 mẫu, SHA-256 `c261b64cb665`) / `dev-set.json` (57 mẫu) vào tập huấn luyện; rò rỉ 4-gram từ `golden-v2` vào dữ liệu huấn luyện; đề xuất tắt Chế độ Bóng trước khi đủ ≥ 200 bài duyệt tay thật (`TD-24`); chọn model/dataset giấy phép phi thương mại (NC/CC-BY-NC/research-only) cho production; hoặc kết luận vượt baseline `87,7%` khi không đạt đủ cả 6 ngưỡng `docs/11` mục 9.3 (JSON 100%, recall P/L/S/M ≥ 95%, lọt lưới = 0, trùng nhãn ≥ 80%, REJECT nhầm bài đạt ≤ 5%, bài 800 từ ≤ 30s). |
| **VETO-10** | Pháp lý Doanh nghiệp/Thuế & Nội dung L4 | Tư vấn dùng Hộ kinh doanh xin phép MXH (bắt buộc **Công ty TNHH MTV** mã ngành `6312`/`6311`); tính lệ phí môn bài (đã **bãi bỏ 0đ từ 01/01/2026** theo NQ 198/2025/QH15 & NĐ 362/2025); sai ngưỡng khấu trừ thuế TNCN 10% (đã nâng lên **≥ 5.000.000 đ/lần** từ 01/7/2026 theo Luật 109/2025/QH15); hoặc nội dung/marketing mang tính cổ súy mê tín trục lợi (**L4**: xem bói, cúng giải hạn, chữa bệnh, hù dọa). |

---

## 3. Phân Loại Phản Biện & Quy Trình Xử Lý (Tối Đa 2 Vòng Theo `AGENTS.md`)

Mọi kết quả thẩm định của nhóm con và của đội QC đều phân loại thành đúng **3 mức**:

1. **Phải sửa (Must Fix)**: Vi phạm bất kỳ cổng `VETO-01..VETO-10`, sai số liệu/mâu thuẫn giữa các khối (VD: ngân sách PMO ≠ chi phí hạ tầng Tech ≠ ngân sách MKT), dẫn chứng 2026 thiếu nguồn kiểm chứng hoặc mâu thuẫn codebase/log thực tế, thiếu bảng chấm chéo nội bộ, tổng điểm < 85/100, hoặc có tiêu chí < 65% điểm tối đa. **Bắt buộc sửa và gửi QC thẩm định lại.**
2. **Nên sửa (Should Fix)**: Giả định lạc quan thiếu phương án dự phòng, thiếu chi tiết vận hành/kịch bản lỗi biên, chưa liên kết chéo với khối liên quan, hoặc trình bày dài dòng thiếu tóm tắt quyết định.
3. **Gợi ý (Suggestion)**: Ý tưởng cải tiến bổ sung, tối ưu thêm nhưng không chặn nghiệm thu.

### Khuôn Báo Cáo Phản Biện Bắt Buộc
Mỗi phát hiện phải có đủ 6 cột:

| Mã | File & Dòng | Mức độ | Cổng/Quy tắc | Lý do & Bằng chứng đối chiếu | Hành động khắc phục |
| :--- | :--- | :---: | :---: | :--- | :--- |
| `QC-<TEAM>-01` | `path/file.md:L12-L25` | `Phải sửa` / `Nên sửa` / `Gợi ý` | `VETO-xx` / `TC-x` | Trích dẫn chính xác điểm sai & nguồn đối chứng | Chỉ rõ cần sửa gì để đạt chuẩn |

### Luật Phản Hồi & Chốt Bất Đồng
- Tác giả (`@<team>-lead`) trả lời **từng mã `QC-<TEAM>-xx`**: *Đã sửa (ghi file:dòng)* hoặc *Không sửa (kèm bằng chứng/lý do)*.
- Khi sửa xong các mục **Phải sửa**, tác giả gọi `@qc-lead` thẩm định **Vòng 2**.
- Hết **2 vòng** nếu còn bất đồng, chốt theo thứ tự `AGENTS.md` mục 6: **(a)** Tài liệu gốc theo bảng ưu tiên ở `docs/00`; **(b)** Phương án an toàn hơn, dễ hoàn tác hơn, ít code/chi phí rủi ro hơn; **(c)** Ghi rõ quan điểm bảo lưu vào biên bản nghiệm thu cuối cùng.

---

## 4. Mẫu Bảng Chấm Chéo Bắt Buộc Trong `bang-cham-cheo-*.md` Của Mỗi Khối

Mỗi khối phải nộp kèm tệp `bang-cham-cheo-<team>.md` có tối thiểu 3 bảng:
1. **Ma trận điểm chấm chéo (Vòng 1 → Vòng 2)** giữa các nhóm con theo đúng 6 tiêu chí (20 / 20 / 20 / 15 / 15 / 10 = 100).
2. **Nhật ký phản biện (Phải sửa / Nên sửa / Gợi ý)** và cách tổng hợp/xử lý từng ý.
3. **Bảng các phương án bị bác & lý do** (ghi minh bạch để Founder và QC kiểm tra).

```markdown
| Đề xuất / Nhóm tác giả | Người chấm | Business (20) | Cost (20) | Tech Rigor (20) | Evidence 2026 (15) | Compliance (15) | Actionability (10) | Tổng (100) | VETO | Kết luận |
| :--- | :--- | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: |
| ... | ... | /20 | /20 | /20 | /15 | /15 | /10 | /100 | 0 | ĐẠT / SỬA |
```

---

## 5. Mốc Chuẩn Kiểm Chứng Tự Động (QC Baseline — Khóa Trước Khi Bắt Đầu)

`qc-technical` và `qc-compliance` sẽ đối chiếu định kỳ và trước khi ký biên bản nghiệm thu cuối cùng các mốc bất biến sau (đo tại thời điểm khởi tạo nhiệm vụ):

### 5.1. 7 tệp uncommitted được bảo vệ của Founder (KHÔNG ĐƯỢC THAY ĐỔI)

| Tệp | SHA-256 Baseline |
| :--- | :--- |
| `AGENTS.md` | `BCE8C8AAAF89CDA3879DBD4D568ED168248FC7B694701EBF259751E604D2E8AA` |
| `apps/mobile/src/features/map/style/ngheke-day.json` | `F5ABA3E756B885242063BCB56F3477838F3E4C612849ACCD41E9E2F38FC9F592` |
| `apps/mobile/src/features/map/style/ngheke-night.json` | `D009DCB9E924381DD68C675F296BADA9EBD0F28800FA04828286119A577FA5B7` |
| `package.json` | `A4C8A14B0E5A9246B6FA252D59C4B81D18894A1A6C3D06B9DAC8BFA86D16832D` |
| `packages/db/package.json` | `78CCD9D0886F8B0FB1735C20825E03901E1F82746ADEB8B2358230AC2E7B2A65` |
| `packages/db/src/migrate.ts` | `D75A6F40F35B88BA3FCBC1F5E45CA1FD3CD773F09A1085704F96F0D4A6220F09` |
| `tools/tile-spike/index.html` | `55AFD4CE17BE4CFF0942BB64C8D4129BF670494285BAE6C5EE70E3C31A8EFE6E` |

### 5.2. Mốc đóng băng ML/Codebase
- **Bộ đề chuẩn `golden-v2`** (`workers/moderator/golden/{pass,borderline,violation}.jsonl`, 81 mẫu): checksum đóng băng **`c261b64cb665`** — bất khả xâm phạm.
- **Lệnh xác minh kỹ thuật bắt buộc (`qc-technical`)**: `pnpm lint`, `pnpm test`, `pnpm check:restricted`, `pnpm check:deps` (chỉ chạy trên CPU/PGlite, **không** đụng GPU/Ollama khi `@ai-lead` giữ khóa GPU).
- **Đối khớp liên khối (Cross-Team Consistency Check)**:
  - Chi phí hạ tầng trong `01-pmo` ↔ kiến trúc hạ tầng trong `03-tech-dev` ↔ hệ thống analytics trong `04-data-da-ds` ↔ ngân sách ra mắt trong `05-marketing-release` phải khớp cùng một bảng TCO.
  - Tính năng Phase 1A vs 1B vs 1.5 trong `02-product-ba-bo` ↔ `03-tech-dev` ↔ `05-marketing-release` ↔ `06-ai-engineering` phải thống nhất tuyệt đối theo `docs/04` mục 0 & `AGENTS.md` #6.
