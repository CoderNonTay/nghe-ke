# Báo Cáo Phân Tích Khả Thi & Chiến Lược Sản Phẩm: Dự Án "Nghe Kể"

> [!NOTE]
> Tài liệu này được lập dưới góc nhìn **PMO (Project Management Office) & Chiến lược Sản phẩm**, nhằm đánh giá khách quan tính khả thi, bóc tách giới hạn kỹ thuật, dự toán ngân sách thực tế tại Việt Nam và đề xuất hướng tối ưu cho ý tưởng nền tảng **"Nghe kể"**.

> [!IMPORTANT]
> **Ghi chú cập nhật 16/11/2026 — đây là bản phân tích ban đầu, giữ lại làm tư liệu.** Một số nội dung đã được các quyết định và tài liệu sau thay thế; khi có khác biệt, tài liệu sau thắng:
> - **Giá và tỷ lệ** (10 Đốm Lửa/truyện, chia 30–40% cho tác giả): con số hiện hành là 20 Đốm Lửa và 50%, xem PRD `04` mục 7.
> - **Lộ trình ở mục 6**: thay bằng các giai đoạn 1A / 1B / 1.5 / 2 ở `02` và Sprint 0–8 ở `08`.
> - **Kiểm duyệt bằng API đám mây** (mục 3): Founder đã chọn model local, đám mây chỉ làm dự phòng — xem `05`, `11`.
> - **Công nghệ** (các chỗ ghi "Flutter hoặc React Native", "Supabase / VPS", "Mapbox"): đã chốt một lựa chọn cho mỗi tầng ở `10`; database production phải đặt tại Việt Nam.
> - **Nội dung mồi 300–500 truyện ở 2–3 thành phố**: Founder chọn phủ toàn quốc; mục tiêu hiện hành là 300 truyện với 2 cụm dày + 34 tỉnh/thành — xem `12`.
> - **Chi phí** (mục 4): phần kỹ thuật vẫn đúng về độ lớn, nhưng **chưa tính chi phí tuân thủ** (công ty, kế toán, giấy phép mạng xã hội, OTP số điện thoại) — bảng đầy đủ ở `14` mục 2.
> - **Pháp lý** (mục 3): đã có tài liệu riêng `09`, trong đó có hai yêu cầu bản này chưa nêu: xác thực số điện thoại người đăng bài và ngưỡng cấp phép 1.000 người dùng thường xuyên/tháng.

---

## 1. Đánh giá Tổng quan & Tính Khả Thi Nghiệp Vụ (Business Viability)

### Điểm sáng cốt lõi (Unique Selling Proposition)
Ý tưởng **"Nghe kể"** chạm đúng một khoảng trống rất giàu cảm xúc trên thị trường: **Văn hóa truyền miệng gắn liền với không gian địa lý (Geo-storytelling)**.
- Việt Nam có kho tàng giai thoại cực lớn từ ngõ nhỏ Hà Nội, hẻm Sài Gòn, đồi thông Đà Lạt đến các làng quê miền Tây, vùng cao.
- Hành vi nghe podcast, truyện đêm khuya, giai thoại lịch sử - văn hóa - tâm linh trên TikTok, YouTube, Spotify đang rất mạnh, nhưng **dữ liệu bị phân mảnh** và chưa có nền tảng nào gắn chúng trực tiếp lên bản đồ thực tế.

### Nhận định thẳng thắn về trực giác của bạn
Cảm nhận của bạn rằng *"quét QR ẩn hoặc bắt buộc tới tận nơi để unlock truyện hơi khó khăn và kém khả thi"* là **hoàn toàn chính xác về mặt sản phẩm**:
1. **Nghịch lý hành vi**: 85%–90% thời gian người dùng tiêu thụ nội dung (đọc/nghe truyện) là khi đang nằm nghỉ ở nhà, ngồi quán cafe hoặc di chuyển trên xe — **không phải** lúc đang đứng giữa ngõ tối hay ngoài nắng để nhìn màn hình điện thoại 15 phút.
2. **Ma sát mở khóa (Unlock Friction)**: Nếu khóa cứng nội dung chỉ cho người tới tận nơi, 95% người dùng ở xa sẽ rời bỏ app sau 5 phút. Ngược lại, nếu kết hợp khéo léo **Miễn phí thực địa (On-site Free)** + **Mở khóa từ xa qua Nhiệm vụ / Xu (Remote Freemium)** như bạn đang hướng tới, đây lại là mô hình **Gamification cực kỳ thông minh**.

