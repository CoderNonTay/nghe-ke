# ĐẶC TẢ THIẾT KẾ UI/UX & LUỒNG MÀN HÌNH — DỰ ÁN "NGHE KỂ"

- **Phiên bản**: 2.6 (30/12/2026) — **Tái thiết toàn diện Dư Địa Chí di sản & bản đồ kể chuyện thanh lịch theo [`docs/DESIGN_RULES.md`](./DESIGN_RULES.md) (`TD-68`)**:
  - **Chế độ mặc định:** **Giấy Dó (Sáng)** `#F6F1E7`, bề mặt `#FDFBF7` / `#EFE8DA`, mực nho `#1E1915`, chữ phụ `#6B6056`, màu nhấn duy nhất Son ta / Đất nung `#9E3B28`, kẻ ngang mảnh `rgba(30,25,21,0.08)`.
  - **Đêm Phố Cổ (Tối):** Tông nâu mực / gỗ mun ấm `#14110F`, bề mặt `#1D1815` / `#26201C`, chữ `#EFE7DA` / `#A39688`, nhấn vàng đồng ấm `#C98A3A` (cấm hoàn toàn slate/navy và `#F59E0B`).
  - **Xóa bỏ để rõ ràng:** Gỡ tour hướng dẫn 11 bước (`WelcomeGuideModal`) thay bằng 1 dòng gợi ý `"Chạm vào một địa danh bất kỳ để đọc thử"`; giải phóng bản đồ (`>= 75%` thoáng, tối đa 2 nút tròn phải); trình đọc sách/tạp chí với Audio Bar đúng 1 hàng ngang đồng bộ theme + popover 5 giọng; bỏ banner `Dấu Đêm Hôm Nay / Quẻ Đêm 3D` & audio lặp ở `Feed`; lưới 2 cột tối giản cho Tủ Hiện Vật 3D; ẩn debug IP sau chạm 5 lần phiên bản; hợp nhất 1 nguồn đếm Hộ Chiếu 34 tỉnh (`computeCanonicalPassportSummary`).
  - **Vô hiệu hóa:** Toàn bộ skill UI/UX cũ & quy tắc animation `suite.vita.day` (`TD-66`/`TD-67`).
- **Phiên bản**: 2.5 (30/12/2026) — *(Đã thay thế bởi v2.6 / `docs/DESIGN_RULES.md`)* — **Hệ Thống Chuyển Động Vật Lý Học Từ `suite.vita.day`, Hiệu Ứng Tương Tác & Tối Ưu Nút Bấm / Bố Cục Mobile (`TD-67`, Giữ Nguyên Bảng Màu `Giấy Dó` / `Đêm Phố Cổ`)**:
  - **Bảo toàn 100% bảng màu cốt lõi `THEME_TOKENS` (*Giấy Dó* `#F7F3E8` & *Đêm Phố Cổ* `#121417`, nhấn Vàng Hổ Phách / Chàm Cổ / Đỏ Sơn Mài)**: chỉ tiếp thu kỹ nghệ chuyển động, hiệu ứng vật liệu, nút bấm xúc giác và kỷ luật bố cục từ `suite.vita.day` + `emil-design-eng` + `animate-expo`.
  - **Động cơ chuyển động UI-thread (`useNativeDriver: true`, 100% tôn trọng `useReducedMotion`)**:
    - Bổ sung 4 thông số lò xo chuẩn Vita trong `motion.ts` (`vitaSnappy`, `vitaBouncy`, `vitaSmooth`, `vitaGentle`), đường cong `VITA_STANDARD_EASING` (`cubic-bezier(0.24, 1, 0.4, 1)`) và lực cản dây chun logarit `computeRubberBandOffset` cho ngăn kéo.
    - Sửa triệt để lỗi bọc ngoài/trong ở `TactilePressable` để **toàn bộ thân nút** (nền, viền, đổ bóng, icon, nhãn) cùng nhấn lún `scale(0.965)` (`95ms`) rồi bật nảy bằng lò xo `vitaSnappy`, đồng thời giữ nguyên 100% bố cục hàng ngang (`flexDirection: "row"`, `justifyContent`, `gap`).
    - Xây dựng 6 thành phần hiệu ứng & điều khiển dùng chung: `AnimatedSegmentedControl` (viên thuốc trượt lò xo mượt trên 6 màn hình), `AnimatedToggleSwitch` (công tắc trượt xúc giác thật trong Cài đặt bản đồ), `AnimatedAudioEqualizer` (sóng âm 5 thanh động khi phát audio), `BreathingPulseDot` (chấm nhịp thở 2 giây cho Đài đang phát, GPS sẵn sàng 0đ, máy chủ LAN, Dấu Đêm), `AnimatedSheetModal` (màn nền mờ + ngăn kéo bật lò xo êm), `SpringReveal` & `AnimatedProgressBar`.
    - Nâng cấp `SpringBottomSheet` (kéo vượt biên có lực cản dây chun, truyền vận tốc thả tay `vy` vào lò xo, thanh nắm phồng nhẹ khi kéo, mũi tên SVG xoay mượt `0° ↔ 180°`), `TabGlyph` (nảy lò xo tinh tế khi chọn tab, giữ nguyên `animation: "none"` khi đổi màn), `SettingHelpRow` (mở hộp `?` mượt) và `WelcomeGuideModal` (chuyển bước 11 bước có chuyển động mượt + vòng sáng thở).
  - **Tối ưu nút bấm & bố cục toàn app mobile**: đồng nhất cột nút rìa phải `MapScreen` (`48px`), làm thoáng thanh tiêu đề Khay Quanh Bạn, bổ sung tua nhanh `-15s/+15s` + sóng âm động + 5 nút giọng gọn 1 hàng trong `NightRadioSheet`, dọn chân thẻ `StoryFeedCard` gọn 1 hàng không rớt dòng lộn xộn, thay nút chữ `"Đang bật/tắt"` bằng `AnimatedToggleSwitch` và sửa nhãn `"10 bước"` → `"11 bước"` trong `MapSettingsSheet`.
- **Phiên bản**: 2.4 (29/12/2026) — **Chuyển Thể Kỹ Nghệ `suite.vita.day` Sang Mỹ Học "Liêu Trai · Kinh Dị Dân Gian" Cho Trang Chủ `/` & Hệ Token Đồng Bộ (`TD-66`)** (chi tiết đầy đủ tại [`docs/ui-v2-zero/10-vita-lieu-trai-horror-design-system.md`](./ui-v2-zero/10-vita-lieu-trai-horror-design-system.md)):
  - Nâng cấp hoàn toàn trang đích `/` (`apps/web/src/app/page.tsx`, `landing.css`, `components/landing/LieuTraiLanding.tsx`) theo kiến trúc 8 phân đoạn chất lượng cao của `suite.vita.day`: thanh điều hướng kính lỏng nổi `56px`, Hero câu hỏi luân phiên 5 viên nang + bệ 4 mini-UI nổi trên lưới chấm sương `24px`, khung rạp khởi đêm tương tác (*300 Kim Mã · 02:17 Canh Ba*), Bento bất đối xứng 5 ô (kèm minh họa vector *Cổng Cây Đa & Đèn Lồng* và vi-chuyển động `why-float`/`why-press`/`why-fan`), 4 chương xếp chồng `position: sticky` chia 4 thế giới màu (*Huyết Chu Sa · Lục Ma Trơi · Đèn Dầu Hổ Phách · Lam Canh Ba*), dải lời thì thầm vô tận, phần Giải Nghi kèm **poster kính sọc khúc xạ Trăng Huyết & Đèn Dầu**, song thẻ hồ sơ chờ ra mắt / *"Hỏi ông bà một chuyện"*, banner đóng 4 ấn triện nổi và chân trang bo `32px`.
  - Tự host toàn bộ phông chữ tiếng Việt (`Newsreader`, `Literata`, `Be Vietnam Pro`) qua `next/font/google` ở `apps/web/src/app/fonts.ts` + `layout.tsx` (xóa bỏ `@import` chặn hiển thị ngoài), giữ nguyên 100% quy tắc `AGENTS.md` (34 tỉnh/thành, Hoàng Sa & Trường Sa, Phase 1A không tiền thật, vùng mờ 300m, không lưu lịch sử GPS, không lộ 80% toàn văn, WCAG AA ≥ 4,5:1, hỗ trợ `prefers-reduced-motion`).
