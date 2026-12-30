# 09 — Nghiên Cứu Hành Vi Người Dùng, Chuẩn Đối Chiếu UX & Đặc Tả Tái Thiết Màn Hình Trọng Điểm (v2.2)

- **Phạm vi:** Milestone M0 (`UX Research, CUJs & Docs-First Spec`) cho `apps/mobile` (Expo 58 / React Native 0.88.1 — trọng tâm M3) và `apps/web` `/demo` (Chronicle — đồng bộ M4) trên nhánh `kiem-duyet/v2`.
- **Tài liệu liên quan:** `docs/04-prd-dac-ta-san-pham.md` (v1.4), `docs/06-thiet-ke-co-so-du-lieu-va-api.md` (v1.2), `docs/07-thiet-ke-ui-ux-va-luong-man-hinh.md` (v2.2), `MOBILE-DESIGN.md`, `.ux/cujs/CUJ-001..005`.
- **Bất biến bắt buộc (12 quy tắc `AGENTS.md`):**
  1. Phase 1A **0 tiền thật**: không Xu Vàng, không VIP, không Ngọc Kể, không quảng cáo thưởng.
  2. **34 tỉnh/thành mới của Việt Nam, không còn cấp huyện** (tuyệt đối không dùng `"63 tỉnh"` hay `"quận/huyện"`).
  3. **Chủ quyền Biển Đông:** luôn hiển thị **Quần đảo Hoàng Sa (Việt Nam)** & **Quần đảo Trường Sa (Việt Nam)** đúng tọa độ Biển Đông, không ghim/dải biển đè lên mặt phố khi phóng to.
  4. **Bảo mật dữ liệu:** không lộ tọa độ gốc, toàn văn 80% khi `LOCKED`, hay số điện thoại; không lưu lịch sử di chuyển GPS.
  5. **Kỹ thuật & Mỹ thuật:** 0 ảnh AI `.webp` trên thẻ/ngăn đọc/hồ sơ; không dùng `fontWeight`, `StyleSheet.absoluteFillObject`, `allowFontScaling={false}`, `#22c55e`, `#166534`.
  6. **Âm thanh theo hướng Server-Streamed (`LT_AUDIO_ENABLED = true`):** bật lại trình phát âm thanh truyền phát trực tiếp từ máy chủ API (tuyệt đối không nhúng toàn bộ kho `.m4a` vào gói APK).

---

## 1. Minh Bạch Công Cụ Nghiên Cứu (Mobbin MCP & Bộ Skill UX/UI Đã Cài)

### 1.1. Trạng thái Mobbin MCP (`mobbin_mobbin`)
Khi chạy kiểm tra trực tiếp `mobbin_mobbin` (`search_screens`) trong phiên M0 cho truy vấn màn hình bản đồ/khám phá/trình đọc & phát âm thanh, máy chủ MCP trả về nguyên văn:
> `Mobbin MCP requires a paid plan. Upgrade at https://mobbin.com/pricing?utm_source=antigravity&utm_medium=ai-assistant&utm_source_platform=mcp to continue.`

Theo đúng quy tắc trung thực của `mobbin/best-practices`, chúng tôi **dừng gọi lại Mobbin MCP, không suy diễn kết quả mới từ trí nhớ**, và chỉ kế thừa **các mẫu tham chiếu Mobbin đã kiểm chứng và ghi hồ sơ trước đó** trong `MOBILE-DESIGN.md` và `docs/ui-v2-zero/`:
- **`Bump` (Mobbin `2430882890`)**: bản đồ xã hội có cụm định vị gọn, thanh nổi ít tầng, giữ tỷ lệ thoáng mặt bản đồ làm sân khấu chính.
- **`Any Distance` (Mobbin `2332445419` / `1251801025` / `1824293906`)**: hệ ấn triện/huy chương 3D sưu tầm gắn địa lý và thẻ thành tựu có chiều sâu vật liệu lì.
- **`Corner` (Mobbin `2758626417`)**: thanh tab 5 mục phẳng lì không phát sáng, ngăn kéo bottom sheet 3 nấc lộ bản đồ ≥ 72%, thẻ địa điểm biên tập cô đọng.
- **`Apple Maps` / `Apple Books` / `AllTrails`**: thanh tìm kiếm 1 viên thuốc + chip lọc cuộn ngang; đọc truyện toàn màn hình chuẩn typography 3 nền giấy; phân tầng ngăn kéo xem trước địa danh và chỉ dẫn chặng đường.

