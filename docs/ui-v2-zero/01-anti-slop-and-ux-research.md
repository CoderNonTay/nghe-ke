# 01 — Giải Phẫu AI-Slop, Nghiên Cứu Hành Vi Người Dùng (Behavioral UX) & Kiến Trúc Bản Đồ Phố Phường An Toàn Chủ Quyền

- **Vai trò biên soạn:** AI-Slop Forensic & Behavioral UX Researcher (`ux-researcher`)
- **Phạm vi:** Nền tảng nghiên cứu & đặc tả hành vi cho cuộc tái thiết **từ số 0** giao diện **Nghe Kể** (`/demo`)
- **Ngày lập:** 25/12/2026
- **Đối tượng tiếp nhận:** `@architect` (lập blueprint `03-zero-rebuild-blueprint.md` & đồng bộ `docs/07`), phối hợp bộ tài sản mỹ thuật từ `@art-studio` (`02-art-assets-catalog.md`)
- **Ràng buộc bất di bất dịch:** Tuân thủ tuyệt đối 12 quy tắc `AGENTS.md`, hằng số nghiệp vụ tại `docs/04` mục 7 (`packages/shared/src/business-rules.ts`), Phase 1A **0 tiền thật / 0 Xu Vàng / 0 VIP / 0 Ngọc Kể**, **34 tỉnh/thành (không cấp huyện)**, luôn hiển thị **Quần đảo Hoàng Sa (Việt Nam)** & **Quần đảo Trường Sa (Việt Nam)**, **tạm ẩn Radio** trên giao diện chính (`LT_AUDIO_ENABLED = false`, giữ nguyên mã nguồn dự phòng).

---

## Tóm Tắt Điều Hành (Executive Diagnosis)

Phản hồi thẳng thắn của Founder đối với bản `/demo` trước (*"không thấy thay đổi gì, vẫn quá bình thường, AI hời hợt rẻ tiền, vừa nhìn đã mất hứng"*) là **hoàn toàn chính xác về mặt tâm lý học sản phẩm**.

Nghịch lý lớn nhất của đợt nâng cấp trước là **Ảo giác Sạch Kỹ Thuật (The Technical-Compliance Mirage)**: bản trước đạt `0` lỗi Biome, `73/73` unit test xanh, tương phản WCAG AAA (`15,59:1`), và thậm chí được tự chấm "11/10" — **nhưng chết lâm sàng ở tầng cảm xúc bản năng (Visceral Level, 50–500 ms đầu tiên)**. Lý do cốt lõi không nằm ở chi tiết CSS, mà ở **4 khuyết tật cấu trúc chí mạng**:

1. **Tự nhốt Desktop vào vỏ iPhone đen xì** (`r2-01-desktop-night.png`), vứt bỏ ~68% diện tích màn hình `1440×900`; khi chuyển "Toàn màn hình" (`r2-08-desktop-fullscreen.png`), giao diện chỉ là vỏ mobile kéo giãn nổi lơ lửng trên một biển xám trống rỗng.
2. **Bản đồ zoom thành phố trông như màn hình lỗi tải**: vì dữ liệu chỉ có đường bao tỉnh `vietnam-34.geojson` (`eps ≈ 200 m`) và 10 đường sông vẽ tay ít đỉnh, khi zoom vào Hà Nội (`z = 11.2`), người dùng chỉ thấy **một mảng xám phẳng + 1 đường gấp khúc thô (Sông Hồng) + 4 chấm tròn mờ** — hoàn toàn **không có Hồ Gươm, Hồ Tây, đường phố, cầu cổ hay địa danh**.
3. **Sa mạc thị giác — 0% tài sản nghệ thuật**: toàn bộ `406` truyện seed hiện có `hasCover = 0`, toàn bộ 5 tab chỉ gồm nền đen/be + chữ + đường viền mảnh + icon 1.5px. Không có một bức tranh, chất liệu thật hay điểm neo cảm xúc nào.
4. **Chết lâm sàng trong 5 giây đầu**: vừa mở trang, người dùng không thấy **một tiêu đề truyện, một hình ảnh, hay một câu móc tò mò nào** — tất cả bị chôn dưới thanh Peek 76 px ghi một câu thống kê vô hồn: *"11 câu chuyện trong tầm mắt"*.

Để đảo ngược hoàn toàn ấn tượng từ giây đầu tiên, bản tái thiết `/demo` v2 phải thực hiện **4 đột phá đồng thời**:
- **Bố cục Desktop-First Cinematic Atlas** (`1440×900` tràn khung) kèm **Adaptive Mobile** (`< 768px` và nút xem thử Di động không chiếm mặc định).
- **Bản Đồ Phố Phường Đêm Sương Tự Chủ 2 Tầng (`Self-Hosted Dual-Scale Lacquer Atlas`)**: trích xuất sẵn tại build-time từ OpenStreetMap Overpass API hình học mặt nước (kể cả OSM `relation` như Hồ Gươm + Đảo Ngọc Sơn/Tháp Rùa, Hồ Tây, Sông Hồng, Sông Hương, Hồ Xuân Hương, Sông Sài Gòn), công viên, cầu cổ và lưới phố 3 cấp cho 6 đô thị trọng điểm + lõi 28 tỉnh lỵ còn lại — **đo thực nghiệm Hà Nội 9×9 km chỉ `70 KB` gzipped**, **0 external request lúc chạy**, **0,00% rủi ro chủ quyền Biển Đông**.
- **Đưa 10 tác phẩm Sơn Mài / Giấy Dó / Ấn Sáp 3D (`apps/web/public/art/*.webp`) lên làm nhân vật chính ngay từ 0–3 giây đầu**: thẻ truyện tiêu điểm nổi có tranh + câu móc tò mò ngay trên sân khấu bản đồ, trang đọc **Split Editorial Stage 2 cột (Tranh | Chữ)**, **Ấn Sáp Son Ta 3D thật** có cảm giác nhấn giữ vật lý, **Tuyển Tập kiểu tạp chí**, và **Sổ Hộ Chiếu 34 tỉnh mở 2 trang trên vân giấy dó thật**.
- **Thiết kế theo vòng lặp hành vi (Curiosity Gap → Zeigarnik 20% → Ritualized Closure → Endowed Progress 34 tỉnh)**.

---

## Phần 1. Giải Phẫu "Sản Phẩm AI Hời Hợt Rẻ Tiền" vs "Sản Phẩm Chỉnh Chu Có Hồn"

### 1.1. Bản chất của "AI Slop" trong thiết kế giao diện (Tổng hợp nghiên cứu 2025–2026)

Trong thiết kế sản phẩm số đương đại, **"AI Slop"** không có nghĩa là giao diện bị vỡ layout hay lỗi chính tả. Ngược lại, AI Slop thường **đạt chuẩn kỹ thuật, sạch sẽ, cân đối đều tăm tắp — nhưng rỗng tuếch, na ná nhau và không có lập trường nghệ thuật (no point of view)**. Nguyên nhân gốc nằm ở 3 cơ chế:
- **Trung bình hóa thống kê (Statistical Averaging):** LLM/AI tạo ra giao diện có xác suất xuất hiện cao nhất từ tập mẫu đại trà trên internet (bento box, 3 dòng bullet, thẻ đen viền mảnh, thanh search pill căn giữa, list text xếp dọc). Nó tối ưu cho "không sai", không bao giờ dám tạo **cá tính thị giác** hay **nhịp điệu bất đối xứng có chủ đích**.
- **Ảo giác "đổi da CSS là đổi sản phẩm" (Cosmetic Skinning):** Thay mã màu từ vàng tươi sang vàng trầm, đổi font từ Playfair sang Newsreader, bỏ nút xanh lá... nhưng giữ nguyên khung xương wireframe CRUD buồn tẻ. Mắt người nhận diện **bố cục và chất liệu (gestalt & visual weight)** trong 50 ms — trước khi kịp đọc bất kỳ chữ nào — nên cảm giác lập tức là *"chả thấy thay đổi gì"*.
- **Vô cảm với bối cảnh tâm lý người dùng:** Sản phẩm chỉnh chu (như *Atlas Obscura*, *The Pudding*, *MUBI*, *Airbnb Map Split-View*, *Apple Maps*, *Linear*) luôn trả lời: *"Người dùng đang mang tâm trạng gì ở giây thứ 2, họ cần thấy hình ảnh nào để nổi da gà/tò mò, và mắt họ nên rơi vào đâu trước?"* Sản phẩm AI hời hợt chỉ trả lời: *"Đặt các component chức năng vào đâu cho gọn và đúng spec?"*

### 1.2. Khám Nghiệm Tử Thi Bản `/demo` Cũ — 12 Dấu Hiệu "AI Hời Hợt" (Có Bằng Chứng Trực Tiếp)

Soi trực tiếp bộ ảnh nghiệm thu Vòng 2 (`r2-01` → `r2-08`, `qa-06`, `qa-08`, `qa-09`) và mã nguồn `apps/web/src/components/demo/*`:

| # | Dấu hiệu AI hời hợt | Bằng chứng trực tiếp trên bản `/demo` cũ | Tác hại tâm lý (Vì sao vừa nhìn đã mất hứng) |
| :-: | :--- | :--- | :--- |
| **01** | **Nhốt Desktop trong vỏ iPhone giữa khoảng đen vô nghĩa** | `r2-01-desktop-night.png`, `r2-06-day-map.png`, `StudioShowcaseFrame.tsx`: trên màn hình `1440×900`, khung iPhone chỉ rộng `~402px`, hơn **68% diện tích** là nền đen trơn + cột trái 3 gạch đầu dòng khô khốc như slide báo cáo. | Tạo cảm giác đang xem *một bản mockup quảng cáo template* chứ không phải đang bước vào sản phẩm thật. Người dùng desktop bị ép nhìn qua lỗ khóa chật hẹp. |
| **02** | **"Toàn màn hình" nhưng là mobile kéo giãn trên biển trống 95%** | `r2-08-desktop-fullscreen.png`: mở Fullscreen `1440×900` chỉ phóng to khoảng trống màu xanh-đen vô định; thanh search 460 px lơ lửng trên trời, thanh Peek 560 px tụt dưới đáy, hai bên trái/phải ~440 px mỗi bên trống trơn. | Lộ rõ tư duy "responsive đối phó" thay vì thiết kế trải nghiệm Desktop thực thụ. Càng mở to càng lộ sự nghèo nàn của sân khấu. |
| **03** | **Bản đồ zoom thành phố rỗng tuếch — trông như lỗi tải tile** | `r2-01`, `r2-06`, `r2-08`, `VietnamMapCanvas.tsx:432-559`: tại `z = 11.2` Hà Nội, `vietnam-relief` (độ phân giải `z = 7`) mờ xuống `0.22`, bên dưới chỉ là 1 đa giác tỉnh đơn sắc `#10151A` + **1 đường thẳng gấp khúc 3 đỉnh** (Sông Hồng trong `vietnam-geography.geojson`) + 4 chấm phát sáng + 2 vòng tròn nét đứt. Không Hồ Gươm, không Hồ Tây, không phố phường, không cầu, không cả chữ *"Hà Nội"*. | **Đòn chí mạng số 1.** Não người lập tức gắn nhãn *"Bản đồ lỗi / chưa load xong / radar đồ chơi"* thay vì cảm nhận *"Tôi đang đứng giữa phố cổ Hà Nội đêm nay"*. |
| **04** | **Sa mạc thị giác — 0% tranh minh họa & vật liệu thật** | Kiểm tra `tools/seed-import/data/*.json`: `406/406` truyện có `hasCover = 0`. Toàn bộ 5 tab (`r2-01` → `qa-09`) **không có một bức tranh minh họa, một bức ảnh, hay một chất liệu giấy/sáp thật nào**. | Trong ngành kể chuyện văn hóa–linh dị, hình ảnh & chất liệu là 70% bầu không khí. Chỉ có chữ trắng trên hộp đen tạo cảm giác công nghiệp, lạnh lẽo và "sinh bằng prompt". |
| **05** | **Chết lâm sàng ở 5 giây đầu (Zero Curiosity Hook)** | `r2-01` & `r2-08`: màn hình đầu tiên KHÔNG hiển thị **bất kỳ tên truyện, đoạn mở đầu, hay bức tranh nào**. Thứ duy nhất có chữ ở đáy là *"QUANH BẠN · Hồ Gươm, Hà Nội — 11 câu chuyện trong tầm mắt"*. | Vi phạm nguyên lý *Information Gap*: đưa ra con số kiểm kê (`11 câu chuyện`) thay vì đưa ra một bí ẩn khiến mắt dừng lại (*"Chuyến tàu đêm 11 giờ rung dầm thép cổ Cầu Long Biên..."*). Không có mồi câu → không có động lực bấm. |
| **06** | **Sơn lại vỏ CSS nhưng giữ nguyên khung xương wireframe nhàm chán** | `qa-06-tab-feed.png` (Dòng Chảy là danh sách text 1 cột đều tăm tắp, không ảnh, không bài Hero), `qa-08-tab-passport.png` (Hộ Chiếu là 34 ô vuông viền đứt khô như bảng checkbox), `qa-09-tab-profile.png` (3 số KPI `1 / 0/34 / 0 đêm` kiểu dashboard SaaS). | Đây là lý do trực tiếp Founder nói *"cảm thấy giao diện có thay đổi gì đâu"*: màu trầm hơn nhưng **cấu trúc thị giác và trải nghiệm vẫn là bộ khung app mẫu cũ**. |
| **07** | **Nhầm lẫn "Tối giản" với "Trống rỗng vô hồn"** | `docs/ui-overhaul/02-design-system-blueprint.md` áp kỷ luật "85–90% màn hình tối và yên", nhưng khi xóa bỏ chi tiết thừa mà **không có nghệ thuật đích thực đứng vào khoảng thở đó**, màn hình trở nên lạnh lẽo, tẻ nhạt và thiếu sức sống. | Tối giản của Apple / MUBI là *sân khấu tối để tác phẩm rực rỡ*. Tối giản kiểu AI là *sân khấu tối nhưng trên sân khấu không có diễn viên*. |
| **08** | **Ấn sáp 20% phẳng như nhãn dán CSS + skeleton giả chữ** | `r2-04a-reader-seal.png`: khoảnh khắc cao trào nhất sản phẩm (bóc niêm phong mở 80%) dùng một vòng tròn CSS gradient 2D phẳng mang chữ *"Kể"* đặt trên 5 vạch xám skeleton giống trạng thái đang loading. | Vạch skeleton tạo cảm giác **lỗi tải trang** hơn là "bí mật bị phong ấn"; hình tròn CSS không tạo được trọng lượng vật lý của sáp nóng son ta để thôi thúc người dùng nhấn giữ. |
| **09** | **Hộp Trợ lý AI kiểu prompt-wrapper chiếm trọn đầu trang Kể Chuyện** | `r2-05-tab-compose.png`: nửa trên màn hình Kể Chuyện là 1 hộp viền chứa 3 nút xếp chồng (`Mở rộng từ ý thô`, `Chuốt nhịp Podcast`, `Gợi ý tiêu đề & rà luật`) — khuôn mẫu AI-wrapper đại trà — đẩy khung viết của tác giả xuống nửa dưới chật hẹp; nút `"Chuốt nhịp Podcast"` còn mâu thuẫn vì Radio đã tạm ẩn. | Biến trải nghiệm *viết thư kể chuyện đầy cảm hứng* thành cảm giác đang dùng *một form sinh text AI rẻ tiền*. |
| **10** | **Lộ ngôn ngữ kỹ thuật & trạng thái giả lập ("Demo-speak")** | `qa-09` hiển thị *"Người Khám Phá Demo · @app_reviewer"*; `r2-04a` ghi *"Mô phỏng bạn đang đứng gần địa điểm này"*; `r2-05` có nút `"Điền mẫu"` nổi ở góc trên phải; `r2-08` có nút `"Khung iPhone"`. | Phá vỡ hoàn toàn trạng thái nhập tâm (*suspension of disbelief*). Người dùng không được sống trong "Nghe Kể" mà liên tục bị nhắc "bạn đang test một bản demo lập trình". |
| **11** | **Tương tác Bản Đồ ↔ Truyện lỏng lẻo & cắt cụt thông tin** | `r2-03-sheet-selected.png`: bấm 1 chấm đèn chỉ hiện một hộp đen cắt cụt tiêu đề (`"Pho Tượng Đồng Đen Năm ..."`) trôi giữa khoảng xám không có Hồ Tây/Đền Quán Thánh; thẻ dưới sheet chỉ hiện 2 dòng chữ xám, không tranh, không cảm xúc địa điểm. | Đứt gãy liên kết không gian–câu chuyện. Người dùng không thấy *vì sao câu chuyện này thuộc về đúng mảnh đất đó*. |
| **12** | **Trạng thái rỗng lạnh lẽo ở Hộ Chiếu (`0/34` ô trống trơn)** | `qa-08-tab-passport.png`: mở Hộ Chiếu thấy chữ to `0 / 34 tỉnh, thành` và 34 ô viền đứt đen xì đồng loạt như nhau (kể cả khi người dùng đang đứng ngay tại Hà Nội). | Gây hiệu ứng *cold-start demotivation* (nản lòng ngay vạch xuất phát) và đánh mất bản sắc 3 miền văn hóa Việt Nam. |

---

### 1.3. Bảng Chuẩn Đối Chiếu 10 Chiều: Sản Phẩm AI Hời Hợt vs Sản Phẩm Chỉnh Chu Có Hồn

Đây là **thước đo bắt buộc** mà `@architect` và đội thi công Đợt 2 phải vượt qua trước khi gửi bất kỳ ảnh nào cho Founder:

| Tiêu chí | ❌ Sản phẩm AI hời hợt rẻ tiền (AI Slop) | ✅ Sản phẩm chỉnh chu có hồn (Crafted Product — Chuẩn Nghe Kể v2) |
| :--- | :--- | :--- |
| **1. Ấn tượng 3 giây đầu (Visceral Hook)** | Trống rỗng hoặc chỉ hiện shell + con số thống kê (`11 câu chuyện`). Người xem phải tự đi tìm nội dung. | Ngay khung nhìn đầu tiên đã mở ra **một thế giới hoàn chỉnh**: bản đồ phố đêm có sông hồ thật + **1 tác phẩm tranh sơn mài + 2 dòng mở đầu khơi tò mò** muốn bấm ngay lập tức. |
| **2. Không gian & Bản đồ** | Mảng nền trơn, đường nét sơ sài, zoom cận cảnh bị rỗng; không nhận ra đang ở đâu nếu không đọc chú thích nhỏ. | Nhìn lướt 0,5 giây nhận ra ngay **dáng Hồ Gươm, Hồ Tây, Sông Hồng, Sông Hương, Hồ Xuân Hương, Sông Sài Gòn**, phố cổ, công viên, cầu cổ theo bảng màu Đêm Sơn Mài / Giấy Dó Cổ (tỷ lệ 60-30-10). |
| **3. Tài sản nghệ thuật & Chất liệu** | 100% hình học CSS, icon nét mặc định, gradient tự chế; không có hình ảnh độc bản hay vân vật liệu. | **10 tác phẩm mỹ thuật thống nhất 1 linh hồn** (sơn mài đương đại + khắc gỗ Á Đông + ánh đèn dầu + ấn sáp 3D + vân giấy dó thật) làm linh hồn cho thẻ truyện, trang đọc, tuyển tập và hộ chiếu. |
| **4. Tư duy thiết bị (Device Craft)** | Nhốt trang desktop vào vỏ điện thoại giả, hoặc kéo dãn 1 cột mobile ra giữa màn hình rộng 1440px. | **Desktop-First Cinematic Atlas** tận dụng toàn bộ `1440×900` (bản đồ tràn viền, cột dẫn chuyện nổi, trang đọc Split-Stage 2 cột, Hộ chiếu mở 2 trang) + **Adaptive Mobile** bản địa hoàn chỉnh ở `< 768px`. |
| **5. Nhịp điệu biên tập (Editorial Rhythm)** | Mọi mục/thẻ kích thước bằng nhau xếp hàng dọc đều tăm tắp (list CRUD). | Có **nhịp điệu tạp chí**: 1 bài Hero lớn dẫn mắt → lưới thẻ bất đối xứng có ảnh vùng miền → khoảng thở chủ đích. |
| **6. Khoảnh khắc chữ ký (Signature Moment)** | Paywall cắt ngang bằng hộp thông báo khô khan + skeleton loading giả. | **Nghi thức phá niêm phong**: 20% đầu tan vào sương → **Ấn Sáp Son Ta 3D thật** có vòng đồng nạp lực khi nhấn giữ → ấn nứt & vén màn sương mở ra 80% mượt mà. |
| **7. Cảm giác chạm & Motion (Emil Kowalski)** | Hiệu ứng lặp vô nghĩa hoặc thiếu phản hồi vật lý; mọi thứ bật tắt cứng ngắc. | Phản hồi nhấn `scale(0.97)` 120ms, popover mở từ điểm chạm (`transform-origin`), thẻ nổi 2px + zoom ảnh `1.03` trong khung, `ease-out` tùy chỉnh, 60fps trên `transform/opacity`, tuyệt đối không `scale(0)` hay `transition: all`. |
| **8. Ngôn ngữ & Trải nghiệm nhập vai** | Lộ chữ kỹ thuật (`Demo`, `@app_reviewer`, `Mô phỏng`, `Điền mẫu`, `Podcast` khi tắt audio). | 100% văn phong **Lữ Khách & Dư Địa Chí** ấm áp, sâu lắng, bí ẩn vừa đủ; ẩn sạch thuật ngữ lập trình vào menu phụ tinh tế (nếu cần cho kiểm thử). |
| **9. Trạng thái biên & Trạng thái rỗng** | Ô trống trơn vô cảm (`0/34`, *"Không có dữ liệu"*), tiêu đề cắt cụt `"..."` giữa chừng. | Mọi trạng thái rỗng đều truyền cảm hứng (*"Vùng đất này đang giữ kín bí mật — trở thành Người Khai Mở +30 Đốm Lửa"*); Hộ Chiếu có tiến độ 3 miền & mời đóng dấu đầu tiên ngay. |
| **10. Độ khó sao chép (Brand Defensibility)** | Đổi logo là biến thành app khác trong 5 phút. | Sự kết hợp **Bản đồ phố sơn mài Việt Nam + 34 tỉnh & Hoàng Sa/Trường Sa + Tranh sơn mài/khắc gỗ + Nghi thức ấn sáp mở 80% + Hộ chiếu giấy dó** tạo dấu ấn độc bản chỉ thuộc về Nghe Kể. |

---

## Phần 2. Nghiên Cứu Sâu Hành Vi Người Dùng (Behavioral UX) Cho Nghe Kể

### 2.1. 5 Cơ Chế Tâm Lý Cốt Lõi Chi Phối Người Dùng Kể Chuyện Địa Điểm