- **Phiên bản**: 2.3 (29/12/2026) — **Đài Nghe Kể Nổi Bật Toàn Ứng Dụng & Sửa Lỗi Kết Nối Audio LAN (`TD-65`)**:
  - **Đưa Audio ra mặt tiền, nhận diện trong 1 giây không cần đi tìm**:
    - **Bản Đồ (`MapScreen`)**: bổ sung nút **Đài** (icon tai nghe + sóng âm, đổi màu Vàng Quỳ khi đang phát) trực tiếp trên thanh công cụ rìa phải ngay trên nút **Khám** & **Cài đặt**, đồng thời nâng cấp chip **Nghe kể** ở đầu Khay Quanh Bạn có biểu tượng tai nghe để mở thẳng **Ngăn kéo Đài Nghe Kể (`NightRadioSheet`)** thay vì phát ẩn không có màn hình điều khiển.
    - **Ngăn kéo chuyên biệt `NightRadioSheet` ("Đài Nghe Kể · Kể Chuyện Đêm Khuya")**: mở thống nhất từ Bản Đồ, Bảng Tin, Tiện ích Khám phá hoặc thanh phát thu gọn `MobileAudioMiniDock`; hiển thị trọn bộ **13 tập phát luồng từ máy chủ** (**8 tập Đài Kể Chuyện** khắp Việt Nam + **5 tập Truyện Đêm Khuya** kèm bộ chuyển **5 giọng 3 miền** `Bắc Nam · Bắc Nữ · Trung · Nam Trầm · Miền Tây`), thanh tua tiến độ tương tác, hiển thị rõ địa chỉ máy chủ đang nối kèm nút **Kiểm tra / Đổi IP LAN** ở bản thử nghiệm và **0 tệp audio đóng gói trong APK**.
    - **Bảng Tin (`FeedScreen` & `StoryFeedCard`)**: thêm nút **Đài Nghe Kể** ngay đầu trang bên cạnh *Quẻ Đêm 3D* và nút **Nghe** 1 chạm ngay chân mỗi thẻ truyện.
    - **Thanh phát thu gọn (`MobileAudioMiniDock`)**: hiển thị trực tiếp thông báo lỗi kết nối (nếu máy chủ LAN chưa bật) kèm nút thử lại / mở **Đài Nghe Kể**; khi đang phát tập Radio thì chạm vào thanh sẽ mở `NightRadioSheet` (không điều hướng nhầm sang `/story/radio:*`).
    - **Tour hướng dẫn tương tác (`WelcomeGuideModal`)**: bổ sung chỉ dẫn mũi tên trực tiếp vào nút **Đài** để người mới thấy ngay nơi nghe kể chuyện.
    - **Độ tin cậy WebView & APK LAN**: truyền `baseUrl` đồng gốc theo địa chỉ API hiệu lực cho `AudioWebViewHost`, tự nạp lại `LOAD_AND_PLAY` khi bấm phát lại sau lỗi mạng, và khóa `API_URL` LAN trong `assets/app.config` khi build APK thử nghiệm.
- **Phiên bản**: 2.2 (28/12/2026) — **Tái thiết UI/UX 5 luồng trọng điểm dựa trên nghiên cứu hành vi, mở lại Âm thanh truyền phát qua Server (`LT_AUDIO_ENABLED = true`) & mở rộng >1.000 địa danh kèm tiểu họa 2D SVG** (chi tiết tại [`docs/ui-v2-zero/09-ux-research-behavior-and-redesign-spec.md`](./ui-v2-zero/09-ux-research-behavior-and-redesign-spec.md) và `.ux/cujs/CUJ-001..005.md`):
  - **Tái thiết trải nghiệm 5 luồng chính trên `apps/mobile` (M3) & đồng bộ `apps/web` (`/demo`, M4)**:
    1. **Bản Đồ (`MapScreen` / `ChronicleMapStage`)**: giữ ≥ 72% không gian bản đồ thoáng ở nấc `collapsed`; phân tầng zoom + cắt khung nhìn (`viewport culling`) cho **>1.000 địa danh và tiểu họa 2D vector SVG** khắp 34/34 tỉnh/thành + Hoàng Sa & Trường Sa (giữ nguyên nhãn chủ quyền Biển Đông đúng tọa độ, không đè ribbon lên mặt phố khi zoom gần); tối ưu cụm nút rìa phải trong vùng ngón cái và Mini Audio Bar gọn `≤ 54px` phía trên thanh tab khi đang phát.
    2. **Tìm kiếm địa danh (`MapSearchBox` / `ChronicleSearchModal`)**: tìm tức thì không dấu (`đ → d`) trên **>1.000 địa danh**, 34 tỉnh/thành (gồm tên cũ trước sáp nhập), phường/xã, truyện và phố/ngõ trực tuyến (làm sạch mọi từ `"quận/huyện"` từ nguồn ngoài); có gợi ý nhanh khi trống và phân loại badge rõ ràng.
    3. **Xem trước & Nghi lễ Khai Ấn (`PreviewSheet` / `ReaderScreen` / `ChronicleReaderStage`)**: giữ thẻ biên tập thuần chữ (`Lora` / `Newsreader`, 0 `.webp`), banner khoảng cách ngôn ngữ tự nhiên màu Chàm (`#2A5C55` / `#8CBAB2`), `WaxSealHoldButton` 950ms (1 chạm khi bật Giảm chuyển động), mở khóa an toàn 80% sau API thành công.
    4. **Trình phát Âm thanh Server-Streamed (`LT_AUDIO_ENABLED = true`)**: kích hoạt lại luồng nghe kể chuyện & Radio Đêm Khuya gọi API máy chủ (`/api/v1/audio/catalog`, `/api/v1/audio/stream/:id` hỗ trợ `Range 206`, `/api/v1/stories/:idOrSlug/audio-meta`), **không đóng gói kho âm thanh vào APK**; tích hợp bộ đổi **5 giọng kể vùng miền** (`Bắc Nam · Bắc Nữ · Trung · Nam Trầm · Miền Tây`) giữ tỷ lệ tiến độ đang nghe (`seekRatio`), đồng bộ 1 luồng phát duy nhất tại một thời điểm và khóa audio toàn bài với truyện `LOCKED`.
    5. **Điều hướng chính 5 Tab & Trạng thái biên**: khóa 5 tab **`Bản Đồ · Bảng Tin · Kể Chuyện · Túi Ký Ức · Hồ Sơ`**, `animation: "none"`, đầy đủ 4 trạng thái (`loading / empty / error / content`) và `accessibilityLabel` / `accessibilityRole`.
- **Phiên bản**: 2.1 (27/12/2026) — **Sửa Ấn Triện 3D, Gỡ Nhãn Nổi Đè Phố, Tách Khám Phá / Cài Đặt (`?`), Đổi Tên Tab Bảng Tin, Hướng Dẫn Mũi Tên & 100+ Tiểu Họa Địa Danh Full Tìm Kiếm (`TD-63`)**:
  - **Sửa góc xoay Ấn Triện 3D (`Medallion3D`)**: thay mặt đĩa `CylinderGeometry` (UV xoay lệch `90°` trong Three.js) bằng `CircleGeometry(1.46, 64)` cho cả mặt trước và mặt sau trong `objects-3d-scene.ts` và build lại `bundle-html.ts` để tên tỉnh, mã tỉnh, mộc bản và nội dung mặt sau luôn đứng thẳng hoàn hảo.
  - **Gỡ dải biển nổi Hoàng Sa / Trường Sa đè lên mặt phố khi phóng to**: giữ **Quần đảo Hoàng Sa (Việt Nam)** & **Quần đảo Trường Sa (Việt Nam)** hiển thị cố định, đầy đủ tại đúng tọa độ Biển Đông trên cả `VietnamAntiqueVectorMap` và `VietnamGeoMap2D` (kèm tìm kiếm trực tiếp và nút `VN` toàn cảnh), loại bỏ dải nút nổi cố định che tầm nhìn con phố ở mức zoom gần (`zoom > 7.2`).
  - **Tách bạch hoàn toàn Khám Phá vs Cài Đặt Bản Đồ + nút `?` giải thích từng cài đặt**: tách nút bên phải bản đồ thành 2 nút riêng (**Khám Phá** chỉ chứa *Thắp Đèn, Quẻ Đêm 3D, Cung Đường, Dư Địa Chí*; **Cài Đặt** mở `MapSettingsSheet` chỉ chứa *Giao diện Sáng/Tối, 3 Phong cách bản đồ cổ, Các lớp bản đồ, GPS thử nghiệm Preview, Xem lại hướng dẫn*). Bổ sung nút tròn **`?`** kế bên từng mục cài đặt ở cả `MapSettingsSheet` và `ProfileScreen` giải thích rõ mục đó chỉnh gì và thay đổi diện mạo/hành vi ra sao.
  - **Đổi tên Tab 2 từ `"Dòng Chảy"` thành `"Bảng Tin"`** (tiêu đề `"Bảng Tin Truyện"` kèm giải thích trực quan 3 mục *Quanh bạn · Đang theo dõi · Thịnh hành* + nút `?`) trên cả Mobile và Web `/demo` để người mới hiểu ngay trong 1 giây.
  - **Hướng dẫn tương tác mũi tên chỉ thẳng từng tính năng (`WelcomeGuideModal` Coach-Mark Tour 10 bước)**: thay thẻ chữ giữa màn hình bằng lớp phủ spotlight + mũi tên SVG chỉ trực tiếp vào từng nút/khu vực thật trên màn hình (Tìm kiếm, Lọc thể loại, Zoom/VN, Ngọn Đèn Lữ Khách GPS, Khám Phá, Cài Đặt, Khay Quanh Bạn, Bảng Tin, Kể Chuyện & Túi Ký Ức, Hồ Sơ), xem lại bất cứ lúc nào từ nút `?`.
  - **Mở rộng bộ tiểu họa 2D vẽ tay lên 100+ địa danh nổi tiếng khắp 34/34 tỉnh/thành + Hoàng Sa & Trường Sa** (`ANTIQUE_LANDMARK_VIGNETTES` + `VIETNAM_FAMOUS_PLACES_CATALOG` 160+ địa danh), đồng thời nâng cấp **Tìm kiếm full địa danh Việt Nam** gồm 34 tỉnh/thành (+ tên tỉnh cũ trước sáp nhập), 160+ danh thắng/địa danh nổi tiếng (offline tức thì), phường/xã, câu chuyện và gợi ý phố/ngõ/địa chỉ trực tuyến phạm vi Việt Nam (lọc chuẩn chủ quyền VN, fallback offline an toàn).
