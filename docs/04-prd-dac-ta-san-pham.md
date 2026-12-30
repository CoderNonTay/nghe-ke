# TÀI LIỆU ĐẶC TẢ YÊU CẦU SẢN PHẨM (PRD) — DỰ ÁN "NGHE KỂ"

- **Phiên bản**: 1.4 (28/12/2026) — cập nhật từ bản 1.3 (26/12/2026)
- **Định vị sản phẩm**: Mạng xã hội Kể chuyện gắn với Địa điểm (Geo-Social Storytelling Network) & Kinh tế Sáng tạo
- **Mục tiêu cốt lõi Phase 1**: Tăng trưởng người dùng toàn quốc, vận hành mượt trải nghiệm Đọc (Text) + Nghe kể âm thanh từ máy chủ (Server-Streamed Audio) + Mở khóa Địa điểm/Từ xa + Tương tác MXH + Kiểm duyệt AI, rồi mới mở Chia sẻ doanh thu Tác giả.

> [!NOTE]
> **Cập nhật bản 1.4 (28/12/2026 — Tái thiết UX, >1.000 Địa danh & Âm thanh qua Server)**:
> 1. **Kích hoạt tính năng Âm thanh qua máy chủ (Server-Streamed Audio, `LT_AUDIO_ENABLED = true`)**: Đưa lại trình phát nghe kể chuyện & Radio Đêm Khuya kèm bộ đổi **5 giọng kể vùng miền** (`bac-nam`, `bac-nu`, `trung`, `nam-tram`, `mientay-nu`) vào bản Phase 1A hiện tại trên cả `apps/mobile` và `apps/web` (`/demo`). Toàn bộ tệp âm thanh được **lưu và phát trực tiếp (stream HTTP Range) từ API máy chủ** (`/api/v1/audio/catalog`, `/api/v1/audio/stream/:id`, `/api/v1/stories/:idOrSlug/audio-meta`), **tuyệt đối không đẩy toàn bộ kho file audio vào gói build APK** để tránh phình dung lượng cài đặt. Với truyện đang `LOCKED`, audio toàn bài cũng bị khóa cùng cổng niêm phong 20% (không làm lộ 80% nội dung qua âm thanh trước khi mở khóa). Tính năng tự sinh TTS đại trà, Podcast tác giả tự tải lên và gửi chuyện bằng giọng nói vẫn giữ nguyên lộ trình Phase 1.5 ở mục 4.
> 2. **Mở rộng quy mô địa danh & tiểu họa 2D vector SVG lên > 1.000 địa danh**: Phủ khắp **34/34 tỉnh/thành mới** (không cấp huyện) cùng **Quần đảo Hoàng Sa (Việt Nam)** & **Quần đảo Trường Sa (Việt Nam)**, kèm phân tầng zoom và cắt khung nhìn giữ mượt mà trên thiết bị di động.
> Giữ nguyên 100% ranh giới Phase 1A/1B ở mục 0, mục 3 và toàn bộ bảng hằng số nghiệp vụ ở mục 7.
>
> **Cập nhật bản 1.3 (26/12/2026 — `TD-59`)**: Nâng cấp chiều sâu trải nghiệm hoàn toàn trong ranh giới **Phase 1A (0 tiền thật)** trên `apps/mobile` (trọng tâm), đồng bộ `apps/web` (`/demo`) và bản thiết kế tại `docs/ui-v2-zero/06-true-3d-ar-multilayer-spec.md`:
> 1. **Bản đồ & Chế độ Map 3D thực thụ**: Địa hình DEM & thềm lục địa Biển Đông 3D nội tuyến (0 gọi mạng ngoài), 34 khối tỉnh/thành nổi theo trạng thái sương mù Dư Địa Chí, địa danh/di tích 3D dựng trực tiếp trên bản đồ, ánh sáng Sơn Mài đêm sương, xoay/nghiêng/phóng camera mượt (`42°` Mobile / `40°` Web), chuyển đổi tức thì `3D / 2D` (`0°` khi bật Giảm chuyển động), luôn hiển thị rõ 34 tỉnh/thành (không cấp huyện) và **Quần đảo Hoàng Sa (Việt Nam)** – **Quần đảo Trường Sa (Việt Nam)**.
> 2. **Hệ vật thể 3D tương tác thật (Three.js WebGL2)**: Ấn triện 2 mặt chạm khắc mộc bản (`Medallion3D`), ống xóc quẻ tre sơn mài & 3 lá quẻ 3D (`NightOracleDeck3D`), đèn lồng 3D, ấn sáp Son Ta 3D vỡ mảnh khi khai ấn (`WaxSeal3D`), và bộ 12 hiện vật/di tích văn hóa 3D xoay 360° trên bệ sơn mài.
> 3. **Chế độ AR không gian trên Mobile & Đánh giá khả thi**: Áp dụng kiến trúc **Sensor-Tracked Spatial AR** (`expo-camera` + `expo-sensors` phủ lớp Three.js WebGL2 trong suốt) gồm *La bàn Kể Chuyện AR* và *Đặt Hiện Vật 3D*, kiểm tra năng lực phần cứng & quyền camera, kèm fallback *Touch-Look AR* và *Phòng Trưng Bày 3D (3D Studio)* an toàn. Tuyệt đối không lưu ảnh/video camera, không lưu lịch sử vị trí GPS và không dùng tọa độ gốc.
> 4. **Hệ thống khám phá đa tầng**: *Hồ sơ Dư Địa Chí 34 tỉnh/thành*, *Cung Đường Đèn Lồng đa chặng* (tiến trình, manh mối từng chặng & ấn hoàn thành), *Tủ Hiện Vật 3D sưu tầm (12 món)*, *Sổ Tay Hành Trình Lữ Khách*, và *Lề sách Dư Địa Chí* trong màn đọc (chỉ suy diễn từ siêu dữ liệu công khai & Dư Địa Chí, không bao giờ lộ 80% toàn văn khi truyện chưa mở khóa).
> Giữ nguyên 100% ranh giới Phase 1A/1B ở mục 0, mục 3 và toàn bộ bảng hằng số nghiệp vụ ở mục 7.
>
> **Cập nhật bản 1.2 (26/12/2026 — `TD-58`)**: Bổ sung đặc tả 5 vòng lặp giữ chân người dùng ngay trong **Phase 1A (0 tiền thật)** tại Phân hệ 8 (*Dấu Đêm Hôm Nay & Quẻ Đêm 3D*, *Vùng Sương Mù Dư Địa Chí không lưu lịch sử GPS*, *5 Cung Đường Đèn Lồng*, *Tủ Ấn Triện 3D & Bưu Thiếp 9:16*, *Manh mối tiếp theo sau khi đọc*). Giữ nguyên 100% ranh giới Phase 1A/1B ở mục 0, mục 3 và bảng hằng số nghiệp vụ ở mục 7.
>
> **Thay đổi chính từ bản 1.0 → 1.1** (lý do từng mục ở `02-khai-thac-yeu-cau-discovery.md` Phần 4):
> 1. Phase 1 chia thành **1A (ra mắt, chưa có tiền thật)** và **1B (Xu Vàng, VIP, nhuận bút)**.
> 2. Địa giới hành chính theo **34 tỉnh/thành, không còn cấp huyện**.
> 3. Thêm **xác thực số điện thoại** trước khi đăng truyện và bình luận; độ tuổi tối thiểu 16.
> 4. Quỹ nhuận bút VIP chia **theo từng hội viên** thay cho gộp toàn sàn.
> 5. Bổ sung bảng giá Xu Vàng, kiểm duyệt bình luận, tiêu chí nghiệm thu cho từng phân hệ và bảng hằng số nghiệp vụ (mục 7).
> 6. Thống nhất các con số từng lệch nhau giữa các tài liệu (ngưỡng vận tốc, danh mục truyện, số chiều vector).

