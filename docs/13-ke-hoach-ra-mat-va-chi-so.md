# KẾ HOẠCH RA MẮT, TĂNG TRƯỞNG & CHỈ SỐ — DỰ ÁN "NGHE KỂ"

- **Phiên bản**: 1.0 (16/11/2026)
- **Mục đích**: Trả lời ba câu hỏi mà bộ tài liệu trước chưa trả lời: người dùng đầu tiên đến từ đâu, đo thành công bằng gì, và điều kiện nào thì được đi tiếp sang giai đoạn tốn tiền hơn.

---

## 1. Các Cổng Quyết Định

Mỗi giai đoạn chỉ mở khi giai đoạn trước đạt cổng. Không đạt thì dừng lại sửa, không đổ thêm công sức.

```mermaid
flowchart LR
    G0["Giai đoạn 0<br/>Kiểm chứng nhu cầu"] -->|"Cổng A"| B["Xây 1A<br/>Sprint 1–6"]
    B -->|"Cổng B"| L["Ra mắt công khai 1A"]
    L -->|"Cổng C"| M["Mở 1B<br/>Kinh tế sáng tạo"]
    M -->|"Cổng D"| P["Phase 1.5<br/>Âm thanh"]
```

| Cổng | Điều kiện | Nếu không đạt |
| :--- | :--- | :--- |
| **A — Có người quan tâm** (sau 4–6 tuần làm kênh nội dung, chạy song song Sprint 0–1) | Đạt **2 trong 3**: ≥ 150 người để lại liên hệ chờ app; ≥ 30 câu chuyện do người xem gửi về; ≥ 3 video/bài đạt trên 10.000 lượt xem tự nhiên | Đổi cách kể, đổi nền tảng hoặc đổi nhóm nội dung; chưa mở rộng code ngoài Sprint 2 |
| **B — Sẵn sàng ra mắt** | Đủ checklist M2 ở tài liệu `09`; 300 truyện mồi; beta kín ≥ 50 người, tỷ lệ phiên không lỗi ≥ 99%; ≥ 60% người thử mở khóa được ít nhất 1 truyện trong phiên đầu | Kéo dài beta |
| **C — Đáng để làm tiền** | Đạt cả 4: ≥ 2.000 người dùng hoạt động tháng; giữ chân ngày 30 ≥ 8%; ≥ 30 tác giả cộng đồng có truyện được duyệt; đã có Giấy phép mạng xã hội | Tập trung giữ chân và nội dung; chưa làm IAP |
| **D — Đáng để làm âm thanh** | ≥ 100 người trả tiền/tháng hoặc ≥ 10.000 người dùng hoạt động tháng | Tiếp tục tối ưu 1B |

Cổng C có lý do tài chính rõ ràng: với tỷ lệ trả tiền điển hình 2–3%, dưới 2.000 người dùng thì doanh thu không đủ bù công xây và vận hành hệ thống tiền thật (xem tài liệu `14` mục 4).

---

## 2. Giai Đoạn 0: Kênh Nội Dung Trước, App Sau

**Chi phí bằng tiền: 0 đồng. Chi phí thời gian: 4–5 giờ/tuần.** Tận dụng chính truyện mồi đang viết.

| Hạng mục | Cách làm |
| :--- | :--- |
| **Kênh** | Một kênh video ngắn (TikTok, đăng lại lên Reels và Shorts) + một trang Facebook. Không mở nhiều hơn. |
| **Định dạng** | Video 45–75 giây: mở bằng cảnh địa điểm thật và một câu hỏi, kể 80% câu chuyện, dừng trước đoạn kết: *"Phần còn lại nằm ở chính nơi này."* Đúng với cơ chế đọc thử 20% của app. |
| **Nhịp** | 3 video/tuần, mỗi video ghim tên địa điểm. Ưu tiên cụm dày đang làm seed. |
| **Thu liên hệ** | Một trang đích trên tên miền chính: giới thiệu 3 dòng, bản đồ tĩnh có các điểm truyện, ô nhập email/Zalo "Báo cho tôi khi app ra mắt", biểu mẫu "Gửi câu chuyện về nơi bạn sống". |
| **Chiến dịch** | **"Hỏi ông bà một chuyện"**: mẫu 5 câu hỏi để người trẻ phỏng vấn người lớn tuổi về nơi mình sống; chuyện hay được dựng thành video và ghi tên người gửi. |
| **Đo** | Số liên hệ, số chuyện gửi về, lượt xem, tỷ lệ xem hết; tỉnh nào phản hồi mạnh nhất (dùng để ưu tiên seed). |

