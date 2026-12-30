# LỊCH TRÌNH NỘI DUNG CHI TIẾT, QUY TRÌNH AI PODCAST TTS & 8 KỊCH BẢN VIRAL — DỰ ÁN "NGHE KỂ"

- **Phiên bản**: 2.1 (29/11/2026) — Tổng hợp chính thức bởi **`mkt-lead`** từ bản Vòng 2 đã qua thẩm định độc lập **95/100 (0 VETO, 0 Phải sửa)** của `mkt-content`, kiểm đếm tự động từng âm tiết bởi `mkt-critic`, và đã đóng **100% (10/10 mã)** từ biên bản kiểm toán QC Vòng 1 (`audit-05-mkt-r1.md`).
- **Liên kết đồng bộ**: Đi kèm [ke-hoach-marketing-va-release.md](./ke-hoach-marketing-va-release.md) và [bang-cham-cheo-mkt.md](./bang-cham-cheo-mkt.md); khớp 100% khung giờ G `10:00 sáng Thứ Ba` của `docs/16` §8.3, hằng số `packages/shared/src/business-rules.ts`, địa giới 34 tỉnh/thành `packages/shared/src/provinces.ts`, và quy chuẩn 4-Layer Radio Engine của `06-ai-engineering` (`#79`).
- **Tuyên bố ranh giới Phase 1A (`VETO-05`)**: Toàn bộ hệ thống TTS trong tài liệu này **chỉ chạy cục bộ trên máy Founder (`0 đ`) như công cụ hậu kỳ sản xuất nội dung truyền thông ngoài app** trong Giai đoạn 0 & Phase 1A. Tính năng nghe audio/TTS **trong ứng dụng** giữ nguyên ở **Phase 1.5** (sau Cổng D, `docs/04` §0 & §4).

---

## 1. QUY TRÌNH SẢN XUẤT AI PODCAST TTS 4 TẦNG ("NGHE KỂ RADIO ĐÊM KHUYA ENGINE")

### 1.1. Kiến Trúc Kỹ Thuật 4 Tầng Đưa Nhịp Kể Về `145–165 wpm` (Bản Quyền Thương Mại Sạch 100%)

Thực đo tại `workers/tts/TRAINING-LOG.md` cho thấy mô hình LoRA quán quân `nam_r2_all_r32` có tốc độ nói thô **`221,4 wpm`** (`pause_ratio = 0,154` → tốc độ nhả chữ thuần `261,7 wpm`). Việc kéo `atempo=0.90` thô chỉ hạ xuống `199,3 wpm` (quá nhanh) và kéo sâu `< 0,85` làm méo thanh điệu tiếng Việt. Do đó toàn bộ kịch bản trong tài liệu này được thiết kế chuẩn cho **Kiến trúc 4 Tầng** đồng bộ cùng `06-ai-engineering` (`#79`):

1. **Tầng 1 — Hạ nhịp nhả chữ tự nhiên (`262 → 190–218 wpm`)**:
   - Dùng 100% mô hình & dữ liệu thương mại sạch (`VETO-09`): **`pnnbao-ump/VieNeu-TTS-v3-Turbo`** (`Apache-2.0`, 48 kHz) kết hợp **`nam_r2_all_r32`** (`tranhieudao/vietnamese-tts` `CC-BY-4.0`, `WER 10,68%`, `CER 4,16%`, `cos 0,9359`, `RTF 0,258`, 0 clipping) / á quân **`nam_r4_ultra_gold`** (`RTF 0,226`, đoạn kết podcast dài `WER 6,17% / CER 1,45%`) / 2 preset `Apache-2.0` (`Thiền Tâm Đức`, `Đức Trí`), hoặc giọng nữ zero-shot `baseline_nu_zeroshot` dùng `minhxthanh/vietnamese-girl-natural-voice-2h` (`MIT`, 0 clip). *(Bác bỏ tuyệt đối `OmniVoice` `CC-BY-NC`, `gwen-tts-0.6B`, `Vi-SparkTTS` `CC-BY-NC-ND`.)*
   - Neo ngữ cảnh bằng clip tham chiếu chậm sạch (`138,5–150,9 wpm`) + bộ tham số kể chuyện đêm khuya (`temperature=0.65, top_k=20, top_p=0.90, repetition_penalty=1.12`); chỉ vi-giãn tối đa **`≤ 14%`** bằng **`librubberband` R3 bảo toàn formant** (*tuyệt đối không dùng `atempo` thô*) khi nhả chữ thô còn `> 225 wpm`.
2. **Tầng 2 — Đạo diễn nhịp thở (`RadioDirector`)**:
   - Chia câu theo dấu câu & thẻ nghỉ `[nghỉ X.Xs]` nâng `pause_ratio` lên **`0,30–0,34`** → tốc độ nghe thực tế đạt chính xác **`145–165 wpm`** ($\text{WPM}_{\text{total}} = \text{WPM}_{\text{articulation}} \times (1 - \text{pause\_ratio})$).
3. **Tầng 3 — Tiền chuẩn hóa 100% lời thoại trước `sea-g2p`**:
   - Toàn bộ 8 kịch bản bên dưới đã viết **100% chữ số, năm lịch sử, chữ La Mã, phần trăm, đơn vị đo thành chữ tiếng Việt** (`0` chữ số thô, `0` gạch ngang rời) để chống lỗi đọc G2P và bảo đảm công thức `len(spoken.split())` (`evaluate_tts.py:L166`) khớp tuyệt đối thời lượng thật.
4. **Tầng 4 — Master phát thanh 48 kHz (2-Pass FFmpeg `loudnorm`)**:
   - HPF `80 Hz` → ấm giọng gần mic (`+2,5 dB @ 160–180 Hz`) → giảm chói (`-2 dB @ 3,0 kHz`) → nén nhẹ → **2-Pass `loudnorm`** (`-16,0 LUFS`, `-1,0 dBTP`, `linear=true`, `aresample=48000:resampler=soxr:precision=28`, 0 clipping) → **chèn nền phòng ấm `-56 dBFS` SAU bước nén/loudnorm** (không bơm ồn nền, không khoảng lặng chết `-inf dBFS`) → trộn âm nền thiên nhiên/phố phường CC0 ở **`-28 đến -32 LUFS`** (ducking `-6 dB`).

- **Kỷ luật GPU tuần tự RTX 2080 Super Max-Q 8 GB (`fp16`, `VETO-08`)**: Không bao giờ chạy song song TTS và Ollama kiểm duyệt. Toàn bộ ~13 phút audio của tuần được gom vào **đúng 1 lô tối Chủ Nhật (`22:00–22:20`)**: dừng Ollama (`keep_alive: 0`, xác nhận trống `≥ 6.200 MiB VRAM`) → sinh audio (`~3,5 phút` GPU, ~8 đ tiền điện/truyện) → master FFmpeg → bật lại Ollama trong `< 20 phút` (dưới ngưỡng 30 phút gọi cloud fallback của `docs/11` §3.4).
- **Dòng ghi công bắt buộc chuẩn `CC-BY-4.0` §3(a)(1) (kèm URL nguồn & URL giấy phép) trong mô tả/show notes mọi video & tập podcast**:
  > *Giọng kể AI biên tập nội bộ trên nền VieNeu-TTS-v3-Turbo (Apache-2.0) & bộ dữ liệu giọng nói tiếng Việt tranhieudao/vietnamese-tts (`https://huggingface.co/datasets/tranhieudao/vietnamese-tts`, giấy phép CC-BY-4.0: `https://creativecommons.org/licenses/by/4.0/`).*
  > *(Nếu dùng giọng nữ zero-shot `baseline_nu_zeroshot`, ghi công thêm bộ dữ liệu `minhxthanh/vietnamese-girl-natural-voice-2h` (`https://huggingface.co/datasets/minhxthanh/vietnamese-girl-natural-voice-2h`, giấy phép MIT). Nếu chèn ảnh/tư liệu `Wikimedia Commons`, ghi rõ tên tác giả, nguồn gốc và URL giấy phép `CC-BY` tương ứng.)*

---

## 2. LỊCH TRÌNH XUẤT BẢN CHI TIẾT (PRE-LAUNCH · TUẦN RA MẮT · THÁNG 1–6)

### 2.1. Lịch Pre-Launch 6 Tuần (`W1–W6` — Song Song Pháp Lý & 300 Truyện Mồi, Kiểm Chứng Cổng A)

- **Điều kiện Cổng A (`docs/13` §1)**: Đạt `≥ 2/3` (`≥ 150` liên hệ chờ — mục tiêu nội bộ **300–500** qua 15–20 CLB ĐH để bù rơi phễu; `≥ 30` câu chuyện gửi về; `≥ 3` video/bài `> 10.000` lượt xem tự nhiên).
- **Nhịp cố định (`4,25 giờ/tuần`, `0 đ`)**: 3 Video ngắn (T3, T5, CN · `20:30–22:00`; riêng Pillar 1 `21:30`) + 1 Podcast Đêm Khuya (T6 · `21:30`, từ Tuần 2) + 3 Threads (T2, T4, T6) + 2 FB Page/≤1 Group xin phép (T4, T7).