---

## 0. Phân Kỳ Phát Hành

| Đợt | Tên | Nội dung | Điều kiện mở |
| :--- | :--- | :--- | :--- |
| **Phase 1A** | Mở Lối | Bản đồ, đọc thử 20%, mở khóa GPS, Đi ngang Bỏ túi, Đốm Lửa và nhiệm vụ, mạng xã hội, đăng truyện, kiểm duyệt AI, web đọc thử, Admin | Cổng B ở tài liệu `13` |
| **Phase 1B** | Kinh tế Sáng tạo | Xu Vàng (IAP), Mời trà, Thẻ Lữ Khách VIP, Ngọc Kể, rút nhuận bút, quảng cáo thưởng | Cổng C ở tài liệu `13` **và** có Giấy phép mạng xã hội (tài liệu `09`) |
| **Phase 1.5** | Đánh thức Thính giác | TTS, Podcast tác giả, bộ sưu tập công khai và lộ trình kể chuyện, gửi chuyện bằng giọng nói | Cổng D |
| **Phase 2** | Nhập vai Thực địa & B2B | Thước đo Thực hư, Dân bản địa xác nhận, Bản đồ Sương Mù, Radio Hành Trình, Trạm Nghe Kể, check-in ngoại tuyến | Sau Phase 1.5 |

Lý do tách 1A/1B: ba việc nặng nhất về pháp lý và vận hành (bán hàng trong app, thuế, trả tiền cho cá nhân) chỉ có ý nghĩa khi đã có người đọc. Tách ra giúp ra mắt sớm hơn khoảng 4–6 tuần và đúng với mục tiêu ưu tiên tăng trưởng người dùng.

---

## 1. Chân Dung & Phân Quyền Người Dùng

| Vai trò | Mô tả | Quyền hạn |
| :--- | :--- | :--- |
| **Khách vãng lai** | Vào từ link chia sẻ hoặc Google, chưa đăng nhập. | Xem bản đồ, đọc **20% đoạn mở đầu** mọi truyện, xem bình luận công khai. |
| **Thành viên** | Đã đăng nhập bằng Google hoặc Apple. | Mở khóa bằng GPS, Đi ngang Bỏ túi, nhiệm vụ nhận Đốm Lửa, mở khóa từ xa bằng Đốm Lửa, theo dõi tác giả, thả biểu cảm, lưu truyện. |
| **Thành viên đã xác thực** | Thành viên đã xác thực số điện thoại Việt Nam và xác nhận đủ 16 tuổi. | Thêm: đăng truyện, bình luận, báo cáo, nhận thưởng mời bạn. |
| **Tác giả** | Thành viên đã xác thực có ít nhất 1 truyện được duyệt. | Thêm: thống kê lượt đọc/mở khóa. Từ 1B: nhận Ngọc Kể, rút nhuận bút. |
| **Hội viên VIP** *(1B)* | Đăng ký Thẻ Lữ Khách. | Đọc từ xa không giới hạn kho truyện tiêu chuẩn, huy hiệu VIP, góp vào Quỹ nhuận bút. |
| **Quản trị viên** | Founder hoặc cộng tác viên kiểm duyệt. | Duyệt/từ chối/chỉnh vùng mờ, xử lý báo cáo, khóa tài khoản, xem chỉ số. Từ 1B: duyệt lệnh rút tiền. |

---

## 2. Đặc Tả Tính Năng Phase 1A

### Phân hệ 1: Bản Đồ Truyện Toàn Quốc & Tọa Độ Vùng Mờ

#### 1.1. Hiển thị & gom cụm
- **Yêu cầu**: hiển thị mượt từ 300 đến 100.000+ truyện trên 34 tỉnh/thành.
- **Quy tắc theo mức zoom**:
  - *Zoom 5–8 (toàn quốc, vùng)*: một bong bóng cho mỗi tỉnh/thành kèm số truyện (VD: *Hà Nội: 340*, *Lâm Đồng: 125*).
  - *Zoom 9–13 (liên phường/xã)*: gom cụm theo ô lưới (H3 cấp 7), nhãn hiển thị tên phường/xã nổi bật nhất trong ô.
  - *Zoom 14+ (đường phố)*: từng ghim riêng lẻ, biểu tượng theo danh mục, kèm vòng tròn vùng mở khóa.
- **Ba danh mục** (dùng thống nhất trong mọi tài liệu và code):

  | Mã | Tên hiển thị | Biểu tượng |
  | :--- | :--- | :---: |
  | `CULTURE_HISTORY` | Văn hóa – Lịch sử | 🏮 |
  | `STREET_LIFE` | Chuyện phố phường | 🗣️ |
  | `LEGEND_MYSTERY` | Truyền thuyết – Bí ẩn | 🕯️ |

- **Bộ lọc nhanh**: theo danh mục; theo trạng thái (*Chưa mở / Đã bỏ túi*); sắp xếp (*Hot nhất / Mới nhất*).
- **Chủ quyền**: bản đồ hiển thị đúng và đủ quần đảo Hoàng Sa, quần đảo Trường Sa ở mọi mức zoom.

#### 1.2. Tọa độ Vùng mờ (Fuzzy Pinning — bắt buộc)
Khi đăng truyện, tác giả chọn **Loại địa điểm**:

1. **Địa danh công cộng (`PUBLIC_LANDMARK`)**: di tích, hồ, cầu, chợ, công viên, đèo núi → ghim đúng địa danh. Bán kính mở khóa `100 m` nếu thuộc **phường**, `300 m` nếu thuộc **xã hoặc đặc khu**.
2. **Vùng mờ dân cư (`FUZZY_ZONE`)**: ngõ ngách, khu tập thể, xóm làng, chuyện truyền miệng nhạy cảm → hệ thống dịch tâm hiển thị ngẫu nhiên `80–200 m` và chỉ vẽ vòng tròn bán kính `200–500 m` (mặc định `300 m`; Admin chỉnh được khi duyệt).

Quy tắc bảo vệ:
- Độ lệch được tính **một lần duy nhất** lúc gửi bài và lưu cố định. Không tính lại, vì nhiều lần lệch ngẫu nhiên khác nhau sẽ cho phép suy ngược điểm gốc.
- Độ lệch luôn nhỏ hơn bán kính ít nhất `50 m`, để điểm gốc chắc chắn nằm trong vòng tròn.
- Mọi phản hồi API cho ứng dụng **không bao giờ** chứa tọa độ gốc.
- Việc kiểm tra mở khóa dùng tâm hiển thị, đúng với vòng tròn người dùng nhìn thấy.