### 1.2. Đối Chiếu Bộ Skill UI/UX Đã Cài (Áp Dụng Trực Tiếp Cho M3 & M4)
| Skill | Nguyên tắc cốt lõi rút ra cho đợt tái thiết Nghe Kể |
| :--- | :--- |
| **`mobile-taste`** & **`expo-native-ui`** | Chrome nhường sân cho nội dung (`CHROME LAGS CONTENT`); giữ vùng chạm tối thiểu `44×44pt` (`48dp` Android); danh sách dài dùng `FlatList`/ảo hóa thay `<ScrollView>.map`; tôn trọng `useReducedMotion()` và `allowFontScaling` mặc định; không dùng emoji thay icon điều hướng; `KeyboardAvoidingView` không che nút hành động. |
| **`expo-design-system`** | Một nguồn token duy nhất (`tokens.ts` + `design-system.ts`), tuyệt đối không phát sinh hệ thống màu/font thứ hai hay mã hex trôi nổi trong screen. |
| **`emil-design-eng`** | Phản hồi nhấn `scale(0.97)` trong `120–160ms` dùng `--ease-out` (`cubic-bezier(0.23, 1, 0.32, 1)`); popover phóng từ điểm chạm; hành động bàn phím tần suất cao (`⌘K` tìm nhanh) mở tức thì `0ms`; nghi thức nhấn giữ `WaxSeal` nạp tuyến tính có chủ đích và thu hồi nhanh (`200–220ms`) khi thả sớm; không dùng `scale(0)` hay `transition: all`. |
| **`design-taste-frontend`** & **`taste-copywriting`** | Móc tò mò phải rõ trong **3 giây đầu**; viết tiếng Việt tự nhiên, bỏ giọng "demo/kỹ thuật", giữ đúng động từ hành động trên nút (`"Mở khóa 0đ"` / `"Nghe kể"` / `"Đổi giọng"`), tránh dấu gạch ngang dài (`—`) lạm dụng trong câu nhãn ngắn. |
| **`interface-design`** & **`impeccable`** | Mỗi màn hình có đúng **1 tâm điểm thị giác**; giữ tỷ lệ bề mặt `60/30/10`; phân tầng bề mặt tối (`#121417` → `#161A22` → `#1C2026`) bằng đường viền mảnh `rgba`, không lạm dụng đổ bóng nặng hay viền kép. |
| **`ui-ux-pro-max`** & **`ux-heuristic-evaluation`** | Kiểm đủ 4 trạng thái dữ liệu (`loading / empty / error / content`); tương phản chữ thường `≥ 4,5:1`; bảng số dùng `tabular-nums`; rà soát 10 heuristic Nielsen (đặc biệt #1 Trạng thái hệ thống rõ khi đang stream audio/tìm địa danh, #3 Kiểm soát & thoát dễ dàng, #5 Phòng lỗi ở bước Kể Chuyện). |
| **`spec-cuj`** & **`awesome-design-md`** | Khóa 5 hành trình cốt lõi thành file `.ux/cujs/CUJ-001..005.md` chuẩn schema `1` để `audit-cuj` kiểm chứng độc lập sau khi M3/M4 hoàn tất; áp dụng kỷ luật *Editorial Apple Books + Cartographic Lacquer* cho không gian đọc và nghe. |

---

## 2. Nghiên Cứu Sở Thích, Xu Hướng, Thói Quen & Hành Vi Người Dùng Việt Nam

### 2.1. Bức Tranh Hành Vi Người Đọc & Người Nghe Kể Chuyện Địa Điểm Tại Việt Nam

1. **Bối cảnh tiêu thụ nội dung (Contextual Usage):**
   - **Khung giờ di chuyển (07:00–09:00 & 17:30–19:30):** Người dùng trẻ tại đô thị lớn (Hà Nội, TP.HCM, Đà Nẵng, Huế, Cần Thơ) thường mở app một tay khi ngồi xe buýt/tàu điện/chờ đèn hoặc đi bộ dạo phố cuối tuần. Yêu cầu: mọi thao tác chính (tìm, lọc, mở khay dưới, bấm phát/tạm dừng audio) phải nằm trong **vùng ngón cái (nửa dưới màn hình)**, không cần xoay ngang hay duỗi tay lên góc trên trái.
   - **Khung giờ đêm (21:30–00:30 — "Giờ Nghe Kể"):** Người dùng nằm thư giãn trong phòng tối, mắt mỏi sau một ngày nhìn màn hình sáng. Họ chuộng chế độ **Đêm Phố Cổ (`#121417`)** dịu mắt và có xu hướng **chuyển từ đọc chữ sang nghe giọng kể trầm ấm** khi bắt đầu truyện dài 1.000–2.500 từ.
   - **Tâm lý du lịch vi mô (Micro-tourism & City Walk):** Giới trẻ thích khám phá di tích, quán cổ, ngõ nhỏ quanh nơi ở hoặc khi đi công tác/du lịch ngắn ngày. Họ muốn nhìn ra ngay **bản đồ có nét vẽ địa danh quen thuộc (tiểu họa 2D)** và biết **"quanh đây 500m có chuyện gì mà mở 0đ được?"**.

2. **5 Đòn Bẩy Tâm Lý Quyết Định Tỷ Lệ Ở Lại & Mở Khóa:**
   - **Móc tò mò 3 giây đầu (3-Second Map Curiosity Hook):** Nếu mở app lên thấy nhiều nút cài đặt/biểu tượng lạ đè kín mặt bản đồ hoặc khay dưới chỉ ghi con số khô khan (*"11 câu chuyện"*), người dùng thoát ngay trong 5 giây. Móc đúng là: **1) Mặt bản đồ phố phường + tiểu họa 2D thoáng ≥ 72%** + **2) Khay "Quanh bạn" hiện ngay tiêu đề truyện, khoảng cách thực và 1–2 dòng mở đầu khơi gợi**.
   - **Đỉnh tò mò Zeigarnik ở mốc 20% + Nghi lễ Khai Ấn `WaxSeal`:** Đoạn đọc thử 20% (80–300 từ, ngắt đúng cuối câu) tan dần qua `FadeOverlay` tạo thôi thúc hoàn tất câu chuyện. Khi `WaxSealHoldButton` biến thao tác mở khóa thành **nghi lễ nhấn giữ 950ms** (có đường 1 chạm cho `useReducedMotion`), hành vi mở 0đ thực địa hoặc dùng 20 Đốm Lửa mang cảm giác bóc phong thư cổ thay vì trả phí khô khan.
   - **Hiệu ứng đa giác quan với Audio kể chuyện 5 giọng vùng miền:** Độc giả Việt Nam có gắn bó cảm xúc rất mạnh với **chất giọng vùng miền khớp đúng bối cảnh câu chuyện** (giọng Bắc trầm khi nghe chuyện Phố Cổ Hà Nội, giọng Huế/Trung khi nghe chuyện Sông Hương, giọng Nam Trầm/Miền Tây khi nghe chuyện Sài Gòn – ĐBSCL). Việc cho phép **đổi giữa 5 giọng vùng miền (`bac-nam`, `bac-nu`, `trung`, `nam-tram`, `mientay-nu`) ngay trong trình phát** và giữ vị trí đang nghe theo tỷ lệ thời gian (`seekRatio`) tạo trải nghiệm "chỉ cần đổi giọng là thấy ngay chất riêng" mà không bắt nghe lại từ đầu.
   - **Khám phá >1.000 địa danh & 34 tỉnh/thành không quá tải (Progressive Disclosure):** Khi dữ liệu tăng từ ~180 lên **>1.000 địa danh** khắp 34 tỉnh/thành, nếu vẽ hết nhãn và tiểu họa ở mọi mức zoom sẽ gây **chồng chữ (label collision)** và tụt khung hình Android. Giải pháp hành vi bắt buộc: **phân tầng zoom + gom cụm theo priority + cắt khung nhìn (viewport culling)**, kết hợp thanh tìm kiếm bỏ dấu tiếng Việt (`đ → d`) trả kết quả tức thì (< 50ms) phân nhóm rõ `Địa danh · Tỉnh/TP · Phường/Xã · Đường/Phố · Truyện`.
   - **Động lực sưu tầm Hộ Chiếu 34 tỉnh (Endowed Progress):** Chia 34 tỉnh thành 3 miền (**15 Bắc · 11 Trung · 8 Nam**) kèm **8 họa tiết mộc bản** và **12 hiện vật 3D** giúp người mới dễ đạt mốc đầu tiên (1/8 Nam Bộ hoặc 1 tỉnh sáng đèn), duy trì vòng lặp *Đọc/Nghe → Nhận Đốm Lửa/Triện → Lần theo manh mối tiếp theo*.