| Cơ chế tâm lý học | Bản chất khoa học | Ứng dụng cụ thể vào kiến trúc UX Nghe Kể v2 |
| :--- | :--- | :--- |
| **1. Hiệu ứng Thẩm Mỹ – Khả Dụng & Ấn Tượng 50 ms** *(Aesthetic–Usability Effect, Kurosu & Kashimura; Don Norman)* | Con người hình thành phán quyết cảm xúc về một sản phẩm trong **50–500 ms** trước khi đọc nội dung. Giao diện đẹp, có chất liệu thật khiến người dùng tự động tin tưởng sản phẩm và kiên nhẫn khám phá lâu hơn. | Trong khung nhìn đầu tiên (`0–3s`), **100% màn hình phải sống động**: bản đồ đêm có Hồ Gươm/Sông Hồng/phố phường rõ nét + 1 bức tranh sơn mài (`hanoi-o-quan-chuong.webp`) nổi ấm trên cột dẫn chuyện. Không bao giờ để "mảng trống chờ click". |
| **2. Khoảng Trống Tò Mò + Hiệu Ứng Tự Liên Hệ Không Gian** *(Loewenstein's Information Gap Theory + Spatial Self-Reference)* | Trí tò mò bùng phát mạnh nhất khi người đọc nhận ra **có một bí mật bị giấu ngay tại nơi mình quen thuộc** (*"Mình đi qua Cầu Long Biên / Ô Quan Chưởng trăm lần, hóa ra lúc 11 giờ đêm có chuyện này sao?"*). | Mọi thẻ truyện ngay từ giây đầu phải ghép 3 thông tin thành 1 cú móc: **[Tranh gợi cảnh] + [Địa danh thật + Khoảng cách từ chỗ đứng] + [2 dòng mở đầu dẫn thẳng vào tình tiết]**. Bỏ kiểu liệt kê số lượng khô khan. |
| **3. Hiệu Ứng Zeigarnik & Hé Lộ Từng Lớp** *(Zeigarnik Effect + Progressive Disclosure)* | Não người ghi nhớ dai dẳng và có thôi thúc mạnh phải **khép kín vòng lặp bị cắt ngang** ngay lúc cao trào. Nhưng nếu cổng khóa mang cảm giác "đòi tiền thô bạo", người dùng sẽ phản kháng (*psychological reactance*). | Cắt **20% mở đầu** (80–300 từ, cắt cuối câu theo `docs/04` mục 2.1) trên trang đọc **Split-Stage 2 cột** tạo nhập tâm sâu → đặt **Ấn Sáp Son Ta 3D thật** ngay chỗ sương mờ cắt ngang → biến nút mở khóa thành **một nghi thức bóc thư** (0đ khi ở gần / 20 Đốm Lửa khi ở xa, nhấn giữ 650 ms thấy vòng đồng sáng lên và sáp nứt vén sương). |
| **4. Hiệu Ứng Tiến Độ Đã Khởi Động & Độ Dốc Mục Tiêu** *(Endowed Progress Effect, Nunes & Drèze; Goal-Gradient Hypothesis)* | Con người ít khi bắt đầu sưu tầm nếu thanh tiến độ ghi `0/34` lạnh lẽo, nhưng khi đã có **1/34** hoặc thấy 1 nhóm nhỏ gần hoàn thành (VD: *1/8 Nam Bộ*), động lực hoàn thiện tăng vọt. | Sổ Hộ Chiếu mở 2 trang chia **34 tỉnh thành 3 miền (15 Bắc · 11 Trung · 8 Nam)** thay vì 1 ma trận 34 ô vô định; ngay trên thẻ truyện ở khu vực hiện tại có lời mời rõ *"Mở 0đ tại chỗ để đóng triện đầu tiên cho Hà Nội"*; ngay sau khi đóng dấu, con dấu son nảy xuống giấy dó tạo khoảnh khắc tự hào thị giác. |
| **5. Giảm Ma Sát Khám Phá Không Gian & Xin Quyền Vị Trí Mềm** *(Zero-Friction Exploration & Soft Permission Priming, `docs/07` mục 3.1)* | Bật hộp thoại GPS của trình duyệt/OS ngay giây thứ 1 làm >50% người dùng bấm Từ chối. Ngược lại, cho họ **thấy giá trị bản đồ trước** rồi mới mời quét thực địa tăng tỷ lệ đồng ý >85%. | Mở mặc định ngay tại **Hồ Gươm, Hà Nội** (`z = 12.6` — nhìn rõ cả Hồ Gươm, Phố Cổ, Hồ Tây, Sông Hồng, Cầu Long Biên và các đốm đèn truyện!) kèm thanh chuyển 1 chạm **Hà Nội · Huế · Đà Nẵng–Hội An · Đà Lạt · TP.HCM · Toàn cảnh 34 tỉnh**. Khi bấm **"Quét quanh đây (0đ)"**, mới hiện thẻ giải thích thân thiện (nhấn mạnh *không lưu lịch sử di chuyển*) rồi gọi Geolocation 1 lần. |

---

### 2.2. Hành Trình Tâm Lý Theo 4 Mốc Thời Gian (Behavioral Journey Map)

| Mốc thời gian | Trạng thái tâm lý người dùng | Rủi ro bỏ trang ở bản cũ | Thiết kế UX chủ đích cho Nghe Kể v2 | Tiêu chí kiểm chứng thành công |
| :--- | :--- | :--- | :--- | :--- |
| **0 – 3 giây**<br>*(Visceral Hook — Ấn tượng đầu tiên)* | *"Đây là cái gì? Có đáng để mình dừng lại không?"* — Não quét hình ảnh, ánh sáng, chiều sâu trong 50–500 ms. | Thấy vỏ iPhone chật giữa nền đen + bản đồ xám có 1 vạch gấp khúc + không 1 hình ảnh/tiêu đề truyện → **mất hứng tức thì**. | **Full-Bleed Cinematic Atlas (`1440×900`):** 100% khung hình là bản đồ phố phường Hà Nội đêm sơn mài (rõ Hồ Gươm, Sông Hồng, bàn cờ Phố Cổ, đèn truyện vàng quỳ/son ta lung linh) + **Cột Dẫn Chuyện bên trái** hiển thị ngay **Thẻ Tiêu Điểm có tranh sơn mài 16:9** (`hanoi-o-quan-chuong.webp`) + tiêu đề lớn + **2 dòng hook mở đầu** + nút *"Đọc thử 20% →"*. | Trong 3 giây đầu, **không cần 1 cú click nào**, người xem nhận diện được ngay 3 thứ: (1) Bản đồ phố Việt Nam thật, (2) Chất nghệ thuật sơn mài ma mị, (3) 1 câu chuyện cụ thể muốn bấm đọc ngay. |
| **3 – 15 giây**<br>*(Spatial Exploration — Chọn truyện quanh mình)* | *"Quanh chỗ này / quê mình còn chuyện gì nữa?"* — Người dùng bắt đầu rê chuột lên đèn bản đồ, thử đổi thành phố, hoặc ngắm toàn cảnh đất nước. | Hover đèn không có bối cảnh phố; bấm đèn hiện tooltip cắt chữ vô hồn; đổi thành phố bị giấu sâu trong dropdown nhỏ `"Hồ Gươm, Hà Nội v"`. | **Đồng bộ 2 chiều Bản Đồ ↔ Cột Dẫn Chuyện:**<br>• Dải chuyển nhanh đô thị ngay tầm mắt (`Hà Nội · Huế · Đà Lạt · TP.HCM · Hội An · Toàn cảnh VN`) — 1 chạm bay camera (`flyTo` `pitch 28°`) tới đúng sông hồ & phố phường thành phố đó, tranh tiêu điểm tự đổi theo vùng!<br>• Rê chuột/chạm vào đèn trên bản đồ → nổi **Rich Map Preview Card** (ảnh vuông 56px + tiêu đề trọn vẹn + 1 dòng móc + khoảng cách), đồng thời thẻ tương ứng trong cột sáng viền vàng quỳ.<br>• Nút **Toàn cảnh** 1 chạm thu về hình chữ S 34 tỉnh + **Hoàng Sa & Trường Sa (Việt Nam)** uy nghi. | Người dùng dễ dàng thử bay ít nhất 2 thành phố hoặc bấm vào 1 đèn trên bản đồ trong <10 giây; tỷ lệ lỗi bấm nhầm/hụt mục tiêu = 0. |
| **15 – 60 giây**<br>*(Deep Immersion & Seal Ritual — Đọc 20% → Mở 80%)* | *"Ôi đoạn này hay quá, chuyện gì xảy ra tiếp theo?"* — Đạt đỉnh căng thẳng tò mò (*Zeigarnik peak*) ngay chỗ 20% dừng lại. | Trang đọc bị ép trong khung 390px đơn điệu toàn chữ; ấn sáp 2D như sticker trên vạch skeleton; không đủ cảm xúc để muốn phá niêm phong. | **Split Editorial Stage (Desktop `42% Tranh` \| `58% Chữ`):**<br>• Tranh sơn mài khổ lớn cố định bên trái + tiểu bản đồ vùng mờ & địa danh → tạo không khí điện ảnh như đọc chuyên khảo cao cấp.<br>• Chữ `Newsreader` + `Literata` + Drop-Cap son ta trên nền Đêm hoặc **vân Giấy Dó thật** (`texture-giay-do.webp`).<br>• Tại điểm cắt 20%, 3 dòng cuối tan vào sương mờ → **Ấn Sáp Son Ta 3D thật** (`artifact-wax-seal.webp`) mời **nhấn giữ 650 ms** (hoặc bấm phím) để mở 0đ (nếu đang ở gần) hoặc dùng 20 Đốm Lửa (hiển thị rõ ví, VD `180 Đốm Lửa`).<br>• **Bảo mật tuyệt đối:** 80% chỉ được fetch từ API sau lệnh mở khóa hợp lệ, tuyệt đối không tồn tại trong DOM trước đó → hiệu ứng nứt sáp + vén màn sương mượt mà. | Đọc trọn 20% trong trạng thái tập trung không bị nhiễu chrome; hành vi phá niêm phong mang cảm giác "bóc phong thư cổ" đầy thoả mãn; cuối bài có **3 biểu cảm + Bình luận 2 tầng chống lộ kết + Đề xuất truyện kế tiếp gần đây**. |
| **> 60 giây & Quay lại**<br>*(Collection & Creation Loop — Giữ chân)* | *"Mình muốn sưu tầm đủ dấu triện các tỉnh đã đi qua, đọc thêm tuyển tập, và kể lại chuyện nơi mình sống."* | Hộ Chiếu `0/34` ô đứt nét lạnh lẽo; Tuyển tập là danh sách chữ tẻ nhạt; Kể Chuyện bị hộp AI chiếm chỗ. | • **Sổ Hộ Chiếu Dư Địa Chí 2 trang** (vân giấy dó + tranh thủy mặc sơn mài `passport-lacquer-emblem.webp`), chia **3 miền (15 Bắc · 11 Trung · 8 Nam)**; chạm tỉnh chưa mở → bay ngay tới tỉnh đó trên bản đồ; tỉnh đã mở thực địa đóng **triện son ta nghiêng hữu cơ**.<br>• **Trạm Đốm Lửa** (điểm danh +5, chuỗi 7 ngày +25, đọc trọn vẹn +5, quét thực địa +10) nằm gọn cạnh Túi Ký Ức Offline.<br>• **Tuyển Tập (Dòng Chảy)** dạng tạp chí có 1 bài Hero lớn + lưới thẻ minh họa.<br>• **Kể Chuyện** 2 cột tĩnh lặng (giấy viết là nhân vật chính, Trợ lý biên tập nép gọn bên phải). | Khép kín vòng lặp: **Đọc xong → Đóng dấu / Nhận +5 Đốm Lửa → Bấm "Chuyện kế tiếp gần đây" hoặc mở Sổ Hộ Chiếu bay sang tỉnh tiếp theo**. |

---

### 2.3. Kiến Trúc Không Gian Đa Thiết Bị: Desktop-First Cinematic Atlas + Adaptive Mobile

#### A. Desktop (`≥ 1024px`, chuẩn chuẩn thiết kế `1440×900` & `1280×760`) — MẶC ĐỊNH

**Đập bỏ hoàn toàn `StudioShowcaseFrame` kiểu vỏ iPhone làm mặc định.** Toàn bộ trình duyệt `100vw × 100vh` là không gian ứng dụng thực thụ:

1. **Thanh Điều Hướng Nổi Siêu Mảnh (`Top Floating Bar`, cao `56px`, kính sơn mài trong suốt, nằm sát mép trên bản đồ hoặc dính trên trang con):**
   - **Trái:** Wordmark `Nghe Kể` (`Newsreader` italic) + dấu chấm đèn dầu nhỏ.
   - **Giữa (5 mục chính đồng bộ `docs/07`):** `Bản Đồ` · `Tuyển Tập` *(Dòng Chảy)* · `Kể Chuyện` · `Túi & Hộ Chiếu` *(gộp Túi Ký Ức + Trạm Đốm Lửa + Hộ Chiếu 34 tỉnh)* · `Hồ Sơ`. Trạng thái active = chữ Vỏ Trứng sáng + chấm lửa `4px` trượt ngang (`--lt-ease-out`), **không tô khối nút**.
   - **Phải (gọn tối đa 4 biểu tượng/pill mảnh):**
     - Nút tìm nhanh 34 tỉnh/địa danh (`⌘K` mở Command Palette tức thì — **không animate theo quy tắc Emil Kowalski cho hành động bàn phím tần suất cao**).
     - Chỉ số Đốm Lửa gọn (`🔥 180` — bấm mở nhanh Trạm Đốm Lửa; chỉ hiện 1 chỗ duy nhất).
     - Công tắc 1 chạm **Đêm Sơn Mài ↔ Giấy Dó Cổ**.
     - Nút phụ siêu nhẹ **`Di động`** (tùy chọn chuyển sang khung xem trước `390×844` khi Founder muốn kiểm tra giao diện điện thoại trên máy tính — **ẩn hoàn toàn khi viewport thực tế đã `< 1024px`**).
   - **Tạm ẩn hoàn toàn Radio (`LT_AUDIO_ENABLED = false`)**: không có thanh phát nhạc, không có icon tai nghe hay chữ "Podcast" trên thanh điều hướng hay bất kỳ màn hình nào.

2. **Màn Hình 1 — Bản Đồ (`Full-Bleed Cinematic Atlas`):**
   - **Bản đồ chiếm 100% viewport (`100vw × 100vh`)**, camera padding tính tự động trừ bề rộng Cột Dẫn Chuyện bên trái (`left: 420px`) để tâm thành phố và các đèn truyện luôn nằm đẹp ở **60–65% vùng nhìn bên phải**.
   - **Cột Dẫn Chuyện Minh Họa (`Floating Story Rail`, trái, rộng `392px`, cách mép `16px`, bo góc `18px`, kính sơn mài dày, có nút thu gọn `⟨` thành 1 viên nén nhỏ để ngắm 100% bản đồ):**
     - *Tầng 1 — Điểm Neo Đô Thị & Lọc Nhanh:* Dòng tiêu đề nhỏ `ĐANG KHÁM PHÁ · Hồ Gươm, Hà Nội` + hàng chip cuộn mượt chuyển nhanh 6 vùng (`Hà Nội` · `Huế` · `Hội An` · `Đà Lạt` · `TP.HCM` · `Toàn cảnh VN`) + bộ lọc 4 trạng thái (`Tất cả` · `Bí ẩn` · `Lịch sử` · `Đời sống`).
     - *Tầng 2 — Thẻ Truyện Tiêu Điểm (Featured Hook Card — xuất hiện NGAY giây 0):* Ảnh sơn mài `16:9` (cao `172px`, hover zoom `1.03` mượt trong khung), gradient tối êm ở chân ảnh mang nhãn thể loại + khoảng cách (`Cách 420 m · Mở 0đ`), tiêu đề `Newsreader` 21px tối đa 2 dòng, **trích đoạn 2 dòng móc tò mò**, nút chữ vàng quỳ *"Mở 20% đọc thử →"*.
     - *Tầng 3 — Danh Sách Truyện Trong Tầm Mắt (cuộn độc lập trong cột):* Mỗi hàng là thẻ ngang thanh lịch gồm **ảnh minh họa vùng miền vuông `60×60px`**, tiêu đề rõ ràng không cắt cụt 1 chữ, địa danh (phường/xã, tỉnh theo chuẩn 34 tỉnh), thời gian đọc, chấm trạng thái (`20%` / `Đã mở` / `Thực địa`). Hover thẻ → đèn tương ứng trên bản đồ bừng sáng & hiện vòng định vị!
     - *Tầng 4 — Chân Cột (Sticky Footer):* Nút **"Quét quanh đây · Mở khóa thực địa 0đ"** sắc **Chàm Sương** thanh lịch (viền nét mảnh + biểu tượng sóng radar, không tô khối xanh lá!).
   - **Cụm Điều Khiển Bản Đồ (góc dưới phải):** Gọn 4 nút kính mỏng `40×40px` (`+` · `−` · `Vị trí của tôi ◎` · `Toàn cảnh 34 tỉnh & HS/TS`), tuyệt đối không dùng hoa la bàn clip-art hay pill debug kỹ thuật.

3. **Màn Hình 2 — Trang Đọc Truyện (`Split Editorial Stage` dạng Overlay tràn `92vw × 88vh`, max `1240px` căn giữa trên nền scrim mờ):**
   - **Cột Trái (`42%`, cố định):** Tranh minh họa sơn mài khổ lớn khớp truyện/vùng miền (`apps/web/public/art/*.webp`), hiệu ứng chiếu sáng đèn dầu nhẹ, mép phải hòa mượt vào nền trang chữ. Chân cột trái hiển thị: tên vùng đất (phường/xã, tỉnh/thành), **bán kính vùng mờ** (VD: `Vùng mờ bán kính 300 m` — không bao giờ lộ tọa độ gốc), nhãn nguồn gốc (*Tư liệu lịch sử / Giai thoại truyền miệng / Sáng tác*), tên tác giả, và thời gian đọc ước tính (`200 từ/phút`).
   - **Cột Phải (`58%`, cuộn dọc độc lập, thanh tiến độ đọc 2px màu vàng quỳ sát mép trên):**
     - Thanh công cụ đọc gọn gàng: đổi 3 chất liệu giấy (`Đêm Sơn Mài` · `Giấy Dó` dùng vân `texture-giay-do.webp` · `Sáng`) · cỡ chữ `A− / A+` · Lưu truyện · Menu `⋯` (Báo cáo / Chặn) · Đóng `×`.
     - Tiêu đề `Newsreader` 32px, chữ cái đầu **Drop-Cap son ta**, thân bài `Literata` 18–19px (`max-width: 62ch`, `line-height: 1.8`).
     - **Nếu chưa mở khóa (`LOCKED`):** 20% văn bản → 3 dòng cuối phủ mờ gradient êm (KHÔNG dùng vạch skeleton giả chữ!) → **Bức Thiệp Niêm Phong** nằm trang trọng với hình **Ấn Sáp Son Ta 3D thật** (`artifact-wax-seal.webp`, kích thước `84×84px` không nền thô, lồng vòng đồng tiến độ mảnh khi nhấn giữ `650 ms` hoặc 1 chạm Enter/Space). Ngay bên dưới là 2 phương án Phase 1A rõ ràng:
       1. `📍 Mở miễn phí 0đ khi đến tận nơi` *(kèm khoảng cách thực tế hoặc nút dùng vị trí gần nhất; đóng dấu Hộ Chiếu)*
       2. `🔥 Mở từ xa · 20 Đốm Lửa` *(hiển thị rõ số dư ví và nút sang Trạm Đốm Lửa nếu thiếu)*
     - **Nếu đã mở khóa (`UNLOCKED`):** Văn bản 80% hiện ra bằng hiệu ứng **tan sương `clip-path` + `blur` nhẹ** nối tiếp mạch truyện → cuối bài hiển thị **Nguồn tham khảo** (với truyện Tư liệu) → dải **3 Biểu cảm** (`Cuốn hút` · `Hoài niệm` · `Nổi da gà`) → **Chia sẻ thẻ truyện** → **Bình luận 2 tầng chống lộ kết** (*Cảm nhận chung* | *Bàn luận sau khi đọc*) → thẻ **"Câu chuyện kế tiếp gần đây"** (có ảnh minh họa nhỏ) dẫn thẳng sang truyện gần nhất chưa mở!

4. **Màn Hình 3 — Tuyển Tập / Dòng Chảy (`Editorial Magazine`, căn giữa `max-width: 1180px`):**
   - Header tạp chí + 3 luồng chuẩn PRD (`Quanh bạn` · `Thịnh hành` · `Đang theo dõi`) + lọc nhanh theo thể loại & 34 tỉnh/thành.
   - **1 Bài Hero Biên Tập** (2 cột: tranh sơn mài lớn `16:9` bên trái, tiêu đề `32px` + địa danh + 4 dòng trích dẫn + nút đọc bên phải).
   - **Lưới Biên Tập 3 cột** phía dưới: mỗi thẻ có ảnh minh họa vùng miền tỷ lệ `4:3`, địa danh, tiêu đề, 3 dòng mở đầu, dấu trạng thái (`20%` / `Đã mở` / dấu triện thực địa) và bộ đếm biểu cảm.

5. **Màn Hình 4 — Sổ Hộ Chiếu 34 Tỉnh & Túi Ký Ức (`Two-Page Atlas Spread`, căn giữa `max-width: 1160px`):**
   - Sub-tab thanh lịch trên cùng: `Hộ Chiếu 34 Tỉnh` · `Túi Ký Ức (Đã mở)` · `Trạm Đốm Lửa`.
   - Ngăn **Hộ Chiếu 34 Tỉnh** mở dạng **Sổ 2 trang có nếp gáy sách tinh tế** trên chất liệu `texture-giay-do.webp` (Giấy Dó) / Sơn Mài Đen ánh vàng quỳ (Đêm):
     - *Trang Trái:* Bức tiểu cảnh sơn mài `passport-lacquer-emblem.webp`, con số tiến độ lớn `Newsreader` (`X / 34 tỉnh, thành`), thanh tiến độ theo **3 miền chuẩn địa giới mới**: **Bắc Bộ (15)** · **Trung Bộ & Tây Nguyên (11)** · **Nam Bộ (8)** (tổng = 34), dòng cam kết quyền riêng tư (*"Chỉ hiển thị riêng với bạn — Nghe Kể không lưu lịch sử vị trí"*), và nút kêu gọi *"Mở bản đồ khám phá tỉnh tiếp theo"*.
     - *Trang Phải:* Lưới **34 ấn triện chạm khắc** chia nhóm theo 3 miền (bỏ khung viền đứt nét rẻ tiền). Ô chưa đến mang dáng khắc chìm thanh nhã; ô đã mở khóa thực địa đóng **dấu triện son ta nghiêng `-3° ± 2°`** kèm ngày thu thập. Chạm ô bất kỳ → bay thẳng tới tỉnh đó trên Bản Đồ hoặc xem danh sách truyện đã sưu tầm tại tỉnh.
   - Ngăn **Trạm Đốm Lửa**: Chuỗi điểm danh 7 ngày (`+5/ngày`, mốc ngày 7 `+25`) vẽ như 7 ngọn đèn dầu thắp sáng dần + danh sách nhiệm vụ 1 chạm (`Đọc trọn vẹn +5`, `Chia sẻ +5`, `Quét thực địa +10`), tuyệt đối **không có quảng cáo thưởng hay Xu Vàng** (Phase 1A).

6. **Màn Hình 5 — Kể Chuyện (2 cột) & Hồ Sơ:**
   - **Kể Chuyện:** Cột trái (`64%`) là tờ giấy sáng tác tĩnh lặng theo đúng 3 bước PRD (1. Chọn vùng đất & loại địa điểm `PUBLIC_LANDMARK` / `FUZZY_ZONE` → 2. Chọn bản chất câu chuyện *Tư liệu / Giai thoại / Sáng tác* → 3. Tiêu đề + nội dung `250–2.500` từ kèm bộ đếm từ và cảnh báo luật cứng tức thì). Cột phải (`36%`, có thể thu gọn) là **Trợ lý biên tập** (`Mở rộng từ ý thô` · `Chỉnh nhịp kể sâu lắng` · `Gợi ý tiêu đề & rà luật 34 tỉnh`) — **xóa sạch chữ "Podcast" lạc quẻ và bỏ nút "Điền mẫu" chói mắt** (chỉ giữ 1 liên kết mờ *"Thử với gợi ý mẫu"* ở chân cột phụ).
   - **Hồ Sơ:** Trình bày theo kiểu **Thẻ Lữ Khách** 2 cột (trái: danh tính + huy hiệu Người Giữ Lửa + tóm tắt Hộ chiếu + giao diện; phải: **Ví Đốm Lửa `X / 300`** + Sổ cái minh bạch + Truyện của tôi + Truyện đã lưu). Đổi tên hiển thị mặc định giàu cảm xúc (VD: *"Lữ Khách Phố Cổ"*) thay vì `"Người Khám Phá Demo / @app_reviewer"`.

#### B. Adaptive Mobile (`< 768px` thực tế hoặc khi bật nút `Di động` trên Desktop)

- **Bản đồ phố phường 100% toàn màn hình** (`z = 12.6`, nhìn rõ Hồ Gươm / Sông Hồng / đường phố ngay khi mở).
- **Giải cứu 5 giây đầu trên Mobile (Vá chết điểm yếu của thanh Peek 76px cũ):** Thay vì thanh đáy chỉ ghi *"11 câu chuyện trong tầm mắt"*, trạng thái mặc định ở đáy màn hình hiển thị **1 Thẻ Truyện Tiêu Điểm Gọn (`Mini Illustrated Card`, cao ~108 px)** có **ảnh minh họa sơn mài vuông `68×68px` + tiêu đề 1 dòng + 1 dòng hook mở đầu + nút Quét Chàm Sương**, vuốt lên nhẹ để mở danh sách đầy đủ các truyện quanh đây (3 nấc lò xo có vận tốc quán tính).
- **Trang đọc Mobile:** Ảnh minh họa `16:9` tràn mép trên (`full-bleed`) nối mượt vào văn bản 20% + Ấn Sáp 3D ở tầm ngón cái.
- **Thanh 5 Tab Đáy:** Vùng chạm mọi nút `≥ 44×44px`, khoảng cách an toàn `≥ 8px`, không badge số đè lên chữ.

---

## Phần 3. Giải Pháp Bản Đồ Phố Phường Chi Tiết 100% An Toàn Chủ Quyền (`AGENTS.md` #7, #8 & `docs/10a`)

### 3.1. Chẩn Đoán Kỹ Thuật: Vì Sao Bản Đồ Cũ Bị Trống Rỗng Ở Zoom Thành Phố?

Kiểm tra trực tiếp `apps/web/src/components/demo/VietnamMapCanvas.tsx` và `tools/build-selfhosted-map.mjs` cho thấy nguyên nhân 100% nằm ở **thiếu hụt tầng dữ liệu đô thị (`z ≥ 10`)**:
1. `vietnam-34.geojson` (`324 KB`): chỉ lưu đường bao ngoài 34 tỉnh đã đơn giản hóa ở `eps = 0.0018° ≈ 200 m`. Khi zoom vào Hà Nội (`z = 11.2`), toàn bộ màn hình nằm lọt bên trong **một màu nền đồng nhất `#10151A`**.
2. `vietnam-geography.geojson` (`19 KB`): chỉ vẽ tay 10 con sông lớn, mỗi con sông vỏn vẹn ~10 đỉnh tọa độ. Do đó, đoạn Sông Hồng chảy qua Hà Nội chỉ là **2 đoạn thẳng gấp khúc gãy góc** (`r2-01-desktop-night.png`). Hoàn toàn **không có Hồ Gươm, Hồ Tây, Hồ Xuân Hương, Kênh Nhiêu Lộc, mạng lưới đường phố, cầu hay công viên**.
3. `vietnam-relief-{night,day}.webp`: ảnh raster địa hình chụp ở mức `z = 7` (~1,2 km/pixel); khi phóng lên `z = 11` sẽ vỡ nhòe 16 lần nên đã bị hạ `opacity = 0.22`.

### 3.2. So Sánh 4 Phương Án Kiến Trúc Bản Đồ (Kèm Kiểm Chứng Thực Nghiệm)

| Tiêu chí | **PA 1 (CHỐT CHO `/demo` v2):** Tự chủ 2 tầng — Build-time OSM Urban GeoJSON (`apps/web/public/maps/urban/`) | **PA 2 (Chuẩn Production Phase 1A — `docs/10a`):** Vector Tile nhà cung cấp VN (Vietmap / Goong / TrackAsia) | **PA 3 (Không khuyến nghị mặc định):** OpenFreeMap (`tiles.openfreemap.org`) lọc lớp phía client | **PA 4 (Mở rộng >10k MAU — `docs/10a`):** PMTiles Việt Nam tự lọc trên Cloudflare R2 |
| :--- | :--- | :--- | :--- | :--- |
| **Chi tiết phố phường, hồ, sông, công viên, cầu (`z = 11–14`)** | ✅ **Rất sắc nét** ở 6 đô thị trọng điểm (cả bàn cờ Phố Cổ) + trục đường/sông hồ chính ở đủ 28 tỉnh lỵ còn lại. | ✅ Chi tiết toàn quốc 100% tới từng con ngõ nhỏ. | ✅ Chi tiết toàn quốc (dữ liệu OSM OpenMapTiles). | ✅ Chi tiết toàn quốc 100%. |
| **An toàn chủ quyền Hoàng Sa & Trường Sa (`AGENTS.md` #8)** | ✅ **100,00% TUYỆT ĐỐI.** Chỉ trích xuất hình học đất liền nội đô (`highway`, `water`, `park`) tại build-time; **không có bất kỳ dữ liệu biên giới/nhãn biển ngoài nào**; phủ cứng `vietnam-34.geojson` + nhãn Hoàng Sa/Trường Sa. | ✅ **Đạt chuẩn pháp luật VN** sẵn từ nhà cung cấp + phủ cứng lớp `sovereignty-labels`. | ⚠️ **Rủi ro quy trình (`docs/10a`):** dù tắt sạch lớp `boundary`/`place`/`water_name` trong Style JSON, vẫn là lọc phía client từ nguồn quốc tế + phát sinh gửi IP ra nước ngoài (vướng lưu ý CTIA `docs/10`). | ✅ An toàn 100% nếu chạy script xóa relation biên giới biển ngay lúc build `.pmtiles`. |
| **Khả thi NGAY trong repo không cần API key / tài khoản ngoài** | ✅ **100% NGAY LẬP TỨC** (script Node thuần chạy ~40 giây sinh file tĩnh vào repo, không cần Tippecanoe/Docker/API key). | ❌ Bị chặn bởi `TD-04` (chờ Founder đăng ký tài khoản & test điện thoại thật). | ⚠️ Chạy được không cần key nhưng vi phạm `externalRequests = 0` và phụ thuộc uptime máy chủ cộng đồng. | ❌ Cần pipeline Planetiler/Tippecanoe + tài khoản R2 (quá nặng cho MVP `/demo`). |
| **Tốc độ & Hoạt động ngoại tuyến** | ✅ **Tốc độ ánh sáng (< 100 ms)**, `0` external runtime calls, chạy mượt cả khi mất mạng. | ⚠️ Phụ thuộc kết nối CDN nhà cung cấp & quota Free Tier. | ⚠️ Phụ thuộc CDN nước ngoài (có thể chậm/chập chờn từ VN). | ✅ Nhanh qua Cloudflare Edge, nhưng vẫn cần internet. |
| **Dung lượng & Bảo trì** | ✅ **Đã đo thực nghiệm:** Hà Nội `9×9 km` (4.300 đối tượng) sau tối ưu chỉ **`70 KB` gzipped** (`660 KB` raw). Tổng 6 đô thị + 28 tỉnh lỵ lazy-load chỉ ~`400–550 KB` gzipped. | ✅ Không tốn dung lượng repo. | ✅ Không tốn dung lượng repo. | ⚠️ Tệp `.pmtiles` cả nước ~350–600 MB lưu trên R2. |

### 3.3. Kiểm Chứng Thực Nghiệm (Empirical Benchmark — Đã Chạy Thật Trên Máy)

Để bảo đảm giải pháp không nằm trên giấy, chúng tôi đã chạy kiểm chứng trực tiếp bằng Node truy vấn OpenStreetMap Overpass API (`https://maps.mail.ru/osm/tools/overpass/api/interpreter` — ổn định hơn và nhanh gấp ~5× so với `overpass-api.de` lúc cao điểm) cho toàn bộ nội đô Hà Nội (`[20.995, 105.805] → [21.075, 105.885]`, diện tích `~9 km × 9 km` bao trùm Hồ Gươm, 36 Phố Phường, Hồ Tây, Hồ Trúc Bạch, Sông Hồng, Cầu Long Biên, Văn Miếu, Đền Quán Thánh, Ba Đình):

- **Thời gian trích xuất build-time:** `7,2 giây` (HTTP 200).
- **Khối lượng đối tượng hình học thu được:** `4.300` đối tượng thật gồm:
  - `191` mặt nước & dòng chảy (Hồ Tây, Hồ Trúc Bạch, Hồ Ba Mẫu, Hồ Ngọc Khánh, Sông Hồng...)
  - `122` công viên & mảng xanh (Thống Nhất, Bách Thảo, Lăng Bác...)
  - `1.230` đoạn trục đường chính (`motorway | trunk | primary`)
  - `2.315` đoạn phố cấp 2 (`secondary | tertiary`)
  - `339` đoạn phố cổ nội lõi quanh Hồ Gươm (`residential | unclassified | pedestrian`)
  - `103` đoạn cầu (`bridge=yes`: Cầu Long Biên, Cầu Chương Dương...)
- **Dung lượng sau tối ưu** (lọc giữ chỉ thuộc tính `k` + tên địa danh lớn `n`, Douglas–Peucker `eps = 0.00008° ≈ 8 m`, làm tròn 5 chữ số thập phân `≈ 1,1 m`):
  - **Raw JSON:** `660 KB`
  - **Gzip over HTTP:** **`70 KB`** *(nhỏ hơn 1 tấm ảnh `.webp`!)*

> [!IMPORTANT]
> **Phát hiện kỹ thuật sống còn khi kiểm chứng OSM thật (Bắt buộc lưu ý cho `map-eng`):**
> Khi thăm dò vùng Hồ Gươm & Sông Hồng (`21.024,105.849 → 21.034,105.856`), cả **Hồ Hoàn Kiếm (`relation id=198437`, `natural=water`, `water=lake`)** và **Sông Hồng (`relation id=21400745`)** đều được lưu dưới dạng **OSM `relation` (multipolygon có đảo bên trong như Đảo Ngọc Sơn & Tháp Rùa)** chứ KHÔNG phải `way` đơn! Tương tự cho Sông Hương (Cồn Hến), Hồ Tây và Sông Sài Gòn.
> Do đó, script `tools/build-urban-layers.mjs` **BẮT BUỘC** phải cài bộ nối vòng (ring-stitcher) cho `el.type === "relation"` (gom các member `role: "outer"` và `role: "inner"` thành GeoJSON `Polygon` / `MultiPolygon` có lỗ đảo đúng chuẩn RFC 7946). Nếu chỉ lọc `el.type === "way"`, các hồ/sông biểu tượng nhất Việt Nam sẽ biến mất!

### 3.4. Kiến Trúc Bản Đồ Đề Xuất Chi Tiết Cho `/demo` v2 (`Self-Hosted Dual-Scale Lacquer Atlas`)

#### 1. Cấu trúc tệp tĩnh trong `apps/web/public/maps/` (sinh deterministically bằng `node tools/build-urban-layers.mjs`)

- **Tầng Quốc Gia (`z = 4.2 → 9.8` — giữ nguyên & tinh chỉnh):**
  - `vietnam-relief-{night,day}.webp`, `vietnam-neighbors.geojson`, `vietnam-34.geojson`, `vietnam-geography.geojson` (nhãn biển `BIỂN ĐÔNG`, `Vịnh Bắc Bộ`, `Vịnh Thái Lan`, 2 quần đảo & 13 đảo tiêu biểu).
- **Tầng Đô Thị Trọng Điểm (`apps/web/public/maps/urban/*.geojson`, lazy-load tự động khi viewport tiến vào bbox và `z >= 9.2`, cache trong bộ nhớ):**
  1. `hanoi.geojson` (`20.975, 105.775 → 21.085, 105.915` + lõi bàn cờ 36 Phố Phường `21.022, 105.843 → 21.042, 105.862`) — Hồ Gươm, Đảo Ngọc Sơn, Hồ Tây, Sông Hồng, Cầu Long Biên, Văn Miếu, Chợ Đồng Xuân, Bát Tràng.
  2. `hue.geojson` (`16.415, 107.535 → 16.505, 107.635` + lõi Kinh thành/Đại Nội `16.458, 107.568 → 16.480, 107.595`) — Sông Hương, Hào nước Kinh thành Huế, Cầu Trường Tiền, Chợ Đông Ba, Chùa Thiên Mụ, Điện Hòn Chén.
  3. `danang-hoian.geojson` (`15.860, 108.160 → 16.105, 108.370` + lõi Phố Cổ Hội An `15.872, 108.320 → 15.884, 108.338`) — Sông Hàn, Cầu Rồng, Ngũ Hành Sơn, Sông Thu Bồn / Sông Hoài, Phố Cổ Hội An & Chùa Cầu.
  4. `dalat.geojson` (`11.885, 108.400 → 11.985, 108.495` + lõi trung tâm Đà Lạt `11.930, 108.430 → 11.955, 108.462`) — Hồ Xuân Hương, Hồ Tuyền Lâm, Đồi Cù, rừng thông & đường uốn lượn cao nguyên.
  5. `hcm.geojson` (`10.735, 106.640 → 10.825, 106.745` + lõi Quận 1 Bến Thành–Nhà Rồng–Cầu Móng `10.762, 106.688 → 10.785, 106.712`) — Sông Sài Gòn, Kênh Nhiêu Lộc–Thị Nghè, Bến Nghé, Chợ Lớn, Thảo Cầm Viên, Công viên Tao Đàn.
  6. `cantho.geojson` (`9.995, 105.710 → 10.085, 105.795` + lõi Bến Ninh Kiều–Bình Thủy `10.025, 105.775 → 10.042, 105.792`) — Sông Hậu, Sông Cần Thơ, Bến Ninh Kiều, Nhà cổ Bình Thủy.
- **Tầng Lõi 28 Tỉnh Lỵ Còn Lại (`apps/web/public/maps/urban/provincial-cores.geojson`, lazy-load ở `z >= 9.5`):**
  - Trích xuất nhẹ trong bán kính `~6 km` quanh trung tâm 28 tỉnh/thành còn lại (chỉ `natural=water`, `waterway=river`, `highway=trunk|primary|secondary`), giản lược `eps = 0.00012°` → mỗi tỉnh chỉ `~15–20 KB` raw (`~120 KB` gzipped cho cả 28 tỉnh).
  - **Kết quả:** Dù người dùng bay tới bất kỳ đâu trong **34/34 tỉnh/thành** (từ Sa Pa, Hạ Long, Ninh Bình, Vinh, Nha Trang tới Cà Mau), bản đồ đều có **sông hồ và trục phố thật**, vĩnh viễn xóa sổ "mảng xám trống rỗng"!
- **Adapter sẵn sàng cho Production (`TD-04`):** Thiết kế lớp tải nguồn bản đồ qua 1 cấu hình sạch: nếu môi trường có `NEXT_PUBLIC_VN_TILE_STYLE_URL` (Vietmap / Goong / TrackAsia sau khi Founder chốt `TD-04`), bản đồ có thể ghép vector tile toàn quốc đó vào tầng nền `z >= 9.5`; còn mặc định `/demo` chạy **100% Self-Hosted Dual-Scale Lacquer Atlas** (0 key, 0 external calls).

#### 2. Bảng Phối Màu & Phân Tầng Zoom Đô Thị (Chuẩn Dark Cartography 60-30-10)

Mặt nước phải **tối hơn đất liền** ở chế độ Đêm (tạo hình bóng sông hồ sắc nét không chói) và **nhẹ dịu như mực chàm loãng** ở chế độ Giấy Dó; đường phố chỉ đóng vai trò 30% nền bối cảnh để **10% ánh đèn truyện Vàng Quỳ / Son Ta** bùng sáng nổi bật:

| Lớp MapLibre (`source: urban-*`) | Hiện từ zoom | Đêm Sơn Mài (`night`) | Giấy Dó Cổ (`day`) | Ý đồ thị giác |
| :--- | :---: | :--- | :--- | :--- |
| **Đất liền nền** (`provinces-fill`) | `z 7.5 → 16` | `#10151B` *(Đá Phiến Đêm)* | `#F2ECE0` *(Giấy Dó Ngà)* | Chiếm 60% khung hình, làm nền trầm ấm. |
| **Mảng xanh / Công viên / Di tích** (`urban-parks`) | `z 10.2` | `#121E1C` *(Rêu Chàm Trầm)* · opacity `0.85` | `#E1E5D6` *(Xanh Cốm Mờ)* · opacity `0.75` | Tách khối tự nhiên cho Bách Thảo, Đại Nội, Đồi Cù, Tao Đàn. |
| **Mặt nước Hồ & Sông lớn** (`urban-water-fill` + `urban-water-rim`) | `z 9.5` | Nền `#060B11` *(Mực Chàm Sâu)* + viền bờ `rgba(143, 184, 176, 0.22)` rộng `0.8px` | Nền `#CFD9D7` *(Lam Thủy Mặc)* + viền bờ `rgba(42, 92, 85, 0.28)` rộng `0.8px` | **Điểm neo nhận diện địa lý 0,5 giây.** Hồ Gươm, Hồ Tây, Sông Hồng, Sông Hương, Sông Sài Gòn hiện hình rõ mồn một như tranh khắc sơn mài. |
| **Kênh rạch / Sông nhỏ** (`urban-waterway`) | `z 10.5` | `rgba(108, 150, 154, 0.34)` · rộng `1 → 2.4px` | `rgba(66, 108, 114, 0.38)` · rộng `1 → 2.4px` | Kết nối mạng lưới kênh rạch (Nhiêu Lộc, sông Hoài, hào Thành cổ). |
| **Đường trục chính** (`urban-road-major`) | `z 9.8` | `rgba(201, 155, 86, 0.22)` *(chỉ đồng mảnh)* · rộng `0.9 → 2.6px` | `rgba(116, 88, 52, 0.30)` · rộng `0.9 → 2.6px` | Tạo bộ xương đại lộ dẫn mắt mà không lấn át đèn truyện. |
| **Đường phố cấp 2** (`urban-road-minor`) | `z 11.2` | `rgba(237, 229, 213, 0.11)` · rộng `0.6 → 1.5px` | `rgba(82, 73, 63, 0.18)` · rộng `0.6 → 1.5px` | Làm giàu kết cấu đô thị ở mức zoom mặc định (`z ≈ 12.4–12.8`). |
| **Bàn cờ Phố Cổ / Nội lõi di sản** (`urban-road-historic`) | `z 12.2` | `rgba(237, 229, 213, 0.075)` · rộng `0.5 → 1.0px` | `rgba(82, 73, 63, 0.12)` · rộng `0.5 → 1.0px` | Hiện rõ mạng lưới 36 Phố Phường, Đại Nội Huế, Phố Cổ Hội An, lõi Quận 1. |
| **Cầu cổ & Cầu lớn** (`urban-bridges`) | `z 11.0` | `rgba(223, 186, 123, 0.48)` · rộng `1.4 → 3.0px` | `rgba(143, 93, 30, 0.55)` · rộng `1.4 → 3.0px` | Nhấn Cầu Long Biên, Trường Tiền, Cầu Rồng, Cầu Móng như những nét vẽ vàng quỳ bắc qua dòng mực. |
| **Nhãn địa danh đô thị** *(DOM markers nhẹ né va chạm)* | `z 11.2` | `Newsreader` italic `11.5px`, `rgba(237, 229, 213, 0.56)` + halo `#060B11` | `Newsreader` italic `11.5px`, `rgba(45, 38, 30, 0.62)` + halo `#F2ECE0` | Hiện 6–10 mốc quen thuộc mỗi thành phố (*Hồ Hoàn Kiếm, Hồ Tây, Sông Hồng, Cầu Long Biên, Phố Cổ, Sông Hương, Đại Nội, Hồ Xuân Hương, Sông Sài Gòn, Chợ Bến Thành...*), tự ẩn khi chạm đèn truyện. |
| **Lớp Chủ Quyền Bắt Buộc (`sovereignty-labels`)** | **`z 4 → 18` (Mọi zoom)** | `Newsreader` italic `#C99B56` + halo đậm, luôn nằm trên cùng | `Newsreader` italic `#8F5D1E` + halo giấy dó, luôn nằm trên cùng | **Bất khả xâm phạm:** luôn hiện đủ **Quần đảo Hoàng Sa (Việt Nam)** & **Quần đảo Trường Sa (Việt Nam)**, 0 nhãn ngoại lai. |

#### 3. Cập nhật Bản Quyền & Quy Trình Nghiệm Thu Chủ Quyền
- Bổ sung ghi nhận nguồn dữ liệu **OpenStreetMap (`© OpenStreetMap contributors`, giấy phép ODbL 1.0)** cho thư mục `apps/web/public/maps/urban/` vào tệp `apps/web/public/maps/ATTRIBUTION.md`.
- Tự động hóa trong `tools/build-urban-layers.mjs` bước kiểm tra tĩnh: từ chối ghi tệp nếu bất kỳ đối tượng nào có tọa độ nằm ngoài vùng đất liền Việt Nam hoặc mang thẻ `boundary`/`place=sea`.
- Khi nghiệm thu trực quan (theo `docs/10a` mục 2): chụp kiểm chứng đủ 2 nhóm ảnh:
  1. **Chủ quyền Biển Đông:** các mức zoom `4, 6, 8, 10, 12, 14` trên cả *Đêm Sơn Mài* và *Giấy Dó Cổ* — đủ 2 nhãn Hoàng Sa & Trường Sa, 0 đường ranh giới/tên ngoại lai.
  2. **Chất lượng Phố Phường Đô Thị:** zoom mặc định (`z ≈ 12.4–12.8`) tại đủ 4 đô thị tiêu biểu (**Hà Nội, Huế, Đà Lạt, TP.HCM**) — xác nhận mắt thường nhìn rõ hồ nước, sông, cầu cổ, công viên và mạng phố ngay ở khung hình đầu tiên.

---

## Phần 4. Bàn Giao Chốt Yêu Cầu Cho `@architect` (`03-zero-rebuild-blueprint.md`)

Để bảo đảm giai đoạn kiến trúc & thi công Đợt 2 ăn khớp tuyệt đối giữa nghiên cứu UX (`01`), bộ 10 tài sản mỹ thuật của `@art-studio` (`02`), và hệ kỹ thuật:

1. **Đập bỏ mặc định vỏ iPhone trên Desktop:** Mặc định `1440×900` và `1280×760` vào thẳng **Full-Bleed Cinematic Atlas**; giữ chế độ xem thử di động thành một nút phụ gọn gàng ở góc trên phải (chỉ hiện trên desktop), không làm vỏ bọc mặc định.
2. **Phủ 100% tài sản nghệ thuật vào đúng 5 điểm chạm sống còn:**
   - **Thẻ Tiêu Điểm giây 0–3s trên Bản Đồ** & **Rich Map Hover Card** + **Danh sách truyện trong Cột Dẫn Chuyện** → dùng 7 tranh vùng miền/chủ đề (`hanoi-o-quan-chuong.webp`, `hue-cau-truong-tien.webp`, `dalat-rung-thong.webp`, `saigon-cau-mong.webp`, `mekong-rung-tram.webp`, `biendong-hai-dang.webp`, `vietnam-mystery-lantern.webp`) ánh xạ thông minh theo `provinceCode`/`category`/`storySlug`.
   - **Trang Đọc Split-Stage 2 cột** → tranh vùng miền khổ lớn bên trái + vân giấy dó `texture-giay-do.webp` cho chế độ Giấy Dó + **Ấn Sáp Son Ta 3D thật `artifact-wax-seal.webp`** ở cổng 20% → 80%.
   - **Tuyển Tập (Dòng Chảy)** → 1 bài Hero lớn + lưới tạp chí 3 cột đều có tranh minh họa.
   - **Sổ Hộ Chiếu 34 Tỉnh** → bố cục 2 trang mở có `passport-lacquer-emblem.webp` + `texture-giay-do.webp` + chia 3 miền `15 Bắc · 11 Trung · 8 Nam`.
3. **Nâng mức zoom mở đầu lên `z = 12.4 – 12.6` (`pitch ≈ 26°`):** Khi đã có tầng phố phường + Hồ Gươm + Sông Hồng + Cầu Long Biên thật, `z = 12.5` (thay vì `11.2` cũ) là điểm ngọt hoàn hảo: vừa thấy trọn Hồ Gươm, 36 Phố Phường, một góc Hồ Tây & Sông Hồng uốn lượn, vừa thấy `6–10` đốm đèn truyện tỏa sáng quanh vị trí đứng!
4. **Sạch tuyệt đối các điểm vi phạm & tạp âm cũ:**
   - Giữ `LT_AUDIO_ENABLED = false` (tạm ẩn toàn bộ Radio nhưng không xóa `RadioAudioPlayer.tsx`), đổi nhãn `"Chuốt nhịp Podcast"` trong Trợ lý viết truyện sang `"Chỉnh nhịp kể sâu lắng"`.
   - Xóa sạch ngôn ngữ kỹ thuật lộ thiên (`Người Khám Phá Demo`, `@app_reviewer`, `Mô phỏng bạn đang đứng...`, nút `Điền mẫu` nổi trên góc).
   - Giữ nguyên hợp đồng bảo mật `AGENTS.md` #2 (tuyệt đối không render 80% toàn văn vào DOM trước khi API mở khóa trả về; không lộ tọa độ gốc; không lưu lịch sử vị trí) và Phase 1A (`AGENTS.md` #6: 0 Xu Vàng, 0 VIP, 0 Ngọc Kể).
   - Đồng bộ `docs/07-thiet-ke-ui-ux-va-luong-man-hinh.md` (cập nhật bố cục Desktop-First Cinematic Atlas, Split-Stage Reader, Sổ Hộ Chiếu 2 trang & tầng bản đồ phố phường tự chủ) **trước khi bắt đầu sửa code** (`AGENTS.md` #1).