- **Phiên bản**: 2.0 (27/12/2026) — **Bản đồ Vector Toàn Quốc Chi Tiết Từng Con Ngõ, Icon Đèn Lữ Khách, Khay Quanh Bạn Mới & Nhập Môn 3 Bước (`TD-62`)**:
  - **Bản đồ Vector toàn quốc Việt Nam chi tiết tới từng con đường, con ngõ, hẻm, cầu, sông suối, tòa nhà & tên đường tiếng Việt (zoom `4 → 19`)**: dùng MapLibre GL Vector Tiles (`OpenFreeMap` OpenMapTiles schema + `buildAntiqueVectorMapStyle` trong `@nghe-ke/shared`) tô màu 100% theo **3 phong cách Bản Đồ Cổ** (*Khắc Gỗ Cổ* · *Thủy Mặc Âm U* · *Bích Họa Pha Hợp* × *Sáng Giấy Dó / Tối Đêm Mực Tàu*), **lọc bỏ 100% ranh giới biển tranh chấp & nhãn tỉnh/huyện cũ của OSM**, và **phủ cứng 34 tỉnh/thành mới + 43 tiểu họa 2D + Quần đảo Hoàng Sa (Việt Nam) & Quần đảo Trường Sa (Việt Nam)** lên trên cùng (đồng bộ cả Mobile qua `VietnamAntiqueVectorMap` WebView nội tuyến `maplibre-gl` lẫn Web `/demo`, giữ `VietnamGeoMap2D` SVG làm dự phòng ngoại tuyến an toàn).
  - **Thiết kế lại Icon Vị Trí Hiện Tại (GPS) — Ngọn Đèn Lữ Khách Đêm Sương**: loại bỏ hình la bàn 4 mũi tên thô cồng kềnh, thay bằng dáng **Đèn Lồng / Ngọn Lửa Lữ Khách** thanh mảnh (`34×34px`), vòng thiên văn mảnh `0,8px`, quầng sáng hổ phách thở nhẹ và tim lửa sống động hài hòa với mọi con phố/ngõ nhỏ trên bản đồ cổ.
  - **Thiết kế lại Khay "Quanh bạn" chuẩn chuyên nghiệp**: bỏ thông số kỹ thuật (`Zoom 12.2×`, `±20m`) và thẻ ngang chật hẹp; chuyển sang tiêu đề ngữ cảnh rõ ràng, **1 thanh phân đoạn gọn (`Gần nhất · Mở 0đ · Nổi bật`)**, và **danh sách thẻ biên tập dọc rộng rãi** với khoảng cách, câu mở đầu 20% và nút hành động 1 chạm rõ nghĩa (`Mở miễn phí 0đ →` / `Đọc thử 20% →` / `Đọc toàn văn →`).
  - **Giản lược mặt bản đồ & Luồng Nhập Môn 3 Bước (`WelcomeGuideModal` + `FirstStepHintPill`)**: gỡ bỏ dải 6 nút chức năng lạ lẫm đè mặt bản đồ (gom toàn bộ công cụ nâng cao như *Thắp Đèn*, *Quẻ Đêm 3D*, *Cung Đường*, *Lớp Bản Đồ*, *Dư Địa Chí*, *Sáng/Tối*, *GPS Thử* vào 1 ngăn **Khám Phá** duy nhất), chỉ giữ lại thanh tìm kiếm + nút `?` + 4 chip thể loại + cụm nút phải gọn; bổ sung **Cẩm nang nhập môn 3 bước lần đầu mở app** (giải thích chạm đèn → đọc 20% & mở 0đ/Đốm Lửa → chọn ngay *Tìm chuyện quanh tôi* hoặc *Khám phá Hà Nội*) cùng **thanh gợi ý bước đầu 1 dòng** tự ẩn sau khi người dùng mở truyện đầu tiên.
- **Phiên bản 1.9 (27/12/2026)** — **Hoàn thiện Bản đồ 2D Cổ Toàn Quốc 34 Tỉnh (`TD-61`)**, bổ sung vào [`docs/ui-v2-zero/08-antique-2d-3-styles-spec.md`](./ui-v2-zero/08-antique-2d-3-styles-spec.md):
  - **Vá triệt để lỗi văng app khi mở tab Hồ Sơ ở bản APK LAN Preview**: cho phép `parseEnv()` chấp nhận `http://` với dải mạng LAN nội bộ (`localhost`, `127.0.0.1`, `10.x`, `172.16–31.x`, `192.168.x`) trong môi trường `preview` (vẫn bắt buộc `https://` với host công cộng ở `preview` và mọi URL ở `production`), bổ sung fallback an toàn cho MMKV & ErrorBoundary trên Hồ Sơ.
  - **Gỡ hoàn toàn nút chuyển đổi Bản đồ `2D / 3D`** khỏi giao diện Bản Đồ (Mobile `MapScreen` + Web `/demo` `ChronicleMapStage`), khóa góc nhìn phẳng 2D cổ (`0°`) và đổi nhãn lớp bản đồ sang ngôn ngữ 2D (*Phù điêu & Nhà*, *Danh thắng 2D*).
  - **Phủ kiến trúc tòa nhà, đường phố & địa hình đều khắp 34/34 tỉnh/thành Việt Nam** (không còn góc có góc không): kết hợp 6 lõi đô thị OSM + `provincial-cores.geojson` (28 tỉnh lỵ) + khối nhà căn theo lưới đường thật & cụm thị trấn phủ kín đất liền 34 tỉnh kèm viewport-culling giữ 60fps trên Android.
  - **Nâng cấp điểm vị trí hiện tại (GPS)** từ chấm tròn cơ bản sang **La Bàn Dẫn Lối & Ngọn Đèn Lữ Khách (`AntiqueUserBeaconGlyph`)** — vòng đồng bát hướng có mũi Bắc son ta + lõi đèn vàng quỳ–đỏ son có nhịp thở hào quang ấm.
  - **Mở rộng bộ tiểu họa kiến trúc 2D từ 12 lên 43 địa danh đặc sắc vẽ tay thuần vector SVG**, phủ đủ **34/34 tỉnh/thành Việt Nam** cùng **Quần đảo Hoàng Sa (Việt Nam)** & **Quần đảo Trường Sa (Việt Nam)**.