| Tuần | Chủ đề xuyên suốt | 3 Video ngắn (`52–65s`) | 1 Podcast Đêm Khuya (`8–10p`, đa cảnh YT Chapters) | Threads / FB & Mục tiêu đo |
| :---: | :--- | :--- | :--- | :--- |
| **Tuần 1** | **Bản đồ ký ức là gì?** | T3: Trailer ý tưởng (#1 bản mở rộng demo) · T5: TP. Hà Nội — Ô Quan Chưởng (#2) · CN: TP.HCM — Cầu Mống (#5). | *Chưa phát (tập trung A/B test 3 kiểu hook 3s đầu)* | Mở trang đích `ngheke.vn` (CF Pages `0đ`) kèm biểu mẫu chuẩn **`TD-26`** (ô tích tay tự nguyện không tích sẵn, công khai bên xử lý ngoài, xác nhận `≥ 16` tuổi, đồng ý người thân đang sống & cấp phép không độc quyền có ghi công); gửi thư mời 10 CLB Sử/Du lịch đầu tiên. |
| **Tuần 2** | **Đêm Phố Cổ & Dấu Ấn Miền Trung** | T3: TP. Huế — Cầu Trường Tiền (#3) · T5: Phố cổ Hội An, TP. Đà Nẵng — Chùa Cầu (#4) · CN: Teaser 60s cắt từ Podcast #1. | **Tập 01 (T6 21:30)**: *Tiếng chuông xe đạp năm giờ sáng Đà Lạt* (#6). | 3 Threads ký ức HN/Huế/Hội An + inbox xin phép 2 Admin Group địa phương (0 link ngoài). |
| **Tuần 3** | **"Hỏi Ông Bà Một Chuyện"** | T3: Video phát động + 5 câu hỏi (#8) · T5: Chuyện phố phường Hà Nội · CN: Chợ nổi Cái Răng (TP. Cần Thơ). | **Tập 02 (T6 21:30)**: *Giai thoại bến đò cổ lúc trăng khuyết tháng Bảy*. | Carousel 5 câu hỏi Giấy Dó tối ưu lượt Save; mục tiêu lũy kế `≥ 12` chuyện gửi về. |
| **Tuần 4** | **34 Tỉnh Hợp Nhất Giàu Bản Sắc** | T3: Ninh Bình (Ninh Bình–Hà Nam–Nam Định) · T5: Phú Thọ (Phú Thọ–Vĩnh Phúc–Hòa Bình) · CN: Quảng Trị (Quảng Trị–Quảng Bình). | **Tập 03 (T6 21:30)**: *Hộp thư "Hỏi Ông Bà Một Chuyện" — Số 1*. | Đăng 3 mẫu thảo luận tỉnh hợp nhất (Mục 4.3); chốt xong Sóng 1 (`5–10` Người Giữ Lửa hạt nhân). |
| **Tuần 5** | **Biển Đảo Chủ Quyền & Phương Nam** | T3: Trường Sa & Hoàng Sa — Hải đăng Song Tử Tây & Nhà Trưng bày Hoàng Sa (#7) · T5: Hẻm Chợ Lớn (TP.HCM) · CN: An Giang. | **Tập 04 (T6 21:30)**: *Ngọn đèn giữa Biển Đông & ký ức ngư dân*. | Chia sẻ tư liệu chuẩn `L5` có 2 nguồn tới CLB *Yêu sử Việt*; mục tiêu `≥ 25` chuyện gửi về. |
| **Tuần 6** | **Chốt Cổng A & Mời Beta Kín** | T3: Dựng video từ 1 chuyện hay nhất khán giả gửi (ghi tên tác giả, đã xác nhận đồng ý chuyển thể theo `TD-26`/Đ32 BLDS 2015) · T5: Demo "Đi ngang Bỏ túi" 0đ · CN: Mở đăng ký 50–150 suất Beta kín. | **Tập 05 (T6 21:30)**: *Một vòng 34 tỉnh qua 5 mẩu chuyện thính giả*. | Chốt kiểm tra **Cổng A** (`≥ 150` liên hệ / `≥ 30` chuyện / `≥ 3` video >10k view) & bắt đầu nộp hồ sơ **DPIA + CTIA** Cục A05 trong **`W6–W8`** (`≤ 56 ngày` từ W1, kê đủ `Resend`, `Zoho Mail`, CF Pages, `TD-26`) để bước vào 4 tuần Beta kín (`W7–W10`). |

### 2.2. Lịch Tuần Ra Mắt Phase 1A (`G−7 → G+7`, Khớp 100% Master Runbook `docs/16` §8.3)

| Mốc | Kênh & Khung giờ (Giờ VN) | Hành động nội dung & vận hành chính xác |
| :---: | :--- | :--- |
| **G−7 → G−3** | Nhóm Sóng 1 + Threads + FB Page | Thông báo ngày G (`10:00 sáng Thứ Ba`), gửi hướng dẫn minh bạch Luật `75/2025` (`#NguoiGiuLuaSangLap`), đăng chuỗi đếm ngược & bản đồ tĩnh 34 tỉnh (rõ Quần đảo Hoàng Sa & Trường Sa). |
| **G−1 (Thứ Hai)** | Đóng băng `T−24h` · Go/No-Go | Đăng **Trailer 20 giây (#1)** tạo đà; lên lịch sẵn 3 đợt thư danh sách chờ (`10:00 / 10:20 / 10:40`) và 2 video Ngày G (`11:30`, `19:30`); kiểm tra thẻ OG `/truyen/[slug]` & trang `/tai-ung-dung`. |
| **Ngày G (Thứ Ba)**<br/>*`07:00 → 09:30`* | *Cửa sổ kỹ thuật (`docs/16` §8.3 — CHƯA công bố!)* | `07:00` gắn biểu tượng **Mẫu 21** · `07:30` nhấn *Publish* App Store & Google Play · **`08:30` chạy Smoke Test 8 bước** trên iPhone & Android thật · **`09:30` chốt quyết định Go cuối** (nếu P0 → dừng công bố ngay!). |
| **Ngày G (Thứ Ba)**<br/>*`10:00` (Giờ G)* | **Trang chủ `ngheke.vn` + Email/Zalo + Nhóm Sóng 1** | **`10:00`**: Bật nút tải Store trên `ngheke.vn` & `/tai-ung-dung`, gửi **Đợt 1** danh sách chờ (`Resend Free`, đã khai báo CTIA Cục A05) & nhắn nhóm Sóng 1 · **`10:20`**: gửi **Đợt 2** · **`10:40`**: gửi **Đợt 3** (giãn tải chống nghẽn OTP eSMS!). |
| **Ngày G (Thứ Ba)**<br/>*`11:30 → 22:00`* | **TikTok / Reels / Shorts + Admin** | **`11:30`**: Đăng **Video ra mắt 1** (#2 Hà Nội hoặc #5 TP.HCM) · **`12:00`**: Ca duyệt 1 + trả lời đánh giá Store · **`19:30`**: Đăng **Video ra mắt 2** · **`22:00`**: Ca duyệt tối + rà `/admin/metrics` & Sentry. |
| **G+1 → G+3** | 5 kênh đồng bộ | Chuỗi *"Truyện đầu tiên ở tỉnh của bạn"*: G+1 (#3 Huế) · G+2 (#4 Hội An – TP. Đà Nẵng) · G+3 (Đà Lạt – Lâm Đồng). Khuyến khích chia sẻ **Thẻ chia sẻ truyện** (`+5` Đốm Lửa/ngày, **0 khóa OTP**). |
| **G+4 → G+7** | Podcast + Sóng 2 + Thoát Hypercare | **G+4 (21:30)**: Podcast Đêm Khuya đặc biệt tuần ra mắt · **G+5**: Mở đăng ký **Sóng 2 (25–30 suất Người Giữ Lửa Sáng Lập Đợt 1)** · **G+6**: Vinh danh *Người Khai Mở* đầu tiên (tuyệt đối không lộ Hộ chiếu Vùng Đất) · **G+7**: Tổng kết Tuần 1 & thoát Hypercare (`docs/16` §10.2). |

### 2.3. Lịch Ổn Định Tháng 1–6 (Phủ Đủ 34 Tỉnh/Thành, Giữ Vững `4,25 giờ/tuần` Nội Dung)

| Tháng | Chủ đề trọng tâm | Trọng tâm 34 Tỉnh/Thành & Cổng đồng bộ tăng trưởng |
| :---: | :--- | :--- |
| **Tháng 1** | **Dày hóa 2 cụm lõi & 3 điểm di sản** | TP. Hà Nội, TP.HCM, TP. Huế, TP. Đà Nẵng, Lâm Đồng. Đặt xong **12–15 điểm QR Đợt 1**; kích hoạt **Sóng 2 (25–30 tác giả)** giữ hàng duyệt `≤ 35 bài/tuần`; rà soát `T+30` (`docs/13:L106`). |
| **Tháng 2** | **Ký Ức Miền Bắc & Đất Tổ** | Phú Thọ, Ninh Bình, Bắc Ninh, Hải Phòng, Quảng Ninh, Tuyên Quang, Lào Cai, Cao Bằng, Lạng Sơn, Điện Biên, Lai Châu, Sơn La, Thái Nguyên, Hưng Yên. Bật 3 Apple CPP & Play LiveOps; ra mắt Phase 1A.1. |
| **Tháng 3** | **Dọc Dài Miền Trung – Tây Nguyên & Biển Đảo** | Thanh Hóa, Nghệ An, Hà Tĩnh, Quảng Trị, Quảng Ngãi, Gia Lai, Đắk Lắk, Khánh Hòa (Đặc khu Trường Sa), TP. Đà Nẵng (Đặc khu Hoàng Sa). Xét đủ `≥ 200` bài thật (`TD-24`) để mở *Chế độ Bán tự động* & kiểm cổng QR Đợt 1 (`≥ 3%`). |
| **Tháng 4** | **Sông Nước Phương Nam & Mở Sóng 3** | Đồng Nai, Tây Ninh, Đồng Tháp, Vĩnh Long, An Giang, TP. Cần Thơ, Cà Mau, TP.HCM (vùng mở rộng). Sau khi bật *Bán tự động* → mở **Sóng 3** lên đủ **100 Người Giữ Lửa Sáng Lập**; đặt QR Đợt 2 (+15 điểm nếu đạt cổng). |
| **Tháng 5** | **"Hỏi Ông Bà Một Chuyện — Mùa 2"** | Toàn quốc 34 tỉnh/thành. Tuyển tập 20 câu chuyện gia đình lên Radio Đêm Khuya; thúc đẩy vòng lặp Mời bạn (`+40/+40`) & Share Card. |
| **Tháng 6** | **Tổng kết 34 Tỉnh & Đánh giá Cổng C** | Phủ đủ 34/34 tỉnh có tác giả bản địa; đánh giá **Cổng C** (`≥ 2.000 MAU` tách New/Returning, `D30 ≥ 8%`, `≥ 30` tác giả, đã có Giấy phép MXH). Không truyền thông Phase 1B trước khi vượt đủ 4 điều kiện! |

---

## 3. BỘ 8 KỊCH BẢN VIRAL SẴN SÀNG THU AI PODCAST TTS (ĐÃ KIỂM ĐẾM TỰ ĐỘNG)

> **Quy chuẩn đã xác minh bằng script Python độc lập (`mkt-content` + `mkt-critic` `#98`)**:
> 1. **0 chữ số thô, 0 ký tự La Mã, 0 gạch ngang rời** trong 100% câu thoại gửi `sea-g2p`.
> 2. **100% CTA thoại trung lập đa nền tảng** (chỉ đọc *"chạm liên kết đầu trang"* hoặc *"tìm Nghe Kể"*, tuyệt đối không đọc *"ở phần bình luận"* để dùng chung 1 file audio cho cả TikTok, Reels và Shorts).
> 3. Công thức đo khớp `workers/tts/src/evaluate_tts.py:L166`: $\text{Thời lượng} = \frac{\text{len(spoken.split())}}{\text{wpm}/60} + \sum[\text{nghỉ}]$.

### Bảng 3.0 — Xác Minh Định Lượng 8/8 Kịch Bản

| Kịch bản | Mục tiêu | Âm tiết (`len.split()`) | Tổng `[nghỉ]` | Thời lượng (`150 wpm`) | Thời lượng (`155 wpm`) | Chuẩn ngưỡng |
| :--- | :---: | :-: | :-: | :-: | :-: | :---: |
| **#1 Launch Trailer** | **18–20s** | **41** | `1,8s` (4 thẻ) | **18,2s** *(+1,2s logo = 19,4s)* | **17,7s** | **ĐẠT (`≤ 20s`)** |
| **#2 Hà Nội (Ô Quan Chưởng)** | **55–65s** | **142** | `4,8s` (10 thẻ) | **61,6s** | **59,8s** | **ĐẠT (`≤ 75s`)** |
| **#3 Huế (Cầu Trường Tiền)** | **55–65s** | **133** | `5,0s` (10 thẻ) | **58,2s** | **56,5s** | **ĐẠT (`≤ 75s`)** |
| **#4 Hội An – TP. Đà Nẵng** | **55–65s** | **131** | `5,1s` (12 thẻ) | **57,5s** | **55,8s** | **ĐẠT (`≤ 75s`)** |
| **#5 TP.HCM (Cầu Mống)** | **55–65s** | **137** | `4,3s` (9 thẻ) | **59,1s** | **57,3s** | **ĐẠT (`≤ 75s`)** |
| **#6 Podcast Đà Lạt (Mẫu 3,5p)** | **200–215s** | **455** | `21,0s` (32 thẻ) | **203,0s** *(`145 wpm` = **209,3s** = 3p29s)* | **197,1s** | **ĐẠT (`3,5p`)** |
| **#7 Trường Sa & Hoàng Sa** | **60–72s** | **148** | `4,2s` (8 thẻ) | **63,4s** | **61,5s** | **ĐẠT (`≤ 75s`)** |
| **#8 Hỏi Ông Bà Một Chuyện** | **50–58s** | **119** | `4,3s` (9 thẻ) | **51,9s** | **50,4s** | **ĐẠT (`≤ 60s`)** |

---

### KỊCH BẢN #1 — LAUNCH TRAILER (20 GIÂY — APP STORE / GOOGLE PLAY / TRANG ĐÍCH)

- **Thông số**: Dọc `9:16` (cắt ngang `16:9` cho web) · **41 âm tiết + `1,8s` nghỉ = `18,2s`** (+ `1,2s` logo = **`19,4s`**) · Giọng `nam_r2_all_r32` + `RadioDirector` (`150–155 wpm`, `-16,0 LUFS`).
- **CTA**: Tải Nghe Kể (`/tai-ung-dung`) · Nhận ngay `+40` Đốm Lửa chào mừng.
- **Tiền kiểm duyệt**: `P1/P2: PASS` · `L1–L5: PASS` (bản đồ hiển thị đủ Quần đảo Hoàng Sa & Quần đảo Trường Sa) · `VETO-05: PASS` (0 Xu Vàng/VIP/tiền) · `VETO-06: PASS` (34 tỉnh/thành).

```text
[SFX: Tiếng chuông gió gỗ khẽ rung + tiếng bước chân trên gạch cũ, piano ấm -28 LUFS]
[VISUAL 00-05s: Góc nhìn đi bộ dưới tán cây phố cổ lúc chạng vạng, đèn phố bật vàng #F59E0B]
[TEXT: Mỗi nơi bạn đi qua... đều giữ một câu chuyện.]
[giọng trầm ấm, 150 wpm]
Mỗi mái đình bạn đi ngang đều giữ một câu chuyện. [nghỉ 0.4s]

[VISUAL 05-12s: Chuyển mượt sang Bản đồ Nghe Kể chế độ Đêm Phố Cổ — zoom toàn quốc 34 tỉnh rõ Quần đảo Hoàng Sa & Trường Sa → phóng vào 1 ghim vùng mờ → thẻ đọc thử 20% trượt lên]
[TEXT: 34 tỉnh/thành • Đọc thử 20% • Mở khóa 0đ tận nơi]
[SFX: Tiếng mở phong ấn giấy + vòng radar xanh #22C55E sáng lên]
Nghe Kể, bản đồ ký ức ba mươi tư tỉnh thành. [nghỉ 0.5s]
Đọc thử hai mươi phần trăm, tới tận nơi mở miễn phí. [nghỉ 0.5s]

[VISUAL 12-18s: 3 con dấu triện đỏ "Thực địa chứng kiến" đóng lên thẻ Hà Nội, Huế, TP. Hồ Chí Minh → Logo Nghe Kể + nút App Store & Google Play]
[TEXT: Tải miễn phí • Tặng ngay 40 Đốm Lửa mở 2 truyện!]
Tải ngay, nhận bốn mươi Đốm Lửa. [nghỉ 0.4s]
[VISUAL 18-19.4s: End-card Logo Nghe Kể trên nền #121417 + dòng ghi chú "Hoàn toàn miễn phí"]
```

---

### KỊCH BẢN #2 — REGIONAL LAUNCH SHORT #1: TP. HÀ NỘI (~60–62 GIÂY)

- **Thông số**: `9:16` · **142 âm tiết + `4,8s` nghỉ = `61,6s`** (`150 wpm`) / **`59,8s`** (`155 wpm`) · `CULTURE_HISTORY` / `REAL_HISTORICAL` (`PUBLIC_LANDMARK`, 100 m).
- **Địa bàn**: Ô Quan Chưởng (Đông Hà Môn), đầu phố Hàng Chiếu, **phường Hoàn Kiếm, TP. Hà Nội** *(NQ 1656/NQ-UBTVQH15)*.
- **Nguồn đối chiếu**: Cục Văn thư & Lưu trữ nhà nước (`archives.org.vn`), Bảo tàng Lịch sử Quốc gia (`baotanglichsu.vn` — bia *"Thân cấm khử tệ"* 1881).
- **Lưu ý quay thực địa (khớp `mkt-critic` `#98`)**: Khi quay cảnh tấm bia, kiểm tra hướng đứng quay (từ ngoài đường Trần Nhật Duật nhìn vào phố Hàng Chiếu hay từ trong phố Hàng Chiếu nhìn ra) để lời thoại *"bên phải"* khớp tuyệt đối khung hình thật.
- **CTA**: `ngheke.vn/truyen/o-quan-chuong-dem-1873` · **Tiền kiểm duyệt**: `P1/P2/L2/Q3/Q4/VETO-06: PASS`.

```text
[SFX: Tiếng phố cổ sáng sớm, gió qua vòm gạch cũ, đàn nguyệt rất khẽ -30 LUFS]
[VISUAL 00-04s: Cận cảnh vòm gạch rêu phong Ô Quan Chưởng đầu phố Hàng Chiếu, nắng xiên qua cổng]
[TEXT: Đi qua Hàng Chiếu trăm lần — bạn có thấy tấm bia trên vòm cổng?]
[giọng trầm, gợi tò mò, 150 wpm]
Đi qua đầu phố Hàng Chiếu ở phường Hoàn Kiếm hàng trăm lần, [nghỉ 0.3s] bạn có thấy tấm bia đá bên phải vòm cổng Ô Quan Chưởng không? [nghỉ 0.6s]

[VISUAL 04-18s: Lia máy lên ba chữ Hán "Đông Hà Môn" và kiến trúc vọng lâu trên cửa ô]
[TEXT: Đông Hà Môn • Dựng năm 1749 • Cửa ô nguyên vẹn duy nhất]
Dựng năm một nghìn bảy trăm bốn mươi chín, tên gốc là Đông Hà Môn, [nghỉ 0.4s] đây là cửa ô duy nhất của thành Thăng Long xưa còn nguyên vẹn. [nghỉ 0.6s]

[VISUAL 18-35s: Góc quay sâu dưới vòm gạch tối mát, chuyển chậm sang cận cảnh tường gạch gắn bia]
[TEXT: 20/11/1873 — Viên Chưởng cơ cùng binh sĩ tử thủ tại cửa ô]
[SFX: Tiếng trống trầm vọng khẽ từ xa]
Người Hà Nội gọi nơi này là Ô Quan Chưởng [nghỉ 0.3s] để nhớ tháng mười một năm một nghìn tám trăm bảy mươi ba, [nghỉ 0.4s] khi viên Chưởng cơ cùng binh sĩ khóa cổng tử thủ tại đây. [nghỉ 0.6s]

[VISUAL 35-48s: Cận cảnh tấm bia đá cổ "Thân cấm khử tệ" (1881) gắn trên tường vòm cổng]
[TEXT: Bia "Thân cấm khử tệ" (1881) — Tổng đốc Hoàng Diệu & Tuần phủ Hoàng Hữu Xứng]
Tám năm sau, Tổng đốc Hoàng Diệu và Tuần phủ Hoàng Hữu Xứng cho gắn tấm bia Thân cấm khử tệ ngay tường bên phải để cấm một chuyện bất ngờ. [nghỉ 0.7s]

[VISUAL 48-58s: Màn hình Bản đồ Nghe Kể zoom vào Ô Quan Chưởng → hiệu ứng đọc thử 20% → nút Mở khóa 0đ GPS]
[TEXT: Đọc trọn câu chuyện & nội dung tấm bia trên Nghe Kể!]
[SFX: Tiếng chuông nhỏ trong trẻo]
Ghé Hàng Chiếu mở Nghe Kể bỏ túi miễn phí, [nghỉ 0.4s] hoặc chạm liên kết đầu trang đọc thử nhé. [nghỉ 0.5s]
```

---

### KỊCH BẢN #3 — REGIONAL LAUNCH SHORT #2: TP. HUẾ (~58 GIÂY)

- **Thông số**: `9:16` · **133 âm tiết + `5,0s` nghỉ = `58,2s`** (`150 wpm`) / **`56,5s`** (`155 wpm`) · `STREET_LIFE` / `REAL_HISTORICAL` (`PUBLIC_LANDMARK`, 100 m).
- **Địa bàn**: Cầu Trường Tiền bắc qua sông Hương, nối **phường Phú Xuân** và **phường Thuận Hóa, TP. Huế** *(NQ 1675/NQ-UBTVQH15)*.
- **Nguồn đối chiếu**: Trung tâm Bảo tồn Di tích Cố đô Huế & `visithue.vn` (xong năm 1899 thời vua Thành Thái; bão 11/9/1904 sập 4/6 nhịp).
- **CTA**: `ngheke.vn/truyen/cau-truong-tien-bao-nam-thin-1904` (thoại trung lập đa nền tảng) · **Tiền kiểm duyệt**: `P1/P2/L2/VETO-06: PASS`.

```text
[SFX: Tiếng mưa Huế rơi đều trên mặt sông Hương, chuông chùa xa, -29 LUFS]
[VISUAL 00-04s: Cảnh cầu Trường Tiền trong màn mưa chiều tháng Mười, ánh đèn phản chiếu mờ xuống sông Hương]
[TEXT: Sáu nhịp cầu sắt trên sông Hương... từng chỉ còn lại hai nhịp!]
[giọng trầm, dịu, 150 wpm]
Người Huế có câu, Cầu Trường Tiền sáu vài mười hai nhịp. [nghỉ 0.5s] Thế nhưng một sáng tháng Chín năm Giáp Thìn, [nghỉ 0.4s] dân hai bờ sông Hương bàng hoàng thấy bốn nhịp cầu biến mất. [nghỉ 0.6s]

[VISUAL 04-20s: Đi bộ trên cầu nối phường Phú Xuân và phường Thuận Hóa, quay cận đinh tán thép cổ]
[TEXT: Cầu Thành Thái (1899) • Nối phường Phú Xuân & phường Thuận Hóa]
Cây cầu nối phường Phú Xuân và phường Thuận Hóa hôm nay [nghỉ 0.3s] xong năm một nghìn tám trăm chín mươi chín thời vua Thành Thái, [nghỉ 0.4s] là cầu thép đầu tiên qua sông Hương. [nghỉ 0.6s]

[VISUAL 20-45s: Mưa nặng hạt trên mặt sông, xen ảnh tư liệu lịch sử có chú thích nguồn]
[TEXT: Bão năm Giáp Thìn (11/9/1904) — Cuốn sập 4/6 nhịp cầu]
[SFX: Tiếng gió thổi khẽ rồi lắng dần]
Chỉ năm năm sau, trận bão dữ tháng Chín đã cuốn phăng bốn nhịp thép xuống đáy sông. [nghỉ 0.6s] Từ đó, người già Huế nhắc năm Thìn bão lụt kèm lời kể khó quên về những chuyến đò đêm sau ngày cầu gãy. [nghỉ 0.7s]

[VISUAL 45-58s: Màn hình Bản đồ Nghe Kể zoom vào Cầu Trường Tiền (TP. Huế) → thẻ đọc thử 20% Giấy Dó]
[TEXT: Nghe trọn chuyện đò đêm sau bão năm Thìn trên Nghe Kể!]
Đi ngang cầu Trường Tiền chiều mưa Huế, bật Nghe Kể bỏ túi miễn phí, [nghỉ 0.4s] hoặc chạm liên kết đầu trang đọc thử nhé. [nghỉ 0.5s]
```

---

### KỊCH BẢN #4 — REGIONAL LAUNCH SHORT #3: PHỐ CỔ HỘI AN — TP. ĐÀ NẴNG (~58 GIÂY)

- **Thông số**: `9:16` · **131 âm tiết + `5,1s` nghỉ = `57,5s`** (`150 wpm`) / **`55,8s`** (`155 wpm`) · `STREET_LIFE` / `ORAL_FOLKLORE` (`PUBLIC_LANDMARK`, 100 m).
- **Địa bàn**: Chùa Cầu (Lai Viễn Kiều), **phường Hội An, TP. Đà Nẵng** *(TP. Đà Nẵng hợp nhất Đà Nẵng + Quảng Nam từ 01/07/2025)*.
- **Nguồn đối chiếu**: Trung tâm Quản lý Bảo tồn Di sản Văn hóa Hội An & `hoiancreativecity.com`.
- **CTA**: `ngheke.vn/truyen/doi-mat-go-va-lai-vien-kieu-hoi-an` · **Tiền kiểm duyệt**: `P1/P2/L4/VETO-06: PASS`.

```text
[SFX: Tiếng mái chèo trên sông Hoài, lồng đèn khẽ lay trong gió tối, -29 LUFS]
[VISUAL 00-04s: Cận cảnh đôi "mắt cửa" chạm gỗ treo trên khung cửa cổ ở Hội An lúc hoàng hôn]
[TEXT: Đi phố cổ Hội An — bạn có thấy "đôi mắt" trên khung cửa gỗ?]
[giọng trầm ấm, tò mò, 150 wpm]
Đi phố cổ Hội An, thành phố Đà Nẵng, [nghỉ 0.3s] bạn có từng ngước lên khung cửa gỗ cũ [nghỉ 0.3s] và thấy một đôi mắt lặng lẽ nhìn xuống chưa? [nghỉ 0.6s]

[VISUAL 04-20s: Lia máy dọc mái ngói rêu phong tới Chùa Cầu vừa lên đèn lồng vàng #F59E0B]
[TEXT: Tín ngưỡng "Mắt cửa" dân gian & Chùa Cầu (khoảng năm 1593)]
Người Hội An gọi đó là mắt cửa, [nghỉ 0.3s] biểu tượng vị thần giữ cửa trong tín ngưỡng dân gian, [nghỉ 0.3s] được tin là trông chừng bình yên cho nếp nhà bên sông Hoài. [nghỉ 0.6s]

[VISUAL 20-45s: Cận cảnh tấm biển gỗ ba chữ "Lai Viễn Kiều" (1719) & tượng gỗ hai đầu Chùa Cầu]
[TEXT: Lai Viễn Kiều (1719) — Vì sao hai đầu cầu đặt tượng Khỉ và Chó?]
[SFX: Tiếng gỗ kẽo kẹt dịu nhẹ]
Ngay đầu phố là Chùa Cầu dựng cuối thế kỷ mười sáu, [nghỉ 0.4s] nơi chúa Nguyễn Phúc Chu ban ba chữ Lai Viễn Kiều, cầu đón khách phương xa. [nghỉ 0.6s] Các cụ vẫn kể giai thoại thú vị, [nghỉ 0.4s] vì sao hai đầu cầu đặt đúng tượng khỉ và chó bằng gỗ. [nghỉ 0.6s]

[VISUAL 45-58s: Màn hình Bản đồ Nghe Kể zoom vào Chùa Cầu (phường Hội An, TP. Đà Nẵng) → lớp mờ đọc thử 20%]
[TEXT: Mở khóa giai thoại Khỉ – Chó trên Chùa Cầu bằng GPS 0đ!]
Ghé Hội An mở khóa miễn phí bằng định vị, [nghỉ 0.3s] hoặc chạm liên kết đầu trang đọc thử trên Nghe Kể nhé. [nghỉ 0.4s]
```

---

### KỊCH BẢN #5 — REGIONAL LAUNCH SHORT #4: TP. HỒ CHÍ MINH (~59 GIÂY)

- **Thông số**: `9:16` · **137 âm tiết + `4,3s` nghỉ = `59,1s`** (`150 wpm`) / **`57,3s`** (`155 wpm`) · `STREET_LIFE` / `REAL_HISTORICAL` (`PUBLIC_LANDMARK`, 100 m).
- **Địa bàn**: Cầu Mống bắc qua kênh Bến Nghé, nối **phường Sài Gòn** và **phường Xóm Chiếu, TP. Hồ Chí Minh** *(NQ 1685/NQ-UBTVQH15)*.
- **Nguồn đối chiếu**: Hồ sơ di sản đô thị TP.HCM, báo Tuổi Trẻ & `scov.gov.vn` (1893–1894, công ty Gustave Eiffel).
- **Lưu ý tiền kiểm phát âm `sea-g2p` (khớp `QC-MKT-05`)**: Nghe thử từ mượn tiếng Pháp *"Gustave Eiffel"* ở câu 2 trước khi master; nếu `sea-g2p` đọc lệch trọng âm thì chuyển bản đưa vào G2P sang phiên âm *"Gút-xtáp Ép-phen"* (giữ nguyên số từ & thời lượng `59,1s`).
- **CTA**: `ngheke.vn/truyen/cau-mong-1894-eiffel-sai-gon` · **Tiền kiểm duyệt**: `P1/P2/L2/VETO-06: PASS`.

```text
[SFX: Tiếng gió chiều qua kênh Bến Nghé, bước chân trên cầu sắt, guitar mộc ấm -30 LUFS]
[VISUAL 00-04s: Toàn cảnh Cầu Mống sơn xanh ngọc bắc qua kênh Bến Nghé lúc hoàng hôn Sài Gòn]
[TEXT: Cây cầu hơn 130 tuổi ở Sài Gòn... từng bị tháo rời từng thanh thép!]
[giọng ấm, nhịp vừa, 150 wpm]
Bạn có biết cây cầu xanh ngọc nối phường Sài Gòn và phường Xóm Chiếu [nghỉ 0.4s] từng bị tháo rời thành hàng trăm mảnh thép, cất kho nhiều năm rồi lắp lại y nguyên không? [nghỉ 0.6s]

[VISUAL 04-20s: Cận cảnh vòm thép cong hình cầu vồng & các đinh tán nguyên bản trên thân cầu]
[TEXT: Cầu Mống (1893–1894) • Công ty kỹ sư Gustave Eiffel thi công]
Đó là Cầu Mống, [nghỉ 0.3s] do chính công ty kỹ sư Gustave Eiffel xây hơn một trăm ba mươi năm trước. [nghỉ 0.5s] Dáng cầu cong như cầu vồng qua kênh Bến Nghé nên người xưa gọi là cầu Mống. [nghỉ 0.6s]

[VISUAL 20-45s: Cảnh người trẻ hóng gió trên cầu, ánh đèn phố lên dần phản chiếu xuống mặt kênh]
[TEXT: Đánh số từng thanh dầm khi làm hầm Thủ Thiêm — & dấu tích ở bậc thang]
Khi làm hầm Thủ Thiêm, các kỹ sư đã đánh số từng thanh dầm, tháo bảo quản rồi ghép lại đúng từng khớp. [nghỉ 0.6s] Thế nhưng hai đầu bậc thang cầu hôm nay vẫn còn một dấu tích thế kỷ mười chín ít ai để ý. [nghỉ 0.6s]

[VISUAL 45-59s: Màn hình Nghe Kể hiện vòng tròn xanh lá #22C55E quanh Cầu Mống → nút "Quét quanh đây"]
[TEXT: Ghé Cầu Mống mở khóa 0đ — hoặc đọc thử ngay trên Nghe Kể!]
Chiều ghé Cầu Mống, bấm Quét quanh đây bỏ túi miễn phí, [nghỉ 0.3s] hoặc chạm liên kết đầu trang đọc thử nhé. [nghỉ 0.4s]
```

---

### KỊCH BẢN #6 — PODCAST "NGHE KỂ ĐÊM KHUYA": ĐÀ LẠT — LÂM ĐỒNG (CẤU TRÚC 8–10P + MẪU ĐỌC 3,5P)

- **Thông số**: Spotify / Apple Podcasts / YouTube Podcasts (48 kHz, `-16,0 LUFS / -1,0 dBTP`) · Phần đọc đầy đủ bên dưới = **455 âm tiết + `21,0s` nghỉ = `209,3s` (`3p29s`) ở `145 wpm`** / `203,0s` ở `150 wpm`.
- **Cấu trúc 5 Chương (YouTube Chapters chống *Inauthentic Content* 15/7/2025 — tối thiểu 6 phân cảnh chuyển đổi, KHÔNG lặp 1 ảnh tĩnh)**:
  - `00:00` Chương 1 — Lời chào hiên trà & lên cao nguyên *(quay chậm sương sớm Hồ Xuân Hương + bản đồ Nghe Kể)*.
  - `00:35` Chương 2 — **Câu chuyện chính** *(mẫu đọc đầy đủ bên dưới)*.
  - `04:00` Chương 3 — Bối cảnh địa lý: Vì sao âm thanh trong sương lạnh Đà Lạt vang xa bất thường *(thẻ tư liệu khí tượng + ảnh đa góc `Wikimedia Commons` `CC-BY` có ghi rõ tên tác giả, nguồn & URL giấy phép)*.
  - `06:15` Chương 4 — Hộp thư *"Hỏi Ông Bà Một Chuyện"*: đọc 1 ký ức ngắn thính giả gửi về *(đã tích tay tự nguyện trên biểu mẫu `TD-26`, xác nhận `≥ 16` tuổi, đồng ý của ông bà/người thân đang sống theo Điều 32 BLDS 2015 & cấp phép không độc quyền có ghi công)*.
  - `08:15` Chương 5 — Lời kết bình yên *(giọng `nam_r4_ultra_gold`, mời đọc toàn văn & thả biểu cảm — 0 vướng OTP)*.
- **Địa bàn**: Khu vực quanh Hồ Xuân Hương, **phường Xuân Hương - Đà Lạt, tỉnh Lâm Đồng** *(NQ 1671/NQ-UBTVQH15)* · `LEGEND_MYSTERY` / `ORAL_FOLKLORE` (`FUZZY_ZONE`, 300 m).
- **Tiền kiểm duyệt**: `L4: PASS 100%` (0 mê tín, 0 khẳng định siêu nhiên) · `P1/P2: PASS 100%` (0 số nhà/quán thật/người sống) · `S2/S3: PASS 100%`.

```text
[SFX: Ba nhịp đồng hồ gõ khẽ → tiếng gió thông rì rào + rót trà ấm, nền piano đêm -31 LUFS]
[VISUAL (YouTube Chapters 16:9 — 6 cảnh chuyển đổi nhịp nhàng): Cảnh 1 sương sớm Hồ Xuân Hương → Cảnh 2 zoom bản đồ Nghe Kể phường Xuân Hương - Đà Lạt → Cảnh 3 con dốc thông buổi sớm → Cảnh 4 minh họa Giấy Dó xe đạp sườn ngang → Cảnh 5 trích dẫn tư liệu khí tượng sương lạnh → Cảnh 6 thẻ truyện Nghe Kể]

[giọng nam trầm ấm, chậm rãi 145 wpm — nam_r2_all_r32 + RadioDirector]
Chào bạn. [nghỉ 0.5s] Đã quá chín giờ tối rồi. [nghỉ 0.5s] Nếu hôm nay hơi dài, hãy đặt điện thoại sang một bên, hạ nhẹ ánh sáng màn hình, [nghỉ 0.4s] và cùng Nghe Kể Đêm Khuya ghé lên cao nguyên Lâm Đồng nhé. [nghỉ 1.0s]

[SFX: Gió lạnh qua rừng thông nâng nhẹ rồi lùi về nền]
Năm giờ sáng ở phường Xuân Hương, Đà Lạt, [nghỉ 0.5s] sương vẫn phủ trắng mặt hồ. [nghỉ 0.7s] Cái lạnh lúc tờ mờ sáng không buốt rát như gió mùa ngoài Bắc, [nghỉ 0.4s] mà len khẽ qua cổ áo khoác, khiến hơi thở tan thành từng làn khói mỏng. [nghỉ 0.9s]

Những người đi bộ sớm hay các cô chú ra chợ [nghỉ 0.4s] vẫn truyền tai nhau một giai thoại nhỏ về con dốc cũ đổ xuống gần bờ hồ. [nghỉ 0.7s] Ban ngày, con dốc ấy rực rỡ nắng vàng trên những bụi dã quỳ ven đường. [nghỉ 0.6s] Nhưng những sáng mùa khô sương xuống dày tới mức đứng năm bước chân không rõ mặt người, [nghỉ 0.5s] đôi khi người đi một mình sẽ nghe thấy một âm thanh rất quen. [nghỉ 1.0s]

[SFX: Hai tiếng chuông xe đạp cổ "kính... coong..." rất khẽ từ xa]
Là tiếng chuông xe đạp cũ. [nghỉ 0.8s] Không phải tiếng chuông bấm vội xin đường, [nghỉ 0.4s] mà chỉ hai nhịp chậm rãi, khoan thai vang từ đỉnh dốc xuống... [nghỉ 0.9s] rồi bỗng im bặt giữa màn sương dày. [nghỉ 0.9s]

Một bác lớn tuổi sống gần khu hồ từng kể bên ly sữa đậu nành nóng: [nghỉ 0.5s] hơn bốn chục năm trước, sáng nào cũng có ông cụ đưa báo đạp chiếc xe sườn ngang từ trên đồi xuống trung tâm. [nghỉ 0.6s] Dốc trơn sương, phanh mòn, cứ tới khúc cua khuất tầm nhìn cụ lại gõ hai tiếng chuông để người phía dưới nép lề. [nghỉ 0.8s] Chuyện nhỏ vậy thôi mà thành thói quen cả xóm dốc suốt mấy chục mùa sương. [nghỉ 0.9s]

Về sau phố xá đổi khác, người đưa báo cũ không còn đi qua nữa. [nghỉ 0.6s] Thế nhưng người dân vẫn kể, những sáng tháng Mười Một sương dày nhất, [nghỉ 0.5s] ai ngang khúc cua ấy đôi khi vẫn thoáng nghe hai tiếng kính coong dịu nhẹ sau lưng. [nghỉ 0.6s] Ngoái lại thì chỉ thấy sương trắng trôi qua hàng thông và mùi đất ẩm. [nghỉ 0.9s]

[giọng dịu, trung tính]
Chẳng ai khẳng định đó là chuyện kỳ bí [nghỉ 0.4s] hay chỉ là tiếng xe đạp thật từ con đường bên kia đồi vọng qua lớp không khí lạnh. [nghỉ 0.7s] Người Đà Lạt chỉ cười hiền: [nghỉ 0.4s] dù là gió hay ký ức của mảnh đất này, hai tiếng chuông ấy vẫn nhắc người đi sớm bước chậm lại một nhịp cho bình an. [nghỉ 1.0s]

[... CHƯƠNG 3: BỐI CẢNH ĐỊA LÝ & CHƯƠNG 4: HỘP THƯ THÍNH GIẢ (4 PHÚT) ...]

[giọng ấm chậm — nam_r4_ultra_gold, outro 145 wpm]
Mỗi con dốc, mỗi bờ hồ đều mang một ký ức chưa kịp kể hết. [nghỉ 0.5s] Bạn có thể đọc toàn văn, thả biểu cảm và xem thêm kỷ niệm người Đà Lạt để lại qua liên kết trong phần mô tả tập này. [nghỉ 0.6s] Cảm ơn bạn đã lắng nghe, chúc bạn một giấc ngủ thật bình yên. [nghỉ 0.9s]
```

*(Show notes bắt buộc kèm: Link `ngheke.vn/truyen/tieng-chuong-xe-dap-nam-gio-sang-da-lat` · `/tai-ung-dung` · Nhãn `ORAL_FOLKLORE` · Địa bàn: Phường Xuân Hương - Đà Lạt, tỉnh Lâm Đồng · Ghi công chuẩn CC-BY-4.0 §3(a)(1): `VieNeu-TTS-v3-Turbo` Apache-2.0 & `tranhieudao/vietnamese-tts` (`https://huggingface.co/datasets/tranhieudao/vietnamese-tts`, giấy phép CC-BY-4.0: `https://creativecommons.org/licenses/by/4.0/`).)*

---

### KỊCH BẢN #7 — CHỦ QUYỀN & DI SẢN BIỂN ĐẢO: TRƯỜNG SA (KHÁNH HÒA) & HOÀNG SA (TP. ĐÀ NẴNG) (~63 GIÂY)

- **Thông số**: `9:16` · **148 âm tiết + `4,2s` nghỉ = `63,4s`** (`150 wpm`) / **`61,5s`** (`155 wpm`) · `CULTURE_HISTORY` / `REAL_HISTORICAL` (`PUBLIC_LANDMARK`).
- **Địa bàn**: (1) **Hải đăng Song Tử Tây** — **Đặc khu Trường Sa, tỉnh Khánh Hòa** (`56`); (2) **Nhà Trưng bày Hoàng Sa** *(check-in GPS 100 m trên đất liền)* — đường Hoàng Sa, **phường Sơn Trà, TP. Đà Nẵng** (`48`, kiêm trụ sở làm việc UBND **Đặc khu Hoàng Sa** theo NQ 1659/NQ-UBTVQH15).
- **Nguồn đối chiếu**: Nhà Trưng bày Hoàng Sa (28/3/2018), Bảo đảm An toàn Hàng hải Biển Đông và Hải đảo (Hải đăng Song Tử Tây 10/1993), Tuổi Trẻ & Nhân Dân.
- **CTA**: `ngheke.vn/truyen/ngon-hai-dang-song-tu-tay-truong-sa` · **Tiền kiểm duyệt**: **100% chuẩn `L5` & `VETO-06`** (chỉ dùng tên tiếng Việt chính thức **"Quần đảo Hoàng Sa"**, **"Quần đảo Trường Sa"**, **"Biển Đông"**; lớp `sovereignty-labels` hiện rõ ở zoom 4–16).

```text
[SFX: Tiếng sóng Biển Đông đều đặn + gió biển rộng, nhạc dây trầm trang nghiêm -28 LUFS]
[VISUAL 00-04s: Hoàng hôn trên Biển Đông, tia sáng từ ngọn hải đăng bắt đầu quét qua mặt nước]
[TEXT: Cao 38 mét giữa Biển Đông — Ngọn đèn biển đầu tiên của Trường Sa (1993)]
[giọng trầm, sâu lắng, trang trọng, 150 wpm]
Giữa trùng khơi Biển Đông lúc nửa đêm, [nghỉ 0.4s] có một luồng sáng cao ba mươi tám mét vẫn quay đều suốt hơn ba mươi năm qua. [nghỉ 0.6s]

[VISUAL 04-26s: Bản đồ Nghe Kể zoom rõ nhãn "Quần đảo Trường Sa (Việt Nam)" — Đặc khu Trường Sa, tỉnh Khánh Hòa → ghim đảo Song Tử Tây]
[TEXT: Hải đăng Song Tử Tây • Đặc khu Trường Sa, tỉnh Khánh Hòa • Tháng 10/1993]
Đó là hải đăng đảo Song Tử Tây, Đặc khu Trường Sa, tỉnh Khánh Hòa, [nghỉ 0.4s] ngọn đèn biển đầu tiên của Việt Nam tại quần đảo Trường Sa từ tháng Mười năm chín mươi ba. [nghỉ 0.6s] Với tàu ngư dân giữa đêm giông, thấy tia sáng ấy là biết quê hương đang rất gần. [nghỉ 0.6s]

[VISUAL 26-50s: Bản đồ chuyển lên "Quần đảo Hoàng Sa (Việt Nam)" — Đặc khu Hoàng Sa, TP. Đà Nẵng → ảnh thật Nhà Trưng bày Hoàng Sa (phường Sơn Trà, TP. Đà Nẵng, khánh thành 28/3/2018)]
[TEXT: Nhà Trưng bày Hoàng Sa (P. Sơn Trà, TP. Đà Nẵng) • Hình tượng "Con dấu chủ quyền"]
Tại phường Sơn Trà, thành phố Đà Nẵng, có tòa nhà dáng hình con dấu vuông hướng ra Biển Đông. [nghỉ 0.5s] Nhà Trưng bày Hoàng Sa lưu giữ châu bản triều Nguyễn, bản đồ cổ và kỷ vật dân binh ra quần đảo Hoàng Sa cắm mốc chủ quyền. [nghỉ 0.6s]

[VISUAL 50-63s: Toàn cảnh Bản đồ Nghe Kể 34 tỉnh/thành hiển thị rõ Quần đảo Hoàng Sa & Quần đảo Trường Sa → thẻ truyện có nguồn tham khảo]
[TEXT: Đọc trọn chuyện những người gác đèn biển Song Tử Tây trên Nghe Kể!]
Chạm liên kết đầu trang đọc trọn chuyện người gác đèn biển Song Tử Tây trên Nghe Kể hôm nay nhé. [nghỉ 0.5s]
```

---

### KỊCH BẢN #8 — CHIẾN DỊCH "HỎI ÔNG BÀ MỘT CHUYỆN" (~52 GIÂY + 5 CÂU HỎI + 3 MẪU THREADS/FB)

- **Thông số**: `9:16` · **119 âm tiết + `4,3s` nghỉ = `51,9s`** (`150 wpm`) / **`50,4s`** (`155 wpm`) · Trụ cột 4 (UGC Flywheel) · Giọng `nam_r2_all_r32` (`CC-BY-4.0` kèm URL nguồn/giấy phép) hoặc `baseline_nu_zeroshot` (`minhxthanh/vietnamese-girl-natural-voice-2h`, giấy phép `MIT` kèm ghi công bản quyền).
- **CTA**: Biểu mẫu `ngheke.vn` chuẩn **`TD-26`** (GĐ 0 — ô tích tay tự nguyện không tích sẵn, công khai đơn vị xử lý ngoài, xác nhận `≥ 16` tuổi, đồng ý của ông bà/người thân đang sống theo Điều 32 BLDS 2015 & cấp phép không độc quyền có ghi công chuyển thể) hoặc đăng trực tiếp trong app nhận **`+30` Đốm Lửa *Người Khai Mở*** cho ô H3 trống (xác thực SĐT & đủ 16 tuổi theo Khoản 3 Điều 27 `NĐ 147/2024`).

#### A. Kịch bản Video Phát động (~52 giây)

```text
[SFX: Tiếng ấm nước sôi khẽ, tiếng dế ngoài hiên tối, guitar thùng mộc -29 LUFS]
[VISUAL 00-04s: Hai chén trà nóng trên bàn gỗ cũ, ánh đèn vàng ấm]
[TEXT: Có những chuyện về quê bạn... không có trong bất kỳ cuốn sách nào.]
[giọng ấm áp, chậm rãi, 150 wpm]
Có những chuyện về mảnh đất bạn lớn lên chưa từng in trong cuốn sách nào. [nghỉ 0.5s] Chúng chỉ nằm trong trí nhớ của ông bà, cha mẹ mình thôi. [nghỉ 0.6s]

[VISUAL 04-22s: Lật từng tấm thẻ Giấy Dó #F7F3E8 hiện nhanh 5 câu hỏi phỏng vấn]
[TEXT: Cuối tuần này — thử "Hỏi Ông Bà Một Chuyện" nhé!]
Cuối tuần về nhà hoặc gọi về quê, thử hỏi ông bà một trong năm câu này: [nghỉ 0.5s]
Tên xóm mình hay bến sông cũ có từ đâu? [nghỉ 0.4s]
Hay hồi xưa, cả vùng hay kể giai thoại gì vào những đêm mất điện? [nghỉ 0.6s]

[VISUAL 22-40s: Bản đồ Nghe Kể lướt qua Ninh Bình, Phú Thọ, TP. Cần Thơ — hiện trạng thái rỗng "Trở thành Người Khai Mở (+30 Đốm Lửa)"]
[TEXT: Ninh Bình • Phú Thọ • Cần Thơ • Và đủ 34 tỉnh/thành chờ bạn!]
Từ Ninh Bình, Phú Thọ, Cần Thơ đến từng phường xã khắp ba mươi tư tỉnh thành, [nghỉ 0.4s] nhiều góc bản đồ vẫn chờ câu chuyện đầu tiên. [nghỉ 0.6s]

[VISUAL 40-52s: Giao diện nút (+) Kể Chuyện → Huy hiệu "Người Khai Mở" (+30 Đốm Lửa)]
[TEXT: Lưu video giữ 5 câu hỏi • Đặt chuyện quê mình lên Nghe Kể!]
Lưu ngay video giữ năm câu hỏi, [nghỉ 0.3s] và đặt ký ức quê mình lên Nghe Kể trước khi kịp phai nhé. [nghỉ 0.4s]
```

#### B. Bộ 5 Câu Hỏi "Hỏi Ông Bà Một Chuyện" (Carousel Giấy Dó — Tối Ưu Save)

1. *"Ngày xưa, cái tên bến đò, gốc cây, con dốc hay chợ cũ gần nhà mình từ đâu mà có ạ?"*
2. *"Hồi ông bà còn trẻ, chỗ nào ở quê mình là nơi cả làng/cả phố hay tụ tập nhất — và có kỷ niệm gì khó quên ở đó?"*
3. *"Có câu chuyện truyền miệng hay giai thoại kỳ lạ nào người lớn tuổi vùng mình hay kể vào những tối mưa gió không ạ?"*
4. *"Nghề cũ, món ăn cũ hay tiếng rao đêm nào từng rất quen ở quê mình mà giờ gần như không còn nghe nữa?"*
5. *"Nếu chỉ được giữ lại đúng một ký ức về mảnh đất này để thế hệ sau còn nhớ, ông bà muốn cháu ghi lại chuyện gì?"*
*(Nhắc nhở P1 & Điều 32 BLDS 2015: Đổi tên thật người đang sống, không ghi số nhà riêng, xin rõ sự đồng ý của ông bà/người thân đang sống trước khi chia sẻ lời kể/hình ảnh nhận diện và tích tay tự nguyện trên biểu mẫu chuẩn `TD-26`.)*

#### C. Ba Mẫu Bài Thảo Luận Threads VN & Facebook Groups (34 Tỉnh Hợp Nhất & Chuẩn `NĐ 174/2026`)

- **Mẫu 1 — Threads VN (Ninh Bình mới: Ninh Bình – Hà Nam – Nam Định · 20:30)**:
  > Từ sau khi Ninh Bình, Hà Nam, Nam Định về chung một bản đồ tỉnh Ninh Bình mới, mình mới thấy đây đúng nghĩa là "tam giác ký ức": một bên cố đô Hoa Lư, một bên tiếng trống đọi và sông Đáy, một bên phố cổ Thành Nam trăm năm.
  > Bạn nào quê vùng này thả giúp mình **1 địa danh hoặc giai thoại địa phương mà người ngoài tỉnh hiếm biết** được không? Mình đang gom tư liệu cho bản đồ chuyện kể 34 tỉnh Nghe Kể — chuyện hay đủ nguồn mình xin phép ghi tên bạn làm người gợi ý luôn! *(Link bản đồ ở reply dưới)*

- **Mẫu 2 — Threads VN (Phú Thọ mới: Phú Thọ – Vĩnh Phúc – Hòa Bình · 12:00)**:
  > Một điều thú vị của tỉnh Phú Thọ mới (vùng đất Tổ Phú Thọ, Tam Đảo – Vĩnh Phúc và bản Mường Hòa Bình): đi trong cùng một tỉnh mà gặp đủ từ truyền thuyết thời Hùng Vương, chuyện sương mù núi cao tới sử thi Mo Mường.
  > Ai lớn lên ở 3 vùng này kể mình nghe 1 chuyện ông bà hay kể về nơi bạn ở đi — mỗi mảnh đất đều xứng đáng có một ghim ký ức trên bản đồ!

- **Mẫu 3 — Facebook Group Ký ức Miền Tây (TP. Cần Thơ mới: Cần Thơ – Sóc Trăng – Hậu Giang · Đã inbox xin phép Admin theo NĐ 174/2026, 0 link ngoài)**:
  > **[GÓC KÝ ỨC ĐỊA PHƯƠNG] Chợ nổi Cái Răng, chùa Dơi Sóc Trăng và dòng kênh Xà No Hậu Giang — nay chung một nhịp thở Cần Thơ**
  > Ngồi đọc lại mấy ghi chép về vùng sông nước Tây Đô mà thấy thương: Cái Răng rộn rã tiếng máy nổ từ bốn giờ sáng, miệt Sóc Trăng trầm mặc với những ngôi chùa cổ và lễ hội Oóc Om Bóc, còn vùng Hậu Giang cũ gắn liền với con kênh Xà No đào đầu thế kỷ XX từng là "con đường lúa gạo" của cả miền Tây.
  > Cô chú anh chị trong nhóm còn giữ chuyện kể cũ của ông bà về bến ghe, ngôi đình hay địa danh xưa ở ba vùng Cần Thơ – Sóc Trăng – Hậu Giang không ạ? Chia sẻ dưới bình luận để tụi trẻ được đọc và lưu giữ lại với ạ! *(Bài giao lưu văn hóa đã trao đổi cùng Ban quản trị nhóm — 0 quảng cáo, 0 liên kết bán hàng.)*

---

## 4. MẪU THƯ MỜI HỢP TÁC 1-NHIỀU & CHECKLIST TIỀN XUẤT BẢN (PRE-PUBLISH GATE)

### 4.1. Mẫu Tin Nhắn Mời CLB Đại Học / Creator (0đ Booking & Chuẩn Luật `75/2025/QH15`)

```text
Chào [Tên Ban chủ nhiệm CLB / Creator], mình là [Tên Founder], người đang xây dựng Nghe Kể — bản đồ chuyện kể gắn địa điểm phủ đủ 34 tỉnh/thành Việt Nam.

Mình rất ấn tượng với bài viết/hoạt động gần đây của [CLB/bạn] về [1 chi tiết thật cụ thể]. Mình nhắn để mời [CLB/bạn] tham gia Sóng 1–2 (30 suất giới hạn đầu tiên) của chương trình "Người Giữ Lửa Sáng Lập" — cùng đặt những câu chuyện văn hóa, lịch sử tử tế đầu tiên lên bản đồ [Tên tỉnh/thành].

Xin nói rõ ngay từ đầu cho minh bạch: Phase 1A của Nghe Kể hoàn toàn miễn phí, phi thương mại và không có kinh phí booking hay cam kết thu nhập. Đổi lại, nếu dùng thử bản Beta và thấy đồng cảm, mỗi tác giả sẽ nhận huy hiệu vĩnh viễn "Người Giữ Lửa Sáng Lập", đứng tên thật trên bản đồ, và được ghi đầy đủ tên tác giả + kênh/CLB nếu truyện được chuyển thể sang series Nghe Kể Đêm Khuya. Nếu [CLB/bạn] có chia sẻ về dự án trên mạng xã hội, tụi mình cũng thống nhất ghi rõ là đồng sáng tạo/hợp tác cùng Nghe Kể để minh bạch tuyệt đối theo Luật Quảng cáo sửa đổi 75/2025/QH15.

Nếu [CLB/bạn] muốn trải nghiệm trước vài câu chuyện về [Tên tỉnh/thành] trên bản Beta, nhắn mình gửi link tải nhé!
```

### 4.2. Checklist Hàng Rào Pháp Lý & Chất Lượng Trước Khi Đăng (100% PASS Mới Xuất Bản)

| Nhóm kiểm tra | Hạng mục bắt buộc | Chuẩn PASS |
| :--- | :--- | :--- |
| **P1, P2 & Biểu mẫu `TD-26` (Luật `91/2025`, Đ32 BLDS 2015)** | Không số nhà, không tên người sống kèm địa chỉ, không SĐT/CCCD/biển số/tên+lớp trẻ em; không gán điều tiếng xấu cho quán/hộ dân thật; **không khoe công khai Hộ chiếu Vùng Đất 34 tỉnh** (`VETO-04`); biểu mẫu GĐ 0 (`TD-26`) & thỏa thuận clip barter CTV bắt buộc có **ô tích tay tự nguyện (không tích sẵn)** công khai bên xử lý ngoài, xác nhận `≥ 16` tuổi, đồng ý của ông bà/người thân đang sống & cấp phép không độc quyền có ghi công; kê khai đủ `Resend`, `Zoho Mail`, CF Pages, `TD-26` vào CTIA nộp Cục A05 trong `W6–W8`. | 100% phiếm chỉ nhà dân; ưu tiên `PUBLIC_LANDMARK`; làm mờ mặt người lạ & biển số; đủ bằng chứng đồng ý tự nguyện. |
| **L1–L5 & `VETO-06`** | 0 tin giả (`L1`), 0 xuyên tạc lịch sử (`L2` — kiểm ≥ 2 nguồn), 0 miệt thị vùng miền (`L3`), **0% mê tín trục lợi (`L4`)**; **34 tỉnh/thành mô hình 2 cấp** (Tỉnh/Thành phố → Phường/Xã/Đặc khu); cảnh bản đồ hiện rõ **Quần đảo Hoàng Sa (TP. Đà Nẵng)** & **Quần đảo Trường Sa (Khánh Hòa)** zoom 4–16 bằng tên tiếng Việt (`NĐ 18/2020`, `NĐ 174/2026`). | 0 lỗi hành chính; 100% chuẩn chủ quyền & 0% mê tín trục lợi. |
| **S1–S3, M1, Q1–Q5** | Không tình dục (`S1`), không máu me (`S2`), không rủ rê đột nhập nơi cấm (`S3`), rõ độ tuổi `≥ 16` (`M1`); viết lại 100% giọng *Hoài Cổ Đương Đại* (`Q1/Q2`), đủ nguồn cho *Tư liệu* (`Q3`), đúng địa lý (`Q4`), không spam quảng cáo (`Q5`). | Khớp 100% `docs/11` & `docs/12`. |
| **Luật `75/2025`, `NĐ 174/2026`, `NĐ 147/2024` (`VETO-05`)** | 0 seeding ngầm; creator đã dùng thật & gắn nhãn công khai (`#HopTacCungNgheKe` / `"Được tài trợ"`, Điều 15a & điểm đ K2 Điều 23 `Luật 75/2025`); bài FB Group đã xin phép Admin & **0 link ngoài** (Điều 95 `NĐ 174/2026`); **0 nhắc Xu Vàng / VIP / Ngọc Kể / thu nhập** trên ấn phẩm công khai Phase 1A; **0 khóa OTP** trên đọc truyện/chia sẻ thẻ truyện. | 100% minh bạch hợp tác & sạch Phase 1A. |
| **Bản quyền AI TTS, `MIT` & `Wikimedia CC-BY` (`VETO-09`)** | Đủ dòng ghi công chuẩn `CC-BY-4.0` §3(a)(1): `VieNeu-TTS-v3-Turbo (Apache-2.0)` + `tranhieudao/vietnamese-tts` (`https://huggingface.co/datasets/tranhieudao/vietnamese-tts`, `https://creativecommons.org/licenses/by/4.0/`); kèm ghi công `MIT` (`minhxthanh/vietnamese-girl-natural-voice-2h`) nếu dùng giọng nữ zero-shot & tên tác giả/nguồn/URL giấy phép cho ảnh `Wikimedia Commons` (`CC-BY`); bật nhãn AIGC/synthetic media; video ngắn `≥ 60%` cảnh thật + bản đồ thật; YouTube Podcast dựng **5–8 phân cảnh + Chapters**. | 0 vi phạm bản quyền mở (`Apache-2.0`/`CC-BY-4.0`/`MIT`/`Wikimedia CC-BY`); giảm tối đa rủi ro bóp reach AI. |
| **Khớp Hằng số `business-rules.ts` (`VETO-03`)** | Đọc thử `20%` (`80–300` từ, `≤ 50%`), truyện `250–2.500` từ, mở khóa `20` Đốm Lửa, trần `300`, chào mừng `+40`, mời bạn `+40` (≤ `10`/tháng, `7` ngày), Người Khai Mở `+30`, bỏ túi `20`/lần & `30`/ngày, đăng `3` bài/ngày, bán kính `100 m`/`300 m` + `30 m`, tuổi `≥ 16`. | Khớp 100% `packages/shared/src/business-rules.ts`. |