```mermaid
flowchart LR
    U["Người dùng mở Bản đồ Nghe Kể"] --> T["Nghe/Đọc thử 20% đoạn mở đầu miễn phí"]
    T --> C{"Vị trí người dùng?"}
    C -->|"Đang ở gần địa điểm"| G["GPS Check-in: Mở khóa FREE vĩnh viễn + Huy hiệu Thực địa"]
    C -->|"Đang ở xa"| R["Mở khóa từ xa"]
    R --> Q["Làm nhiệm vụ hằng ngày / Xem Ads tích Xu"]
    R --> P["Nạp tiền mua Xu / Gói hội viên"]
    G --> L["Bỏ túi nghe mọi lúc & Bình chọn độ xác thực"]
    Q --> L
    P --> L
```

---

## 2. Phân tích Giới hạn Kỹ thuật & Những gì CÓ THỂ làm được

### 2.1. So sánh các phương thức Mở khóa theo Địa điểm

| Phương thức | Tính khả thi | Ưu điểm | Giới hạn kỹ thuật & Vận hành | Khuyến nghị của PMO |
| :--- | :---: | :--- | :--- | :--- |
| **QR Code vật lý ngoài trời** | **Thấp (1/5)** | Chính xác tuyệt đối tại điểm đặt. | - Không thể đi dán ở hàng vạn ngõ ngách, vùng quê.<br>- Mưa nắng làm hỏng, bị bóc xóa quảng cáo rao vặt.<br>- **Rủi ro bảo mật (Quishing)**: Kẻ gian dán đè mã QR lừa đảo lên mã của app. | **Loại bỏ** với nội dung cộng đồng đại trà. **Chỉ dùng** tại điểm đối tác cố định (Quán cafe, Homestay, Bảo tàng). |
| **GPS kết hợp Geofencing (Vùng bán kính)** | **Cao (4.5/5)** | Tự động hoàn toàn, mở rộng toàn cầu không tốn chi phí vật lý. | - Sai số GPS trong hẻm sâu.<br>- Dễ bị can thiệp bằng phần mềm Fake GPS.<br>- Chạy ngầm tốn pin và bị iOS/Android siết quyền. | **Phương thức chủ đạo**. Dùng bán kính linh hoạt (50m–500m) thay vì điểm tọa độ quá hẹp. |
| **Check-in Hình ảnh bằng AI (Visual Match)** | **Trung bình (3/5)** | Chống Fake GPS tốt, tăng tính nhập vai (chụp biển ngõ/cây đa). | - Khó hoạt động vào ban đêm hoặc khi cảnh quan thay đổi.<br>- Tốn chi phí gọi Vision AI API. | Chỉ làm **nhiệm vụ phụ thưởng thêm Xu** ở Giai đoạn 2, không bắt buộc để mở truyện. |

### 2.2. 5 Giới hạn Kỹ thuật Cốt lõi & Giải pháp Thực tế

1. **Sai số GPS trong "Ngõ, ngách" (Hiệu ứng Urban Canyon) & Giới hạn Hệ điều hành**
   - **Giới hạn**: Trong hẻm nhỏ nhà cao tầng san sát, sóng GPS bị dội tường gây lệch **15m–50m**. Ngoài ra, iOS giới hạn mỗi app chỉ được đăng ký tối đa **20 vùng Geofence chạy ngầm** cùng lúc, và Apple xét duyệt quyền `Always Allow Location` (vị trí luôn bật) cực kỳ gắt gao.
   - **Giải pháp làm được**:
     - Thiết lập bán kính mở khóa rộng rãi: **80m–150m** ở nội đô và **300m–1km** ở vùng quê.
     - Giai đoạn đầu (MVP): Dùng cơ chế **"Chủ động dò quanh đây"** (chỉ lấy GPS khi người dùng mở app — `When In Use`). Cách này tiết kiệm 70% công sức code, không hao pin và duyệt App Store dễ dàng.

2. **Vấn nạn Gian lận Vị trí (Fake GPS / Mock Location)**
   - **Giới hạn**: Người dùng rành công nghệ trên Android hoặc dùng máy tính giả lập vị trí iOS có thể "bay" tới địa điểm để lấy truyện miễn phí.
   - **Giải pháp làm được**:
     - Tích hợp cờ kiểm tra `isMockLocation` trên Android và thuật toán **kiểm tra vận tốc di chuyển (Velocity Check)** trên Backend (VD: vừa ở TP.HCM 5 phút trước đã check-in ở Hà Giang → từ chối mở khóa GPS miễn phí, yêu cầu dùng Xu).
     - *Góc nhìn PMO*: Không cần chống gian lận phức tạp như app ngân hàng ở giai đoạn MVP vì chi phí biên của 1 lượt đọc truyện số gần như bằng 0.