### 2.2. Những Ma Sát UX Cần Sửa Trong Đợt Tái Thiết M3 (`apps/mobile`) & M4 (`apps/web` `/demo`)

Qua đối chiếu mã nguồn hiện tại (`MapScreen.tsx`, `MapSearchBox.tsx`, `PreviewSheet.tsx`, `ReaderScreen.tsx`, `PocketScreen.tsx`, `ProfileScreen.tsx`, `MainTabsLayout`, `ChronicleWorkspace.tsx`, `ChronicleReaderStage.tsx`, `RadioAudioPlayer.tsx`), có **6 điểm ma sát ưu tiên cao** cần xử lý đồng bộ ở M3 và M4:

1. **Âm thanh đang bị khóa cứng (`LT_AUDIO_ENABLED = false`) và bản mẫu cũ phụ thuộc ổ đĩa cục bộ web demo:** Người dùng không nghe được truyện/Radio trên app Mobile lẫn `/demo`. Cần mở `LT_AUDIO_ENABLED = true` trên cả hai nền tảng, nối trực tiếp vào **API Audio Stream trên Server** (`/api/v1/audio/catalog`, `/api/v1/audio/stream/:id` hỗ trợ HTTP `Range 206`, `/api/v1/stories/:idOrSlug/audio-meta`), tuyệt đối không nhồi file `.m4a` vào APK.
2. **Bản đồ & Tìm kiếm >1.000 địa danh dễ rối hoặc giật nếu không phân tầng:** Cần khung tìm kiếm có chip lọc nhanh loại kết quả (`Tất cả · Địa danh · Tỉnh/TP · Truyện`), hiển thị rõ thuộc tỉnh nào trong **34 tỉnh/thành**, có trạng thái đang tìm / rỗng có gợi ý bay nhanh, và cơ chế viewport culling + zoom-tier cho >1.000 địa danh & tiểu họa 2D SVG trên cả `VietnamAntiqueVectorMap`, `VietnamGeoMap2D` và `ChronicleMapStage`.
3. **Khay dưới Bản Đồ & Nút nổi cạnh rìa phải cần thoáng hơn cho thao tác 1 tay:** Trên Mobile, giữ vùng bản đồ mở tối thiểu `72%` khi khay ở nấc `collapsed`; thanh tìm kiếm + chip lọc gọn `<= 104px`; tách rõ 2 nút **Khám Phá** và **Cài Đặt**; khi đang phát audio từ bản đồ hoặc trình đọc, hiển thị **Mini Audio Bar** mảnh (cao `≤ 56px`, nằm gọn phía trên tab bar hoặc bên dưới thanh top bar trên Web) để không che nút `Đọc thử 20%` hay danh sách ghim.
4. **Chuyển đổi mượt giữa Đọc & Nghe trên `PreviewSheet` / `ReaderScreen` / `ChronicleReaderStage`:** Đặt **Trình phát Audio gọn (`StoryAudioBar`)** ngay dưới phần meta đầu truyện (sau khi `LT_AUDIO_ENABLED = true`), có nút Play/Pause `44×44pt`, thanh tua có nhãn thời gian `tabular-nums`, bộ chọn nhanh **5 giọng vùng miền**, trạng thái `Đang tải từ máy chủ` / `Mất kết nối — thử lại`, và đồng bộ chỉ phát **1 luồng audio duy nhất** tại một thời điểm (không chồng tiếng).
5. **Thống nhất nhãn Điều hướng Chính 5 Tab:** Khóa tên và thứ tự 5 tab trên cả Mobile và Web `/demo`: **`Bản Đồ · Bảng Tin · Kể Chuyện · Túi Ký Ức · Hồ Sơ`**, phản hồi chuyển tab tức thì (`animation: "none"`), giữ trạng thái từng tab và hỗ trợ quay lại nhất quán trên Android/Web.
6. **Khả năng tiếp cận & Trạng thái biên:** Đầy đủ `accessibilityLabel`, `accessibilityRole`, `accessibilityState` cho nút Play/Pause, chọn giọng, khóa/mở ấn sáp; tôn trọng `useReducedMotion()` và cỡ chữ hệ thống (không `allowFontScaling={false}`).

