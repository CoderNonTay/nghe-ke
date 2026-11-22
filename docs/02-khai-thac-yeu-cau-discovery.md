# Khảo Sát Yêu Cầu & Nhật Ký Quyết Định Sản Phẩm (PMO Decision Log)

> **Trạng thái**: ✅ **ĐÃ CHỐT VỚI FOUNDER (Ngày 16–17/11/2026)** — Phần 1 đến Phần 4.
> 🟢 **Bản điều chỉnh 1.2 (17/11/2026)** — Founder đã trao toàn quyền triển khai bản 1.1 (`ĐC-01` đến `ĐC-11`) và **chốt phương án tự làm 100% thủ tục pháp lý, không thuê dịch vụ ngoài** (chi tiết quy trình tự nộp & biểu phí nhà nước đã xác minh tại `09` bản 1.1 và `09a-so-tay-tu-lam-thu-tuc-phap-ly.md`).
>
> Tài liệu này là căn cứ gốc (Single Source of Truth) về **quyết định chiến lược**. Con số và luật chi tiết nằm ở PRD (`04`).

---

## Phần 1: 5 Quyết Định Chiến Lược Cốt Lõi

### 1. Nguồn lực & Phương thức Phát triển
- [x] **Tự phát triển (Solo Founder / Developer) cùng hệ thống AI Agents hỗ trợ**.
- **Chiến lược kỹ thuật tương ứng**:
  - Ưu tiên kiến trúc **Modular Monolith** tinh gọn, dễ bảo trì bởi 1 người, hạn chế tối đa Microservices phức tạp.
  - Tận dụng hạ tầng chi phí thấp ở giai đoạn đầu (một VPS nhỏ đặt tại Việt Nam cho App/DB + **Host Local trên máy cá nhân** cho tác vụ AI kiểm duyệt nặng).

### 2. Định dạng Sản phẩm & Mô hình Nền tảng
- [x] **Định vị**: **Mạng xã hội Kể chuyện gắn với Địa điểm (Location-based Social Storytelling Network)** kết hợp **Kinh tế Sáng tạo (Creator Economy)**.
- [x] **MVP (Phase 1)**: Tập trung **Văn bản (Text-only)** để tối ưu tốc độ ra mắt và trải nghiệm đọc mượt mà.
- [x] **Mở rộng Âm thanh (Phase 1.5 / Phase 2)**: Bổ sung **AI Text-to-Speech (TTS)** đọc tự động và phòng thu **Podcast/Giọng đọc thật** cho các tác giả.
- [x] **Thương mại hóa & Tác giả**: Có gói **Nạp VIP / Mua Xu** và cơ chế **Chia sẻ doanh thu (Revenue Share)** minh bạch cho các tác giả sáng tác.

### 3. Phạm vi Địa lý & Chiến lược Nội dung Mở màn
- [x] **Phủ sóng Toàn quốc ngay từ đầu** (34 tỉnh/thành theo địa giới hành chính từ 01/7/2025, đủ các vùng văn hóa trên khắp Việt Nam).
- **Cách giải bài toán dữ liệu mồi (Seed Content)**: Tổng hợp, biên tập và viết lại một cách sáng tạo, tôn trọng bản quyền từ kho tàng giai thoại, truyền thuyết dân gian, lịch sử địa phương; kết hợp gom cụm bản đồ thông minh (Map Clustering) để bản đồ toàn quốc luôn sinh động ở mọi mức thu phóng.

### 4. Định vị Nội dung & Kiến trúc AI Kiểm duyệt
- [x] **Hướng nội dung Đa dạng**: Từ văn hóa, lịch sử, ký ức phố phường đến truyền thuyết đô thị, chuyện đồn thổi, bí ẩn vùng miền.
- [x] **Chiến lược Kiểm duyệt bằng AI (Local-to-Cloud)**:
  - Giai đoạn đầu: Xây dựng Pipeline kiểm duyệt chạy **Model Open-source Local** trên máy cá nhân của Founder (kết nối bất đồng bộ qua hàng đợi), tích lũy bộ dữ liệu thực tế để tiến tới **Fine-tune (LoRA)** một model kiểm duyệt viên chuyên biệt cho văn hóa & pháp luật Việt Nam.
  - Giai đoạn mở rộng: chuyển lên Cloud GPU / Dedicated Server khi lượng bài đăng vượt tải máy local.
- [x] **Chống nội dung AI bịa đặt tràn lan (Anti-AI-Slop & Fabrication Detection)**: Kết hợp kiểm tra hành vi soạn thảo (telemetry), đối chiếu thực tế địa lý và đánh giá dấu hiệu văn mẫu AI bịa đặt nhằm ngăn chặn tình trạng spam truyện rác để trục lợi nhuận bút.