#### 1.3. Mở khóa GPS & "Đi Ngang Bỏ Túi"
- **Điều kiện vị trí hợp lệ**: độ chính xác do thiết bị báo `≤ 100 m`; không phải vị trí giả lập; qua kiểm tra vận tốc.
- **Mở khóa tại chỗ**: khi `khoảng cách ≤ bán kính mở khóa + 30 m`, nút *"Mở khóa miễn phí (Bạn đang ở đây!)"* sáng lên → mở khóa vĩnh viễn.
- **Đi Ngang Bỏ Túi**:
  - Nút nổi **"Quét quanh đây"** trên màn hình bản đồ.
  - Trả về tối đa `20` truyện gần nhất có vùng mở khóa chứa vị trí hiện tại (đã cộng `30 m`).
  - Một chạm **"Bỏ túi tất cả"** → mở khóa miễn phí vĩnh viễn, lưu vào *Túi Ký Ức* kèm dấu mộc *"Đã thu thập thực địa tại [phường/xã] – [ngày]"*.
- **Chống gian lận**:
  - Tối đa `30` truyện bỏ túi miễn phí mỗi ngày mỗi tài khoản.
  - **Kiểm tra vận tốc**: so với lần quét gần nhất, nếu cách xa `> 5 km` và vận tốc suy ra `> 150 km/h` thì từ chối mở khóa miễn phí. Ngoại lệ: hai lần quét cách nhau `≥ 2 giờ` thì chấp nhận tới `900 km/h` (đi máy bay).
  - Khi bị từ chối, người dùng vẫn mở được bằng Đốm Lửa; thông báo lịch sự, không buộc tội.
- **Quyền riêng tư & thời điểm xin quyền vị trí**: chỉ xin quyền vị trí khi đang dùng ứng dụng (`When In Use`), tối đa 1 lần gợi nhắc lịch sự mỗi phiên khi mở Bản Đồ để tải sẵn vị trí lên bản đồ 2D (hoặc khi người dùng bấm quét / đo khoảng cách). Tuyệt đối không theo dõi nền (`ACCESS_BACKGROUND_LOCATION`); server chỉ giữ một bản ghi lần quét gần nhất của mỗi người, không lưu lịch sử di chuyển. Nếu người dùng từ chối quyền vị trí, bản đồ vẫn hiển thị mượt và mọi truyện vẫn mở khóa bình thường bằng Đốm Lửa.

#### 1.4. Tiêu chí nghiệm thu
- [ ] Kéo, thu phóng bản đồ với 10.000 truyện giả lập không giật trên điện thoại tầm trung.
- [ ] Hai quần đảo hiển thị đúng tên ở zoom 4–16 (có ảnh chụp lưu hồ sơ).
- [ ] Phản hồi của mọi API bản đồ và truyện không chứa tọa độ gốc (test tự động).
- [ ] Truyện vùng mờ: tâm hiển thị lệch 80–200 m so với điểm gốc; đăng lại/sửa truyện không làm đổi tâm.
- [ ] Đứng trong bán kính: mở khóa được. Đứng ngoài bán kính + 30 m: không mở được.
- [ ] Hai lần quét cách nhau 5 phút ở Hà Nội và TP.HCM: lần hai bị từ chối mở khóa miễn phí.
- [ ] Truyện thứ 31 trong ngày không bỏ túi miễn phí được.

---

### Phân hệ 2: Trải Nghiệm Đọc & Cổng Mở Khóa

#### 2.1. Cắt đoạn đọc thử (Hook Preview)
- Độ dài = **20% tổng số từ**, không dưới `80` từ, không quá `300` từ và **không quá 50% truyện**.
- Điểm cắt nằm ở **cuối câu hoặc cuối đoạn gần nhất**, kèm hiệu ứng mờ dần ở 3 dòng cuối. Không tìm được cuối câu trong khoảng cho phép (truyện chỉ có vài câu rất dài) thì cắt ở dấu phẩy gần nhất, nếu vẫn không có thì cắt đúng số từ mục tiêu; hai trường hợp này thêm dấu "…" ở cuối đoạn đọc thử.
- Đoạn đọc thử được tính lại mỗi khi nội dung truyện thay đổi.
- Phần còn lại **không được gửi xuống thiết bị** cho đến khi server có bản ghi mở khóa hợp lệ.

#### 2.2. Cổng mở khóa
Ngay dưới lớp mờ, người dùng thấy các lựa chọn:

| # | Lựa chọn | Có từ |
| :-- | :--- | :---: |
| 1 | 📍 **Tới thực địa (cách bạn X km)** — mở khóa 0 đ khi ghé khu vực này, kèm nút chỉ đường tới khu vực | 1A |
| 2 | 🔥 **Dùng 20 Đốm Lửa** — hiển thị số dư và lối tắt tới nhiệm vụ | 1A |
| 3 | 🪙 **Mở ngay bằng 10 Xu Vàng** — ủng hộ trực tiếp tác giả | 1B |
| 4 | 👑 **Thẻ Lữ Khách VIP** — đọc không giới hạn | 1B |

Ở Phase 1A chỉ hiển thị lựa chọn 1 và 2; không hiển thị nút bị khóa hay lời hứa về tính năng trả tiền.

#### 2.3. Giao diện đọc
- Chỉnh cỡ chữ, giãn dòng, 3 nền: *Giấy Dó*, *Sáng*, *Đêm Khuya*.
- Đầu bài: tên vùng đất (phường/xã, tỉnh/thành), danh mục, nhãn nguồn gốc, thời gian đọc ước tính (200 từ/phút).
- Cuối truyện nhãn *Tư liệu*: hiển thị nguồn tham khảo.
- Ghi nhận tiến độ: đọc trọn vẹn = cuộn tới cuối **và** thời gian trên màn hình `≥ 40%` thời gian đọc ước tính (tối thiểu 60 giây).

#### 2.4. Tiêu chí nghiệm thu
- [ ] Truyện 250, 400, 1.500, 2.500 từ: đoạn đọc thử lần lượt nằm trong [80, 300] từ và kết thúc ở cuối câu.
- [ ] `GET /stories/:id/full` với tài khoản chưa mở khóa trả 403; kiểm tra gói tin mạng không thấy phần còn lại.
- [ ] Bấm 10 lần liên tiếp vào "Dùng 20 Đốm Lửa" chỉ bị trừ 20 một lần.
- [ ] Không đủ Đốm Lửa: không mở khóa, số dư không đổi, có lối tới nhiệm vụ.
- [ ] Tác giả luôn đọc được toàn văn truyện của mình.

---

### Phân hệ 3: Mạng Xã Hội Kể Chuyện

1. **Bảng tin 3 luồng**:
   - *Quanh bạn*: truyện trong tỉnh/thành của bạn (lấy từ lần quét gần nhất, hoặc tỉnh bạn tự chọn nếu chưa cấp quyền vị trí), xếp theo điểm thịnh hành rồi tới mới nhất.
   - *Đang theo dõi*: truyện mới của tác giả bạn theo dõi.
   - *Thịnh hành*: xếp theo điểm thịnh hành 7 ngày = `3 × lượt đọc trọn vẹn + 2 × lượt mở khóa + 2 × bình luận + 1 × biểu cảm`, mỗi người chỉ tính một lần cho mỗi truyện, tính lại mỗi giờ.