3. **Mất sóng 4G ở "Vùng quê hẻo lánh" / Miền núi**
   - **Giới hạn**: Người đi phượt tới bản làng xa xôi có sóng GPS (vệ tinh không cần Internet) nhưng không có 4G để tải truyện.
   - **Giải pháp làm được**: Cho phép **Tải trước gói dữ liệu vùng** khi còn Wi-Fi, hoặc lưu tọa độ GPS + thời gian đã mã hóa vào bộ nhớ máy (`Offline Check-in Queue`), khi có mạng trở lại app tự động đồng bộ và mở khóa miễn phí các câu chuyện đã đi qua.

4. **Bài toán định dạng "Nghe kể" (Văn bản vs Giọng thu âm vs AI)**
   - **Giới hạn**: Nếu bắt người đóng góp tự thu âm, 90% sẽ ngại không đăng bài, và file thu âm bằng điện thoại thường lẫn tiếng gió, tạp âm rất khó nghe.
   - **Giải pháp làm được**:
     - Người dùng chỉ cần **viết bài (Text)** (hoặc nói thô để Speech-to-Text chuyển thành chữ).
     - Khi bài được duyệt, hệ thống dùng **AI Text-to-Speech (TTS)** giọng Việt truyền cảm tạo sẵn 1 file âm thanh `.mp3`/`.aac` duy nhất rồi lưu lên Cloud CDN (như Cloudflare R2). Nhờ tạo 1 lần nghe vạn lần, chi phí AI cực rẻ mà ứng dụng vẫn giữ đúng chất **"Nghe kể"**! Ai có giọng đọc hay vẫn có thể tự thu âm tải lên để nhận thưởng cao hơn.

5. **Bẫy chi phí Bản đồ số & Pháp lý Chủ quyền Biển đảo**
   - **Giới hạn**: Google Maps SDK tính phí theo lượt tải bản đồ động khá đắt khi lượng người dùng tăng. Đặc biệt tại Việt Nam, bản đồ hiển thị sai hoặc thiếu **Quần đảo Hoàng Sa & Trường Sa** sẽ bị gỡ app và xử phạt ngay lập tức.
   - **Giải pháp làm được**: Sử dụng **MapLibre (mã nguồn mở miễn phí)** kết hợp dữ liệu bản đồ nội địa như **Vietmap / Goong** hoặc **Mapbox** (miễn phí tới 25.000 người dùng tháng trên Mobile) có tùy biến lớp bản đồ chuẩn chủ quyền Việt Nam, đồng thời thiết kế giao diện bản đồ mang màu sắc hoài cổ/huyền bí riêng biệt.

---

## 3. Rủi ro Vận hành, Nội dung & Pháp lý (Cần đặc biệt lưu ý)

> [!CAUTION]
> **Rủi ro lớn nhất của ứng dụng UGC gắn tọa độ không nằm ở công nghệ, mà nằm ở Pháp lý nội dung & Quyền riêng tư bất động sản.**

1. **Rủi ro bôi nhọ địa điểm có thật / Nhà dân / Cơ sở kinh doanh**:
   - *Tình huống*: Một người dùng ghim tọa độ vào đúng số nhà hoặc quán ăn của người khác rồi tung tin đồn thất thiệt (*"Nhà này từng có án mạng / phong thủy xấu / lừa đảo"*), gây thiệt hại kinh tế và dẫn đến khiếu kiện.
   - *Cách hóa giải bắt buộc*: Áp dụng **"Tọa độ vùng mờ" (Fuzzy Pinning)** cho mọi câu chuyện đồn thổi/tâm linh — chỉ cho phép ghim ở cấp **Con ngõ / Tuyến đường / Khu phố / Làng xã** (bán kính tối thiểu 100m), tuyệt đối cấm nêu số nhà cá nhân hoặc tên thật người đang sống. Chỉ ghim chính xác điểm đối với Di tích lịch sử công cộng hoặc Đối tác đồng thuận.