---

## 3. Đặc Tả Tái Thiết 5 Luồng Chính (M3 `apps/mobile` & M4 `apps/web` `/demo`)

### 3.1. Luồng 1 — Bản Đồ Khám Phá (>1.000 Địa Danh + Tiểu Họa 2D SVG)
- **Tâm điểm:** Sân khấu bản đồ cổ chiếm `≥ 72%` chiều cao màn hình Mobile (`collapsed` sheet) và `100%` nền khung nhìn Desktop `1440×900` (dock trái thu gọn được).
- **Cụm điều khiển trên (`<= 104px` trên Mobile / `52px` `ChronicleTopBar` trên Web):** Ô tìm kiếm 1 chạm + nút `?` hướng dẫn mũi tên + dải chip lọc thể loại (`Tất cả · Văn hóa · Phố phường · Bí ẩn`) và nhảy nhanh đô thị.
- **Cụm điều khiển bên phải (vùng ngón cái thuận tiện):** `Ngọn Đèn Lữ Khách` (GPS `latestFix`), `+ / − / VN` (zoom & toàn cảnh 34 tỉnh + Hoàng Sa/Trường Sa), **Khám Phá** (*Thắp Đèn*, *Quẻ Đêm 3D*, *Cung Đường*, *Dư Địa Chí*, *Radio Đêm Khuya*), và **Cài Đặt** (*Giao diện Giấy Dó / Đêm Phố Cổ*, *3 Phong cách Bản đồ cổ*, *Lớp bản đồ*, *GPS thử nghiệm*, *Hướng dẫn*).
- **Quy tắc hiển thị >1.000 địa danh & tiểu họa 2D SVG:**
  - *Zoom 4–7.5 (Toàn quốc):* Hiển thị cụm tỉnh 34 tỉnh/thành + các địa danh biểu tượng cấp quốc gia (`priority >= 90`) + **Quần đảo Hoàng Sa (Việt Nam)** & **Quần đảo Trường Sa (Việt Nam)** luôn rõ nét, không chồng chữ.
  - *Zoom 7.6–12.5 (Vùng / Tỉnh):* Cắt theo bounding box khung nhìn + lề 15% (`viewport culling`), hiện tối đa `28` tiểu họa 2D SVG ưu tiên theo `priority` trong vùng nhìn để giữ 60fps trên Android CPU-only và trình duyệt SwiftShader.
  - *Zoom 12.6+ (Đô thị / Phố ngõ):* Hiện toàn bộ tiểu họa 2D trong vùng nhìn, các ghim truyện riêng lẻ, vòng bán kính vùng mở khóa `100–500m` và tắt hẳn các dải nhãn nổi có nguy cơ đè mặt phố.