2. **Biểu cảm**: 🔥 *Cuốn hút* | 🏮 *Hoài niệm* | 🕯️ *Nổi da gà*. Mỗi người một biểu cảm cho mỗi truyện.
3. **Bình luận hai tầng chống lộ kết**:
   - *Cảm nhận chung*: ai cũng xem được, không chứa tình tiết.
   - *Bàn luận sau khi đọc*: chỉ hiện với người đã mở khóa truyện và tác giả.
   - Chỉ thành viên đã xác thực mới được bình luận. Tối đa `10` bình luận/giờ.
   - Bình luận nhận báo cáo từ `3` tài khoản đã xác thực khác nhau thì tự ẩn chờ duyệt. Tác giả được ẩn bình luận dưới truyện của mình.
4. **Hồ sơ**: ảnh đại diện, tiểu sử, người theo dõi, danh sách truyện, huy hiệu *Người Giữ Lửa* (theo số truyện đã viết), và **Hộ chiếu Vùng Đất** — lưới 34 tỉnh/thành, tỉnh nào đã có lượt mở khóa thực địa thì sáng dấu mộc. Hộ chiếu **chỉ chủ tài khoản xem được**: danh sách tỉnh đã đặt chân là dữ liệu suy ra từ vị trí, không hiển thị trên hồ sơ công khai.
5. **Lưu truyện**: đánh dấu truyện để đọc lại. *(Bộ sưu tập công khai dời sang Phase 1.5.)*
6. **Thẻ chia sẻ**: ảnh trích dẫn gồm tiêu đề, tên vùng đất, 3 dòng mở đầu và đường dẫn vào truyện; chia sẻ một chạm lên Facebook, TikTok, Threads, Zalo.
7. **Báo cáo & Chặn** (bắt buộc với Store): có trên mọi truyện, bình luận, hồ sơ. Lý do báo cáo gồm: *Liên quan đến tôi/nơi ở của tôi*, *Vi phạm pháp luật*, *Bôi nhọ*, *Spam*, *Rác AI*, *Sao chép*, *Sai địa điểm*, *Góp ý tư liệu*, *Khác*. Báo cáo loại đầu tiên làm truyện **tạm ẩn ngay** trong lúc chờ xem xét. Chống lạm dụng: mỗi tài khoản tối đa 3 báo cáo loại này mỗi ngày; tài khoản đã có 2 báo cáo loại này bị bác thì báo cáo mới vẫn được ưu tiên xem xét nhưng không tự ẩn truyện. Chặn một người thì không còn thấy truyện và bình luận của họ.

**Tiêu chí nghiệm thu**
- [ ] Tài khoản chưa mở khóa không nhận được bình luận tầng *Bàn luận* qua API.
- [ ] Tài khoản chưa xác thực SĐT bấm bình luận được dẫn tới bước xác thực.
- [ ] Bình luận đủ 3 báo cáo hợp lệ tự ẩn và xuất hiện trong hàng duyệt.
- [ ] Sau khi chặn, nội dung của người bị chặn biến mất khỏi bảng tin, bản đồ và bình luận.
- [ ] Chia sẻ link truyện lên Zalo/Facebook hiện ảnh xem trước đúng.

---

### Phân hệ 4: Đốm Lửa & Nhiệm Vụ

> [!IMPORTANT]
> **Nguyên tắc chống gian lận tài chính**: Đốm Lửa là điểm miễn phí để tăng trưởng người dùng, **không bao giờ quy đổi thành tiền** và không sinh nhuận bút. Tiền thật chỉ đi qua Xu Vàng và VIP ở Phase 1B.

- **Giá mở khóa từ xa**: `20` Đốm Lửa/truyện tiêu chuẩn.
- **Trần tích trữ**: `300` Đốm Lửa. Phần thưởng vượt trần bị bỏ.
- **Nhiệm vụ hằng ngày** (đặt lại lúc 00:00 giờ Việt Nam):

  | Nhiệm vụ | Thưởng | Giới hạn |
  | :--- | :---: | :--- |
  | Điểm danh | +5 | 1 lần/ngày |
  | Chuỗi 7 ngày liên tiếp | +25 | Ở ngày thứ 7, rồi tính lại từ đầu |
  | Đọc trọn vẹn một truyện | +5 | 1 lần/ngày |
  | Chia sẻ thẻ truyện | +5 | 1 lần/ngày |
  | Quét và bỏ túi ngoài thực địa | +10 | 1 lần/ngày |
  | Xem quảng cáo thưởng | +10 | 5 lần/ngày — **chỉ từ Phase 1B** |

- **Thưởng một lần**:
  - *Quà chào mừng Lữ Khách mới*: `+40` Đốm Lửa ngay khi tạo tài khoản lần đầu (đủ mở khóa 2 truyện tiêu chuẩn, giúp người dùng ở bất kỳ tỉnh/thành nào đều có thể trải nghiệm trọn vẹn ngay phiên đầu).
  - *Mời bạn*: cả hai nhận `+40` khi người được mời đã xác thực SĐT và mở khóa truyện đầu tiên. Mỗi người mời tối đa `10` bạn/tháng. Mã mời phải được nhập trong `7` ngày đầu sau khi tạo tài khoản.
  - *Người Khai Mở*: `+30` khi truyện của bạn là truyện đầu tiên được duyệt trong một ô lưới (H3 cấp 7) chưa có truyện nào.
- Không thưởng cho bình luận, để không tạo động cơ spam.

Thu nhập tối đa mỗi ngày ở Phase 1A là 25 Đốm Lửa (hơn một truyện), cộng thưởng chuỗi. Con số này cố ý vừa phải: đủ để người chăm chỉ đọc được mỗi ngày, và giữ cho việc đến tận nơi vẫn là cách mở khóa hấp dẫn nhất.

**Tiêu chí nghiệm thu**
- [ ] Mỗi nhiệm vụ chỉ nhận thưởng đúng số lần cho phép trong một ngày theo giờ Việt Nam (thử quanh mốc 00:00).
- [ ] Số dư không vượt 300; sổ cái ghi đúng số thực nhận.
- [ ] Mọi thay đổi số dư có đúng một dòng sổ cái; gọi lặp không tạo dòng thứ hai.
- [ ] Tài khoản được mời chưa xác thực SĐT thì không ai nhận thưởng.

---

### Phân hệ 5: Đăng Truyện & Kiểm Duyệt

1. **Điều kiện đăng**: thành viên đã xác thực; tối đa `3` truyện/ngày; không bị khóa quyền đăng.
2. **Trình đăng truyện 3 bước**:
   - **Bước 1 — Chọn vùng đất**: tìm địa danh hoặc chạm trên bản đồ; chọn loại địa điểm.
   - **Bước 2 — Chọn bản chất câu chuyện**:
     - 📜 *Tư liệu / Chuyện có thật* — bắt buộc ghi **nguồn tham khảo**.
     - 🗣️ *Lời đồn / Giai thoại truyền miệng*.
     - ✍️ *Truyện sáng tác lấy cảm hứng từ địa điểm*.
   - **Bước 3 — Viết**: tiêu đề (tối đa 120 ký tự), nội dung `250–2.500` từ, danh mục, ảnh bìa (tùy chọn). Tự lưu nháp trên máy.
