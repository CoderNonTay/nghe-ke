# ĐẶC TẢ THIẾT KẾ UI/UX & LUỒNG MÀN HÌNH — DỰ ÁN "NGHE KỂ"

- **Phiên bản**: 1.1 (16/11/2026) — bổ sung mục 5 (các màn hình còn thiếu), ghi chú tương phản màu, và đánh dấu phần giao diện chỉ xuất hiện từ Phase 1B
- **Triết lý thiết kế**: **"Hoài Cổ Đương Đại" (Contemporary Vietnamese Folklore)**
- **Mục tiêu cảm xúc**: Gợi cảm giác ấm áp, sâu lắng, bí ẩn vừa đủ như đang ngồi bên hiên trà nghe người già kể chuyện xưa — **tránh xa** phong cách máu me/kinh dị rẻ tiền để phù hợp với mọi tầng lớp độc giả yêu văn hóa, lịch sử lẫn truyền thuyết đô thị.

---

## 1. Hệ Thống Thiết Kế Cơ Bản (Design System Tokens)

### 1.1. Bảng Màu Chủ Đạo (Color Palette)

| Vai trò màu | Chế độ Ban Ngày (*Giấy Dó*) | Chế độ Ban Đêm (*Đêm Phố Cổ* — Mặc định Bản đồ) | Ý nghĩa thị giác |
| :--- | :---: | :---: | :--- |
| **Nền chính (Background)** | `#F7F3E8` *(Vàng kem giấy dó)* | `#121417` *(Đen than dịu mắt)* | Đọc chữ lâu không mỏi mắt, tạo chất văn chương khác biệt hẳn Facebook/TikTok. |
| **Nền thẻ nổi (Surface/Card)** | `#FFFDF9` | `#1C2026` | Phân tách rõ thẻ truyện và khung bình luận. |
| **Màu nhấn chính (Primary Accent)** | `#C86D1F` *(Vàng Hổ Phách)* | `#F59E0B` *(Ánh Đèn Lồng Ấm)* | Tượng trưng cho **Đốm Lửa**, ghim truyện nổi bật và nút Mở khóa. |
| **Màu nhấn phụ (Secondary / Thực địa)** | `#166534` *(Xanh Ngọc Tre)* | `#22C55E` *(Xanh Lá Sáng)* | Báo hiệu **Bạn đang ở trong vùng mở khóa GPS miễn phí!**. |
| **Chữ chính (Text Primary)** | `#1F2328` | `#EAE6DF` | Độ tương phản chuẩn WCAG AA+ cho văn bản dài. |
| **Cảnh báo / Nhãn Bí ẩn** | `#991B1B` *(Đỏ Sơn Mài)* | `#EF4444` | Dùng cho nhãn *Truyền thuyết – Bí ẩn* hoặc cảnh báo vi phạm. |

> [!WARNING]
> **Tương phản của màu nhấn ban ngày** (đã đo theo công thức WCAG): Vàng Hổ Phách `#C86D1F` trên nền Giấy Dó `#F7F3E8` chỉ đạt **3,3:1** — đủ cho biểu tượng và chữ cỡ lớn, **không đủ** cho chữ thường (cần 4,5:1). Chữ trắng trên nút nền Hổ Phách đạt 3,7:1, chỉ dùng được với chữ đậm cỡ lớn.
> - Chữ liên kết và nhãn nhỏ trên nền sáng dùng biến thể đậm `#9A4F12` (5,4:1 trên Giấy Dó).
> - Nút chính ban ngày: nền `#9A4F12` chữ trắng, hoặc nền Hổ Phách với chữ đậm từ 17 px.
> - Các cặp còn lại trong bảng đều đạt: chữ chính 14,3:1 (ngày) và 14,8:1 (đêm); Xanh Ngọc Tre 6,4:1; Đỏ Sơn Mài 7,5:1; Ánh Đèn Lồng trên nền đêm 8,6:1; đỏ `#EF4444` trên nền đêm 4,9:1.