- **Phiên bản 1.8 (27/12/2026)** — **Bản đồ 2D Bích Họa / Bản Đồ Cổ 3 Phong Cách Đổi Được Trong Cài Đặt (`TD-60`)**, đặc tả tại [`docs/ui-v2-zero/08-antique-2d-3-styles-spec.md`](./ui-v2-zero/08-antique-2d-3-styles-spec.md):
  - **Chốt chuyển Bản đồ chính từ WebGL 3D nặng & AR sang Bản đồ 2D Cổ / Bích Họa / Phác Họa Âm U siêu nhẹ** (0% ảnh AI `.webp`, 0% nút AR trên giao diện chính, 0% giật/nóng máy trên Android tầm trung, tự động theo theme Sáng *Giấy Dó* / Tối *Đêm Mực Tàu* của hệ thống).
  - **3 phong cách Bản đồ Cổ đổi trực tiếp trong Cài đặt (`Hồ Sơ` trên Mobile & Web `/demo`)** và lưu bền vào `storage` (MMKV):
    1. `woodblock` (**Khắc Gỗ Cổ**): hải đồ khắc đồng sắc nét, gạch chéo kiến trúc nhà phố, ấn triện vuông Son Ta, khung viền 2 nét & hoa gió la bàn cổ.
    2. `inkwash` (**Thủy Mặc Âm U**): sương mực cuộn dày che vùng chưa mở khóa, bóng phố mực chì trầm, ánh đèn dầu ấm hắt nhẹ tại di tích & điểm truyện.
    3. `hybrid` (**Bích Họa Pha Hợp** — mặc định): phố khắc nét chuẩn GPS kết hợp tiểu họa tô màu sơn mài/đá/Chàm, đã mở đóng ấn triện Son Ta, ngoài rìa phủ làn sương mực cổ.
  - Đóng gói ngoại tuyến dữ liệu đô thị OSM (đường phố, hồ uốn mượt, công viên, dấu chân khối nhà) + bộ **12 tiểu họa địa danh 2D vẽ tay bằng SVG** phủ 3 miền Bắc–Trung–Nam (gồm Ngọ Môn chuẩn 5 cửa vòm) và **Hải đăng + nhãn đầy đủ `Quần đảo Hoàng Sa (Việt Nam)` & `Quần đảo Trường Sa (Việt Nam)`**.
  - Vá triệt để lỗi regex `"offline-three"` làm hỏng `document.createElementNS("http://www.w3.org/1999/xhtml", "canvas")` trong `tools/build-mobile-3d-bundle.mjs` để các vật thể tương tác còn lại (`Medallion3D`, `WaxSealHoldButton`, `NightOracleModal`, `ArtifactInspectorModal`) chạy ổn định trên WebView thật.
- **Phiên bản trước**: 1.7 (26/12/2026) — `TD-59` Bản đồ 3D & AR (`docs/ui-v2-zero/06-true-3d-ar-multilayer-spec.md`); 1.6 (26/12/2026) — `TD-58` (`docs/ui-v2-zero/05-figma-and-3d-retention-spec.md`).
- **Triết lý thiết kế**: **"Hoài Cổ Đương Đại" (Contemporary Vietnamese Folklore)**
- **Mục tiêu cảm xúc**: Gợi cảm giác ấm áp, sâu lắng, bí ẩn vừa đủ như đang ngồi bên hiên trà nghe người già kể chuyện xưa — **tránh xa** phong cách máu me/kinh dị rẻ tiền để phù hợp với mọi tầng lớp độc giả yêu văn hóa, lịch sử lẫn truyền thuyết đô thị.

---

## 1. Hệ Thống Thiết Kế Cơ Bản (Design System Tokens)

### 1.1. Bảng Màu Chủ Đạo (Color Palette)

| Vai trò màu | Chế độ Ban Ngày (*Giấy Dó* — Mặc định) | Chế độ Ban Đêm (*Đêm Phố Cổ*) | Ý nghĩa thị giác |
| :--- | :---: | :---: | :--- |
| **Nền chính (Background)** | `#F6F1E7` *(Giấy Dó)* | `#14110F` *(Nâu mực ấm)* | Đọc chữ lâu không mỏi mắt; không dùng nền slate/navy. |
| **Nền thẻ nổi (Surface/Card)** | `#FDFBF7` / `#EFE8DA` | `#1D1815` / `#26201C` | Phân lớp bằng độ sáng nhẹ & kẻ ngang mảnh, không viền đậm. |
| **Màu nhấn chính (Primary Accent)** | `#9E3B28` *(Son ta / Đất nung)* | `#C98A3A` *(Vàng đồng ấm)* | Điểm nhấn duy nhất cho CTA chính và trạng thái chọn; cấm `#F59E0B`. |
| **Đường kẻ ngăn cách mảnh** | `rgba(30, 25, 21, 0.08)` | `rgba(239, 231, 218, 0.09)` | Kẻ ngang `1px` kiểu sách/tạp chí. |
| **Tín hiệu Thực địa (GPS)** | `#2A5C55` *(Chàm Cổ)* | `#8CBAB2` *(Chàm Sương Sáng)* | Chỉ dùng cho vị trí GPS và mở khóa thực địa miễn phí. |
| **Chữ chính (Text Primary)** | `#1E1915` *(Mực nho)* | `#EFE7DA` *(Giấy ngà ấm)* | Không dùng `#000` / `#FFF` thuần. |
| **Chữ phụ / Chữ mờ** | `#6B6056` | `#A39688` | Metadata, phụ đề, dòng hướng dẫn nối bằng dấu `·`. |
| **Nhãn Bí ẩn** | `#9E3B28` | `#E07A68` | Đèn truyện *Truyền thuyết – Bí ẩn*. |

> [!WARNING]
> **Tương phản (đã đo theo công thức WCAG)**, trên nền thẻ nổi:
> - Đêm (`#12151C`): chữ chính 14,8:1; chữ phụ 8,4:1; chữ mờ 4,9:1; Vàng Quỳ 7,3:1; chữ Chàm `#8CBAB2` 8,5:1; son chữ `#E69486` 8,0:1; đèn Bí ẩn 5,3:1.
> - Ngày (`#F6F1E5`, giấy dó lì): chữ chính 15,5:1; chữ phụ 8,3:1; chữ mờ 5,5:1; Đồng Hun 5,0:1; Son Ta 6,7:1; Chàm Cổ 6,7:1.
> - Đồng Hun `#8F5D1E` trên **nền trang** `#ECE4D4` chỉ đạt ~4,4:1 → chữ thường màu Đồng Hun chỉ đặt trên nền thẻ nổi `#F6F1E5`; trên nền trang chỉ dùng cho chữ từ 18 px hoặc biểu tượng.
> - Không dùng màu xanh lá tươi (`#22C55E`, `#166534`) hay tím/cyan neon ở bất kỳ đâu trên giao diện Mobile và Web; mọi tín hiệu thực địa và danh mục `STREET_LIFE` thống nhất dùng **Chàm Cổ `#2A5C55`** (ngày, ~6,9:1 trên `#F7F3E8`/`#FFFDF9`), **Chàm Sương Sáng `#8CBAB2`** (chữ/tín hiệu trên nền tối `#121417`/`#1C2026`, ~7,8:1) và **Chàm Sương `#4B7F78`** (đường viền/nền lấp không phải chữ).
> - **Token vật liệu *Sơn Mài Đêm Sương* (`apps/mobile` & `/demo` `Chronicle`)**: nền gốc Mobile khóa `#121417` (*Đêm Phố Cổ*) / `#F7F3E8` (*Giấy Dó*, đồng bộ `app.config.ts`); lớp phủ `SURFACE_LAYERS` dùng `lacquerDeep: #0A0D12`, `lacquerPlate: #161A22`, `goldHairline: rgba(201,155,86,0.28)`, `waxCrimson: #A83429`, `jadeSignal: #4B7F78` (viền/tô) / `#8CBAB2` (chữ/tín hiệu trên tối), `oilLampGlow: rgba(245,158,11,0.16)` (Đêm) và `doPaperDeep: #ECE4D4`, `doPaperPlate: #FCF9F2`, `brassHairline: rgba(143,93,30,0.22)`, `vermilionSeal: #9A2D22` (Ngày). Mọi cặp chữ/nền đều đạt WCAG AA `≥ 4,5:1`.

### 1.2. Hệ Thống Chữ Viết (Typography — Tối ưu dấu Tiếng Việt & Phân tách Nền tảng)
- **Trên App Mobile (`apps/mobile`)**:
  - **Display & Đọc Truyện (Serif)**: **`Lora`** (`Lora_400Regular`, `Lora_700Bold`) — khóa sẵn trong `apps/mobile/app/_layout.tsx` để bảo đảm ổn định bundle Android/iOS không phát sinh gói font thừa.
  - **Giao diện, Tab & Số liệu (Sans-serif)**: **`Be Vietnam Pro`** (`BeVietnamPro_400Regular`, `BeVietnamPro_600SemiBold`) kèm `tabular-nums` cho khoảng cách, đếm truyện, `X/34 tỉnh`.