3. **Luật cứng chạy ngay khi bấm Gửi**: phát hiện số điện thoại, số định danh, biển số, số nhà kèm từ tiêu cực → báo ngay tại màn hình soạn thảo để tác giả sửa, chưa nhận bài.
4. **Trạng thái truyện**:

   | Trạng thái | Ý nghĩa | Tác giả thấy gì |
   | :--- | :--- | :--- |
   | `PENDING_MODERATION` | Đang chờ kiểm duyệt | "Đang chờ duyệt — thường trong 24 giờ" |
   | `NEEDS_REVISION` | Cần sửa | Lý do cụ thể và nút sửa |
   | `PUBLISHED` | Đã lên bản đồ | Thông báo đẩy |
   | `REJECTED` | Từ chối | Lý do và quyền khiếu nại một lần |
   | `HIDDEN_PENDING_REVIEW` | Tạm ẩn do báo cáo | Thông báo đang xem xét |
   | `REMOVED` | Đã gỡ | Lý do |

5. **Kiểm duyệt**: theo pipeline và ba chế độ vận hành ở tài liệu `11`. Khi ra mắt chạy **chế độ Bóng** — AI chấm điểm, người duyệt quyết định mọi bài.
6. **Sửa sau khi đăng**: gửi bản sửa cho truyện `PUBLISHED` sẽ lưu bản chỉnh sửa vào `story_bodies.pending_revision_json` và tạo một việc kiểm duyệt mới; **bản đã duyệt vẫn tiếp tục hiển thị trên bản đồ, bảng tin và Túi Ký Ức của người đọc** cho tới khi bản sửa được duyệt. Khi bản sửa được duyệt, hệ thống ghi đè nội dung/vùng đất mới sang bản chính, xóa `pending_revision_json` và giữ nguyên ngày đăng gốc (`published_at`). Nếu bản sửa bị từ chối hoặc yêu cầu sửa, bản đã duyệt trước đó vẫn giữ nguyên (trừ khi Admin chủ động gỡ vì vi phạm).
7. **Cam kết thời gian**: kết quả trong 24 giờ.

**Tiêu chí nghiệm thu**
- [ ] Bài tử tế qua đủ các tầng và xuất hiện trong hàng duyệt kèm điểm AI; sau khi duyệt hiện trên bản đồ.
- [ ] Bài có số nhà cụ thể kèm điều tiếng bị chặn ngay ở màn hình soạn thảo.
- [ ] Tắt máy local rồi đăng bài: app không báo lỗi; sau 30 phút bài có điểm từ model dự phòng; bật lại máy thì worker tiếp tục nhận việc.
- [ ] Bài trùng nội dung với truyện đã có bị từ chối tự động.
- [ ] Truyện thứ 4 trong ngày bị chặn kèm thông báo rõ ràng.
- [ ] Mỗi quyết định duyệt tay sinh một dòng `moderation_training_samples` và một dòng nhật ký quản trị.

---

### Phân hệ 6: Tài Khoản, Quyền Riêng Tư & An Toàn

1. **Đăng nhập**: Google hoặc Apple. Không có email/mật khẩu.
2. **Xác thực số điện thoại**: mã OTP gửi tới số di động Việt Nam; một số chỉ gắn với một tài khoản; kèm ô xác nhận đủ 16 tuổi. Giới hạn `3` lần gửi mã/số/ngày. Để chống xóa tài khoản rồi lập nick mới bằng cùng SIM nhằm lách giới hạn ngày hoặc phá hoại: số điện thoại vừa gắn với tài khoản bị xóa phải chờ **`30` ngày** mới được xác thực cho tài khoản mới; nếu tài khoản cũ đang bị khóa quyền đăng/khóa tài khoản hoặc từng có báo cáo khẩn bị bác thì các trạng thái/án phạt đó được kế thừa sang tài khoản mới trong vòng `24` tháng.
3. **Đồng ý**: Điều khoản và Chính sách quyền riêng tư khi đăng ký; vị trí *khi đang dùng ứng dụng* (gợi nhắc lịch sự khi vào Bản Đồ để tải sẵn vị trí lên bản đồ 2D hoặc khi lần đầu quét, có quyền từ chối mà không chặn dùng app và vẫn mở khóa bằng Đốm Lửa); thông báo đẩy sau khi mở khóa truyện đầu tiên. Mỗi lần đồng ý hoặc rút lại được ghi kèm phiên bản chính sách.
4. **Cài đặt quyền riêng tư**: xem và sửa hồ sơ, tắt vị trí, tắt thông báo, danh sách đã chặn.
5. **Xóa tài khoản** ngay trong app: xóa hồ sơ, SĐT, lịch sử mở khóa, số dư; phần thông tin định danh pháp lý tối thiểu được chuyển sang phân vùng đóng băng 24 tháng theo quy định về mạng xã hội. Với truyện đã xuất bản: nếu **chưa có người dùng khác mở khóa trả phí** (bằng Đốm Lửa hoặc Xu Vàng), người dùng chọn gỡ hẳn hoặc giữ lại dưới tên "Người kể ẩn danh"; nếu **đã có người đọc mở khóa trả phí** (và truyện không vi phạm pháp luật/đời tư), hệ thống bắt buộc chuyển tác giả sang **"Người kể ẩn danh"** để không làm mất nội dung người đọc đã bỏ điểm/tiền mua.
6. **Quản trị** (web): hàng duyệt truyện, hàng báo cáo, khóa/mở tài khoản, chỉnh vùng mờ, bảng chỉ số, nhật ký thao tác. Đăng nhập quản trị cần xác thực hai lớp.

**Tiêu chí nghiệm thu**
- [ ] Một số điện thoại không xác thực được cho tài khoản thứ hai.
- [ ] Sau khi xóa tài khoản: không đăng nhập lại được bằng phiên cũ; dữ liệu cá nhân không còn trong DB; truyện xử lý đúng theo lựa chọn.
- [ ] Từ chối quyền vị trí: vẫn xem bản đồ, đọc thử và mở khóa bằng Đốm Lửa bình thường.

---

### Phân hệ 7: Web

- **Trang đọc thử** `/truyen/[slug]`: tiêu đề, vùng đất, 20% mở đầu, nút mở app; thẻ Open Graph để hiện ảnh xem trước khi chia sẻ; dữ liệu có cấu trúc cho công cụ tìm kiếm.
- **Trang tổng hợp** theo tỉnh/thành và phường/xã: "Chuyện kể ở …".
- **Trang pháp lý**: Chính sách quyền riêng tư, Điều khoản sử dụng, Quy tắc cộng đồng.
- **Trang Admin** (mục 6 của Phân hệ 6).
- Web không cho đăng truyện hay mở khóa ở Phase 1A.

---

### Phân hệ 8: Hệ Thống 5 Vòng Lặp Giữ Chân Người Dùng (Phase 1A — Không Tiền Thật)