### 1.2. Hệ Thống Chữ Viết (Typography — Tối ưu dấu Tiếng Việt)
- **Phông chữ Đọc Truyện & Tiêu đề (Serif)**: **`Lora`** hoặc **`Literata`** (Google Fonts miễn phí, hỗ trợ dấu tiếng Việt tuyệt đẹp, mang hơi thở sách in và tạp chí văn hóa).
- **Phông chữ Giao diện, Bản đồ & Nút bấm (Sans-serif)**: **`Be Vietnam Pro`** (Phông chữ thiết kế riêng cho tiếng Việt, gọn gàng, hiện đại, dễ đọc ở kích thước nhỏ).

---

## 2. Cấu Trúc Điều Hướng 5 Tab Chuẩn Mạng Xã Hội (Bottom Navigation)

```mermaid
flowchart LR
    T1["🗺️ Tab 1: Bản Đồ (Khám phá)"] --- T2["📰 Tab 2: Dòng Chảy (MXH)"]
    T2 --- T3["✍️ Tab 3: (+) Kể Chuyện"]
    T3 --- T4["🎒 Tab 4: Túi Ký Ức & Nhiệm Vụ"]
    T4 --- T5["👤 Tab 5: Hồ Sơ & Ví"]
```

1. **Tab 1 — Bản Đồ (Màn hình Mở đầu Mặc định)**:
   - Bản đồ toàn quốc tùy biến tông màu cổ điển.
   - Thanh tìm kiếm địa danh phía trên + Hàng chip lọc nhanh (*Tất cả*, *🏮 Văn hóa – Lịch sử*, *🗣️ Chuyện phố phường*, *🕯️ Truyền thuyết – Bí ẩn*).
   - Nút nổi trung tâm góc dưới phải: **🧭 "Quét quanh đây (Bỏ túi)"** có hiệu ứng sóng radar nhẹ khi có truyện chưa thu thập gần bạn.
2. **Tab 2 — Dòng Chảy (Social Feed)**:
   - Giao diện lướt đọc như mạng xã hội gồm 3 sub-tab: **Quanh bạn** | **Đang theo dõi** | **Thịnh hành**.
   - Mỗi bài trên Feed hiển thị: Thông tin tác giả + Nút *Follow*, Nhãn địa điểm (*📍 Khu vực Hồ Xuân Hương, Đà Lạt*), Nhãn nguồn gốc (*🗣️ Lời đồn truyền miệng*), Ảnh bìa (nếu có), **Đoạn trích dẫn 4 dòng đầu cực cuốn** và số lượng biểu cảm/bình luận.
3. **Tab 3 — Nút (+) Kể Chuyện**:
   - Mở trình soạn thảo 3 bước tối giản, tự động lưu nháp (`Auto-save Draft`) mỗi 5 giây trên máy để không bao giờ mất bài đang viết dở.
4. **Tab 4 — Túi Ký Ức & Nhiệm Vụ**:
   - Chia làm 2 ngăn:
     - *Túi Ký Ức*: Toàn bộ truyện đã mở khóa hoặc đã *Đi ngang Bỏ túi* (hỗ trợ đọc Offline không cần mạng).
     - *Trạm Đốm Lửa (Nhiệm vụ hằng ngày)*: Thanh tiến độ điểm danh 7 ngày và danh sách nhiệm vụ nhận *Đốm Lửa* miễn phí 1 chạm.
5. **Tab 5 — Hồ Sơ, Ví & Studio Tác Giả**:
   - Trang cá nhân công khai với **Hộ chiếu Vùng Đất** (lưới 34 tỉnh/thành, tỉnh đã mở khóa thực địa thì sáng dấu mộc), truyện đã lưu, số dư *Đốm Lửa*, và khu vực **Truyện của tôi** (trạng thái từng bài: chờ duyệt, cần sửa, đã đăng; lượt đọc và mở khóa).
   - *Từ Phase 1B*: thêm số dư *Xu Vàng*, *Thẻ VIP* và **Creator Studio** đầy đủ (theo dõi *Ngọc Kể*, rút nhuận bút). Ở Phase 1A không hiển thị các mục này, kể cả dạng bị khóa.

