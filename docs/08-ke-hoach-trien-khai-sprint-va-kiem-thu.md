# KẾ HOẠCH TRIỂN KHAI SPRINT & KIỂM THỬ (QA) — DỰ ÁN "NGHE KỂ"

- **Phiên bản**: 1.1 (16/11/2026) — thay thế bản 1.0
- **Phạm vi**: chia việc xây **Phase 1A** thành Sprint 0–6 và **Phase 1B** thành Sprint 7–8, cho mô hình **1 kỹ sư chính + AI Agents**.

> [!NOTE]
> **Thay đổi so với bản 1.0**:
> - Thêm **Sprint 0** (chuẩn bị, kiểm chứng) vì nhiều quyết định phải có trước khi viết code.
> - **Đăng truyện và kiểm duyệt đi trước mạng xã hội**: không thể cho người dùng đăng bài khi chưa có kiểm duyệt.
> - **Thanh toán, VIP, nhuận bút dời sang Sprint 7–8**, sau khi đã ra mắt và đạt cổng điều kiện.
> - Ước lượng thời gian thực tế hơn: bản 1.0 dồn bảng tin, bình luận, báo cáo, soạn thảo, thẻ chia sẻ và web SEO vào một Sprint 1–2 tuần — quá sức một người.
> - Chiến lược nội dung mồi chuyển sang `12-so-tay-noi-dung-moi.md`.

---

## 1. Nhịp Làm Việc & Sức Chứa

- **Mỗi Sprint khoảng 50–60 giờ lập trình**: 2 tuần nếu làm toàn thời gian, 3–4 tuần nếu bán thời gian.
- **Mỗi tuần luôn dành riêng** 6–7 giờ cho nội dung mồi và 4–5 giờ cho kênh nội dung (tài liệu `12`, `13`). Hai việc này không được dồn về cuối.
- **Nguyên tắc vàng**: kết thúc mỗi Sprint phải chạy thử được trên điện thoại thật.
- **Mỗi việc** giao cho AI Agent theo khuôn ở tài liệu `10` mục 8, kèm tiêu chí nghiệm thu chép từ PRD.

| Sprint | Trọng tâm | Kết quả nhìn thấy được |
| :--- | :--- | :--- |
| **0** | Chuẩn bị & kiểm chứng | Repo, môi trường dev, nguồn tile và model kiểm duyệt đã chốt, app khung chạy trên máy thật |
| **1** | Tài khoản & khung API | Đăng nhập Google/Apple, staging hoạt động, nạp được truyện mồi |
| **2** | Bản đồ, vùng mờ, đọc thử | Xem bản đồ toàn quốc, chạm ghim, đọc 20% |
| **3** | Mở khóa GPS, Bỏ túi, Đốm Lửa | Đi ra đường bỏ túi truyện, làm nhiệm vụ, mở khóa từ xa |
| **4** | Đăng truyện & kiểm duyệt | Gửi truyện từ điện thoại, AI chấm, duyệt trên web Admin |
| **5** | Mạng xã hội | Bảng tin, theo dõi, bình luận hai tầng, báo cáo, chặn |
| **6** | Web, hoàn thiện, beta | Trang đọc thử, thẻ chia sẻ, bản beta trên TestFlight và Google Play |
| — | **Beta kín 2–4 tuần → Ra mắt công khai Phase 1A** | |
| **7** | *(1B)* Xu Vàng & nhuận bút | Mua Xu, mở khóa bằng Xu, Mời trà |
| **8** | *(1B)* VIP, rút tiền, quảng cáo thưởng | Thẻ Lữ Khách, chia quỹ, lệnh rút tiền |

---

## 2. Chi Tiết Từng Sprint