Để khắc phục tình trạng người dùng cạn `40 Đốm Lửa` chào mừng rồi rời app sau 1–2 truyện, toàn bộ sản phẩm (Mobile trọng tâm và Web `/demo`) vận hành đồng bộ **5 vòng lặp giữ chân** hoàn toàn trong ranh giới Phase 1A (không Xu Vàng, không VIP, không Ngọc Kể, không quảng cáo, không thay đổi bảng hằng số mục 7):

1. **Dấu Đêm Hôm Nay & Quẻ Đêm 3D**:
   - Đưa lối tắt 1 chạm **"Thắp Đèn Đêm Nay"** (chuỗi điểm danh 7 đêm nhận Đốm Lửa miễn phí theo Phân hệ 4: `+5 Đốm Lửa/ngày`, `+25` ở ngày 7) và **"Gieo Quẻ Đêm 3D"** (rút 3 lá quẻ lật 3D từ 3 tỉnh/thành khác nhau, ưu tiên truyện chưa mở khóa) lên ngay màn hình Bản Đồ và Dòng Chảy.
   - **Phân quyền khách vãng lai & chống thưởng ảo**: khách chưa đăng nhập (`user === null`) vẫn xem được bản đồ, gieo quẻ xem 20% mở đầu; nhưng khi bấm *"Thắp Đèn Đêm Nay"* để nhận thưởng phải đi qua luồng đăng nhập (`requireAuth`). Tuyệt đối không cộng Đốm Lửa ảo trên thiết bị; mọi biến động số dư chính thức đi qua hàm `wallet_apply` phía server (ngoại trừ chế độ thử nghiệm cục bộ `sessionMode === "sandbox"` chỉ dành cho staging). Tuyệt đối không để lộ 80% nội dung khi chưa mở khóa.
2. **Vùng Sương Mù Dư Địa Chí (Không Lưu Lịch Sử GPS)**:
   - Tỉnh chưa đặt chân phủ lớp sương đêm trầm; truyện đã mở khóa rọi một quầng đèn ấm (`300–500 m`) quanh tâm hiển thị `display_geog`, còn tỉnh đã có dấu mộc thực địa sáng trọn khối địa hình kèm bộ đếm `"X/34 tỉnh sáng đèn"`.
   - Trạng thái sáng đèn được tính suy diễn thuần túy từ giao giữa danh sách truyện đã mở khóa (`/me/pocket/ids`) + Hộ chiếu thực địa (`/me/passport`) với tọa độ công khai `display_geog`. **Tuyệt đối không lưu lịch sử di chuyển GPS của người dùng và không đọc tọa độ gốc `story_locations_private`.** Khách vãng lai hiển thị 0 vùng sáng đèn.
3. **5 Cung Đường Đèn Lồng**:
   - Tổ chức các câu chuyện nổi bật thành 5 hành trình văn hóa liên hoàn (*Đêm Thăng Long Quanh Hồ Gươm*, *Dấu Xưa Sông Hương*, *Đà Lạt Trong Màn Sương*, *Sài Gòn Đêm Mưa*, *Hải Trình Biển Đảo* gồm Hoàng Sa & Trường Sa), mỗi tuyến gồm 3–5 chặng kèm vệt chỉ vàng dẫn lối trên bản đồ và tiến độ `X/N chặng`, tạo động lực đọc tiếp theo chuỗi thay vì bỏ dở giữa chừng. Tuyến đường được tính tất định trong `@nghe-ke/shared` từ `display_geog` công khai.
4. **Tủ Ấn Triện 3D & Bưu Thiếp Ký Ức `9:16`**:
   - Mỗi ô trong **Hộ chiếu 34 tỉnh/thành** (`15 Bắc · 11 Trung · 8 Nam`) mở ra một **Ấn Triện 3D** có thể xoay kéo 360°, phân biệt rõ trạng thái **"Thực địa 0đ (Triện Son Ta)"** và **"Đã đọc từ xa (Ánh Vàng Quỳ)"** để người đọc từ xa vẫn thấy tiến trình sưu tầm mà không làm mất giá trị của dấu mộc thực địa.
   - Người dùng có thể kết xuất **Bưu Thiếp Ký Ức `9:16`** (chỉ dùng tiêu đề, địa danh vùng mờ và trích đoạn trong phạm vi 20% mở đầu) để chia sẻ; thao tác chia sẻ gắn với `POST /stories/:id/share-event` cho nhiệm vụ `SHARE_CARD` (`+5 Đốm Lửa`/ngày).
5. **Manh Mối Tiếp Theo Sau Khi Đọc**:
   - Cuối mỗi truyện đã mở khóa hiển thị 2–3 thẻ gợi ý **Manh mối tiếp theo** kèm hướng la bàn và khoảng cách ước tính từ `display_geog`, ưu tiên chặng kế tiếp trong Cung Đường Đèn Lồng đang đi hoặc tỉnh chưa sáng đèn gần nhất.

**Tiêu chí nghiệm thu Phân hệ 8**
- [ ] Tài khoản khách (`user === null`) bấm điểm danh hằng ngày được dẫn qua đăng nhập, không cộng Đốm Lửa giả trên client.
- [ ] Toàn bộ vùng sáng đèn, 5 Cung Đường Đèn Lồng và Manh mối tiếp theo chỉ dùng `display_geog`, không lưu mảng lịch sử GPS và không chứa tọa độ gốc.
- [ ] Trước khi mở khóa, Quẻ Đêm 3D và Bưu Thiếp `9:16` chỉ sử dụng dữ liệu trong phạm vi 20% đoạn đọc thử.
- [ ] Không xuất hiện bất kỳ đơn vị hay giao diện Phase 1B nào (`Xu Vàng`, `VIP`, `Ngọc Kể`, quảng cáo thưởng).

---

## 3. Đặc Tả Phase 1B: Kinh Tế Sáng Tạo

### 3.1. Ba đơn vị trong app

| Đơn vị | Nguồn sinh ra | Dùng để | Sinh nhuận bút? |
| :--- | :--- | :--- | :---: |
| 🔥 **Đốm Lửa** | Nhiệm vụ, điểm danh, mời bạn, quảng cáo thưởng | Mở khóa từ xa truyện tiêu chuẩn | Không |
| 🪙 **Xu Vàng** | Mua qua Apple IAP / Google Play Billing | Mở khóa tức thì mọi truyện, Mời trà tác giả | Có — 50% doanh thu ròng |
| 💎 **Ngọc Kể** | Tác giả nhận từ lượt mở bằng Xu, Mời trà, Quỹ VIP | Rút về tài khoản ngân hàng (1 Ngọc = 100 đ) | Đây là ví nhuận bút |

*Đổi Ngọc Kể ngược sang Xu Vàng có thưởng (bản 1.0) được bỏ khỏi Phase 1: thêm một vòng quay tiền làm kế toán phức tạp mà không tăng giá trị cho người đọc.*

### 3.2. Bảng giá Xu Vàng (giá tham khảo, chốt khi cấu hình trên Store)

| Gói | Xu nhận | Giá | Giá mỗi Xu |
| :--- | :---: | :---: | :---: |
| Nhỏ | 100 | 19.000 đ | 190 đ |
| Vừa | 330 | 49.000 đ | ~148 đ |
| Lớn | 800 | 99.000 đ | ~124 đ |
| Đại | 1.800 | 199.000 đ | ~111 đ |