---

## 3. Các Luồng Trải Nghiệm Quan Trọng Nhất (Key User Flows)

### 3.1. Luồng Xin Quyền Vị Trí Tinh Tế (Chống bị người dùng bấm "Từ chối")
> [!WARNING]
> Sai lầm phổ biến nhất của app bản đồ là vừa mở app giây đầu tiên đã bật ngay hộp thoại xin quyền GPS thô cứng của iOS/Android — khiến hơn 50% người dùng bấm *"Không cho phép"* theo phản xạ!

**Thiết kế chuẩn cho Nghe Kể**:
1. Mở app lần đầu → Vào thẳng Bản đồ Việt Nam với các cụm truyện nổi bật (chưa hỏi GPS ngay!).
2. Khi người dùng bấm vào nút **"🧭 Quét quanh đây"** hoặc chạm vào 1 câu chuyện để xem mình cách đó bao xa → Hiện một thẻ giải thích thân thiện của riêng app trước:
   *"Cho phép Nghe Kể xác định vị trí để mở khóa MIỄN PHÍ các câu chuyện quanh bước chân bạn. Vị trí của bạn không bao giờ bị hiển thị công khai."*
3. Người dùng bấm *"Đồng ý khám phá"* → Lúc này mới gọi hộp thoại xin quyền `When In Use` của hệ điều hành (tỷ lệ chấp thuận tăng lên trên 85%!).

### 3.2. Luồng Chạm Ghim Bản Đồ -> Đọc 20% -> Mở Khóa

```mermaid
sequenceDiagram
    actor User as Người dùng
    participant Map as Màn hình Bản đồ
    participant Sheet as Ngăn kéo Đọc thử (Bottom Sheet)
    participant Reader as Màn hình Đọc trọn vẹn

    User->>Map: Chạm vào Ghim truyện / Vùng mờ trên bản đồ
    Map->>Sheet: Trượt lên thẻ tóm tắt + Đoạn mở đầu 20%
    Note over Sheet: Hiển thị khoảng cách: "Cách bạn 350m (Đủ điều kiện Miễn phí!)" hoặc "Cách bạn 420km"
    alt Đang ở trong bán kính GPS hợp lệ
        User->>Sheet: Bấm "Mở khóa Thực địa (Miễn phí)" hoặc "Bỏ túi đọc sau"
        Sheet->>Reader: Hiệu ứng mở phong ấn -> Đọc 100% + Nhận dấu mộc Thực địa
    else Đang ở xa địa điểm
        User->>Sheet: Chọn "Dùng 20 Đốm Lửa" (từ Phase 1B thêm "10 Xu Vàng" / "Thẻ VIP")
        Sheet->>Reader: Trừ số dư an toàn -> Mở mượt 80% phần tiếp theo ngay tại chỗ
    end
```

### 3.3. Thiết kế Chi tiết Màn hình Đọc Truyện & Bình Luận Chống Lộ Kết
Bố cục từ trên xuống dưới của màn hình Đọc:
1. **Thanh tiến độ đọc mảnh** ở sát mép trên màn hình + Nút chỉnh cỡ chữ `Aa` + Nút Lưu truyện.
2. **Header Địa điểm & Tác giả**:
   - Dòng địa danh nhỏ: `📍 Khu phố cổ Hội An, TP. Đà Nẵng • Vùng bán kính 250m` *(tên tỉnh/thành theo địa giới hiện hành; giữ tên địa danh quen thuộc ở phía trước)*
   - Tiêu đề truyện cỡ lớn (`24px Lora Bold`).
   - Thẻ tác giả + Nút `+ Theo dõi` + Nhãn khai báo (`🗣️ Giai thoại truyền miệng`).
   - *(Vị trí chờ sẵn cho Phase 1.5)*: Thanh trình phát âm thanh gọn nhẹ `[▶️ Nghe kể câu chuyện này - 05:20]`.
