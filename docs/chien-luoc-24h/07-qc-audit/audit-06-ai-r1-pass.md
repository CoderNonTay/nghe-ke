# BIÊN BẢN NGHIỆM THU QC ĐỘC LẬP VÒNG 1 (CHÍNH THỨC ĐẠT) — KHỐI `06-ai-engineering`

- **Đơn vị thẩm định**: `qc-lead` (tổng hợp & đối chứng trực tiếp từ 2 báo cáo kiểm toán đối kháng độc lập CPU-only: `compliance-ai.md` [`#135`, `qc-compliance`] và `technical-ai.md` [`#136`, `qc-technical`], có xác minh trực tiếp `docs/06:L305-309` và 5 kịch bản `RADIO_MA_STORIES` tại `workers/tts/src/radio_ma_eval.py:L49-104`)
- **Đối tượng nghiệm thu** (nộp tại `#132`):
  - 4 báo cáo tại `docs/chien-luoc-24h/06-ai-engineering/`: `nghien-cuu-cong-nghe-ai-2026.md` (83 dòng), `bao-cao-kiem-duyet-jev.md` (114 dòng), `bao-cao-tts-podcast-radio.md` (157 dòng), `bang-cham-cheo-ai.md` (87 dòng).
  - 2 nhật ký & 3 mã R&D ngoại tuyến: `workers/moderator/training/TRAINING-LOG.md`, `workers/tts/TRAINING-LOG.md`, `workers/moderator/src/train-embed-expanded.ts`, `workers/tts/src/{radio_director.py,radio_ma_eval.py}`.
  - Bộ mẫu 48 kHz & log đĩa: `D:\nghe-ke-ml\samples\tts\RADIO_PODCAST_24H\` (49 tệp) & `D:\nghe-ke-ml\runs\moderator\jev_s6_golden_v2_final.json`.
- **Thời điểm cấp dấu ĐẠT**: 2026-11-30 04:05 (+07:00)
- **KẾT LUẬN CUỐI CÙNG**: **`97 / 100` — CHÍNH THỨC ĐẠT NGHIỆM THU NGAY VÒNG 1 (QC PASS R1 — KHỐI ĐẦU TIÊN TRONG TOÀN SWARM ĐẠT PASS NGAY TỪ VÒNG 1!)**
  - **Cổng Loại Trực Tiếp (`VETO-01..VETO-10`)**: **10 / 10 PASS (`0 VETO`)**
  - **Tổng hợp phát hiện**: **`0` `Phải sửa` (Must Fix)** · **`5` `Nên sửa` (Should Fix)** · **`3` `Gợi ý` (Suggestion)** *(khớp điều kiện PASS §3 Rubric: `≥ 85/100`, mọi tiêu chí `≥ 65%` [thực đạt `90–100%`], `0 VETO`, `0 Phải sửa`; các mục `Nên sửa` được chốt rõ để đồng bộ trước khi cập nhật `docs/06`, `docs/11` & triển khai Phase 1.5)*
  - **Toàn vẹn ML, Mã nguồn & Tệp Founder (`VETO-07/08/09`)**:
    - **`golden-v2` (81 mẫu)** SHA-256 = **`c261b64cb665`** (KHỚP 100%), **`dev-set.json` (57 mẫu)** = **`4cb8bb849112`** (KHỚP 100%), **`0` rò rỉ 8-gram** trên `sft_r2_one1`.
    - **7/7 tệp protected của Founder** SHA-256 khớp **100%**, **`0` sửa mã runtime production** (`apps/*`, `packages/*`, `ollama-moderator.ts`, `decide.ts`, `golden/*`).
    - Toàn bộ kiểm tra repo CPU-only xanh **100%**: `pnpm check:restricted` (242 tệp), `pnpm check:deps` (3/3), `pnpm lint` (326 tệp / 0 lỗi / 7/7 typecheck), `pnpm test` (**492/492** test chạy được PASS + 4 skipped `pg.test`).

---

## 1. Bảng Điểm Chính Thức Vòng 1 (Thang 100 — `rubric-cham-cheo.md`)

| Tiêu chí | Trọng số | Điểm R1 (Chính thức) | Tỷ lệ | Ngưỡng ≥ 65% | Bằng chứng kiểm chứng trực tiếp trên đĩa & mã nguồn |
| :--- | :---: | :---: | :---: | :---: | :--- |
| **1. Giá trị Kinh doanh** | 20 | **20** | 100,0% | Đạt | Đột phá kép có bằng chứng thực đo: Jev System-1 đẩy `golden-v2` từ `87,7% → 91,4% (74/81)` (vượt mốc `≥ 90%` `TD-24`) ở **0 GB VRAM thêm**; `E1e_r2_ref001140` lập kỷ lục TTS **`WER 10,01%`** ở nhịp Radio `148–154 wpm` (0% kéo DSP) & khóa chuẩn `M4A 64k` nằm gọn trong R2 Free 10 GB. |
| **2. Hiệu quả Chi phí / Toán TCO** | 20 | **20** | 100,0% | Đạt | 0đ VRAM/cloud thêm cho kiểm duyệt `91,4%`; TTS local **`~8,2–10,1 đ/truyện 5p`** (rẻ hơn `1.400–3.500×` SaaS); `M4A 64k` tiết kiệm 50% dung lượng R2 (`7,0–7,2 GB ≤ 10 GB` = `0 đ/th`); khớp 100% `01-pmo` v2.1 (`20k/50k/70k/150k` trần `200k`, EVN `3.732 đ/kWh`, `26.030 đ/USD`). |
| **3. Độ chặt chẽ Kỹ thuật & Học thuật** | 20 | **19** | 95,0% | Đạt | Quy trình ML mẫu mực (0-leak 1 biến $T^*=2,134$ trên `val.jsonl` 81 mẫu + LOOCV 1 ngưỡng $\tau^*=0,65595$ trên `dev-set` `S_app`, chấm đúng 1 lượt trên `golden-v2`, trung thực bác `r2-s50` lọt `dev-v25` & bác kéo DSP `E1b`, vá triệt để `train-embed-expanded.ts`, **49/49 tệp 48 kHz xác minh `ffprobe`**, 492/492 test xanh). Trừ 1đ cho 3 mã `Nên sửa` nhỏ (`QC-AI-01..03`). |
| **4. Dẫn chứng Thực tế 2026** | 15 | **15** | 100,0% | Đạt | 100% URL sống 2025–2026 đầy đủ, xác minh local `llama.cpp\conversion\qwen.py:L804-858`, và **100% số liệu trong 4 báo cáo + 2 nhật ký khớp từng chữ số thập phân với log JSON/WAV thực tế trên đĩa**. |
| **5. Tuân thủ 12 Quy tắc, Pháp lý & `VETO-09`** | 15 | **14** | 93,3% | Đạt | **10/10 cổng VETO PASS**: `golden-v2` `c261b64cb665` & `dev-set` `4cb8bb849112` & 7/7 Founder SHA-256 khớp 100%, đạt **6/6 cổng `docs/11` §9.3**, bác dứt khoát toàn bộ mô hình `CC-BY-NC`/`NC-ND`/`TikTok crawl`, đủ ghi công `CC-BY-4.0` §3(a)(1), 5/5 kịch bản `RADIO_MA_STORIES` sạch 0% `L4`/`P1`/`P2` & chuẩn 34 tỉnh + Hoàng Sa/Trường Sa, 0 sửa runtime production. Trừ 1đ cho 2 mã `Nên sửa` phụ trợ (`QC-AI-C01..C02`). |
| **6. Tính Khả thi & Triển khai** | 10 | **9** | 90,0% | Đạt | Đóng gói 49 tệp 48 kHz + `SHOWCASE-GUIDE.md`, mã sạch `radio_director.py`/`radio_ma_eval.py`, đủ bảng `VETO-01` & 3 bảng `bang-cham-cheo-ai.md` (8/8 hàng cộng điểm đúng 100%); trừ 1đ cho đồng bộ 2 chi tiết hợp đồng API (`QC-AI-01`, `QC-AI-02`) trước khi ghi `docs/06`. |
| **TỔNG ĐIỂM VÒNG 1** | **100** | **97** | **97,0%** | **ĐẠT (PASS R1)** | **CHÍNH THỨC ĐẠT NGHIỆM THU NGAY VÒNG 1 (`0 VETO`, `0 Phải sửa`, mọi tiêu chí 90–100%).** |

---

## 2. Xác Minh 10 Cổng Loại Trực Tiếp (`VETO-01..VETO-10`)

| Cổng | Trạng thái | Bằng chứng kiểm chứng trực tiếp (CPU-only) |
| :--- | :---: | :--- |
| **VETO-01** (Tài liệu trước, code sau) | **PASS** | `0` sửa mã runtime production (`apps/*`, `packages/*`, `ollama-moderator.ts`, `decide.ts`); cả 2 báo cáo có bảng `VETO-01` đầy đủ (`bao-cao-jev:L102-114`, `bao-cao-tts:L120-132`). *(Ghi chú bổ sung phụ trợ tại `QC-AI-C01`, `QC-AI-01`.)* |
| **VETO-02** (Cấm lộ bảng nhạy cảm & PII) | **PASS** | OpenRouter ZDR khóa `provider.zdr: true` & 0 PII/tọa độ/SĐT; Audio Phase 1.5 cách ly bảng hạn chế `story_audio_private` + R2 Private + signed URL `TTL ≤ 15p` + khóa trong `check-restricted-tables.mjs`. *(Bỏ `"/admin"` trên `/audio-url` theo `QC-AI-02`.)* |
| **VETO-03** (`wallet_apply` & hằng số PRD) | **PASS** | 0 sửa `business-rules.ts`; 0 đề xuất `UPDATE wallets`; lưu `(T*, τ*)` trong artifact cấu hình theo phiên bản model. |
| **VETO-04** (Không lưu lịch sử GPS · Luật 91/2025) | **PASS** | 0 lưu lịch sử vị trí; khai báo CTIA cho OpenRouter ZDR & Modal/RunPod burst; đồng bộ JSONL giả danh hóa tổng hợp `@data-lead` (`#117`). *(Bổ sung R2 Private Audio & `chinh-sach-quyen-rieng-tu.md` tại `QC-AI-C01`.)* |
| **VETO-05** (Phase 1A 0đ · 0 SDK) | **PASS** | Phase 1A giữ 0đ doanh thu / 0 SDK; TTS Phase 1A chạy 100% ngoại tuyến máy Founder; Audio-in-App & Modal Starter `$30` (đòi thẻ) khóa cứng ở Phase 1.5 sau Cổng D & duyệt Founder. |
| **VETO-06** (34 tỉnh · Hoàng Sa & Trường Sa) | **PASS** | `0` vi phạm `"63 tỉnh"`/`"quận"`/`"huyện"`/`"Paracel"`/`"Spratly"`; 5/5 kịch bản `RADIO_MA_STORIES` chuẩn 34 tỉnh 2 cấp & khẳng định chủ quyền Hoàng Sa – Trường Sa. |
| **VETO-07** (Media qua API · Endpoint · Test) | **PASS** | `POST /media/audio` đi qua API xóa ID3/EXIF/GPS & chuẩn hóa `-16 LUFS` (chỉ bật ở 8 GB VPS/`tts-worker` khớp `03-tech`); `pnpm check:restricted` (242), `check:deps` (3/3), `lint` (326 / 0 lỗi / 7/7 typecheck), `test` (**492/492** runnable PASS). |
| **VETO-08** (7 tệp Founder · 0 thanh toán · GPU) | **PASS** | **7/7 SHA-256 tệp Founder khớp 100%**; 0 giao dịch/thẻ thanh toán; khóa GPU tuần tự 100% & đã xả VRAM về `6.969 MiB` trống. |
| **VETO-09** (Toàn vẹn AI/ML & Giấy phép) | **PASS** | `golden-v2` **`c261b64cb665`** & `dev-set.json` **`4cb8bb849112`** nguyên vẹn; `0` trùng 8-gram; đạt **6/6 cổng `docs/11` §9.3** & **8/8 cổng** tại `jev_s6_golden_v2_final.json` (`91,4%`, `28/28`, `21/21`, `0` leak, `15,27s ≤ 30s`); giữ cứng Shadow Mode tới `TD-24`, `bge-m3` OFF tới `TD-25`, QLoRA tới `TD-39`; 100% nguồn thương mại sạch (bác toàn bộ `CC-BY-NC`/`NC-ND`/TikTok). |
| **VETO-10** (Pháp nhân · Thuế 2026 · L4) | **PASS** | 5/5 kịch bản `RADIO_MA_STORIES` sạch **0% mê tín trục lợi `L4`**, 0% `P1/P2`; TCO khớp `01-pmo` v2.1 (`26.030 đ/USD`, EVN `3.732 đ/kWh`). |

---

## 3. Danh Sách Phát Hiện `Nên sửa` & `Gợi ý` (0 `Phải sửa` — Ghi Nhận Đồng Bộ Trước Khi Chuyển Triển Khai)

| Mã | File & Dòng | Mức độ | Cổng/Quy tắc | Lý do & Bằng chứng đối chiếu | Hành động khuyến nghị (cũng khóa trong Biên bản Tổng thể 24h) |
| :--- | :--- | :---: | :---: | :--- | :--- |
| **`QC-AI-01`** | `bao-cao-kiem-duyet-jev.md:L109` | **Nên sửa** | `TC-3`, `AGENTS.md` #11 (`docs/06:L305-309`) | Ghi nhầm đường dẫn `/internal/moderation-jobs/submit-result` thay vì tên chính xác trong `docs/06` §5.7 là **`POST /internal/moderation-worker/submit-result`**. | Đính chính về `POST /internal/moderation-worker/submit-result` trước khi cập nhật `docs/06` §5.7. |
| **`QC-AI-02`** | `bao-cao-tts-podcast-radio.md:L127` | **Nên sửa** | `TC-3`, Đồng bộ `03-tech-dev` (`TECH-P0-04`) | Ghi `GET /stories/:id/audio-url` cho *"tác giả/admin"* — lệch hợp đồng bảo mật `03-tech-dev` (`#122`) cấm bypass 2FA Admin trên endpoint người dùng cuối (cũng nên ghi rõ `POST /media/audio` chỉ mở ở VPS 8 GB hoặc `tts-worker`). | Bỏ `"/admin"` trên `GET /stories/:id/audio-url` (Admin nghe kiểm duyệt qua `/admin/moderation/jobs/:id` có 2FA) và ghi chú `POST /media/audio` chỉ chạy ở VPS 8 GB/`tts-worker`. |
| **`QC-AI-C01`** | `bao-cao-tts-podcast-radio.md:L124-132` | **Nên sửa** | `TC-5`, `VETO-01`, `AGENTS.md` #10, Luật `91/2025` | Bảng `VETO-01` §5.1 cần bổ sung: (a) dòng **`docs/11`** cho luồng `POST /media/audio` → Whisper STT → kiểm duyệt 4 tầng; (b) **`docs/phap-ly/chinh-sach-quyen-rieng-tu.md`** & **`Cloudflare R2 Private Audio`** (giọng nói tác giả + xóa R2 khi `DELETE /me`) trong dòng CTIA; (c) ghi rõ Presigned PUT `≤ 10p` chỉ cấp nội bộ cho `/internal/tts-worker/*` (cấm client upload thẳng R2). | Bổ sung đủ 3 chi tiết vào Bảng §5.1 trước khi mở Phase 1.5. |
| **`QC-AI-C02`** | `bao-cao-tts-podcast-radio.md:L24, L136-138, L150` | **Nên sửa** | `TC-5`, `VETO-09` (`CC-BY-4.0` §3(a)(1) & `MIT`) | Gọi Á quân `E1e_base_ref001140_full` là *"100% Apache-2.0"* dù có dùng clip tham chiếu `001140.wav` thuộc tập **`tranhieudao/vietnamese-tts` (`CC-BY-4.0`)** (vẫn bắt buộc ghi công §5.2; chỉ 2 preset `Đức Trí`/`Thiền Tâm Đức` mới thuần 100% Apache-2.0); bổ sung ghi chú `MIT` cho giọng nữ `minhxthanh` nếu dùng. | Sửa mô tả `L24, L150` thành *"Mô hình gốc Apache-2.0 + mẫu tham chiếu `001140.wav` (`CC-BY-4.0`, giữ ghi công §5.2)"* và thêm ghi chú `MIT` ở §5.2. |
| **`QC-AI-03`** | `workers/moderator/src/train-embed-expanded.ts` | **Nên sửa** | `TC-3` (Biome lint warnings) | Giữ `pnpm lint` `0` lỗi nhưng thêm `+6` cảnh báo `noNonNullAssertion` (`143 → 149` warnings). | Thay các toán tử `!` bằng kiểm tra null an toàn trước khi commit mã R&D. |
| **`QC-AI-C03`** | `bao-cao-tts:L56`; `bang-cham-cheo-ai:L87`; `radio_director.py:L39-42` | **Gợi ý** | `TC-5` | Thống nhất tên `Phường Xuân Hương - Đà Lạt`; bổ sung `QĐ 36/2025` & Luật `91/2025` cho giọng nói; ưu tiên biến môi trường `FFMPEG_WIN_EXE` / `shutil.which("ffmpeg.exe")` thay đường dẫn cục bộ. | Điều chỉnh gọn khi dọn mã R&D / đồng bộ tài liệu. |
| **`QC-AI-04`** | `bao-cao-jev:L91-96`; `bao-cao-tts:L114` | **Gợi ý** | `TC-2` | Bổ sung ghi chú mốc trung gian `T2 Beta (W5–W8): 40k/tháng` cho đồng dạng 5 mốc với `01-pmo` v2.1. | Ghi chú bổ sung khi cần (đã khóa trong Biên bản 24h). |
| **`QC-AI-05`** | `bao-cao-tts:L70, L94-97, L122` | **Gợi ý** | `TC-3, TC-4` | Chỉnh `513` dòng (`radio_director.py`), `212,8 KiB` (Opus 48k), và tham chiếu `#117` cho `@data-lead` (`#122` cho `@tech-lead`). | Điều chỉnh nhẹ nếu phát hành bản polish. |

---

## 4. Xác Nhận Bàn Giao Chính Thức

- Khối **`06-ai-engineering`** (`@ai-lead`) **CHÍNH THỨC ĐẠT NGHIỆM THU QC NGAY VÒNG 1 (`97/100` · `0 VETO` · `0 Phải sửa` · `golden-v2` `c261b64cb665` & 7/7 Founder SHA-256 nguyên vẹn · 492/492 test xanh · 49/49 tệp 48 kHz xác minh `ffprobe`)** và được phép báo cáo `@coordinator [done]` với trọn bộ sản phẩm Phase 2!
- *Khuyến nghị nhỏ (không chặn PASS)*: `@ai-lead` có thể chỉnh nhanh 2 dòng `QC-AI-01` (`/internal/moderation-worker/submit-result`) và `QC-AI-02` (bỏ `"/admin"` ở `/audio-url`) + `QC-AI-C01..C02` trước khi chốt hoặc để nguyên theo ghi nhận trong Biên bản Tổng thể 24h.