- Mở khóa truyện tiêu chuẩn: `10 Xu` (khoảng 1.100–1.900 đ).
- *Truyện Tuyển Chọn* (tác giả mức tin cậy 2 đăng ký, ban biên tập duyệt): `20 Xu`; không mở được bằng Đốm Lửa hay VIP từ xa; đến tận nơi vẫn miễn phí. Có thể hoãn nếu thiếu thời gian.
- Mời trà: 10, 30 hoặc 100 Xu.

### 3.3. Thẻ Lữ Khách VIP & Quỹ nhuận bút chia theo từng hội viên
- **Giá tham khảo**: `49.000 đ/tháng` hoặc `399.000 đ/năm`.
- **Quyền lợi**: mở khóa từ xa không giới hạn truyện tiêu chuẩn, huy hiệu VIP, không quảng cáo.
- **Cách chia** (user-centric): với mỗi hội viên *u* trong tháng, trích `40%` doanh thu ròng từ gói của *u* làm quỹ riêng của *u*, rồi chia cho các tác giả mà *u* đã đọc:

  $$\text{Nhuận bút tác giả A nhận từ hội viên } u = 40\% \times \text{Doanh thu ròng của } u \times \frac{\text{Số truyện của A mà } u \text{ đọc hợp lệ trong tháng}}{\text{Tổng số truyện cộng đồng mà } u \text{ đọc hợp lệ trong tháng}}$$

- **Lượt đọc hợp lệ**: mỗi hội viên tính tối đa 1 lượt cho 1 truyện trọn đời; đạt chuẩn đọc trọn vẹn ở mục 2.3; truyện của ban biên tập không tính vào mẫu số.
- Hội viên không đọc truyện cộng đồng nào trong tháng: phần quỹ của họ chuyển vào **Quỹ Khuyến Khích Sáng Tác**, dùng thưởng công khai cho truyện cộng đồng nổi bật của tháng.
- **Vì sao không chia gộp toàn sàn như bản 1.0**: với cách gộp, một tài khoản VIP dùng để đọc hàng trăm truyện của chính mình mỗi tháng sẽ hút phần quỹ do hội viên khác đóng. Với cách chia theo từng hội viên, kẻ gian chỉ lấy lại được tối đa 40% số tiền chính họ bỏ ra — gian lận tự lỗ, không cần xây thêm hệ thống phát hiện.

### 3.4. Nhuận bút & rút tiền
- Lượt mở bằng Xu và Mời trà: tác giả nhận `50%` doanh thu ròng tương ứng (Người Giữ Lửa sáng lập: `60%` trong 6 tháng đầu của Phase 1B).
- Doanh thu ròng = tiền thực nhận từ Store sau hoa hồng và thuế Store thu hộ, quy về mỗi Xu theo gói đã mua.
- Mọi khoản nhuận bút vào trạng thái **chờ 14 ngày** trước khi rút được, để xử lý hoàn tiền trên Store.
- **Xử lý hoàn tiền Store**:
  - Với người mua: trừ lại số Xu Vàng đã cấp (nếu đã tiêu bớt khiến số dư hiện tại nhỏ hơn số Xu hoàn thì trừ tối đa về `0` qua `wallet_apply`, **thu hồi các lượt mở khóa `XU_VANG` tương ứng** và gắn cờ cảnh báo tài khoản).
  - Với tác giả: nếu khoản `royalty_accruals` liên quan vẫn đang `PENDING` thì đảo sang `REVERSED` và trừ `ngoc_ke_pending`; nếu đã quá 14 ngày (đã mở khóa sang `AVAILABLE` hoặc đã rút về ngân hàng) thì trừ vào `ngoc_ke_balance` (nếu còn đủ) hoặc ghi phần thiếu vào trạng thái `CLAWBACK_OWED` (`clawback_remaining_ngoc`) để khấu trừ tự động vào các khoản nhuận bút/kỳ chi trả kế tiếp.
- **Rút tiền**: số dư khả dụng tối thiểu `2.000 Ngọc` (200.000 đ); chi trả **theo lô, mỗi tháng một lần**, có người duyệt; khấu trừ thuế theo quy định hiện hành (tài liệu `09` mục 7).
- Tự mở khóa truyện của chính mình, hoặc mở bằng Đốm Lửa, không sinh nhuận bút.

### 3.5. Quảng cáo thưởng
Người dùng chủ động xem một quảng cáo để nhận `+10` Đốm Lửa, tối đa 5 lần/ngày. Không có quảng cáo chen ngang hay biểu ngữ trong màn hình đọc.

### 3.6. Tiêu chí nghiệm thu
- [ ] Mua thử bằng tài khoản sandbox: Xu được cộng đúng một lần kể cả khi Store gửi lặp sự kiện.
- [ ] Hoàn tiền: Xu bị thu hồi (nếu đã tiêu hết thì thu hồi về 0 và khóa lượt mở khóa `XU_VANG` tương ứng); nhuận bút đang chờ bị đảo, khoản đã qua 14 ngày bị khấu trừ hoặc ghi nhận công nợ `CLAWBACK_OWED`.
- [ ] 20 yêu cầu mở khóa đồng thời khi ví chỉ đủ 1 lần: đúng 1 thành công, số dư không âm.
- [ ] Tác giả dùng tài khoản phụ có Đốm Lửa mở truyện của mình: Ngọc Kể không tăng.
- [ ] Kịch bản quỹ VIP: 2 hội viên, 3 tác giả, số liệu cho trước → kết quả chia khớp bảng tính tay tới từng Ngọc.
- [ ] Khoản nhuận bút chưa đủ 14 ngày không rút được.

---

## 4. Định Hướng Phase 1.5 & Phase 2

### Phase 1.5: Âm thanh hóa
- **AI Text-to-Speech**: sinh bản đọc cho truyện thịnh hành; phát nền khi tắt màn hình.
- **Podcast tác giả**: tải lên bản thu giọng thật (`.mp3`/`.m4a`, chuẩn hóa âm lượng `-16 LUFS`).
- **Gửi chuyện bằng giọng nói**: người dùng nói, hệ thống chuyển thành chữ để chỉnh sửa trước khi gửi — mở cửa cho người lớn tuổi kể chuyện.
- **Bộ sưu tập công khai & Lộ trình Kể Chuyện**: gom 5–7 truyện thành một tuyến đi bộ có thứ tự (VD: *"Một vòng Hồ Gươm trong 45 phút"*).

### Phase 2: Nhập vai thực địa & B2B
- **Thước đo Thực hư & Dân bản địa xác nhận**: người đọc bình chọn; tài khoản mở app tại khu vực trong ít nhất 5 ngày khác nhau của 30 ngày gần nhất (chỉ lưu mã ô lưới trên máy) được gắn huy hiệu khi xác nhận.
- **Bản đồ Sương Mù**: lưu các ô H3 cấp 7 đã đi qua để mở sáng bản đồ cá nhân. *Hộ chiếu Vùng Đất* ở Phase 1A là bước đệm.
- **Radio Hành Trình**: tự phát audio theo vị trí khi di chuyển.
- **Trạm Nghe Kể**: mã QR/NFC tại quán cà phê, homestay đối tác kèm trang thống kê cho chủ quán.
- **Check-in ngoại tuyến**: ghi nhận vị trí khi mất sóng để mở khóa bù khi có mạng. Dời khỏi Phase 1 vì chữ ký phía thiết bị không đủ chống giả mạo và cần thiết kế riêng.