---

## 3. Kế Hoạch Ra Mắt Phase 1A

| Thời điểm | Việc |
| :--- | :--- |
| **T−6 tuần** | Mời 5–10 Người Giữ Lửa sáng lập dùng bản thử và viết truyện đầu tiên. |
| **T−4 tuần** | Beta kín qua TestFlight và Internal Testing cho 50–150 người từ danh sách chờ. Nếu dùng tài khoản Google Play cá nhân, đây cũng là 14 ngày thử nghiệm bắt buộc với ≥ 12 người. |
| **T−2 tuần** | Sửa theo phản hồi; chốt ảnh chụp màn hình, mô tả Store, video giới thiệu 20 giây. Nộp duyệt Apple (dự phòng 1–2 vòng bị trả về). |
| **T−0** | Mở công khai. Gửi thông báo cho danh sách chờ. Đăng chuỗi video "truyện đầu tiên ở tỉnh của bạn". |
| **T+1 đến T+4 tuần** | Mỗi tuần một chủ đề theo vùng; phản hồi mọi đánh giá trên Store; theo dõi bảng chỉ số hằng ngày. |

**Bốn kênh tăng trưởng tự nhiên, xếp theo thứ tự ưu tiên:**

1. **Thẻ chia sẻ truyện** từ trong app (ảnh trích dẫn + đường dẫn). Mỗi lượt chia sẻ được thưởng Đốm Lửa một lần/ngày.
2. **Trang web đọc thử** cho từng truyện và trang tổng hợp theo phường/xã, tỉnh ("Chuyện kể ở …") để Google lập chỉ mục.
3. **Kênh video** tiếp tục 3 video/tuần, cuối video dẫn về truyện tương ứng trong app.
4. **Mời bạn** (cả hai nhận Đốm Lửa khi người được mời đã xác thực SĐT và mở khóa truyện đầu tiên).

Không chạy quảng cáo trả tiền trước khi giữ chân ngày 7 đạt 20%.

---

## 4. Chương Trình "Người Giữ Lửa Sáng Lập"

Mục tiêu: 100 tác giả cộng đồng đầu tiên, vì bản đồ chỉ sống khi người địa phương tự kể.

| Quyền lợi | Chi tiết |
| :--- | :--- |
| Huy hiệu vĩnh viễn | "Người Giữ Lửa sáng lập" trên hồ sơ |
| Ưu tiên hiển thị | Truyện được đưa vào mục giới thiệu trong 30 ngày đầu |
| Ưu đãi nhuận bút khi mở 1B | Tỷ lệ chia 60% thay vì 50% trong 6 tháng đầu của Phase 1B |
| Kênh trực tiếp | Nhóm trao đổi riêng với Founder, góp ý tính năng |

**Điều kiện**: có ít nhất 5 truyện được duyệt trong 60 ngày đầu sau ra mắt, không vi phạm quy tắc cộng đồng.

Lưu ý truyền thông: ở Phase 1A **không hứa hẹn thu nhập**. Nói rõ nhuận bút sẽ mở ở giai đoạn sau, khi nền tảng đủ điều kiện pháp lý và đủ người đọc.

---

## 5. Chỉ Số

### 5.1. Chỉ số Sao Bắc Đẩu
**Số truyện được đọc trọn vẹn mỗi tuần.** Nó chỉ tăng khi cả ba thứ cùng tốt: có truyện hay, người dùng mở khóa được, và họ đọc hết.

### 5.2. Bảng chỉ số Phase 1A