2. **Rủi ro Kiểm duyệt Văn hóa & Giấy phép Mạng xã hội**:
   - Nội dung truyền thuyết, lịch sử, tâm linh tại Việt Nam cần tránh vi phạm quy định về **tuyên truyền mê tín dị đoan, xuyên tạc lịch sử hoặc nhạy cảm chính trị**.
   - Cần luồng **Kiểm duyệt 2 lớp**: AI lọc tự động (Gemini Flash / GPT-4o-mini quét từ khóa nhạy cảm, địa chỉ nhà riêng, công kích cá nhân) → Quản trị viên (Admin) duyệt trước khi hiển thị lên bản đồ.
   - Cần pháp nhân và thủ tục mạng xã hội **ngay từ khi ra mắt công khai**, không phải đợi tới khi quy mô lớn: theo Nghị định 147/2024, mạng xã hội trong nước phải gửi thông báo, và phải có giấy phép khi đạt 10.000 lượt truy cập/tháng hoặc trên 1.000 người dùng thường xuyên/tháng; người dùng phải xác thực số điện thoại mới được đăng bài, bình luận. Lộ trình chi tiết ở `09-phap-ly-va-tuan-thu.md`.

3. **Hoa hồng Chợ ứng dụng (Apple & Google 15%–30% Tax)**:
   - Mở khóa truyện bằng tiền nạp là **nội dung số (Digital Goods)**, bắt buộc phải thanh toán qua **Apple In-App Purchase (IAP)** và **Google Play Billing** (không được gắn cổng chuyển khoản ngân hàng/MoMo trần để lách luật trên iOS vì sẽ bị Apple từ chối duyệt app). Hãy đăng ký gói *Small Business Program* để giảm phí hoa hồng từ 30% xuống **15%**.

4. **Bài toán "Con gà - Quả trứng" (Bản đồ trống rỗng ngày đầu)**:
   - Người dùng tải app về mở lên thấy quanh mình 5km không có câu chuyện nào sẽ xóa app ngay.
   - **Giải pháp**: Phải nạp sẵn **300–500 câu chuyện chất lượng (Seed Content)** tập trung dày đặc ở 2–3 thành phố trọng điểm (VD: Hà Nội, TP.HCM, Đà Lạt/Huế) trước khi ra mắt.

---

## 4. Dự toán Chi phí Chi tiết (Ước tính sát thực tế tại Việt Nam)

### 4.1. Chi phí Phát triển Ban đầu (Bản MVP chạy tốt trên iOS & Android + Web Admin)
*Thời gian thực hiện dự kiến: 2.5 – 4 tháng (Sử dụng Flutter hoặc React Native để 1 source code chạy cả iOS và Android, tiết kiệm 40% chi phí).*

| Phương án triển khai | Ngân sách dự kiến (VNĐ) | Phù hợp với ai? | Ưu & Nhược điểm |
| :--- | :--- | :--- | :--- |
| **PA 1: Tự phát triển / Co-founder Kỹ thuật (Kết hợp AI Coding)** | **5 – 20 triệu** | Bạn biết lập trình hoặc có đồng sáng lập là Dev. | Rẻ nhất, linh hoạt sửa đổi sản phẩm liên tục, nhưng tốn thời gian cá nhân. |
| **PA 2: Thuê đội Freelancer tinh gọn** *(1 Mobile, 1 Backend, 1 UI/UX part-time)* | **80 – 180 triệu** | Founder có vốn vừa phải, có khả năng quản lý tiến độ hoặc có PMO/BA hỗ trợ. | Chi phí tối ưu so với chất lượng; cần hợp đồng rõ ràng từng cột mốc (milestone) để tránh trễ hạn. |
| **PA 3: Thuê Công ty Gia công (Software Agency)** | **250 – 500+ triệu** | Founder có ngân sách tốt, muốn quy trình trọn gói từ thiết kế, code, test đến bảo hành. | Yên tâm về tiến độ & pháp lý hợp đồng, nhưng chi phí thay đổi tính năng (Change Request) cao. |

### 4.2. Chi phí Hạ tầng, Tài khoản & Vận hành Hàng tháng