- **Khay dưới ("Quanh bạn"):** Phân đoạn gọn (`Gần nhất · Mở 0đ · Nổi bật`), thẻ biên tập dọc không `.webp`, có huy hiệu nhỏ `Có giọng kể` nếu truyện có audio trên server.

### 3.2. Luồng 2 — Tìm Kiếm >1.000 Địa Danh Việt Nam (`MapSearchBox` & `ChronicleSearchModal`)
- **Trạng thái rỗng khi chạm ô tìm:** Hiện 10 địa danh gợi ý nhanh đại diện Bắc–Trung–Nam–Biển Đảo (bao gồm Hoàng Sa, Trường Sa) dưới dạng chip gọn (`minHeight: 36pt`, `hitSlop` đủ `44pt`).
- **Tìm kiếm tức thì trên máy (Offline-first):** `searchPlaces(query)` khớp không dấu (`đ/Đ → d`) qua **>1.000 địa danh** trong `VIETNAM_FAMOUS_PLACES_CATALOG`, **34 tỉnh/thành** (gồm cả tên cũ trước sáp nhập ở `mergedFrom` để người dùng quen tên cũ vẫn tìm đúng tỉnh mới), phường/xã và truyện.
- **Phân loại trực quan:** Mỗi dòng kết quả hiện tối đa 2 dòng chữ (`Tên địa danh` + `Tỉnh/TP trong 34 tỉnh · tóm tắt`) và 1 nhãn loại màu chuẩn token (`Địa danh` Vàng Quỳ, `Tỉnh/TP` Vàng Quỳ, `Phường/Xã` Chàm, `Đường/Nơi` Chàm, `Câu chuyện` Son Ta).
- **Tìm đường phố trực tuyến bổ sung:** Sau `250ms` debounce nếu có mạng và gõ `>= 2` ký tự, gọi thêm nguồn địa chỉ phạm vi Việt Nam (`lat 8.1..23.5`, `lng 102.1..117.5`), **làm sạch mọi chữ `"Quận/Huyện"`** nếu dữ liệu OSM cũ trả về và quy chiếu về tỉnh đúng trong **34 tỉnh/thành**.
- **Trạng thái không tìm thấy:** Thông điệp gợi ý ngắn gọn + 3 chip gợi ý gần nhất, không im lặng.