| Nhóm | Chỉ số | Mục tiêu 90 ngày sau ra mắt |
| :--- | :--- | :---: |
| Thu hút | Lượt cài đặt | 5.000 |
| Thu hút | Người dùng hoạt động tháng | 2.000 |
| Kích hoạt | Tỷ lệ người mới mở khóa ≥ 1 truyện trong ngày đầu | ≥ 50% |
| Kích hoạt | Tỷ lệ cấp quyền vị trí trong số người được hỏi | ≥ 70% |
| Giữ chân | Ngày 1 / Ngày 7 / Ngày 30 | 35% / 20% / 8% |
| Gắn bó | Truyện đọc trọn vẹn mỗi người dùng hoạt động mỗi tuần | ≥ 3 |
| Thực địa | Tỷ lệ người dùng hoạt động có ≥ 1 lần mở khóa GPS hoặc bỏ túi trong tháng | ≥ 15% |
| Cung nội dung | Truyện cộng đồng được duyệt mỗi tuần | ≥ 20 |
| Cung nội dung | Tỷ lệ truyện gửi lên được duyệt | 50–70% |
| Lan truyền | Lượt chia sẻ thẻ truyện trên 100 người dùng hoạt động | ≥ 10 |
| Chất lượng | Tỷ lệ truyện bị gỡ sau khi đã đăng | ≤ 1% |
| Vận hành | Thời gian chờ duyệt trung vị | ≤ 12 giờ |

Các con số trên là **giả định ban đầu** để có thứ đối chiếu, chưa dựa trên dữ liệu thật; điều chỉnh sau 30 ngày đầu.

### 5.3. Chỉ số bổ sung khi mở Phase 1B
Tỷ lệ người dùng trả tiền; doanh thu trung bình mỗi người trả tiền; tỷ lệ mở khóa bằng Xu so với Đốm Lửa; số tác giả có thu nhập; tỷ lệ hoàn tiền.

---

## 6. Danh Mục Sự Kiện Đo Lường

Ghi vào bảng `analytics_events` qua `POST /analytics/events` (gửi theo lô). Mỗi sự kiện có `event_name`, `props`, thời điểm, mã người dùng hoặc mã ẩn danh của thiết bị. **Không ghi tọa độ** vào sự kiện; chỉ ghi mã tỉnh.

| Sự kiện | Thuộc tính chính | Dùng cho |
| :--- | :--- | :--- |
| `app_open` | `is_first_open` | Hoạt động, giữ chân |
| `sign_in_completed` | `provider` | Phễu đăng ký |
| `phone_verified` | — | Phễu tác giả |
| `location_prompt_shown` / `location_permission_result` | `granted` | Tỷ lệ cấp quyền |
| `map_pin_tapped` | `story_id`, `province_code` | Khám phá |
| `preview_viewed` | `story_id`, `source` (map/feed/web/share) | Phễu mở khóa |
| `unlock_gate_shown` | `story_id`, `distance_bucket` | Phễu mở khóa |
| `story_unlocked` | `story_id`, `method` | Phễu mở khóa, thực địa |
| `scan_nearby` | `found_count`, `province_code` | Thực địa, vùng trống |
| `pocket_claimed` | `count` | Thực địa |
| `story_read_completed` | `story_id`, `dwell_seconds` | Sao Bắc Đẩu |
| `reaction_added` / `comment_posted` / `follow_added` | `story_id` hoặc `target_user_id` | Gắn bó |
| `share_card_created` | `story_id`, `channel` | Lan truyền |
| `quest_claimed` | `quest_code` | Nhiệm vụ |
| `story_submitted` / `story_moderated` | `verdict` | Cung nội dung |
| `report_submitted` | `target_type`, `reason_code` | Chất lượng |

Trang Admin có một màn hình "Chỉ số" chạy sẵn các truy vấn cho bảng 5.2, cập nhật mỗi ngày.

---

## 7. Giữ Chân Bằng Thông Báo Đẩy (Tiết Chế)

Tối đa **3 thông báo mỗi tuần** cho mỗi người, chỉ gửi trong khung 11–13 giờ và 19–21 giờ:

1. **Truyện của ngày** — một truyện gần nơi người dùng hay mở app (theo tỉnh), 3 lần/tuần.
2. **Chuỗi điểm danh sắp đứt** — chỉ gửi ở ngày thứ 5 và 6 của chuỗi.
3. **Tác giả bạn theo dõi vừa đăng truyện mới.**
4. **Truyện của bạn đã được duyệt / cần chỉnh sửa** — luôn gửi, không tính vào giới hạn.

Chỉ xin quyền thông báo sau khi người dùng bỏ túi hoặc mở khóa truyện đầu tiên.