| Hạng mục | Giai đoạn MVP (1.000 – 5.000 người dùng/tháng) | Giai đoạn Tăng trưởng (50.000 người dùng/tháng) | Ghi chú tối ưu chi phí |
| :--- | :--- | :--- | :--- |
| **Tài khoản Store & Tên miền** | ~250.000 đ/tháng *(trả theo năm)* | ~250.000 đ/tháng | Apple Developer: 99 USD/năm; Google Play: 25 USD một lần; Domain: ~350k/năm. |
| **Server, Database & Auth** | 250.000 – 700.000 đ/tháng | 2.500.000 – 6.000.000 đ/tháng | Dùng Supabase / VPS (Hetzner, Viettel Cloud, DigitalOcean) khoảng 10–25 USD/tháng ban đầu. |
| **Lưu trữ Audio & Ảnh (CDN)** | 0 – 150.000 đ/tháng | 500.000 – 2.000.000 đ/tháng | Dùng **Cloudflare R2** (miễn phí 10GB đầu và miễn phí băng thông tải xuống). |
| **Dịch vụ Bản đồ (Map SDK)** | **0 đ** *(Gói Free Tier)* | 2.000.000 – 8.000.000 đ/tháng | Mapbox miễn phí tới 25.000 MAU hoặc tự host MapLibre Tiles siêu rẻ. |
| **AI Kiểm duyệt & AI Đọc truyện (TTS)** | 200.000 – 800.000 đ/tháng | 2.000.000 – 5.000.000 đ/tháng | Chỉ tốn phí 1 lần lúc tạo audio khi duyệt bài mới (~100–500 bài/tháng). |
| **TỔNG DUY TRÌ KỸ THUẬT** | **~700.000 – 1.900.000 đ/tháng** | **~7.500.000 – 21.000.000 đ/tháng** | Chi phí duy trì kỹ thuật ban đầu **rất nhẹ**, hoàn toàn trong tầm tay cá nhân! |

> [!IMPORTANT]
> **Khoản chi phí phi kỹ thuật bắt buộc phải dự trù**: Ngân sách làm **Nội dung mồi (Seed Content)** và **Marketing thu hút người dùng đầu tiên** (khoảng **15 – 50 triệu VNĐ**, hoặc thay bằng công sức tự xây kênh TikTok/Reels/Threads "Nghe Kể" trước 1–2 tháng để gom cộng đồng và kho truyện ban đầu với chi phí 0 đồng).

---

## 5. Đề xuất Ý tưởng Mới giúp "Nghe Kể" Đột Phá & Khác Biệt

Để giải quyết triệt để nỗi lo "khó mở khóa" của bạn và tăng khả năng giữ chân người dùng (Retention), PMO đề xuất **6 cơ chế nâng cấp**:

### 1. Cơ chế "Đi ngang Bỏ túi" (Walk-by Pocket) & "Radio Hành Trình"
- **Vấn đề**: Đang chạy xe máy qua con dốc Đà Lạt hay đi dạo phố cổ, không ai dừng lại đứng đọc truyện dài.
- **Giải pháp**:
  - **Chế độ Bỏ túi**: Chỉ cần đi lướt qua vùng bán kính địa điểm và bấm 1 nút *"Thu thập quanh đây"*, tất cả câu chuyện khu vực đó sẽ được **bỏ vào túi miễn phí vĩnh viễn** để tối về khách sạn nằm nghe.
  - **Radio Hành Trình (Hands-free)**: Dành cho khách du lịch đi bộ/ngồi xe buýt/xe khách — đeo tai nghe, đi tới đâu app tự ngân tiếng chuông gió nhẹ rồi tự động phát câu chuyện văn hóa/lịch sử của vùng đất đang đi qua.

### 2. Mở khóa 3 Tầng với "20% Đoạn dẫn Mồi câu" (Hook Preview)
- Thay vì khóa kín 100% khiến người dùng ở xa không biết truyện có hay không để bỏ tiền/làm nhiệm vụ, hãy **mở miễn phí 20% đoạn đầu hấp dẫn nhất** (cả chữ và giọng đọc) cho mọi người trên toàn quốc.
- Đến đoạn cao trào mới hiện lựa chọn:
  1. 📍 *Cách bạn 1,2km — Ghé tới nơi để nghe trọn vẹn Miễn phí!*
  2. 🪙 *Dùng 10 Đốm Lửa (kiếm từ nhiệm vụ hằng ngày / xem 1 quảng cáo 15s).*
  3. 💎 *Mở ngay bằng Xu nạp / Thẻ thông hành tháng.*