### 5. Mục tiêu Ưu tiên Giai đoạn Đầu
- [x] **Ưu tiên Tăng trưởng Người dùng (User Growth First)**.
- **Hệ quả thiết kế**: Mọi rào cản trả phí phải mềm mại; người dùng không nạp tiền vẫn có trải nghiệm tuyệt vời thông qua đọc thử 20%, đi dạo bỏ túi miễn phí và làm nhiệm vụ hằng ngày tích điểm mở truyện.

---

## Phần 2: Phân Kỳ Tính Năng (Roadmap Scope)

Phase 1 được chia thành hai đợt phát hành (xem điều chỉnh ĐC-03 ở Phần 4).

| Tính năng / Cơ chế | 1A (Ra mắt) | 1B (Kinh tế) | 1.5 (Audio) | 2 (Mở rộng) | Ghi chú |
| :--- | :---: | :---: | :---: | :---: | :--- |
| **Đọc truyện Văn bản + Mạng xã hội (Follow, Feed, Bình luận)** | ✅ | | | | Trụ cột cốt lõi |
| **Mở miễn phí 20% đoạn đầu (Hook Preview)** | ✅ | | | | Kích thích tò mò & hỗ trợ SEO Web |
| **Mở khóa GPS bán kính linh hoạt** | ✅ | | | | Miễn phí 100% khi tới thực địa |
| **"Đi ngang Bỏ túi" (Walk-by Pocket)** | ✅ | | | | Thu thập ngoài đường, đọc sau ở nhà |
| **Tọa độ vùng mờ (Fuzzy Pinning)** | ✅ | | | | **Bắt buộc** để bảo vệ quyền riêng tư nhà dân |
| **Đốm Lửa & Nhiệm vụ hằng ngày mở truyện từ xa** | ✅ | | | | Động lực quay lại app mỗi ngày |
| **Đăng truyện + Xác thực số điện thoại** | ✅ | | | | Yêu cầu pháp lý với mạng xã hội |
| **AI Kiểm duyệt Local + Phát hiện văn mẫu AI + Duyệt tay** | ✅ | | | | Chế độ Bóng khi ra mắt |
| **Web đọc thử, thẻ chia sẻ, Báo cáo/Chặn, Admin** | ✅ | | | | Tăng trưởng và tuân thủ Store |
| **Mua Xu Vàng, Mời trà, Thẻ Lữ Khách VIP** | | ✅ | | | Cần Giấy phép mạng xã hội |
| **Chia sẻ doanh thu, rút nhuận bút** | | ✅ | | | Quỹ VIP chia theo từng hội viên |
| **Quảng cáo nhận thưởng** | | ✅ | | | |
| **AI Text-to-Speech & Podcast tác giả** | | | ✅ | | Schema thiết kế sẵn từ Phase 1 |
| **Bộ sưu tập công khai, Lộ trình Kể Chuyện** | | | ✅ | | |
| **Thước đo "Thực hư" & "Dân bản địa xác nhận"** | | | | ✅ | |
| **Bản đồ Sương Mù (Fog of War)** | | | | ✅ | Hộ chiếu Vùng Đất ở 1A là bước đệm |
| **Radio Hành Trình** | | | | ✅ | Sau khi có kho Audio |
| **Trạm Nghe Kể (QR/NFC, B2B)** | | | | ✅ | |
| **Check-in ngoại tuyến** | | | | ✅ | Dời từ yêu cầu phi chức năng của bản 1.0 |

---

## Phần 3: Lưu Ý Quản Trị Rủi Ro Từ PMO (Đã tích hợp vào PRD & Kiến trúc)

1. **Tách biệt Tiền miễn phí & Tiền chia doanh thu**: Để tránh việc kẻ gian lập nick ảo làm nhiệm vụ miễn phí hoặc dùng AI đẻ truyện rác rồi tự mở khóa để rút tiền thật của Founder, hệ thống áp dụng **Kinh tế 2 đồng tiền** (*Đốm Lửa* miễn phí dùng để tăng trưởng user — không quy đổi tiền mặt; *Xu Vàng / Quỹ VIP* từ tiền nạp thật mới trích chia doanh số *Ngọc Kể* cho tác giả).
2. **Không Fine-tune mù khi chưa có dữ liệu**: Giai đoạn đầu chạy Local LLM với **System Prompt + Rubric chấm điểm + Few-shot Examples**, đồng thời lưu lại mọi quyết định duyệt/sửa của Founder làm tập dữ liệu chuẩn. Chỉ Fine-tune QLoRA khi có từ 1.500 mẫu đã gán nhãn và việc cải tiến prompt đã chững lại (điều kiện đầy đủ ở tài liệu `11` mục 11).
3. **Bản quyền Nội dung mồi (Seed Content)**: Với các câu chuyện sưu tầm, hệ thống biên tập lại lời kể theo văn phong riêng của *Nghe Kể* và ghi rõ nguồn tham khảo dân gian/sử liệu (không sao chép nguyên văn bài viết có bản quyền của cá nhân khác).