### 3.3. Luồng 3 — Xem Trước 20% & Nghi Lễ Khai Ấn `WaxSeal` (`PreviewSheet` & `ReaderScreen` / `ChronicleReaderStage`)
- **Không lộ toàn văn & Không `.webp`:** Trước khi mở khóa, API chỉ trả `hook_preview` (20%, 80–300 từ). Ngăn kéo `PreviewSheet` và màn `ReaderScreen` dùng thẻ biên tập thuần chữ (`Lora` / `Newsreader`), 1 vạch màu danh mục `3px` và monogram mã tỉnh.
- **Rõ quyền lợi ngay tầm mắt:** Banner khoảng cách bằng ngôn ngữ tự nhiên (`"Bạn đang ở trong vùng kể chuyện — mở miễn phí 0đ"` màu Chàm `#2A5C55` / `#8CBAB2`, hoặc `"Cách khoảng 4,2 km — mở bằng 20 Đốm Lửa"`).
- **Nghi lễ Khai Ấn `WaxSeal` (`950ms`):**
  - Trạng thái nghỉ: hiển thị ấn sáp SVG nhẹ (0 WebGL context thừa).
  - Khi nhấn giữ (`holding`): kích hoạt lớp phủ `WaxSeal3D` (`interactive={false}`) + vòng đồng nạp tuyến tính `0° → 360°`, chữ chuyển nhịp *Giữ để phá niêm phong → Đang khai ấn*. Thả sớm thu hồi mượt `220ms` (`--ease-out`), không mở khóa, không trừ Đốm Lửa.
  - Khi đủ `950ms` (hoặc chạm 1 lần khi bật `useReducedMotion()`): nổ mảnh sáp, gọi API mở khóa với `Idempotency-Key`, sau đó mới fetch và hiển thị 80% thân bài còn lại tại đúng vị trí đang đọc.
- **Cuối bài đã mở:** Hiện nguồn tham khảo (nếu là Tư liệu), 3 biểu cảm hình học, nút **Bưu Thiếp `9:16`**, **Lề sách Dư Địa Chí**, **Bình luận 2 tầng** (tầng Bàn luận mở khóa ngay sau khi sở hữu truyện) và **Manh mối tiếp theo**.