- **Trên Web `/demo` (`apps/web`)**:
  - **Tiêu đề & Nhãn bản đồ (Display Serif)**: **`Newsreader`** (optical size, có italic; dùng cho tiêu đề truyện, số đếm lớn, nhãn địa danh & nhãn chủ quyền trên bản đồ).
  - **Đọc Truyện (Serif)**: **`Literata`** (tối ưu đọc dài trên màn hình, dấu tiếng Việt chuẩn).
  - **Giao diện & Nút bấm (Sans-serif)**: **`Be Vietnam Pro`** 400/500/600 (`font-variant-numeric: tabular-nums`).
- Toàn bộ font hỗ trợ subset `vietnamese`; trên web tự host qua `next/font` (không `@import` từ Google Fonts lúc chạy).

---

## 2. Cấu Trúc Điều Hướng 5 Tab Chuẩn Mạng Xã Hội (Bottom Navigation)

```mermaid
flowchart LR
    T1["🗺️ Tab 1: Bản Đồ (Khám phá)"] --- T2["📰 Tab 2: Bảng Tin (MXH)"]
    T2 --- T3["✍️ Tab 3: (+) Kể Chuyện"]
    T3 --- T4["🎒 Tab 4: Túi Ký Ức & Nhiệm Vụ"]
    T4 --- T5["👤 Tab 5: Hồ Sơ & Ví"]
```

1. **Tab 1 — Bản Đồ (Màn hình Mở đầu Mặc định · `apps/mobile` Trọng tâm + Web `/demo` `Chronicle` Showcase)**:
   - **Chế độ Map 3D thực thụ (`42°` Mobile / `40°` Web, `maxPitch: 58°`) & Bộ chuyển lớp bản đồ & Chuyển `0°` tức thì + Camera khởi tạo (`zoom: 12.2`) + nút `"Toàn cảnh VN"`**:
     - Mở ở góc nhìn đô thị tập trung (`zoom: 12.2`, tự động căn về vị trí GPS nếu đã tải sẵn, mặc định Hà Nội Cổ khi chưa có GPS).
     - **Mobile (`VietnamGeoMap2D` tích hợp `VietnamMap3DCanvas`, giữ nguyên export tương thích ngược)**: khi không bật `useReducedMotion()`, mặc định khởi chạy sân khấu **Map 3D thật** qua Three.js WebGL2 nội tuyến (`MAP_TRUE_3D_PITCH_DEG = 42`, góc xoay la bàn `bearingDeg`, lưới địa hình & thềm lục địa `vietnam-dem-grid.json`, 34 khối tỉnh nổi theo sương mù Dư Địa Chí, 8 địa danh/hải đăng 3D kiến trúc, cung đường đèn lồng dạng ống vàng nổi 3D, cột đèn lồng lục giác và sương mù đêm sơn mài). Giữ trọn lớp fallback SVG 2.5D/2D (`28°` / `0°`), thanh nổi trên cùng `≤ 104px`, nút HUD **`3D / 2D`**, nút **La bàn `N`** đặt lại hướng Bắc, thanh **Lớp Bản Đồ** (`Địa hình 3D` · `Sương mù` · `Cung đường` · `Địa danh 3D` · `Chủ quyền`), nút **`AR`** mở `ArExplorerModal`, viên thuốc **`Xem Dư Địa Chí <Tỉnh>`** khi chọn tỉnh, dải 1 chạm **"Thắp Đèn Đêm Nay"** & **"Quẻ Đêm"** + **`SpringBottomSheet` mặc định `collapsed`** giữ `≥ 72%` bản đồ thoáng. Tự động gửi `SET_PAUSED` dừng `rAF` của bản đồ 3D khi mở modal/sheet hoặc chuyển tab.
     - **Web `/demo` Desktop (`≥ 1024px`) — `Chronicle` Showcase**: bản đồ MapLibre mặc định góc nghiêng **`40°`** (`maxPitch: 58°`, `dragRotate: true`, `touchPitch: true`, nút `3D / 2D` và nút **La bàn `N`** trên `ChronicleTopBar`, tự phẳng `0°` dưới `prefers-reduced-motion`) kết hợp khối nổi `fill-extrusion` (`chr-urban-pedestals` & `chr-province-plinths`) và lớp WebGL2 **`ChronicleThreeMapLayer`** (`CustomLayerInterface` gắn lại sau mỗi lần `style.load` đổi Đêm/Ngày) dựng địa danh 3D, hải đăng Hoàng Sa – Trường Sa 3D, cung đường đèn lồng 3D và cột đèn truyện nổi đồng bộ với **Bộ chuyển lớp bản đồ (`MapLayerVisibility`)** và ngăn kéo **Dư Địa Chí 34 Tỉnh (`ProvinceGazetteerDrawer`)**. Thanh nổi **`ChronicleTopBar`** (`52px`) và **`StoryDiscoveryDock`** bên trái hiển thị nút **Quẻ Đêm 3D**, dải **Dấu Đêm Hôm Nay**, thanh chuyển **5 Cung Đường Đèn Lồng** đa chặng và thẻ **`PerspectiveCard3D`** (0 ảnh AI `.webp`).
   - **Hiển thị liên tục Chủ quyền Biển Đảo (`Quần đảo Hoàng Sa (Việt Nam)` & `Quần đảo Trường Sa (Việt Nam)`)**: Không bị che khuất ở bất kỳ mức zoom, góc xoay `bearing` hay góc nghiêng nào và không bao giờ dùng `sr-only`. Ở tầm zoom toàn cảnh (`zoom <= 6.5` / `"Toàn cảnh VN"` `5.2` trên Mobile, `5.15` trên Web), hai nhãn chủ quyền hiển thị thẳng đứng, sắc nét trực tiếp trên Biển Đông cùng mô hình hải đăng Hoàng Sa – Trường Sa; ở tầm zoom đô thị (`zoom > 6.5`), thanh **Biển Báo Chủ Quyền & La Bàn** nằm cố định trong vùng an toàn dưới thanh nổi trên cùng (luôn hiện cả trong Chế độ Mobile 100% Immersive) kèm nút chạm bay thẳng tới Hoàng Sa và Trường Sa.
   - **Bản đồ tự chủ 34 tỉnh/thành (0 external runtime calls):** giữ nguyên toàn bộ dữ liệu 34 tỉnh/thành (tuyệt đối không dùng `"63 tỉnh"` hay `"quận/huyện"`), sông ngòi chính và quần đảo Hoàng Sa – Trường Sa (Mobile dùng gói vector & DEM tiền biên dịch `vietnam-cartography.json` + `vietnam-dem-grid.json`; Web dùng `vietnam-34.geojson` + `vietnam-dem-grid.json` + 8 gói đô thị tại `apps/web/public/maps/urban/` + `chr-urban-pedestals` + adapter `NEXT_PUBLIC_VN_TILE_STYLE_URL` cho nhà cung cấp VN ở `TD-04`).
   - **Âm thanh truyền phát qua Server (`LT_AUDIO_ENABLED = true` — cập nhật v2.2):** Kích hoạt trình phát nghe kể chuyện & Radio Đêm Khuya trên cả `apps/mobile` và Web `/demo`, gọi catalog/stream trực tiếp từ server (`/api/v1/audio/catalog`, `/api/v1/audio/stream/:id`, `/api/v1/stories/:idOrSlug/audio-meta`), **tuyệt đối không nhúng toàn bộ file âm thanh vào APK**; hỗ trợ đổi 5 giọng kể vùng miền ngay trong trình phát và khóa toàn bài đối với truyện `LOCKED`. (`RadioAudioPlayer.tsx` được tái kích hoạt và đồng bộ với API server.)
2. **Tab 2 — Bảng Tin (Truyện cộng đồng · Thẻ Nổi Chiều Sâu `PerspectiveCard3D`)**:
   - Giao diện tạp chí biên tập chữ thuần túy gồm 3 sub-tab: **Quanh bạn** | **Đang theo dõi** | **Thịnh hành** cùng dải **Dấu Đêm Hôm Nay / Gieo Quẻ Đêm** và bộ lọc chủ đề + 34 tỉnh/thành.
   - Mỗi thẻ bài dùng **`PerspectiveCard3D`** (`AllTrails` / `Apple Books`): nghiêng 3D nhẹ `±6°` theo thao tác chạm/con trỏ kèm dải ánh sáng phản chiếu, vạch màu danh mục mảnh `3px` bên trái, eyebrow địa danh & trạng thái (`20%` / `Đã mở` / dấu triện thực địa), tiêu đề serif (`Lora` / `Newsreader`), 2 dòng trích dẫn và chân thẻ tác giả + biểu cảm hình học sơn mài (0 ảnh AI `.webp`, không cướp thao tác cuộn dọc trên Mobile).
