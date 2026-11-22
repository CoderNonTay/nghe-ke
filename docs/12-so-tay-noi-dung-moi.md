# SỔ TAY NỘI DUNG MỒI (SEED CONTENT) — DỰ ÁN "NGHE KỂ"

- **Phiên bản**: 1.0 (16/11/2026)
- **Mục tiêu**: có **300 truyện đã biên tập** trên bản đồ vào ngày ra mắt công khai, phủ đủ 34 tỉnh/thành, với 2 cụm đủ dày để trải nghiệm "Đi ngang Bỏ túi" hoạt động thật.

> [!IMPORTANT]
> Nội dung mồi là hạng mục **tốn công nhất ngoài việc viết code**: thực tế cần **35–45 phút/truyện** để kiểm chứng 2 nguồn độc lập, biên tập giọng Nghe Kể và xác minh tọa độ theo địa giới 34 tỉnh mới — tương đương **175–200 giờ** nếu một người tự viết đủ 300 bài, hoặc **~100 giờ** nếu huy động được 5–10 Người Giữ Lửa sáng lập viết phụ 100–120 bài (mục 8). Phải chạy song song từ Sprint 0, không dồn vào cuối.

---

## 1. Vì Sao Là 300, Không Phải 500–1.000

| Phương án | Số truyện | Công biên tập (thực tế 35–45 phút/truyện) | Nhận xét |
| :--- | :---: | :---: | :--- |
| Kế hoạch cũ | 500–1.000 | 300–750 giờ | Hoàn toàn quá tải cho một người trong khi vẫn phải code. |
| **Kế hoạch điều chỉnh** | **300 lúc ra mắt**, lên 500 sau 2 tháng | **100 giờ** *(nếu có CTV sáng lập viết 100–120 bài)* hoặc **175–200 giờ** *(nếu tự viết 100%)* | Đủ để mọi tỉnh có nội dung và 2 cụm có mật độ đi bộ được. |

Chất lượng quan trọng hơn số lượng: Nghe Kể cấm "rác AI" với người dùng, nên kho truyện của ban biên tập phải là chuẩn mực. Một truyện mồi sai địa danh gây hại nhiều hơn một ô bản đồ trống.

---

## 2. Phân Bổ Theo Địa Bàn

Việt Nam hiện có **34 đơn vị hành chính cấp tỉnh** (từ 01/7/2025) và không còn cấp huyện. Mã tỉnh dưới đây theo bảng danh mục hiện hành; đối chiếu lại với Quyết định 19/2025/QĐ-TTg trước khi nạp vào bảng `provinces`.

### 2.1. Hai cụm dày (120 truyện)

| Cụm | Số truyện | Vùng lõi (đi bộ được) |
| :--- | :---: | :--- |
| **Hà Nội** | 60 | Khu phố cổ – Hồ Gươm – Hồ Tây – Văn Miếu |
| **TP. Hồ Chí Minh** | 60 | Quận 1 cũ – Chợ Lớn – khu Bến Nghé, Sài Gòn |

Trong vùng lõi, đặt mục tiêu **mỗi 300 m đi bộ gặp ít nhất một truyện**. Founder đang ở thành phố nào thì ưu tiên làm cụm đó trước để tự kiểm thử thực địa.

### 2.2. Ba mươi tư tỉnh/thành (180 truyện)

Mỗi tỉnh tối thiểu 4 truyện; tỉnh hợp nhất từ nhiều tỉnh cũ có thêm truyện để mỗi vùng văn hóa cũ đều hiện diện. Số của Hà Nội và TP.HCM dưới đây là phần **ngoài** vùng lõi.