### 3.4. Luồng 4 — Trình Phát Âm Thanh Server-Streamed & Đổi 5 Giọng (`StoryAudioPlayer` / `RadioAudioPlayer`)
- **Nguyên tắc đóng gói APK:** **Không** bundle thư mục audio `.m4a` vào `apps/mobile/assets/` hay APK. Toàn bộ âm thanh nằm trên máy chủ API (`/api/v1/audio/...`), app Mobile và Web `/demo` lấy metadata và stream qua HTTP (`Range: bytes=...` / `206 Partial Content`), lưu đệm tạm trên RAM/cache OS của trình phát.
- **Điểm vào tự nhiên trên UI:**
  1. **Trong trang đọc `ReaderScreen` / `ChronicleReaderStage`:** Đặt thanh **Nghe Kể Audio** ngay dưới header tác giả. Khi truyện chưa mở khóa (`LOCKED`), nếu truyện có bản audio, **chỉ cho phép nghe đoạn giới thiệu/đọc thử hoặc khóa phần nghe trọn vẹn cùng cổng Khai Ấn** (tuyệt đối không để lộ 80% nội dung qua audio khi truyện đang khóa!). Khi đã mở khóa (`UNLOCKED` / `OWN`), cho phép phát trọn bài.
  2. **Trong ngăn Khám Phá → Radio Đêm Khuya (`RadioAudioModal` / `RadioAudioPlayer`):** Danh sách tập kể chuyện đêm khuya & 5 giọng kể vùng miền lấy từ `GET /api/v1/audio/catalog`, phát trực tiếp từ `GET /api/v1/audio/stream/:id` (kết nối `http://192.168.1.192:4000/api/v1` ở môi trường kiểm thử LAN hoặc cấu hình `API_URL` / `NEXT_PUBLIC_API_URL`).
  3. **Thanh Mini Audio Bar:** Khi người dùng thu gọn hoặc chuyển sang xem Bản Đồ / Bảng Tin trong lúc audio đang phát, hiện 1 thanh nổi siêu gọn (`48–54px`) ngay trên thanh tab gồm: tiêu đề đang phát (1 dòng), tên giọng hiện tại, nút Play/Pause (`44×44pt`) và nút Đóng (`44×44pt`).
- **Bộ đổi 5 giọng vùng miền (`bac-nam`, `bac-nu`, `trung`, `nam-tram`, `mientay-nu`):**
  - 5 nút pill rõ nhãn (`Bắc Nam · Bắc Nữ · Trung · Nam Trầm · Miền Tây`), trạng thái chọn đánh dấu bằng `aria-pressed` / `accessibilityState={{ selected }}` + viền Vàng Quỳ.
  - Khi đổi giọng lúc đang phát: ghi nhớ tỷ lệ tiến độ (`currentTime / duration`), tạm dừng luồng cũ (chống phát chồng 2 giọng), nạp URL stream giọng mới từ server, tự động tua đến vị trí tương ứng và phát tiếp; hiển thị trạng thái `"Đang chuyển giọng..."` trong lúc buffer.
- **Xử lý lỗi & ngoại tuyến:** Nếu mất mạng hoặc server chưa có file cho giọng vừa chọn, hiển thị thông báo thân thiện + nút `"Thử lại"` ngay trong card audio (không `Alert.alert`, không crash), văn bản truyện vẫn đọc bình thường.
- **Công nghệ Mobile:** Dùng `AudioWebViewHost` (chạy HTML5 `<audio>` không giao diện trong `react-native-webview` có sẵn, stream trực tiếp từ `/api/v1/audio/stream/:id` với **0 module native C++/CMake mới** như `expo-av`/`expo-audio` để bảo toàn bản build Windows CMake/APK và không xin quyền micro `RECORD_AUDIO`); giữ `apps/web/src/components/demo/RadioAudioPlayer.tsx` đồng bộ với API catalog/stream server.