3. **Nội dung Truyện**:
   - Nếu chưa mở khóa: Hiển thị 20% đầu → Lớp sương mờ chuyển sắc (Gradient Fade) → **Khung Mở Khóa (Unlock Card)**.
   - Nếu đã mở khóa: Hiển thị liền mạch 100% văn bản + dòng **Nguồn tham khảo** (với truyện nhãn Tư liệu) + Dải 3 biểu cảm (`🔥 Cuốn hút`, `🏮 Hoài niệm`, `🕯️ Nổi da gà`) + nút **Chia sẻ thẻ truyện**. *Từ Phase 1B*: thêm nút **"🍵 Mời trà Tác giả (Tip Xu)"** ở cuối bài.
   - Góc trên phải có menu `⋯` chứa **Báo cáo** và **Chặn tác giả** trên mọi truyện.
4. **Khu vực Bình luận 2 Tầng**:
   - Tab *Cảm nhận chung* (Ai cũng xem được, không chứa tình tiết kết truyện).
   - Tab *Bàn luận sâu sau khi đọc* (Có biểu tượng ổ khóa nhỏ nếu người dùng chưa mở khóa bài viết: *"Hãy mở khóa câu chuyện để tham gia bàn luận chi tiết cùng 48 độc giả khác"*).

---

## 4. Trạng Thái Rỗng & Trải Nghiệm Gamification Nhỏ Nhưng Đắt Giá

- **Khi quét "Đi ngang Bỏ túi" ở khu vực vùng sâu chưa có ai viết truyện**:
  - Thay vì báo lỗi khô khan *"Không tìm thấy dữ liệu"*, hiển thị thông điệp truyền cảm hứng:
    *"Vùng đất dưới chân bạn vẫn đang giữ kín bí mật của riêng mình. Bạn có biết câu chuyện hay kỷ niệm nào về nơi đây không? Hãy trở thành **Người Khai Mở Đầu Tiên** của vùng đất này (+30 Đốm Lửa khi bài được duyệt)!"*
- **Con dấu Thu thập Thực địa (Stamp UI)**:
  - Những truyện mở bằng GPS thực địa sẽ có một **con dấu mộc đỏ mờ kiểu triện xưa** đóng nhẹ ở góc thẻ truyện (*"Thực địa chứng kiến"*), phân biệt đầy tự hào với những truyện mở từ xa tại nhà!
- **Hộ chiếu Vùng Đất**:
  - Trên hồ sơ, một lưới 34 ô mang tên các tỉnh/thành. Ô của nơi bạn đã mở khóa thực địa sáng lên bằng chính con dấu mộc đó, kèm dòng đếm *"7/34 vùng đất đã đặt chân"*. Chạm vào một ô để xem các truyện đã thu thập ở đó.

---

## 5. Các Màn Hình Bổ Sung Ở Bản 1.1

Những màn hình bắt buộc phải có nhưng bản 1.0 chưa mô tả.

### 5.1. Đăng nhập
- Chỉ xuất hiện khi người dùng làm việc cần tài khoản (mở khóa, bỏ túi, theo dõi). Xem bản đồ và đọc thử không cần đăng nhập.
- Hai nút ngang hàng: **Tiếp tục với Apple** và **Tiếp tục với Google**; bên dưới là dòng chữ nhỏ dẫn tới Điều khoản sử dụng và Chính sách quyền riêng tư.
- Sau đăng nhập lần đầu: chọn tên hiển thị, rồi quay lại đúng việc đang làm dở.

### 5.2. Xác thực số điện thoại
- Chỉ xuất hiện khi người dùng lần đầu bấm **Kể Chuyện** hoặc **Bình luận**.
- Một thẻ giải thích ngắn trước ô nhập: *"Theo quy định về mạng xã hội tại Việt Nam, bạn cần xác thực số điện thoại để đăng truyện và bình luận. Số của bạn không hiển thị với ai."*
- Bước 1: nhập số di động + ô đánh dấu *"Tôi đã đủ 16 tuổi"*. Bước 2: nhập mã 6 số, có đếm ngược gửi lại.
- Xong thì quay lại thẳng màn hình soạn thảo hoặc ô bình luận.