---

## 5. Yêu Cầu Phi Chức Năng

1. **Hiệu năng**: tải bản đồ và cụm ghim `< 1,2 giây` trên 4G; đoạn đọc thử phản hồi `< 300 ms`.
2. **Ngoại tuyến**: truyện đã mở khóa đọc được khi không có mạng.
3. **Sẵn sàng**: mục tiêu 99,5% mỗi tháng; khi máy kiểm duyệt local tắt, mọi chức năng khác vẫn hoạt động.
4. **Bảo mật**: không lộ tọa độ gốc, toàn văn truyện chưa mở khóa, số điện thoại; mọi biến động số dư qua một hàm duy nhất có khóa chống trùng.
5. **Quyền riêng tư**: theo tài liệu `09` mục 4; chỉ xin quyền vị trí "Khi đang dùng ứng dụng".
6. **Tuân thủ Store**:
   - Nút **Báo cáo** và **Chặn** trên mọi nội dung do người dùng tạo; cam kết xử lý báo cáo trong 24 giờ.
   - **Xóa tài khoản** trong app.
   - Có đăng nhập Google thì có **Sign in with Apple**.
   - Nội dung số bán qua IAP (Phase 1B).
   - Phân loại độ tuổi phù hợp với nội dung do người dùng tạo và chủ đề kỳ bí; ứng dụng dành cho người từ 16 tuổi.
7. **Tuân thủ pháp luật Việt Nam**: theo tài liệu `09`.
8. **Dễ tiếp cận**: chữ thân bài đạt tương phản 4,5:1; vùng chạm tối thiểu 44 pt; tôn trọng cỡ chữ hệ thống.

---

## 6. Ý Tưởng Bổ Sung Chờ Xếp Lịch

Các ý tưởng làm giàu sản phẩm với chi phí thấp, chưa nằm trong phạm vi cam kết:

| Ý tưởng | Giá trị | Công sức | Gợi ý thời điểm |
| :--- | :--- | :---: | :--- |
| **"Hỏi ông bà một chuyện"** — bộ 5 câu hỏi để người trẻ phỏng vấn người lớn tuổi về nơi mình sống | Nguồn truyện thật, chiến dịch truyền thông | Thấp (không cần code) | Giai đoạn 0 |
| **Truyện của ngày** — mỗi tối một truyện gần bạn qua thông báo đẩy | Giữ chân | Thấp | 1A |
| **Góp ý tư liệu** — người đọc bổ sung nguồn, đính chính cho truyện nhãn Tư liệu | Độ tin cậy | Thấp (dùng lại luồng báo cáo) | 1A |
| **Trang "Chuyện kể ở [phường/xã]"** trên web | Lượt truy cập tự nhiên | Thấp | 1A |
| **Đối tác nội dung địa phương** — bảo tàng, ban quản lý di tích, câu lạc bộ sử học đứng tên tài khoản chính thức | Uy tín, nguồn seed | Thấp | 1A |
| **Lộ trình Kể Chuyện** — tuyến đi bộ 5–7 truyện | Du lịch, tiền đề cho B2B | Trung bình | 1.5 |
| **Đúng giờ – đúng cảnh** — ngoại truyện chỉ mở vào ban đêm hoặc khi trời mưa | Lan truyền | Trung bình | 2 |

---

## 7. Bảng Hằng Số Nghiệp Vụ

Nguồn duy nhất cho tệp `packages/shared/src/business-rules.ts`. Đổi số ở đây trước, rồi mới đổi code.

| Hằng số | Giá trị | Mục |
| :--- | :---: | :---: |
| Tỷ lệ đọc thử | 20%, tối thiểu 80 từ, tối đa 300 từ, không quá 50% truyện | 2.1 |
| Độ dài truyện | 250–2.500 từ | P.hệ 5 |
| Bán kính địa danh công cộng | 100 m (phường), 300 m (xã, đặc khu) | 1.2 |
| Vùng mờ: độ lệch tâm / bán kính | 80–200 m / 200–500 m (mặc định 300 m) | 1.2 |
| Bù sai số GPS | +30 m | 1.3 |
| Độ chính xác GPS tối đa chấp nhận | 100 m | 1.3 |
| Ngưỡng vận tốc | > 5 km và > 150 km/h; nếu cách ≥ 2 giờ thì tới 900 km/h | 1.3 |
| Số truyện mỗi lần quét | 20 | 1.3 |
| Bỏ túi miễn phí mỗi ngày | 30 | 1.3 |
| Giá mở khóa bằng Đốm Lửa | 20 | P.hệ 4 |
| Trần Đốm Lửa | 300 | P.hệ 4 |
| Thưởng mời bạn / giới hạn | +40 mỗi người / 10 bạn mỗi tháng | P.hệ 4 |
| Quà chào mừng tài khoản mới | +40 Đốm Lửa | P.hệ 4 |
| Thời hạn nhập mã mời | 7 ngày kể từ khi tạo tài khoản | P.hệ 4 |
| Thưởng Người Khai Mở | +30 | P.hệ 4 |
| Số truyện được gửi mỗi ngày | 3 | P.hệ 5 |
| Bình luận mỗi giờ | 10 | P.hệ 3 |
| Số báo cáo để tự ẩn bình luận | 3 | P.hệ 3 |
| Báo cáo khẩn "liên quan đến tôi" mỗi ngày / số lần bị bác thì mất quyền tự ẩn | 3 / 2 | P.hệ 3 |
| Mốc huy hiệu Người Giữ Lửa | 1 / 5 / 20 truyện được duyệt | P.hệ 3 |
| Lần gửi OTP mỗi số mỗi ngày | 3 | P.hệ 6 |
| Thời gian chờ dùng lại SĐT sau khi xóa tài khoản | 30 ngày | P.hệ 6 |
| Tuổi tối thiểu | 16 | P.hệ 6 |
| Hạn kiểm duyệt / thời gian chờ trước khi dùng model dự phòng | 24 giờ / 30 phút | P.hệ 5 |
| Chuẩn đọc trọn vẹn | Cuộn hết + ≥ 40% thời gian ước tính, tối thiểu 60 giây | 2.3 |
| Tốc độ đọc ước tính | 200 từ/phút | 2.3 |
| *(1B)* Giá mở khóa bằng Xu | 10 (tiêu chuẩn), 20 (tuyển chọn) | 3.2 |
| *(1B)* Tỷ lệ chia từ Xu và Mời trà | 50% (sáng lập 60% trong 6 tháng) | 3.4 |
| *(1B)* Tỷ lệ trích Quỹ VIP | 40% doanh thu ròng từng hội viên | 3.3 |
| *(1B)* Quy đổi Ngọc Kể | 1 Ngọc = 100 đ | 3.1 |
| *(1B)* Mức rút tối thiểu / thời gian giữ / chu kỳ trả | 2.000 Ngọc / 14 ngày / hằng tháng | 3.4 |