| Mã | Tỉnh/Thành | Hợp nhất từ | Số truyện |
| :-- | :--- | :--- | :---: |
| 01 | TP. Hà Nội | — | 4 |
| 04 | Cao Bằng | — | 4 |
| 08 | Tuyên Quang | Tuyên Quang, Hà Giang | 5 |
| 11 | Điện Biên | — | 4 |
| 12 | Lai Châu | — | 4 |
| 14 | Sơn La | — | 4 |
| 15 | Lào Cai | Lào Cai, Yên Bái | 5 |
| 19 | Thái Nguyên | Thái Nguyên, Bắc Kạn | 5 |
| 20 | Lạng Sơn | — | 4 |
| 22 | Quảng Ninh | — | 6 |
| 24 | Bắc Ninh | Bắc Ninh, Bắc Giang | 5 |
| 25 | Phú Thọ | Phú Thọ, Vĩnh Phúc, Hòa Bình | 6 |
| 31 | TP. Hải Phòng | Hải Phòng, Hải Dương | 5 |
| 33 | Hưng Yên | Hưng Yên, Thái Bình | 5 |
| 37 | Ninh Bình | Ninh Bình, Hà Nam, Nam Định | 6 |
| 38 | Thanh Hóa | — | 6 |
| 40 | Nghệ An | — | 5 |
| 42 | Hà Tĩnh | — | 4 |
| 44 | Quảng Trị | Quảng Trị, Quảng Bình | 5 |
| 46 | TP. Huế | — | 8 |
| 48 | TP. Đà Nẵng | Đà Nẵng, Quảng Nam | 8 |
| 51 | Quảng Ngãi | Quảng Ngãi, Kon Tum | 5 |
| 52 | Gia Lai | Gia Lai, Bình Định | 5 |
| 56 | Khánh Hòa | Khánh Hòa, Ninh Thuận | 5 |
| 66 | Đắk Lắk | Đắk Lắk, Phú Yên | 5 |
| 68 | Lâm Đồng | Lâm Đồng, Đắk Nông, Bình Thuận | 8 |
| 75 | Đồng Nai | Đồng Nai, Bình Phước | 5 |
| 79 | TP. Hồ Chí Minh | TP.HCM, Bình Dương, Bà Rịa – Vũng Tàu | 6 |
| 80 | Tây Ninh | Tây Ninh, Long An | 5 |
| 82 | Đồng Tháp | Đồng Tháp, Tiền Giang | 5 |
| 86 | Vĩnh Long | Vĩnh Long, Bến Tre, Trà Vinh | 6 |
| 91 | An Giang | An Giang, Kiên Giang | 6 |
| 92 | TP. Cần Thơ | Cần Thơ, Sóc Trăng, Hậu Giang | 6 |
| 96 | Cà Mau | Cà Mau, Bạc Liêu | 5 |
| | **Tổng** | | **180** |

Các điểm du lịch đông khách (Huế, Hội An – Đà Nẵng, Đà Lạt – Lâm Đồng) được cộng thêm để du khách mở app là có truyện.

### 2.3. Cơ cấu theo danh mục và nhãn

| Danh mục | Tỷ lệ | Nhãn nguồn gốc chủ đạo |
| :--- | :---: | :--- |
| 🏮 Văn hóa – Lịch sử | 50% | Tư liệu / Có thật |
| 🗣️ Chuyện phố phường | 30% | Tư liệu, Lời đồn |
| 🕯️ Truyền thuyết – Bí ẩn | 20% | Lời đồn |

Truyện mồi **ưu tiên địa danh công cộng** (`PUBLIC_LANDMARK`): di tích, cầu, chợ, đình đền, hồ, đèo. Hạn chế truyện vùng mờ dân cư trong đợt đầu để giảm rủi ro pháp lý khi chưa có cộng đồng báo cáo.

---

## 3. Quy Trình Sản Xuất Một Truyện (Thực Tế 35–45 Phút)

| Bước | Việc | Thời gian |
| :-- | :--- | :---: |
| 1 | **Chọn đề tài** từ danh sách ứng viên của tỉnh (địa danh + điều thú vị về nó). | 3 phút |
| 2 | **Đọc ít nhất 2 nguồn độc lập** về cùng một sự việc. Chỉ một nguồn thì gắn nhãn *Lời đồn*. | 10–15 phút |
| 3 | **Ghi dàn ý sự kiện** bằng lời của mình: ai, khi nào, ở đâu, chi tiết đáng nhớ nhất. Đóng các nguồn lại. | 4 phút |
| 4 | **Viết bản nháp** 400–800 từ từ dàn ý (có thể dùng AI theo mục 5). | 5 phút |
| 5 | **Biên tập**: sửa giọng kể, viết lại đoạn mở đầu, kiểm từng tên riêng và con số với nguồn. | 8–10 phút |
| 6 | **Xác minh vị trí** trên bản đồ: địa danh còn tồn tại, đúng phường/xã theo địa giới mới, chấm đúng điểm. | 4 phút |
| 7 | **Điền bảng nhập liệu** (mục 6), ghi nguồn. | 2 phút |