### Sprint 0: Chuẩn Bị & Kiểm Chứng
- **Việc lập trình**:
  - `S0-01` Tạo repo ở đường dẫn không dấu, ngoài OneDrive; dựng monorepo theo tài liệu `10` mục 4; cấu hình lint, kiểm tra kiểu, CI.
  - `S0-02` Docker Compose cho PostgreSQL + PostGIS + pgvector; chạy Phần A của `06a-schema-postgresql.sql` làm migration đầu tiên.
  - `S0-03` Thử nguồn tile theo 4 tiêu chí ở tài liệu `10` mục 2; lưu ảnh chụp hai quần đảo ở từng mức zoom.
  - `S0-04` Soạn bộ đề chuẩn 60 mẫu, chạy bake-off model kiểm duyệt (tài liệu `11` mục 9), điền `LLM_MODEL`.
  - `S0-05` App khung Expo: 5 tab rỗng, màu và phông theo tài liệu `07`, development build cài được lên điện thoại thật.
  - `S0-06` Trang đích một trang: giới thiệu, ô nhận liên hệ, biểu mẫu gửi chuyện.
- **Việc không lập trình**: 30 truyện mồi đầu tiên; mở kênh video; tra cứu nhãn hiệu, mua tên miền; đọc và ghi kết luận cho các điểm ⚠️ ở tài liệu `09`.
- **Nghiệm thu**: CI chạy xanh trên một commit rỗng; migration tạo đủ bảng Phần A; có `RESULTS.md` của bake-off với một model đạt ngưỡng; app khung mở được trên điện thoại; trang đích nhận được một liên hệ thử.

### Sprint 1: Tài Khoản & Khung API
- **Việc lập trình**:
  - `S1-01` Khung NestJS: các module, khuôn lỗi thống nhất, kiểm tra đầu vào bằng zod, `/health`.
  - `S1-02` Đăng nhập Google và Apple; JWT 15 phút, refresh token 30 ngày có xoay vòng và thu hồi cả chuỗi khi bị dùng lại; tạo người dùng kèm ví với `+40` Đốm Lửa chào mừng.
  - `S1-03` `GET/PATCH /me`, ghi nhận đồng ý, xóa tài khoản mức cơ bản.
  - `S1-04` Dựng staging trên VPS tại Việt Nam: Docker Compose, Caddy, sao lưu hằng đêm.
  - `S1-05` Công cụ `seed-import` nạp truyện từ CSV (tự cắt đoạn đọc thử, tính ô lưới).
  - `S1-06` App: màn hình đăng nhập, hồ sơ tối thiểu, lưu phiên an toàn.
- **Nghiệm thu**: đăng nhập bằng cả hai nhà cung cấp trên điện thoại thật tạo đúng người dùng và ví; test xoay vòng token chạy xanh; staging trả `/health`; nạp được 30 truyện mồi; khôi phục thử một bản sao lưu.

### Sprint 2: Bản Đồ, Vùng Mờ & Đọc Thử
- **Việc lập trình**:
  - `S2-01` MapLibre trên app với style tông cổ điển và lớp nhãn chủ quyền riêng.
  - `S2-02` `GET /map/clusters` ba mức zoom; materialized view theo tỉnh; gom theo ô lưới.
  - `S2-03` Thuật toán cắt đoạn đọc thử và thuật toán vùng mờ, kèm test đơn vị.
  - `S2-04` `GET /stories/:id/preview`; ngăn kéo đọc thử; trình đọc ba nền; giao diện cổng mở khóa.
  - `S2-05` Bộ lọc theo danh mục và sắp xếp.
- **Nghiệm thu**: tiêu chí ở PRD mục 1.4 (ba dòng đầu, dòng 4) và 2.4 (dòng 1, 2); thử với 100 truyện mồi rải khắp 34 tỉnh/thành và 10.000 truyện giả lập.

