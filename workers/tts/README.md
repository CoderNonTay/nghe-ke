# Nghe Kể — Vietnamese Podcast Storytelling TTS (`workers/tts`)

Huấn luyện và đánh giá mô hình Text-to-Speech tiếng Việt phong cách **podcast kể chuyện đêm khuya / văn hóa địa phương** cho giai đoạn **Phase 1.5 (Âm thanh hóa, `docs/04` mục 4)**.

> Tách biệt hoàn toàn khỏi runtime Phase 1A (`apps/api`, `apps/mobile`, `apps/web`). Trọng số mô hình, dữ liệu audio tải về và các file `.wav` đầu ra lưu ngoài Git tại `D:\nghe-ke-ml\`.

## Kiến trúc mô hình

- **Mô hình nền**: [`pnnbao-ump/VieNeu-TTS-v3-Turbo`](https://huggingface.co/pnnbao-ump/VieNeu-TTS-v3-Turbo) (**Apache 2.0**), đầu ra 48 kHz (MOSS-Audio-Tokenizer-Nano + `sea-g2p`), hỗ trợ LoRA trên GPU 8 GB VRAM (RTX 2080 Super Max-Q SM 7.5 dùng `fp16` + `GradScaler`).
- **Quy tắc giọng kể**: theo thiết kế chính thức của VieNeu-TTS v3 Turbo, **mỗi LoRA học sâu một giọng kể duy nhất** (điều kiện hóa trực tiếp bằng vector đặc trưng giọng 192 chiều, không cần clip tham chiếu lúc chạy). Muốn có nhiều giọng vùng miền / nam-nữ thì huấn luyện mỗi giọng một adapter LoRA riêng.

## Nguồn dữ liệu miễn phí (100% giấy phép mở thương mại được)

Tất cả nguồn thu thập đều công khai (không gated), miễn phí và có giấy phép cho phép sử dụng thương mại kèm ghi công:

| Nguồn (Hugging Face) | Giấy phép | Phong cách | Vai trò trong pipeline |
| :--- | :--- | :--- | :--- |
| `tranhieudao/vietnamese-tts` | `CC-BY-4.0` | Truyện/văn xuôi có dấu câu chuẩn, gắn nhãn `gender` & `speaker_id` (`Reliable Man`) | Giọng nam kể chuyện trầm ấm, giữ nguyên dấu câu chuẩn |
| `ngoctrinh1209/vietnamese-tts` | `Apache-2.0` | Kể chuyện / sách tâm lý – văn học có dấu câu | Giọng nữ / kể chuyện trầm lắng, phân cụm 1 người nói bằng cosine ≥ 0,85 |
| `minhxthanh/vietnamese-girl-natural-voice-2h` | `MIT` | Giọng nữ tự nhiên phong cách trò chuyện / podcast | Giọng nữ kể chuyện thân mật |
| `doof-ferb/infore2_audiobooks` | `CC-BY-4.0` | Sách nói (audiobook) tiếng Việt đa giọng | Phân cụm tìm giọng kể chuyện sạch nhất + khôi phục dấu câu theo nhịp nghỉ thực |
| `doof-ferb/infore1_25hours` | `CC-BY-4.0` | Đơn giọng phòng thu sạch 25 giờ | Giọng đọc sạch chuẩn + khôi phục dấu câu theo nhịp nghỉ thực |

## Chuẩn hóa dữ liệu & đánh giá tự động

1. **Lọc đơn giọng tuyệt đối**: dùng chính bộ mã hóa giọng 192 chiều của VieNeu-TTS (`kaldi-native-fbank` + speaker ONNX) đo độ tương đồng cosine với tâm cụm giọng mục tiêu (`≥ 0,85`) để loại sạch clip lẫn người nói khác.
2. **Chất lượng phòng thu & nhịp podcast**: lọc độ dài 3,2–14,8 giây, SNR sạch, không vỡ tiếng (clipping = 0), chuẩn hóa âm lượng `-16 LUFS` (khớp chuẩn Phase 1.5 `docs/04` mục 4), giữ 150 ms khoảng thở tự nhiên.
3. **Khôi phục dấu câu bảo toàn 100% từng từ**: với nguồn audiobook chưa có dấu câu, phát hiện khoảng nghỉ thực > 220 ms trên sóng âm và khôi phục dấu phẩy/chấm khớp nhịp thở (kiểm chặt bằng so sánh chuỗi từ verbatim — từ bị thay dù 1 âm tiết sẽ loại bỏ).
4. **Đánh giá khách quan từng vòng (`evaluate_tts.py`)** trên bộ 10 truyện mẫu Nghe Kể (Hà Nội, Huế, Đà Lạt, TP.HCM, Hội An, Cần Thơ, Hoàng Sa/Trường Sa):
   - **WER / CER khứ hồi** bằng Whisper tiếng Việt (`faster-whisper`)
   - **Độ bám giọng** (cosine similarity 192 chiều so với tâm giọng gốc)
   - **Nhịp kể podcast** (từ/phút — mục tiêu 130–175 wpm, tỉ lệ khoảng nghỉ tự nhiên)
   - **Kỹ thuật âm thanh** (`LUFS`, True Peak dBFS, clipping, tốc độ sinh RTF)