---

## Phần 4: Điều Chỉnh Sau Rà Soát Nguồn Lực & Pháp Lý (Bản 1.1)

Ba loại điều chỉnh: **Dữ kiện** (thực tế đã thay đổi, bắt buộc sửa), **Tuân thủ** (luật yêu cầu), **Đề xuất** (PMO khuyến nghị để nguồn lực hợp lý — chờ Founder xác nhận).

| Mã | Điều chỉnh | Lý do | Loại |
| :-- | :--- | :--- | :--- |
| **ĐC-01** | Dùng **34 tỉnh/thành, không còn cấp huyện**; gom cụm bản đồ theo Tỉnh → ô lưới → ghim. | Sắp xếp đơn vị hành chính có hiệu lực 01/7/2025. Bộ tài liệu cũ ghi 63 tỉnh thành và gom theo Quận/Huyện. | Dữ kiện |
| **ĐC-02** | **Xác thực số điện thoại** trước khi đăng truyện, bình luận; độ tuổi tối thiểu 16; database production đặt tại Việt Nam; cần **công ty** để thông báo/xin giấy phép mạng xã hội. | Nghị định 147/2024, Luật Bảo vệ dữ liệu cá nhân 2025. Chi tiết ở tài liệu `09`. | Tuân thủ |
| **ĐC-03** | Chia Phase 1 thành **1A (ra mắt, chưa có tiền thật)** và **1B (Xu Vàng, VIP, nhuận bút, quảng cáo)**. 1B mở khi đạt cổng chỉ số và có giấy phép. | Hoạt động có doanh thu trên mạng xã hội cần giấy phép; thanh toán, thuế, trả tiền cho cá nhân là ba việc nặng nhất và chỉ có ý nghĩa khi đã có người đọc. Ra mắt sớm hơn 4–6 tuần, đúng với quyết định "ưu tiên tăng trưởng". | **Đề xuất — chờ Founder xác nhận** |
| **ĐC-04** | Mục tiêu nội dung mồi lúc ra mắt là **300 truyện** (2 cụm dày + phủ 34 tỉnh), lên 500 sau 2 tháng; thay cho 500–1.000. | 500–1.000 truyện tương đương 170–330 giờ biên tập, không khả thi song song với việc viết code. Vẫn giữ quyết định phủ toàn quốc. | **Đề xuất — chờ Founder xác nhận** |
| **ĐC-05** | **Quỹ nhuận bút VIP chia theo từng hội viên** thay cho gộp toàn sàn. | Cách gộp cho phép một tài khoản VIP tự đọc truyện của mình để hút quỹ của người khác. Cách mới làm gian lận tự lỗ mà không cần xây hệ thống phát hiện. | **Đề xuất — chờ Founder xác nhận** |
| **ĐC-06** | **Chốt một công nghệ cho mỗi tầng**: Expo, NestJS, Next.js, PostgreSQL; bỏ Redis ở MVP; worker kiểm duyệt bằng Node chạy trực tiếp trên máy; toàn bộ TypeScript. | Tài liệu cũ để ngỏ nhiều lựa chọn "A hoặc B" khiến AI Agent tự chọn mỗi lần một kiểu; bớt dịch vụ phải vận hành. Chi tiết ở tài liệu `10`. | **Đề xuất — chờ Founder xác nhận** |
| **ĐC-07** | Đăng nhập chỉ bằng **Google và Apple**, không làm email/mật khẩu. | Bỏ được luồng quên mật khẩu, xác minh email và hạ tầng gửi thư. | **Đề xuất — chờ Founder xác nhận** |
| **ĐC-08** | Kiểm duyệt ra mắt ở **chế độ Bóng**: AI chấm điểm, Founder duyệt tay mọi bài cho tới khi AI đạt ngưỡng tin cậy; cam kết kết quả trong 24 giờ. | Nền tảng chịu trách nhiệm về nội dung công khai; máy kiểm duyệt là laptop không trực 24/7; đây cũng là cách nhanh nhất để có dữ liệu huấn luyện. | **Đề xuất — chờ Founder xác nhận** |
| **ĐC-09** | Nhiệm vụ: **bỏ thưởng bình luận**, thêm thưởng chia sẻ thẻ truyện; thêm kiểm duyệt nhẹ cho bình luận. | Thưởng cho bình luận tạo động cơ spam và tăng tải kiểm duyệt; chia sẻ phục vụ trực tiếp mục tiêu tăng trưởng. | **Đề xuất — chờ Founder xác nhận** |
| **ĐC-10** | Dời sang giai đoạn sau: check-in ngoại tuyến, bộ sưu tập công khai, đổi Ngọc Kể sang Xu Vàng có thưởng. | Giảm phạm vi Phase 1; mỗi mục đều cần thiết kế riêng và không ảnh hưởng trải nghiệm cốt lõi. | **Đề xuất — chờ Founder xác nhận** |
| **ĐC-11** | Thống nhất các con số lệch nhau giữa các tài liệu: ngưỡng vận tốc (150 km/h khi cách trên 5 km), ba danh mục truyện, vector 1024 chiều (`bge-m3`), độ dài truyện 250–2.500 từ, bổ sung bảng giá Xu Vàng. | Bản cũ ghi 120 km/h ở PRD và 150 km/h ở thiết kế CSDL; ba và bốn danh mục ở hai chỗ; hai model embedding khác số chiều; giá Xu chưa được định nghĩa. | Dữ kiện |