### Sprint 3: Mở Khóa GPS, "Đi Ngang Bỏ Túi" & Đốm Lửa
- **Việc lập trình**:
  - `S3-01` Luồng xin quyền vị trí hai bước.
  - `S3-02` `scan-nearby`, `unlocks/gps`, `pocket-claim`; kiểm tra độ chính xác, vị trí giả lập, vận tốc, giới hạn ngày.
  - `S3-03` Tích hợp `wallet_apply`; mở khóa từ xa bằng Đốm Lửa; khóa chống trùng từ đầu đến cuối.
  - `S3-04` Nhiệm vụ: điểm danh, chuỗi 7 ngày, đọc trọn vẹn, bỏ túi thực địa; ghi tiến độ đọc.
  - `S3-05` Túi Ký Ức, lưu đọc ngoại tuyến, dấu mộc thực địa.
  - `S3-06` Hộ chiếu Vùng Đất trên hồ sơ.
- **Nghiệm thu**: cầm điện thoại ra ngõ gần nhà bỏ túi thành công; bấm 10 lần liên tiếp chỉ bị trừ 20 Đốm Lửa một lần; bật chế độ máy bay vẫn đọc được truyện đã bỏ túi; các dòng còn lại của PRD mục 1.4, 2.4 và Phân hệ 4.

### Sprint 4: Đăng Truyện & Kiểm Duyệt
- **Việc lập trình**:
  - `S4-01` Xác thực số điện thoại qua `OtpProvider`, xác nhận đủ 16 tuổi.
  - `S4-02` Trình soạn thảo ba bước, tự lưu nháp, thu chỉ số soạn thảo.
  - `S4-03` Luật cứng tầng 1; `POST /stories`; vòng đời trạng thái; màn hình "Truyện của tôi".
  - `S4-04` Worker Node: nhận khoán → embedding → tra trùng lặp → LLM chấm → gửi kết quả; model dự phòng sau 30 phút.
  - `S4-05` Bảng quyết định ở server; chế độ Bóng.
  - `S4-06` Web Admin: hàng duyệt có bản đồ hiển thị cả điểm gốc lẫn vùng mờ, bốn thao tác quyết định, nhật ký, ghi dữ liệu huấn luyện.
  - `S4-07` Thông báo đẩy kết quả duyệt.
- **Việc không lập trình**: bắt đầu thủ tục thành lập công ty.
- **Nghiệm thu**: toàn bộ tiêu chí PRD Phân hệ 5 và ba dòng của Phân hệ 6.

### Sprint 5: Mạng Xã Hội
- **Việc lập trình**:
  - `S5-01` Bảng tin ba luồng; tác vụ tính điểm thịnh hành mỗi giờ.
  - `S5-02` Theo dõi, biểu cảm, lưu truyện.
  - `S5-03` Bình luận hai tầng; luật cứng, giới hạn tần suất, tự ẩn khi đủ báo cáo.
  - `S5-04` Báo cáo và Chặn; hàng báo cáo ở Admin; tạm ẩn truyện với báo cáo "liên quan đến tôi".
  - `S5-05` Hồ sơ công khai; thống kê cơ bản cho tác giả.
  - `S5-06` Thưởng mời bạn, Người Khai Mở, chia sẻ thẻ truyện.
- **Nghiệm thu**: toàn bộ tiêu chí PRD Phân hệ 3.

### Sprint 6: Web, Hoàn Thiện & Beta
- **Việc lập trình**:
  - `S6-01` Trang đọc thử `/truyen/[slug]`, ảnh Open Graph, trang tổng hợp theo tỉnh và phường/xã, sitemap.
  - `S6-02` Thẻ chia sẻ và liên kết mở thẳng vào app.
  - `S6-03` Trang pháp lý; cài đặt quyền riêng tư; xóa tài khoản hoàn chỉnh.
  - `S6-04` Ghi sự kiện đo lường; màn hình Chỉ số trong Admin.
  - `S6-05` Báo lỗi, giám sát, cảnh báo.
  - `S6-06` Chạy toàn bộ checklist mục 5; sửa lỗi; tối ưu hiệu năng.
  - `S6-07` Hồ sơ Store; nộp TestFlight và Internal Testing.