3. **Tab 3 — Nút (+) Kể Chuyện**:
   - Giữ đúng trình tự 3 bước (`Bước 1: Địa điểm, Tỉnh/Thành & Vùng mờ 300–500m` → `Bước 2: Nguồn gốc câu chuyện` → `Bước 3: Soạn tiêu đề, nội dung 250–2.500 chữ & kiểm tra quy tắc`). Trên Desktop trình bày 2 cột tĩnh lặng (bên phải là trợ lý biên tập nội bộ).
4. **Tab 4 — Túi Ký Ức, Hộ Chiếu 34 Tỉnh, Tủ Hiện Vật 3D & Trạm Nhiệm Vụ**:
   - Gồm **4 phân đoạn** đồng bộ Mobile (`PocketScreen`) & Web (`Passport34View`):
     - *Túi Ký Ức*: toàn bộ truyện đã mở khóa hoặc đã lưu (hỗ trợ đọc Offline, thẻ `PerspectiveCard3D` + dấu mộc thực địa 0đ / Đốm Lửa, nút In Bưu Thiếp `9:16` lưu vào nhật ký bưu thiếp trong *Sổ Tay Hành Trình*, 0 ảnh AI `.webp`).
     - *Hộ Chiếu Dư Địa Chí 34 Tỉnh & `Medallion3D`*: chia **34 tỉnh/thành theo 3 miền (`15 Bắc · 11 Trung · 8 Nam`)**; **mỗi ô tỉnh hiển thị đúng họa tiết mộc bản `RegionalSealGlyph`** và phân biệt 3 bậc sáng (**Thực địa 0đ — Triện Son Ta**, **Đã đọc từ xa — Ánh Vàng Quỳ**, **Chưa khám phá — Sương mờ**). Chạm vào ô tỉnh mở **Modal Ấn Triện 3D (`Medallion3D` / `Medallion3DWeb`)** dựng bằng Three.js PBR xoay 360° hai mặt kèm nút *Mở Dư Địa Chí*, *In Bưu Thiếp* và *Bay tới bản đồ*.
     - *Tủ Hiện Vật 3D (`ArtifactCabinetView` / `ArtifactCabinetWeb`)*: trưng bày **12 hiện vật & di tích 3D** gắn điều kiện mở khóa 100% Phase 1A (độ sâu truyện, cung đường đèn lồng, thực địa, chuỗi ngày đêm); chạm vào hiện vật mở **`ArtifactInspectorModal`** xoay 360° trên bệ sơn mài, đọc thuyết minh văn hóa và nút **`Đặt vào AR`** (trên Mobile).
     - *Trạm Nhiệm Vụ (Đốm Lửa)*: chuỗi **7 ngọn đèn dầu** điểm danh hằng đêm (nối dây sáng giữa các đêm) và danh sách nhiệm vụ nhận *Đốm Lửa* miễn phí 0đ 1 chạm (Phase 1A không hiển thị quảng cáo thưởng; khách chưa đăng nhập được dẫn qua đăng nhập).
5. **Tab 5 — Hồ Sơ Lữ Khách, Sổ Tay Hành Trình & Ví Đốm Lửa**:
   - Bố cục 2 cột trên Desktop (1 cột trên Mobile): danh tính lữ khách, **Sổ Tay Hành Trình Lữ Khách (`JourneyNotebookView`)** tổng hợp danh hiệu lữ khách, mốc thành tựu 34 tỉnh / 3 miền / 5 cung đường / 12 hiện vật, nhật ký manh mối đã mở và kho Bưu Thiếp 9:16 đã lưu (lưu MMKV trên Mobile, React state trên Web — không dùng `localStorage`/`sessionStorage`), đổi chế độ Đêm Sơn Mài / Giấy Dó Cổ, **Ví Đốm Lửa** kèm sổ cái minh bạch và khu vực **Truyện của tôi**.
   - *Từ Phase 1B*: thêm số dư *Xu Vàng*, *Thẻ VIP* và **Creator Studio** đầy đủ (theo dõi *Ngọc Kể*, rút nhuận bút). Ở Phase 1A không hiển thị các mục này, kể cả dạng bị khóa.

---

## 3. Các Luồng Trải Nghiệm Quan Trọng Nhất (Key User Flows)

### 3.1. Luồng Xin Quyền Vị Trí OS & Tải Sẵn GPS Lên Bản Đồ 2D
> [!NOTE]
> Người dùng mở Bản Đồ cần thấy ngay vị trí thực của mình trên bản đồ địa lý 2D và khoảng cách tới các truyện lân cận, đồng thời vẫn kiểm soát được quyền riêng tư và không bị khóa app nếu từ chối GPS.

**Thiết kế chuẩn cho Nghe Kể**:
1. **Khi vào màn hình Bản Đồ (lần đầu mỗi phiên)**:
   - Kiểm tra trạng thái quyền vị trí nền trước (`When In Use`) của hệ điều hành.
   - Nếu đã cấp quyền: tự động tải sẵn tọa độ GPS mới nhất (nhanh từ bộ nhớ đệm gần nhất rồi cập nhật `Accuracy.Balanced`) vào đúng **1 biến phiên duy nhất** (`latestFix` — không lưu mảng lịch sử di chuyển) và căn mượt bản đồ 2D về quanh vị trí người dùng.
   - Nếu chưa xác định (`undetermined`) và chưa bị bỏ qua trong phiên hiện tại: gọi hộp thoại xin quyền vị trí khi đang dùng ứng dụng (`When In Use`) của OS để tải sẵn vị trí lên bản đồ 2D (tuyệt đối không xin quyền nền `ACCESS_BACKGROUND_LOCATION`).
2. **Khi người dùng bấm **"🧭 Quét quanh đây"** hoặc chạm vào 1 câu chuyện mà chưa cấp quyền**:
   - Nếu đang ở trạng thái từ chối tạm hoặc chưa cấp, hiện thẻ giải thích thân thiện (hoặc gợi ý **"Mở Cài đặt"** khi `!canAskAgain`) và tự động kiểm tra lại quyền khi app quay lại `active` từ Cài đặt hệ thống.
   - Nếu người dùng từ chối quyền vị trí: bản đồ 2D vẫn vận hành bình thường ở tọa độ mặc định, vẫn đọc thử 20% và mở khóa mọi truyện từ xa bằng **Đốm Lửa**.
3. **Bộ chọn tọa độ giả lập cho Staging (chỉ bật ở môi trường thử nghiệm)**:
   - Ở bản thử nghiệm (`__DEV__` hoặc `APP_ENV !== "production"`), thanh công cụ Bản Đồ có nút chọn **Giả lập GPS (Staging)** cho phép đặt tọa độ thử tại các điểm mốc Việt Nam (Hà Nội, Huế, Đà Nẵng, Hội An, Đà Lạt, TP.HCM, Cần Thơ) và dịch lệch `±120m` để kiểm thử mở khóa thực địa vs ngoài bán kính. Bản phát hành production hoàn toàn ẩn nút này và luôn chặn `is_mock`.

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

### 3.3. Thiết kế Chi tiết Màn hình Đọc Truyện (`Editorial Monograph Stage`) & Bình Luận Chống Lộ Kết
Bố cục đáp ứng theo chuẩn đọc sách tối giản (`Apple Books` / `Bear`) trên Desktop (cột chữ biên tập tập trung thoáng đãng, không chèn tranh AI `.webp`) và Mobile (kéo vuốt lò xo 1:1):
1. **Thanh tiến độ đọc mảnh `2px` màu Vàng Quỳ** sát mép trên + chọn đúng 3 chất liệu giấy chuẩn (`READER_THEMES`: **Giấy Dó** `#F7F3E8` · **Sáng** `#FFFFFF` · **Đêm Khuya** `#121417`) + chỉnh cỡ chữ `A− / A+` (`16–24pt`) + Lưu truyện + Menu `⋯` (Báo cáo / Chặn).
2. **Header Địa điểm & Tác giả (Thuần Typographic Monograph)**:
   - Dòng địa danh nhỏ: `Khu phố cổ Hội An, TP. Đà Nẵng · Vùng bán kính 250 m` *(tên tỉnh/thành theo địa giới 34 tỉnh; tuyệt đối không lộ tọa độ gốc)*
   - **Không gắn ảnh minh họa AI `.webp`** ở đầu bài, thẻ xem trước hay khung đọc; ưu tiên tiêu đề serif cỡ lớn (`Newsreader` trên Web / `Lora` `24pt Bold` trên Mobile), đường kẻ mảnh phân tách, mở đầu đoạn 1 bằng **Drop-Cap Son Ta** và thân bài serif rõ dấu tiếng Việt (`18pt` mặc định, giãn dòng `>= 1.5x`).
   - Thẻ tác giả + Nút `+ Theo dõi` + Nhãn khai báo (`Giai thoại truyền miệng` / `Tư liệu lịch sử` / `Sáng tác lấy cảm hứng`).
   - **Âm thanh qua Server (`LT_AUDIO_ENABLED = true` — v2.2)**: Đặt **Thanh Nghe Kể Audio** gọn dưới thẻ tác giả trên cả Mobile và Web `/demo`, cho phép phát/tạm dừng, tua và đổi **5 giọng kể vùng miền** qua stream server (`/api/v1/audio/stream/:id`); khi truyện đang `LOCKED`, audio toàn bài cũng bị khóa sau cổng Khai Ấn để không lộ 80% nội dung.