### 3.5. Luồng 5 — Điều Hướng Chính 5 Tab, Kể Chuyện, Túi Ký Ức, Hộ Chiếu 34 Tỉnh & Hồ Sơ
- **5 Tab cố định:** `Bản Đồ` · `Bảng Tin` · `Kể Chuyện` · `Túi Ký Ức` · `Hồ Sơ`.
- **Tab 2 (`Bảng Tin`):** 3 luồng (*Quanh bạn · Đang theo dõi · Thịnh hành*), giải thích trực quan qua nút `?`, dải *Thắp Đèn Đêm Nay* & *Quẻ Đêm*, lọc 34 tỉnh & 3 danh mục, thẻ `PerspectiveCard3D` không `.webp`, hỗ trợ `RefreshControl` và kéo tải thêm.
- **Tab 3 (`Kể Chuyện`):** Wizard 3 bước có thanh tiến trình rõ ràng (*1. Vùng đất 300–500m → 2. Nguồn gốc → 3. Nội dung 250–2.500 từ*); kiểm tra luật cứng Tầng 1 (`checkTier1HardRules`) tô sáng đoạn vi phạm (SĐT, số định danh, biển số, số nhà kèm điều tiếng) ngay trước khi cho bấm Gửi; `KeyboardAvoidingView` giữ nút Tiếp tục / Gửi luôn nhìn thấy khi mở bàn phím; tự lưu nháp offline theo giờ Việt Nam (`UTC+7`).
- **Tab 4 (`Túi Ký Ức`):** 4 segment (*Đã mở · Hộ Chiếu 34 · Hiện vật 3D · Nhiệm vụ*), nút mở *Sổ Tay Hành Trình*, lưới 34 tỉnh theo 3 miền (`15 Bắc · 11 Trung · 8 Nam`) mở `Medallion3D`, 12 hiện vật 3D mở `ArtifactInspectorModal`, chuỗi 7 ngọn đèn dầu (chỉ tính nhiệm vụ Phase 1A, không quảng cáo thưởng).
- **Tab 5 (`Hồ Sơ`):** Danh tính lữ khách, tóm tắt *Sổ Tay Hành Trình* & *Hộ Chiếu X/34*, Ví Đốm Lửa (`balance / 300` + sổ cái), cài đặt giao diện & 3 phong cách bản đồ cổ có nút `?`, cấu hình máy chủ LAN ở bản thử nghiệm, và `Quyền riêng tư & Xóa tài khoản` (có xác nhận gõ lại tên).

---

## 4. Hợp Đồng Kỹ Thuật & Ràng Buộc Cho M1–M4

| Hạng mục | Yêu cầu bắt buộc cho các Milestone tiếp theo |
| :--- | :--- |
| **M1 (Server Audio API)** | Triển khai `GET /api/v1/audio/catalog`, `GET /api/v1/audio/stream/:id` (HTTP 206 Range + Path Traversal safe allowlist + 404/416 chuẩn), `GET /api/v1/stories/:idOrSlug/audio-meta` (chỉ trả URL stream đầy đủ khi đã mở khóa hoặc trả đoạn preview hợp lệ nếu `LOCKED`). Không đọc tọa độ gốc. |
| **M2 (>1.000 Địa danh & SVG 2D)** | Mở rộng `VIETNAM_FAMOUS_PLACES_CATALOG` và `ANTIQUE_LANDMARK_VIGNETTES` lên **> 1.000 địa danh** phủ đủ **34/34 tỉnh/thành** + Hoàng Sa & Trường Sa, mỗi địa danh có tiểu họa 2D vector SVG hợp lệ (0 `.webp`), chuẩn hóa chỉ số `minZoom` / `priority` để tránh chồng lấp. |
| **M3 (`apps/mobile` UI/UX & Audio)** | Bật `LT_AUDIO_ENABLED = true`, tích hợp trình phát audio stream từ server + đổi 5 giọng + Mini Audio Bar, áp dụng viewport culling cho >1.000 tiểu họa SVG, tinh gọn UI/UX 5 luồng theo mục 3, bảo toàn toàn bộ bất biến RN 0.88.1 (không `fontWeight`, không `StyleSheet.absoluteFillObject`, không `allowFontScaling={false}`, không `#22c55e`/`#166534`, APK không chứa kho audio). |
| **M4 (`apps/web` `/demo` Sync)** | Bật `LT_AUDIO_ENABLED = true`, đồng bộ `RadioAudioPlayer` & `ChronicleReaderStage` gọi API server `/api/v1/audio/*`, đồng bộ bản đồ & tìm kiếm >1.000 địa danh + 2D SVG vignettes trên `/demo`, kiểm tra trực tiếp Chromium CPU-only (`--use-gl=angle --use-angle=swiftshader --disable-gpu`). |