Làm theo **lô theo tỉnh**: nghiên cứu 5–6 đề tài của một tỉnh trong một lượt sẽ nhanh hơn nhảy giữa các tỉnh.

---

## 4. Chuẩn Biên Tập "Giọng Nghe Kể"

1. **Đoạn mở đầu quyết định tất cả.** 80–150 từ đầu là phần đọc thử miễn phí; nó phải đặt người đọc vào đúng địa điểm và để lại một câu hỏi chưa trả lời. Không mở bằng "Từ xa xưa…" hay giới thiệu chung về tỉnh.
2. **Giọng người kể chuyện bên hiên trà**: câu ngắn, cụ thể, có một chi tiết giác quan (tiếng, mùi, ánh sáng). Không dùng giọng thuyết minh du lịch hay bách khoa thư.
3. **Tên riêng và con số phải đúng.** Năm, triều đại, tên người, tên địa danh kiểm lại từng cái.
4. **Dùng tên địa danh mà người dân vẫn gọi**, kèm tên hành chính mới nếu khác (ví dụ "phố cổ Hội An, nay thuộc thành phố Đà Nẵng").
5. **Không kết bằng bài học đạo đức.** Kết bằng hình ảnh hoặc một câu để ngỏ.
6. **Trung tính với tín ngưỡng**: kể "người dân tin rằng…", không khẳng định hiện tượng siêu nhiên là thật.
7. **Độ dài**: 400–800 từ. Chuyện dài hơn thì tách thành hai truyện ở hai điểm gần nhau.
8. **Ghi nguồn** ở trường `source_note`, dạng "Theo *Tên sách/Tên bài*, tác giả, năm" — tối thiểu một nguồn với nhãn Tư liệu.

**Không làm**: chép hoặc diễn đạt lại sát câu chữ của một bài cụ thể; bịa chi tiết để truyện hay hơn dưới nhãn Tư liệu; viết về nhà riêng, cơ sở kinh doanh đang hoạt động.

---

## 5. Dùng AI Hỗ Trợ Viết Nháp

AI được dùng ở **bước 4** để chuyển dàn ý thành văn, và **không** được dùng để tìm sự kiện — model bịa tên người, năm tháng, địa danh rất tự tin.

```text
Bạn là biên tập viên của Nghe Kể. Hãy viết một câu chuyện 500-700 từ từ dàn ý dưới đây.

Quy tắc:
- Chỉ dùng sự kiện có trong dàn ý. Không thêm tên người, năm tháng, địa danh, số liệu nào khác.
  Nếu thiếu thông tin để nối mạch, viết [CẦN BỔ SUNG: …] thay vì tự nghĩ ra.
- Mở đầu bằng một cảnh cụ thể tại địa điểm, trong 100 từ đầu phải gợi ra một câu hỏi chưa trả lời.
- Giọng kể gần gũi như người lớn tuổi kể chuyện, câu ngắn, có một chi tiết về âm thanh, mùi
  hoặc ánh sáng.
- Với chi tiết tín ngưỡng, viết "người dân tin rằng", không khẳng định là thật.
- Không kết bằng bài học đạo đức. Kết bằng một hình ảnh.
- Không dùng các cụm: "từ xa xưa", "trải qua bao thăng trầm", "chứng nhân lịch sử",
  "câu chuyện khép lại".

Địa điểm: {tên địa danh, phường/xã, tỉnh}
Nhãn: {Tư liệu | Lời đồn}
Dàn ý sự kiện:
{dàn ý}
```

Sau khi AI viết: người biên tập **viết lại đoạn mở đầu bằng tay**, xử lý mọi chỗ `[CẦN BỔ SUNG]`, và đối chiếu từng tên riêng với nguồn. Truyện mồi cũng chạy qua pipeline kiểm duyệt như truyện người dùng; nếu `ai_slop_fabrication_probability` vượt 40 thì biên tập lại.

---

## 6. Bảng Nhập Liệu

Một tệp CSV (UTF-8), mỗi dòng một truyện, nạp bằng công cụ `tools/seed-import`:

| Cột | Bắt buộc | Ví dụ / Giá trị |
| :--- | :---: | :--- |
| `title` | ✓ | Tiếng chuông không ai đánh ở… |
| `body` | ✓ | Toàn văn 400–800 từ |
| `category` | ✓ | `CULTURE_HISTORY` \| `STREET_LIFE` \| `LEGEND_MYSTERY` |
| `origin_declaration` | ✓ | `REAL_HISTORICAL` \| `ORAL_FOLKLORE` |
| `location_type` | ✓ | `PUBLIC_LANDMARK` \| `FUZZY_ZONE` |
| `lat`, `lng` | ✓ | Tọa độ thập phân, 5–6 chữ số sau dấu phẩy |
| `province_code` | ✓ | Mã ở mục 2.2 |
| `ward_code` | | Mã đơn vị cấp xã theo `wards.json` (khuyến nghị để liên kết trang web không trùng tên) |
| `ward_display_name` | ✓ | Tên phường/xã theo địa giới hiện hành |
| `place_label` | ✓ | Khu vực Hồ Xuân Hương |
| `unlock_radius_m` | | Để trống thì lấy mặc định theo loại địa điểm |
| `source_note` | ✓ với Tư liệu | Theo *…*, tác giả, năm |
| `author_username` | ✓ | Tài khoản ban biên tập |
| `editor_checked` | ✓ | `yes` sau khi qua checklist mục 7 |

Truyện mồi đăng dưới tài khoản hệ thống (`is_system_account = true`), hiển thị nhãn **"Ban biên tập Nghe Kể"**, và không tham gia chia nhuận bút ở Phase 1B.

---

## 7. Checklist Trước Khi Đánh Dấu `editor_checked = yes`

- [ ] Có ít nhất 2 nguồn (Tư liệu) hoặc ghi rõ là lời đồn.
- [ ] Mọi tên riêng, năm tháng khớp với nguồn.
- [ ] Địa danh còn tồn tại; điểm chấm trên bản đồ đúng; tên phường/xã và tỉnh theo địa giới mới.
- [ ] 100 từ đầu đủ hấp dẫn khi đọc tách riêng.
- [ ] Không có câu nào trùng nguyên văn với nguồn.
- [ ] Không nhắc tới nhà riêng, cơ sở kinh doanh, người đang sống.
- [ ] Nội dung về lịch sử, tín ngưỡng, chủ quyền đúng với tài liệu `11`.
- [ ] Đã đọc to một lần; không còn câu nào nghe như thuyết minh.

---

## 8. Nguồn Tư Liệu & Cộng Tác

**Nguồn nên dùng**: địa chí tỉnh/huyện; sách sưu tầm văn học dân gian địa phương; hồ sơ di tích trên cổng thông tin của sở văn hóa và ban quản lý di tích; bia ký, thần tích đã công bố; báo chí chính thống; Wikipedia tiếng Việt (chỉ để lần ra nguồn gốc, không phải nguồn cuối).

**Nguồn không dùng làm căn cứ**: bài đăng mạng xã hội không dẫn nguồn, video kể chuyện giải trí, nội dung do AI tổng hợp.

**Cách chia việc để không làm một mình**:
- Mời 5–10 **Người Giữ Lửa sáng lập**: hướng dẫn viên, giáo viên sử, sinh viên ngành văn hóa – du lịch, quản trị viên các nhóm yêu sử địa phương. Mỗi người nhận một tỉnh quen thuộc, viết 5–10 truyện, đứng tên tác giả thật, nhận huy hiệu sáng lập và quyền lợi ưu tiên khi mở nhuận bút.
- Liên hệ bảo tàng, ban quản lý di tích, câu lạc bộ sử học: họ có tư liệu và cần kênh phổ biến.
- Chiến dịch **"Hỏi ông bà một chuyện"** trên kênh nội dung (tài liệu `13`): người trẻ ghi lại một chuyện ông bà kể về nơi mình sống theo mẫu 5 câu hỏi, gửi qua biểu mẫu; ban biên tập chọn và biên tập.

---

## 9. Tiến Độ

| Giai đoạn | Mốc | Số truyện lũy kế |
| :--- | :--- | :---: |
| Sprint 0 | 30 truyện đầu tiên, đồng thời làm 20 mẫu "đạt" cho bộ đề chuẩn kiểm duyệt | 30 |
| Sprint 1–2 | Xong cụm dày thứ nhất | 90 |
| Sprint 3–4 | Xong cụm dày thứ hai, bắt đầu rải tỉnh | 180 |
| Sprint 5–6 | Phủ đủ 34 tỉnh | 300 |
| 8 tuần sau ra mắt | Bổ sung theo vùng có nhiều người dùng nhất | 500 |

Nhịp cần giữ: **khoảng 20 truyện mỗi tuần**, tức 6–7 giờ/tuần.