3. **Nội dung Truyện, Nghi Lễ Khai Ấn 3D (`WaxSeal3D` — `950ms`) & Lớp Lề Sách Dư Địa Chí**:
   - Nếu chưa mở khóa: Hiển thị 20% đầu → 3 dòng cuối tan êm vào sương mờ nhiều lớp (`FadeOverlay`, không dùng vạch skeleton giả chữ) → **Nghi lễ Khai Ấn 3D (`WaxSealHoldButton` trên Mobile / `WaxSealRitualWeb` trên Web)**: ấn sáp Son Ta 3D nghiêng và dâng vòng đồng nạp kín `0° → 360°` trong **`950ms`** (trên Mobile, ở trạng thái nghỉ dùng SVG nhẹ không tốn WebGL context; chỉ kích hoạt lớp phủ Three.js `WaxSeal3D` `interactive={false}` bên trong `Pressable` khi đang giữ/khai ấn rồi vỡ 6–8 mảnh sáp tứ diện 3D + tia lửa vàng), nhãn chuyển nhịp (*"Giữ để mở niêm phong..." → "Đang phá triện..." → "Đã khai ấn"*); thả sớm thu hồi mượt `220ms` và không mở khóa.
   - **Lựa chọn khả năng tiếp cận & Giảm chuyển động (`useReducedMotion` / `prefers-reduced-motion`)**: Bắt buộc hỗ trợ chạm 1 lần trực tiếp (`"Chạm để khai ấn"` khi bật Giảm chuyển động, kèm nút/phím `Space` / `Enter` hỗ trợ đọc màn hình ở mọi lúc) để không bao giờ khóa người dùng khỏi luồng mở khóa.
   - Hai lựa chọn mở khóa rõ ràng: *Giữ triện mở miễn phí 0đ khi trong bán kính thực địa* | *Giữ triện mở từ xa bằng Đốm Lửa*, kèm nút *Mở chỉ đường* khi ở ngoài bán kính. **Bảo mật tuyệt đối:** 80% toàn văn chỉ được tải và gắn vào DOM/React tree sau khi API mở khóa trả về thành công; tuyệt đối không render văn bản 80% ẩn bằng CSS hay opacity.
   - **Lớp Lề Sách Dư Địa Chí (`ReaderMarginalia`)**: Nút bật/tắt gọn trên đầu bài đọc mở các ghi chú bên lề về phương ngữ/từ cổ, bối cảnh di sản/dư địa chí của tỉnh, vị trí chặng trong Cung Đường Đèn Lồng (nếu có) và ghi chú không gian vùng mờ — chỉ tổng hợp từ siêu dữ liệu công khai và `PROVINCE_GAZETTEER_CATALOG`, **tuyệt đối không đọc hay làm lộ 80% thân bài khi truyện đang khóa**, kèm nút mở nhanh **Dư Địa Chí Tỉnh**.
   - Nếu đã mở khóa: Hiển thị liền mạch 100% văn bản + dòng **Nguồn tham khảo** (với truyện nhãn Tư liệu) + Con dấu Thực địa (nếu mở bằng GPS) + Dải 3 biểu cảm (`Cuốn hút`, `Hoài niệm`, `Rợn gáy`) + **Chia sẻ & In Bưu Thiếp `9:16`** + cụm **`NextStoryBreadcrumbs` ("Manh mối tiếp theo gần đây")** gồm 2–3 thẻ định hướng la bàn (`"320 m · Đông Bắc"`), danh mục và nhãn chặng kế tiếp / tỉnh mới (không ảnh `.webp`) để nối mạch đọc. *Từ Phase 1B*: thêm nút **"Mời trà Tác giả"** ở cuối bài.
4. **Khu vực Bình luận 2 Tầng**:
   - Tab *Cảm nhận chung* (Ai cũng xem được, không chứa tình tiết kết truyện).
   - Tab *Bàn luận sau khi đọc* (Có biểu tượng ổ khóa nhỏ nếu người dùng chưa mở khóa bài viết: *"Hãy mở khóa câu chuyện để tham gia bàn luận chi tiết cùng độc giả khác"*).

---

## 4. Trạng Thái Rỗng & Trải Nghiệm Gamification Nhỏ Nhưng Đắt Giá

- **Khi quét "Đi ngang Bỏ túi" ở khu vực vùng sâu chưa có ai viết truyện**:
  - Thay vì báo lỗi khô khan *"Không tìm thấy dữ liệu"*, hiển thị thông điệp truyền cảm hứng:
    *"Vùng đất dưới chân bạn vẫn đang giữ kín bí mật của riêng mình. Bạn có biết câu chuyện hay kỷ niệm nào về nơi đây không? Hãy trở thành **Người Khai Mở Đầu Tiên** của vùng đất này (+30 Đốm Lửa khi bài được duyệt)!"*
- **Con dấu Thu thập Thực địa (Stamp UI)**:
  - Những truyện mở bằng GPS thực địa sẽ có một **con dấu mộc đỏ mờ kiểu triện xưa** đóng nhẹ ở góc thẻ truyện (*"Thực địa chứng kiến"*), phân biệt đầy tự hào với những truyện mở từ xa tại nhà!
- **Hộ chiếu Vùng Đất (Sổ Dư Địa Chí 2 Trang)**:
  - Trình bày trên 2 lớp bề mặt lì giấy dó / sơn mài đen kèm huy hiệu vùng miền dạng vector/monogram thuần túy (không dùng ảnh `.webp`). Chia **34 tỉnh/thành theo 3 miền** (**15 Bắc Bộ · 11 Trung Bộ & Tây Nguyên · 8 Nam Bộ**) để tạo động lực hoàn thành từng chặng. Ô tỉnh đã mở khóa thực địa sáng lên bằng **ấn triện son ta chạm khắc nghiêng hữu cơ**, kèm dòng đếm *"7/34 tỉnh, thành đã đặt chân"* (chỉ hiển thị riêng với người dùng). Chạm vào một ô để bay ngay tới tỉnh đó trên Bản Đồ.

### 4.1. Bộ 6 Tính Năng Chữ Ký & Hệ 3D Giữ Chân (`TD-58` — Đồng bộ `apps/mobile` & Web `/demo` `Chronicle`)