### Những điểm Founder đã chốt thêm & tham số mở (Cập nhật 17/11/2026)
1. **Thủ tục công ty, giấy phép mạng xã hội, nhãn hiệu, thuế giai đoạn đầu**: ✅ **ĐÃ CHỐT — Founder tự làm 100% qua dịch vụ công trực tuyến, không thuê dịch vụ bên ngoài** (xem hướng dẫn từng bước tại `docs/09a-so-tay-tu-lam-thu-tuc-phap-ly.md`; tiết kiệm 25–55 triệu đồng).
2. **Các đề xuất `ĐC-03` đến `ĐC-10`**: ✅ **ĐÃ ÁP DỤNG CHÍNH THỨC** làm cơ sở lập kế hoạch code chi tiết và kế hoạch Go-Live.
3. **Quỹ thời gian mỗi tuần & Thành phố cụm dày đầu tiên**: Thiết kế kế hoạch theo nhịp chuẩn Solo Founder + AI Agents (mặc định tham chiếu kịch bản 25 giờ/tuần, kèm bảng co giãn 15h/40h) và giữ 2 cụm dày Hà Nội + TP.HCM theo `docs/08` mục 4 (ưu tiên nạp trước nơi Founder cư trú để tiện test GPS thực địa).

### Cập nhật 21/11/2026 (Rà soát tiền Sprint 1 — Q1..Q5)
1. **Q1 — Quà chào mừng người dùng mới**: Cộng **`+40 Đốm Lửa`** ngay khi tạo tài khoản lần đầu qua `wallet_apply` (đủ mở 2 truyện tiêu chuẩn, bảo đảm người dùng ở mọi tỉnh thành ngoài HN/TP.HCM trải nghiệm trọn vẹn ngay phiên đầu).
2. **Q2 — Nguồn tile bản đồ Phase 1A**: Ưu tiên **Vector Tile của nhà cung cấp trong nước đã thẩm định đo đạc bản đồ** (Vietmap / Goong / TrackAsia) kết hợp lớp nhãn chủ quyền cứng `sovereignty-labels`. Dời phương án tự dựng PMTiles từ OSM lên Cloudflare R2 sang giai đoạn mở rộng (> 10.000 MAU), kèm yêu cầu bắt buộc lọc sạch nhãn/ranh giới tranh chấp ngay từ bước build `.pmtiles`.
3. **Q3 — Chuẩn hóa repo & tài liệu**: Giữ chuẩn đối tượng phẳng `BUSINESS_RULES` và cấu trúc tệp hiện hành của `packages/shared`, đồng bộ `docs/15` khớp code; thống nhất dùng `AGENTS.md` thay cho `CLAUDE.md`; dùng **Biome** (`.editorconfig` + `biome.json`) cho lint.
4. **Q4 — Bảo vệ trải nghiệm độc giả đã mở khóa**: Thêm cột `pending_revision_json` trên `story_bodies` để giữ bản đang xuất bản hiển thị bình thường trong lúc chờ duyệt bản sửa; khi tác giả xóa tài khoản, truyện đã có người dùng khác mở khóa trả phí (Đốm Lửa hoặc Xu Vàng) chỉ cho phép ẩn danh tác giả ("Người kể ẩn danh") thay vì gỡ mất nội dung của người đã mua.
5. **Q5 — Chống xóa nick tạo lại bằng cùng SIM & Lưu trữ tuân thủ**: Áp dụng **thời gian chờ (cooldown) 30 ngày** cho số điện thoại vừa gắn với tài khoản bị xóa trước khi được xác thực cho tài khoản mới; kế thừa trạng thái khóa quyền đăng và số báo cáo khẩn bị bác trong 24 tháng; mở rộng `compliance_account_archives` lưu đóng băng 24 tháng cho mọi tài khoản xóa (kèm `username`, `email`, `provider_subject` mã hóa).