### 3. Bản đồ "Sương Mù" (Fog of War) & Thước đo "Thực Hư Dân Gian"
- **Bản đồ Sương Mù**: Giao diện bản đồ phủ lớp sương mờ cổ kính; người dùng từng đặt chân tới phường/xã, tỉnh/thành nào, lớp sương ở đó tan ra mãi mãi, tạo cảm giác chinh phục lãnh thổ cực kỳ gây nghiện cho dân mê xê dịch.
- **Thước đo Thực Hư & Xác nhận Dân Bản Địa**: Dưới mỗi câu chuyện, người đọc bình chọn tính chất (📜 *Giai thoại lịch sử* | 🗣️ *Lời đồn truyền miệng* | 👻 *Truyền thuyết hư cấu*). Đặc biệt: Những tài khoản có lịch sử GPS sinh sống tại khu vực đó trên 7 ngày sẽ có nhãn uy tín **"Dân bản địa xác nhận"** khi bình luận!

### 4. Biến QR Code thành Mô hình kiếm tiền B2B: "Trạm Nghe Kể"
- Không dán QR ngoài đường, mà hợp tác với **Quán Cafe cổ, Homestay, Nhà hàng địa phương, Điểm du lịch**.
- Đặt một thẻ gỗ nhỏ khắc QR/NFC trên bàn quán cafe trong con hẻm cổ. Khách quét mã sẽ mở khóa **Tuyển tập chuyện bí ẩn của khu phố đó** + tặng 50 Đốm Lửa. Quán cafe có thêm câu chuyện thú vị giữ chân khách, còn app của bạn có thêm kênh thu hút người dùng thực tế hoàn toàn miễn phí (thậm chí thu phí đối tác muốn ghim thương hiệu tinh tế lên bản đồ)!

### 5. Chia sẻ Doanh thu cho Người Kể Chuyện (Creator Economy)
- Khi người dùng ở xa bỏ Xu ra mở khóa một câu chuyện, **trích 30%–40% số Xu đó thưởng lại cho tác giả đăng bài** (có thể đổi quà, đổi thẻ cào hoặc rút tiền khi đủ hạn mức). Đây là động lực mạnh nhất để các cây viết, hướng dẫn viên du lịch, người yêu sử Việt tự nguyện lấp đầy bản đồ cho bạn.

### 6. Hiệu ứng "Đúng Giờ - Đúng Cảnh" (Giai đoạn 2)
- Một số câu chuyện truyền thuyết được giảm nửa phí mở khóa hoặc mở thêm ngoại truyện ẩn nếu người nghe mở app vào đúng **khung giờ đêm (22h–0h)** hoặc **khi trời đang mưa** (kết nối API thời tiết miễn phí). Chi tiết nhỏ này rất dễ tạo trào lưu chia sẻ tự nhiên (viral) trên mạng xã hội.

---

## 6. Lộ trình Triển khai Khuyến nghị (Tinh gọn - Ít rủi ro nhất)

```mermaid
flowchart TD
    P0["Giai đoạn 0 (Tháng 1): Kiểm chứng Nhu cầu - Chi phí ~0đ"] --> P1["Giai đoạn 1 (Tháng 2-4): Xây dựng MVP Cốt lõi"]
    P1 --> P2["Giai đoạn 2 (Tháng 5-7): Tăng trưởng & Thương mại hóa"]
    P2 --> P3["Giai đoạn 3 (Tháng 8+): Mở rộng B2B & Du lịch Thông minh"]
```

- **Giai đoạn 0 (Kiểm chứng trước khi đổ tiền làm App)**: Lập kênh TikTok / Facebook / Landing Page thu thập thử 100 câu chuyện gắn địa điểm tại 1–2 thành phố để đo mức độ hào hứng của người nghe và tích lũy kho nội dung mồi (Seed Content).
- **Giai đoạn 1 (MVP Tối giản)**: Ra mắt Mobile App tập trung vào: Bản đồ điểm truyện + Đọc/Nghe (AI TTS + giọng thu chọn lọc) + Mở khóa GPS bán kính (Foreground Check-in) + Nhiệm vụ hằng ngày nhận Xu + Xem quảng cáo thưởng (Rewarded Ads) + Nạp Xu IAP + Gửi truyện chờ duyệt.
- **Giai đoạn 2**: Bổ sung "Radio Hành Trình" tự động phát, Bản đồ Sương Mù, hệ thống Cấp bậc Tác giả chia sẻ doanh thu.
- **Giai đoạn 3**: Triển khai mạng lưới đối tác **"Trạm Nghe Kể"** tại các quán cafe/homestay/khu du lịch và bán các gói **Audio Tour chuyên sâu** cho khách du lịch trong & ngoài nước (đa ngôn ngữ bằng AI dịch thuật).