- **Việc không lập trình**: hoàn tất công ty và D-U-N-S; nộp thông báo mạng xã hội và hồ sơ xin giấy phép; lập hồ sơ đánh giá tác động xử lý dữ liệu; đủ 300 truyện mồi.
- **Nghiệm thu**: đạt **Cổng B** ở tài liệu `13`.

### Sprint 7 *(Phase 1B)*: Xu Vàng & Nhuận Bút
- **Điều kiện bắt đầu**: đạt Cổng C và có Giấy phép mạng xã hội.
- **Việc lập trình**: chạy Phần B của schema; tích hợp RevenueCat cho các gói Xu; webhook chống lặp; mở khóa bằng Xu; Mời trà; ghi nhận nhuận bút chờ 14 ngày; xử lý hoàn tiền; màn hình thu nhập của tác giả.
- **Nghiệm thu**: bốn dòng đầu của PRD mục 3.6.

### Sprint 8 *(Phase 1B)*: VIP, Rút Tiền & Quảng Cáo Thưởng
- **Việc lập trình**: gói Thẻ Lữ Khách; ghi lượt đọc VIP hợp lệ; tác vụ chia quỹ theo từng hội viên; Quỹ Khuyến Khích Sáng Tác; yêu cầu rút tiền và duyệt theo lô; quảng cáo thưởng AdMob; cập nhật chính sách quyền riêng tư và nhãn dữ liệu trên Store.
- **Nghiệm thu**: hai dòng cuối của PRD mục 3.6; một kỳ chia quỹ thử trên staging khớp bảng tính tay.

---

## 3. Nếu Trễ Thì Cắt Gì Trước

Cắt theo đúng thứ tự này, mỗi lần một mục, và ghi lại vào nhật ký quyết định:

1. Trang tổng hợp theo phường/xã trên web (giữ trang từng truyện).
2. Hộ chiếu Vùng Đất.
3. Luồng "Thịnh hành" của bảng tin (giữ *Quanh bạn* và *Đang theo dõi*).
4. Thưởng Người Khai Mở và mời bạn.
5. Ảnh bìa truyện.
6. Thống kê cho tác giả.

**Không bao giờ cắt**: vùng mờ và tách bảng tọa độ gốc; luật cứng và duyệt tay; Báo cáo, Chặn, Xóa tài khoản; xác thực số điện thoại; sổ cái và khóa chống trùng; sao lưu và khôi phục thử.

*(Tinh gọn kỹ thuật nếu Sprint 4 trễ)*: trong chế độ Bóng (duyệt tay 100%), có thể tạm gọi trực tiếp API LLM trả phí rẻ (gói không dùng dữ liệu huấn luyện) + tìm trùng lặp văn bản để gợi ý trên Admin, dời việc dựng tiến trình Pull-Worker trên laptop sang sau mà không ảnh hưởng trải nghiệm người dùng.

---

## 4. Nội Dung Mồi

Mục tiêu **300 truyện trước ngày ra mắt** (120 truyện ở hai cụm dày Hà Nội và TP.HCM, 180 truyện rải đủ 34 tỉnh/thành), nhịp khoảng 20 truyện mỗi tuần từ Sprint 0. Toàn bộ quy trình, chuẩn biên tập, bảng phân bổ theo tỉnh và mẫu nhập liệu ở `12-so-tay-noi-dung-moi.md`.

---

## 5. Danh Mục Kiểm Thử Bắt Buộc Trước Khi Ra Mắt