### 5.3. Truyện của tôi & kết quả kiểm duyệt
- Danh sách truyện kèm nhãn trạng thái màu: *Bản nháp*, *Đang chờ duyệt — thường trong 24 giờ*, *Cần sửa*, *Đã đăng*, *Bị từ chối*, *Đang tạm ẩn*.
- Truyện *Cần sửa* hiển thị nguyên văn lý do và nút **Sửa và gửi lại**. Lời lẽ luôn chỉ rõ cần sửa gì, không nhắc tới điểm số hay việc nghi ngờ dùng AI.
- Truyện *Bị từ chối* có nút **Khiếu nại** (một lần).

### 5.4. Lỗi ngay trên màn hình soạn thảo
- Khi luật cứng phát hiện số điện thoại, số nhà kèm điều tiếng…, đoạn văn liên quan được tô nền và có gợi ý cụ thể bên dưới: *"Hãy thay số nhà bằng cách gọi phiếm chỉ, ví dụ 'một căn nhà cũ cuối ngõ'."*
- Nút Gửi chỉ sáng lại khi mọi chỗ được tô đã sửa.

### 5.5. Báo cáo & Chặn
- Menu `⋯` trên mọi truyện, bình luận, hồ sơ → **Báo cáo** mở một bảng chọn lý do; lý do *"Liên quan đến tôi/nơi ở của tôi"* đặt ở đầu danh sách kèm chú thích *"Nội dung sẽ được tạm ẩn trong lúc xem xét"*.
- Sau khi gửi: *"Cảm ơn bạn. Chúng tôi sẽ xem xét trong vòng 24 giờ."*
- **Chặn** có bước xác nhận, hoàn tác được trong Cài đặt.

### 5.6. Cài đặt & quyền riêng tư
- Các mục: Hồ sơ · Quyền vị trí (kèm giải thích app không lưu lịch sử di chuyển) · Thông báo · Danh sách đã chặn · Điều khoản, Chính sách, Quy tắc cộng đồng · **Xóa tài khoản**.
- Xóa tài khoản: nêu rõ những gì sẽ mất, hỏi lựa chọn với truyện đã đăng (gỡ hoặc giữ dưới tên "Người kể ẩn danh"), yêu cầu gõ lại tên người dùng để xác nhận.

### 5.7. Thông báo khi vị trí không dùng được
| Tình huống | Lời nhắn |
| :--- | :--- |
| Tín hiệu yếu (sai số trên 100 m) | *"Tín hiệu định vị đang yếu. Bạn thử ra chỗ thoáng hơn nhé."* |
| Ngoài bán kính | *"Bạn còn cách vùng kể chuyện khoảng 240 m."* kèm nút chỉ đường |
| Vị trí không đủ tin cậy | *"Chưa xác nhận được vị trí của bạn lần này. Bạn vẫn có thể mở truyện bằng Đốm Lửa."* — không buộc tội người dùng |
| Chưa cấp quyền | Thẻ giải thích ở mục 3.1, có nút mở Cài đặt hệ thống nếu đã từ chối trước đó |

### 5.8. Web Admin: màn hình duyệt truyện
- Bố cục ba cột trên máy tính, một cột trên điện thoại (Founder duyệt được khi đang đi ngoài đường).
- **Cột trái**: nội dung truyện, nhãn tác giả khai, nguồn tham khảo.
- **Cột giữa**: bản đồ hiển thị **cả điểm gốc lẫn vòng tròn vùng mờ**, có thanh kéo chỉnh bán kính.
- **Cột phải**: bốn điểm của AI, mã vi phạm phát hiện, cờ hành vi, ba truyện tương đồng nhất, lịch sử của tác giả.
- Bốn nút: **Duyệt** · **Duyệt và chỉnh vùng mờ** · **Trả về** (chọn mẫu lý do theo mã vi phạm) · **Từ chối**. Khi quyết định khác gợi ý của AI, bắt buộc chọn lý do.