1. **Bản đồ Nổi 2.5D/3D + Canh Giờ Việt Nam + Vùng Sương Mù Dư Địa Chí**: Hiển thị Canh Giờ thực tế (`Canh Tý / Sửu / Dần...` theo UTC+7) điều chỉnh sắc độ sương đêm nhẹ nhàng cùng chế độ `"Thắp đèn dần"` rọi sáng vòng tròn mờ `300m–500m` quanh truyện đã mở khóa và làm sáng trọn khối địa hình tỉnh đã mở thực địa (tính suy diễn từ `/me/pocket/ids` + `/me/passport` đối chiếu `display_geog`, tuyệt đối không lưu lịch sử di chuyển hay tọa độ gốc). Mobile mặc định nghiêng `28°` (có trụ ghim 3D), Web mặc định nghiêng `40°` (có `fill-extrusion` `chr-urban-pedestals`), cả hai chuyển về `0°` tức thời và tự phẳng dưới `useReducedMotion`.
2. **Nghi thức Gieo Quẻ Đêm 3D (`NightOracleDeck3D`) & Dấu Đêm Hôm Nay**: Bộ **3 lá quẻ (`Quẻ I · II · III`)** xòe quạt 3D (`-7° / 0° / +7°`) rút từ 3 tỉnh/thành khác nhau (ưu tiên truyện chưa mở khóa), lật `rotateY(180deg)` kèm vệt quét sáng vàng quỳ giữa nhịp lật (`±90°` hoán đổi opacity an toàn Android), nút `"Xóc lại ống quẻ"` và `"Đi tới câu chuyện"` (chỉ hiển thị 20% hook, tắt thành crossfade `150ms` khi giảm chuyển động). Kết hợp nút 1 chạm **"Thắp Đèn Đêm Nay"** (yêu cầu đăng nhập `requireAuth` với khách vãng lai, không thưởng ảo cục bộ).
3. **5 Cung Đường Đèn Lồng (`5 Lantern Trails`)**: 5 hành trình văn hóa chọn lọc (*Đêm Thăng Long Quanh Hồ Gươm*, *Dấu Xưa Sông Hương*, *Đà Lạt Trong Màn Sương*, *Sài Gòn Đêm Mưa*, *Hải Trình Biển Đảo* gồm Hoàng Sa & Trường Sa) vẽ sợi chỉ vàng nét đứt tuần tự nối các chặng trên bản đồ kèm tiến độ `X/N chặng` và thanh điều hướng chặng kế tiếp (không dùng ảnh `.webp`; vẽ ngay lập tức không chuyển động khi giảm chuyển động).
4. **In Bưu Thiếp Ký Ức `9:16` (`1080×1920` Canvas PNG)**: Kết xuất bưu thiếp địa chí trực tiếp bằng Canvas 2D thuần túy (tấm nền & ấn triện vector, không dùng ảnh `.webp`), gồm tiêu đề, trích đoạn trong phạm vi 20% hook, địa danh mờ, ấn triện son và tải về PNG 1 chạm; kích hoạt `POST /stories/:id/share-event`.
5. **34 Ấn Triện Mộc Bản & Modal Xoay `Medallion3D`**: Đủ **34** tỉnh/thành theo `VIETNAM_PROVINCES` (`RegionalSealGlyph`, tuyệt đối không dùng `"63 tỉnh"` hay `"quận/huyện"`), chuỗi 7 ngọn đèn dầu điểm danh hằng tuần, và modal **`Medallion3D` / `Medallion3DWeb`** xoay 360° có quán tính phân biệt *"Thực địa 0đ (Triện Son Ta)"* với *"Đã đọc từ xa (Ánh Vàng Quỳ)"*.
6. **Manh Mối Tiếp Theo (`NextStoryBreadcrumbs`) & Chế độ Mobile 100% Immersive (`390×844`)**: Cuối trang đọc đã mở hiển thị 2–3 thẻ định hướng la bàn nối mạch đọc; trên `/demo` giữ khung `390×844` toàn phần chạy đủ 5 tab, `SpringBottomSheet`, Nghi lễ Khai Ấn `950ms` và thanh chủ quyền `Quần đảo Hoàng Sa (Việt Nam)` · `Quần đảo Trường Sa (Việt Nam)` luôn thông thoáng.

### 4.2. Kiến Trúc Tái Thiết Map 3D, Vật Thể 3D Three.js, Chế Độ AR & Khám Phá Đa Tầng (`TD-59`)

Đặc tả kỹ thuật & khung màn hình chi tiết nằm tại [`docs/ui-v2-zero/06-true-3d-ar-multilayer-spec.md`](./ui-v2-zero/06-true-3d-ar-multilayer-spec.md), đồng bộ 100% giữa `apps/mobile` và Web `/demo`:

| Tầng trải nghiệm | Mobile (`apps/mobile`) | Web `/demo` (`apps/web`) | Nguyên tắc an toàn & Phase 1A |
| :--- | :--- | :--- | :--- |
| **Bản đồ Map 3D thực thụ** | `VietnamMap3DCanvas` (Three.js WebGL2 nội tuyến qua `ThreeWebViewHost`, góc nghiêng `42°`, xoay `bearingDeg`, lưới DEM `80×108`, 34 khối tỉnh nổi, 8 địa danh 3D, cột đèn & ống cung đường 3D) + giữ nguyên lớp fallback SVG `28° / 0°`. | MapLibre `maxPitch: 58°` + `fill-extrusion` (`chr-province-plinths`, `chr-urban-landmarks-3d`) + `ChronicleThreeMapLayer` (`CustomLayerInterface` re-attach trên `style.load`). | Tự phẳng `0°` khi `reducedMotion`; nút bật/tắt `5` lớp bản đồ; luôn hiện **34 tỉnh** (không cấp huyện) và **Hoàng Sa – Trường Sa**. |
| **Hệ vật thể 3D tương tác** | `Medallion3D` (2 mặt chạm khắc `RegionalSealSvg`), `NightOracleDeck3D` (*Ống xóc quẻ tre 3D* + 3 thẻ lật), `WaxSeal3D` (nạp chỉ khi nhấn giữ), `Artifact3DViewer` (12 hiện vật). | `Medallion3DWeb`, `NightOracleModal`, `WaxSealRitualWeb`, `ArtifactCabinetWeb` dùng chung `ThreeCanvasHost` WebGL2 + giữ trọn DOM SSR/accessible. | 0 ảnh `.webp`; danh sách thẻ `PerspectiveCard3D` tiếp tục dùng RN `Animated`/CSS để bảo toàn ngân sách WebGL context. |
| **Chế độ AR Không gian** | `ArExplorerModal`: `expo-camera` (`CameraView`) + `expo-sensors` (`DeviceMotion` + `Magnetometer`) + WebView Three.js nền trong suốt cho *La bàn Kể Chuyện AR* & *Đặt Hiện Vật 3D*; fallback *Touch-Look AR* và *3D Studio*. | Nút xem mẫu 3D Studio trong Tủ Hiện Vật (không yêu cầu camera trên trình duyệt desktop). | Không xin quyền micro (`RECORD_AUDIO` bị chặn); không chụp/lưu ảnh; tắt hẳn `CameraView` khi đóng; chỉ dùng `latestFix` RAM & `display_geog` công khai. |
| **Dư Địa Chí 34 Tỉnh/Thành** | `ProvinceGazetteerSheet` mở từ bản đồ, Hộ chiếu hoặc màn đọc (địa hình/khí hậu, di sản, giai thoại, nghề thủ công/phương ngữ, 3–4 điểm mốc, ghi chú Hoàng Sa `48` / Trường Sa `56`). | `ProvinceGazetteerDrawer` đồng bộ 1:1 từ dữ liệu `PROVINCE_GAZETTEER_CATALOG` trong `@nghe-ke/shared`. | Chỉ số hóa 34 tỉnh/thành mới; không dùng `"63 tỉnh"` hay `"quận/huyện"`. |
| **Cung đường đa chặng & Tủ Hiện vật & Sổ Tay** | `TrailProgressBar` nâng cấp stepper chặng `I..V` + manh mối; `PocketScreen` thêm tab `"artifacts"` (*12 Hiện vật 3D*); `JourneyNotebookView` lưu lịch sử Bưu thiếp qua MMKV. | `LanternTrailBar` đa chặng; `Passport34View` thêm tab `"artifacts"`; `ChronicleProfileView` tích hợp *Sổ Tay Hành Trình* (state React). | 100% phi tiền tệ Phase 1A; không `localStorage`/`sessionStorage` trong `chronicle/**`; không lộ 80% thân bài trong Lề sách. |

---

## 5. Các Màn Hình Bổ Sung Ở Bản 1.1

Những màn hình bắt buộc phải có nhưng bản 1.0 chưa mô tả.

### 5.1. Đăng nhập (Production & Staging LAN / Cục bộ)
- Chỉ xuất hiện khi người dùng làm việc cần tài khoản (mở khóa, bỏ túi, theo dõi, ví, đăng truyện) hoặc khi chủ động bấm Đăng nhập trong Hồ Sơ. Xem bản đồ và đọc thử 20% không cần đăng nhập.
- **Production**: Hai nút ngang hàng **Tiếp tục với Apple** và **Tiếp tục với Google**; bên dưới là dòng chữ nhỏ dẫn tới Điều khoản sử dụng và Chính sách quyền riêng tư.
- **Staging / Kiểm thử nội bộ (`__DEV__` hoặc `APP_ENV !== "production"`)**:
  - Cho phép nhập/chỉnh địa chỉ **Máy chủ API thử nghiệm (LAN)** (ví dụ `http://<LAN_IP>:4000/api/v1`) và mã Reviewer để đăng nhập qua `POST /auth/reviewer-login`.
  - Hỗ trợ nút **"Vào ngay chế độ cục bộ (Không cần mạng)"** kích hoạt sandbox thử nghiệm cục bộ (`sessionMode = "sandbox"`) với đầy đủ 40 Đốm Lửa khởi đầu, mở khóa 20đ, quét GPS giả lập, Túi Ký Ức, Hộ Chiếu 34 tỉnh, Kể Chuyện, Dòng Chảy và Bình luận/Biểu cảm khi điện thoại không kết nối được API trên PC.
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