### 5.1. Bảo mật & gian lận
- [ ] `GET /stories/:id/full` bằng tài khoản chưa mở khóa → `403 STORY_LOCKED`.
- [ ] Rà toàn bộ JSON của API bản đồ, truyện, bảng tin, hồ sơ → không có trường nào lộ tọa độ gốc hay số điện thoại.
- [ ] Bắn 20 yêu cầu mở khóa đồng thời khi ví chỉ đủ 1 lần → đúng 1 thành công, số dư không âm, sổ cái có 1 dòng.
- [ ] Nhận thưởng nhiệm vụ lặp lại, kể cả quanh mốc 00:00 giờ Việt Nam → chỉ được cộng đúng số lần.
- [ ] Gọi endpoint của worker không có khóa bí mật → bị từ chối.
- [ ] Tài khoản thường gọi `/admin/*` → `403`.
- [ ] Dùng lại refresh token cũ → cả chuỗi phiên bị thu hồi.
- [ ] Một số điện thoại không xác thực được cho tài khoản thứ hai; quá 3 lần gửi mã trong ngày bị chặn.

### 5.2. Thực địa GPS & mạng yếu
- [ ] Đứng trong hẻm nhỏ, sai số báo 35 m → vẫn mở khóa và bỏ túi được nhờ bù sai số.
- [ ] Sai số báo trên 100 m → app đề nghị ra chỗ thoáng, không mở khóa.
- [ ] Bật ứng dụng giả lập vị trí trên Android → từ chối mở khóa miễn phí một cách lịch sự, vẫn cho mở bằng Đốm Lửa.
- [ ] Hai lần quét ở hai thành phố cách xa trong 5 phút → lần hai bị từ chối.
- [ ] Chế độ máy bay → đọc được mọi truyện trong Túi Ký Ức.
- [ ] Từ chối quyền vị trí → bản đồ, đọc thử, mở khóa bằng Đốm Lửa vẫn hoạt động.

### 5.3. Nội dung & pháp lý
- [ ] Hai quần đảo Hoàng Sa, Trường Sa hiển thị đúng ở zoom 4–16 trên cả iOS và Android.
- [ ] Bài chứa số nhà kèm điều tiếng, số điện thoại, hoặc từ cấm bị chặn ngay ở màn hình soạn thảo.
- [ ] Báo cáo "liên quan đến tôi" làm truyện tạm ẩn ngay và báo cho quản trị viên.
- [ ] Sau khi chặn một người, nội dung của họ biến mất ở mọi nơi.
- [ ] Xóa tài khoản: dữ liệu cá nhân không còn trong DB, truyện xử lý đúng lựa chọn.
- [ ] Ba trang pháp lý mở được từ app và web; phiên bản chính sách được ghi cùng bản ghi đồng ý.
- [ ] Bộ đề chuẩn kiểm duyệt đạt ngưỡng ở tài liệu `11` mục 9.3 với prompt và model đang chạy.

### 5.4. Checklist Store (Apple & Google)
- [ ] Chính sách quyền riêng tư và Điều khoản sử dụng công khai trên tên miền.
- [ ] Mọi truyện, bình luận, hồ sơ có **Báo cáo** và **Chặn**; có cam kết xử lý trong 24 giờ và địa chỉ liên hệ.
- [ ] Có **Xóa tài khoản** trong Cài đặt.
- [ ] Có **Sign in with Apple** bên cạnh đăng nhập Google.
- [ ] Chuỗi mô tả mục đích dùng vị trí rõ ràng; chỉ xin quyền "Khi đang dùng".
- [ ] Khai báo dữ liệu thu thập trên App Store và Google Play khớp với Chính sách quyền riêng tư.
- [ ] Chọn phân loại độ tuổi đúng với nội dung do người dùng tạo.
- [ ] **Tài khoản demo** có sẵn 200 Đốm Lửa (từ 1B: thêm 100 Xu Vàng), đã xác thực, ghi trong *App Review Notes* kèm giải thích: người duyệt ở nước ngoài không thể đến địa điểm nên dùng Đốm Lửa để mở khóa và đọc trọn truyện.
- [ ] Tài khoản Google Play cá nhân: hoàn tất 14 ngày thử nghiệm kín với ít nhất 12 người thử (tài khoản tổ chức được miễn).
