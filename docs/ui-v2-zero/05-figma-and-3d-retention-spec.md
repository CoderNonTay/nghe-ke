# Nghe Kể TD-58 — Đặc Tả Figma, Chiều Sâu 3D & Kiến Trúc Giữ Chân Người Dùng (Phase 1A)

> [!IMPORTANT]
> **Cập nhật kế thừa (`TD-59` — 26/12/2026)**: Tài liệu này là hồ sơ gốc của đợt `TD-58` (2.5D/3D thuần RN `Animated` + MapLibre `fill-extrusion`). Phần nâng cấp lên **Map 3D thực thụ (DEM nội tuyến + Three.js WebGL2 / MapLibre `CustomLayerInterface`)**, **Hệ vật thể 3D tương tác thật (Three.js PBR)**, **Chế độ AR không gian trên Mobile (`expo-camera` + `expo-sensors`) & Fallback 3D Studio**, và **Hệ thống Khám phá Đa tầng (Dư Địa Chí 34 tỉnh, Cung đường đa chặng, Tủ Hiện vật 3D, Sổ Tay Hành Trình, Lề sách Dư Địa Chí)** được đặc tả đầy đủ tại **[`06-true-3d-ar-multilayer-spec.md`](./06-true-3d-ar-multilayer-spec.md)**.

Tài liệu thiết kế trước code (`AGENTS.md` #1) cho đợt tái thiết **`TD-58`**, khắc phục triệt để hai thái cực của `TD-56` (ảnh AI `.webp` tĩnh lặp lại) và `TD-57` (hộp văn bản 2D phẳng đơn điệu), đưa Nghe Kể sang hệ thống bản đồ nổi 2.5D/3D, vật thể 3D tương tác xúc giác và 5 vòng lặp giữ chân người dùng trong ranh giới **Phase 1A không tiền thật**.

---

## 1. Hồ Sơ Thiết Kế Figma Đã Kiểm Chứng (Milestone M0 — Trước Khi Lập Trình)

- **File Figma**: *Nghe Kể — Spatial 3D & Retention System (Mobile + Web)*
- **URL**: `https://www.figma.com/design/21qavLtDZ2yAT34K8EqVUv`
- **File Key**: `21qavLtDZ2yAT34K8EqVUv`

### 1.1. Cấu trúc Trang, Component & Màn hình
| Hạng mục | Node ID | Tên chuẩn trong Figma | Ghi chú thiết kế |
| :--- | :---: | :--- | :--- |
| **Trang 1** | `0:1` | `01 · Design Tokens & 3D Components` | Biến màu *Đêm Sơn Mài* / *Giấy Dó* + *Chàm Cổ / Chàm Sương*, phân tách typography Mobile (`Lora` + `Be Vietnam Pro`) & Web (`Newsreader` + `Literata` + `Be Vietnam Pro`), bộ 4 component 3D lõi. |
| **Component** | `1:98` | `PerspectiveCard3D` | Thẻ nghiêng 3D phản ứng chạm/trỏ (`±6°`), dải phản chiếu ánh đồng và vạch danh mục mảnh, 0 ảnh AI `.webp`. |
| **Component** | `1:107` | `Medallion3D` | Huy hiệu ấn triện 3D hai mặt (mặt trước chạm khắc mộc bản vùng miền, mặt sau dư địa chí 34 tỉnh & trạng thái mở khóa), xoay kéo 360° có quán tính. |
| **Component** | `1:116` | `NightOracleDeck3D` | Bộ 3 thẻ sơn mài xòe quạt (`-7° / 0° / +7°`), lật `rotateY(180deg)` kèm vệt quét vàng quỳ giữa nhịp lật. |
| **Component** | `1:127` | `WaxSeal3D` | Ấn sáp Son Ta 3D giữ `950ms` (ấn nghiêng `rotateX`, vòng nạp đồng kép, vỡ 4 mảnh 3D khi khai ấn, fallback 1 chạm cho `useReducedMotion`). |
| **Trang 2** | `1:3` | `02 · Mobile 390×844 — Focus` | Trọng tâm chính `apps/mobile` qua 7 màn hình chuẩn `390×844`. |
| **Mobile M1** | `2:2` | `M1 Bản Đồ 3D + Dấu Đêm + Cung Đường Đèn Lồng` | Địa hình 2.5D nghiêng `28°` (có nút `3D / 2D`), đèn sương mù tỉnh sáng, ghim 3D đứng thẳng, dải *Thắp Đèn Đêm Nay* + *Gieo Quẻ Đêm*, Hoàng Sa – Trường Sa luôn sáng rõ. |
| **Mobile M2** | `2:36` | `M2 Nghi Lễ Gieo Quẻ Đêm 3D` | 3 thẻ quẻ từ 3 tỉnh khác nhau, 20% hook không lộ toàn văn, nút *Xóc lại ống quẻ* & *Đi tới câu chuyện*. |
| **Mobile M3** | `2:54` | `M3 Đọc Thử 20% + Khai Ấn Sáp Son 3D` | Drop-Cap Son Ta, sương mờ 3 dòng cuối (`FadeOverlay`), cổng *Thực địa 0đ* / *20 Đốm Lửa* qua `WaxSeal3D`. |
| **Mobile M4** | `2:64` | `M4 Đọc Trọn Vẹn + Manh Mối Tiếp Theo` | 100% văn bản, triện *Thực địa* vs *Từ xa*, dải biểu cảm, nút *In Bưu Thiếp 9:16*, và 2–3 thẻ *Manh mối tiếp theo* kèm hướng la bàn + khoảng cách. |
| **Mobile M5** | `2:78` | `M5 Dòng Chảy 3D Depth Feed` | Thanh *Dấu Đêm Hôm Nay* + *Quẻ Đêm*, 3 luồng (*Quanh bạn / Đang theo dõi / Thịnh hành*), thẻ `PerspectiveCard3D`. |
| **Mobile M6** | `2:116` | `M6 Túi Ký Ức + Hộ Chiếu 34 Tỉnh + Ấn Triện 3D Quay` | 34 tỉnh/thành (`15 Bắc · 11 Trung · 8 Nam`) dùng 8 họa tiết mộc bản `RegionalSealGlyph`, modal xoay `Medallion3D`, chuỗi 7 ngọn đèn dầu. |
| **Mobile M7** | `2:156` | `M7 Kể Chuyện 3 Bước + Hồ Sơ Lữ Khách` | Trình soạn 3 bước (vùng mờ 300–500m, nguồn gốc, kiểm tra luật cứng) + Ví Đốm Lửa (0 tiền thật) & Quyền riêng tư. |
| **Trang 3** | `1:4` | `03 · Web Chronicle 1440×900` | Đồng bộ `/demo` Chronicle trên Desktop `1440×900`. |
| **Web W1** | `2:180` | `W1 Chronicle 3D Atlas (40° Pitch + Extrusion + Dock)` | Bản đồ MapLibre góc nghiêng mặc định `40°` (toggle `0°`), khối nổi `fill-extrusion` đô thị (`chr-urban-pedestals`), Hoàng Sa – Trường Sa sắc nét. |
| **Web W2** | `2:205` | `W2 Split Reader + Wax Seal 3D + Next Clues` | Đọc biên tập tập trung, `WaxSealRitualWeb` 3D, *Manh mối tiếp theo* cuối bài. |
| **Web W3** | `2:215` | `W3 Passport 34 + Medallion 3D Modal + 9:16 Postcard` | Hộ chiếu 34 tỉnh, modal xoay `Medallion3DWeb`, xem trước & tải PNG `9:16`. |
| **Web W4** | `2:223` | `W4 Night Oracle 3D Fan + Feed 3D Grid` | Xòe quạt 3D `rotateY(180deg)` và lưới thẻ `Dòng Chảy` nghiêng theo con trỏ (`--chr-mx`, `--chr-my`). |

### 1.2. Biên bản kiểm tra trực quan (`get_screenshot`) tại M0
- Sau khi dựng xong 3 trang trên Figma, đã gọi `get_screenshot` trực tiếp lên các khung trọng tâm (`M1`, `M2`, `M6`, `W1`, `W3`) để rà lỗi thực tế:
  - Vá lỗi tràn/cắt biên (*clipping*) nhãn chủ quyền Biển Đông trên `M1` và `W1` bằng vùng đệm an toàn trên mép đáy/thanh HUD.
  - Sửa khoảng cách (*spacing*) và tương phản nền thẻ nổi trên `M2` và `M6` (thống nhất *Chàm Sương Sáng* `#8CBAB2` cho chữ thực địa trên nền tối `#161A22` / `#1C2026`, thay cho sắc xanh lá cũ).
  - Cân chỉnh lại độ sâu đổ bóng và góc nghiêng `±7°` của `NightOracleDeck3D` trên `M2` & `W4` để 3 lá quẻ tách lớp rõ ràng, không đè chữ tiếng Việt có dấu.

---

## 2. Tổng Hợp Nghiên Cứu Tham Chiếu `C:\dev\open-ui`

Quá trình thiết kế đối chiếu trực tiếp các mẫu giao diện và chuyển động thực tế trong `C:\dev\open-ui`:
1. **`Bump` (`2430882890`)**: Cơ chế *Scratch Map / Illuminated Territory* — vùng chưa khám phá chìm trong sương mờ đêm, mỗi câu chuyện mở khóa hoặc tỉnh đặt chân tạo vùng sáng đèn ấm tức thì trên bản đồ, chuyển việc sưu tầm rời rạc thành cảm giác sở hữu lãnh thổ ký ức.
2. **`Any Distance` (`2332445419`, `1251801025`, `1824293906`)**: Vật thể kỷ niệm 3D có thể **cầm, kéo và xoay 360°** (`Medallion3D`) với viền vát kim loại, ánh phản chiếu di chuyển theo góc nghiêng và mặt sau khắc hồ sơ chi tiết — giải quyết sự khô cứng của các ô chữ `Hộ Chiếu` 2D cũ.
3. **`Corner` (`2758626417`)**: Tổ chức điểm địa điểm theo **Cung đường / Danh sách chọn lọc có tiến độ (`X/N chặng`)** và manh mối tiếp nối gần kề, biến 400 ghim rời rạc thành hành trình có đầu có cuối.
4. **`Apple Maps` (`2771494592`), `Apple Books` (`2434745365`), `AllTrails`, `Bear`, `Ahead` (`2837131402`), `Airlearn` (`2382245206`, `1161649420`), `Bevel` (`2774863327`)**: Ngăn kéo lò xo 3 nấc giữ thoáng bản đồ, nhịp đọc sách tinh giản không rác thị giác, chuỗi thắp đèn hằng ngày và phản hồi xúc giác vật lý.

---

## 3. Kiến Trúc 5 Vòng Lặp Giữ Chân Người Dùng (100% Phase 1A — 0 Tiền Thật)

Nguyên nhân người dùng rời app sau 1–2 lần đọc ở bản cũ gồm: cạn `40 Đốm Lửa` chào mừng mà không thấy nút điểm danh ngày (bị chôn 2 chạm trong Tab 4); người đọc từ xa thấy `0/34` Hộ Chiếu; cuối bài đọc là ngõ cụt; và 400 ghim rời rạc thiếu mục tiêu ngắn hạn. `TD-58` giải quyết bằng 5 vòng lặp khép kín chạy hoàn toàn trên dữ liệu và API Phase 1A hiện hữu (logic thuần đặt tại `packages/shared/src/retention/`):

| # | Vòng lặp | Cơ chế & Động lực hành vi | Bất biến Phase 1A & Quyền riêng tư |
| :-: | :--- | :--- | :--- |
| **1** | **Dấu Đêm Hôm Nay & Quẻ Đêm 3D** | Đưa nút 1 chạm **"Thắp Đèn Đêm Nay"** (chuỗi 7 đêm `+5 Đốm Lửa/ngày`, `+25` ngày 7) và **"Gieo Quẻ Đêm 3D"** (3 lá từ 3 tỉnh ưu tiên truyện chưa mở) ra ngay Tab 1 (`Bản Đồ`) & Tab 2 (`Dòng Chảy`). | Gọi `POST /quests/DAILY_CHECKIN/claim` + `wallet_apply`. **Khách (`user === null`)** đi qua `requireAuth` (tuyệt đối không cộng Đốm Lửa giả trên máy; chỉ server `wallet_apply` hoặc `sessionMode === "sandbox"` cấp thưởng). Chỉ hiện 20% hook. |
| **2** | **Vùng Sương Mù Dư Địa Chí** | Tỉnh chưa đặt chân phủ sương đêm trầm; mở khóa truyện bất kỳ rọi sáng vòng đèn ấm (`300–500m`) quanh `display_geog`, còn mở thực địa thắp sáng trọn khối địa hình tỉnh (`"X/34 tỉnh sáng đèn"`). | Tính thuần túy từ giao của `unlockedStoryIds` (`/me/pocket/ids`) + `passportEntries` (`/me/passport`) với `display_geog` công khai. **Không lưu lịch sử vị trí GPS, không đọc `raw_submitted_geog`.** Khách thấy 0 vùng sáng. |
| **3** | **5 Cung Đường Đèn Lồng** | 5 tuyến chuyên đề (*Đêm Thăng Long Quanh Hồ Gươm*, *Dấu Xưa Sông Hương*, *Đà Lạt Trong Màn Sương*, *Sài Gòn Đêm Mưa*, *Hải Trình Biển Đảo* gồm Hoàng Sa & Trường Sa), mỗi tuyến 3–5 chặng có vệt chỉ vàng nối chặng và tiến độ `X/N chặng`. | Sinh tất định trong `@nghe-ke/shared` từ `display_geog` công khai. Hoàn tất chặng I kéo mạch sang chặng II–V (hiệu ứng Zeigarnik). |
| **4** | **Tủ Ấn Triện 3D & Bưu Thiếp 9:16** | Chạm 1 trong 34 tỉnh mở **`Medallion3D`** xoay 360° phân biệt rõ **"Thực địa 0đ (Triện Son Ta)"** và **"Đã đọc từ xa (Ánh Vàng Quỳ)"**, kèm xuất **Bưu Thiếp 9:16** (`1080×1920`). | Phủ đủ **34 tỉnh/thành** (`15 Bắc · 11 Trung · 8 Nam`). Nút chia sẻ gắn `POST /stories/:id/share-event` cho nhiệm vụ `SHARE_CARD` (`+5 Đốm Lửa`). |
| **5** | **Manh Mối Tiếp Theo Sau Khi Đọc** | Cuối truyện đã mở khóa hiện 2–3 thẻ *Manh mối tiếp theo* kèm hướng la bàn (`Bắc`, `Đông Bắc`, ...) và khoảng cách tính từ `display_geog`, ưu tiên chặng kế tiếp của Cung Đường hoặc tỉnh chưa sáng đèn. | Tính tất định trong `@nghe-ke/shared` chỉ từ `display_geog`, không lộ tọa độ gốc, biến phiên đọc đơn lẻ thành chuỗi 3–5 truyện. |

---

## 4. Kiến Trúc 3D An Toàn Trên Android APK & Đồng Bộ Web `/demo`

### 4.1. Mobile (`apps/mobile`) — Chuẩn Android 60fps & RN 0.88.1

> [!NOTE]
> **Ghi chú nâng cấp `TD-59`**: Quy định không cài `three` và `react-native-webview` bên dưới thuộc phạm vi **`TD-58`** và đã được thay thế tại **[`06-true-3d-ar-multilayer-spec.md`](./06-true-3d-ar-multilayer-spec.md)** (cho phép dùng `three` WebGL2 đóng gói nội tuyến trong `react-native-webview` kết hợp `expo-camera` + `expo-sensors`, đồng thời giữ nguyên lệnh không cài `react-native-reanimated`, `react-native-gesture-handler`, `expo-gl` và không chạy `expo prebuild --clean`). Lớp fallback RN `Animated` + SVG của `TD-58` vẫn được giữ lại làm lớp dự phòng tức thì khi bật `useReducedMotion` hoặc WebGL2 không khả dụng.
- **Ràng buộc build (`C:\dev\android-toolchain`)**: Giữ nguyên `react-native` `0.88.1`, `expo` `~58.0.26`, `react-native-svg` `15.16.0`, `react-native-mmkv` `4.3.2`. **Tuyệt đối không cài** `react-native-reanimated`, `react-native-gesture-handler`, `expo-gl`, `three`, hay `react-native-webview`; **không chạy** `expo prebuild --clean` để bảo toàn `apps/mobile/android/` (CMake đường dẫn ngắn `../../../.tmp/c0` và `usesCleartextTraffic="true"`).
- **Động cơ 3D thuần RN**: Dùng 100% `Animated` (`useNativeDriver: true`), `PanResponder`, và `react-native-svg` (kèm guard `?.` cho Vitest Node mock).
- **Quy tắc ma trận 3D trên Android**:
  1. Trong mọi mảng `transform` có `rotateX` / `rotateY`, `{ perspective: <number> }` **bắt buộc đứng đầu**.
  2. Với vật thể lật 2 mặt (`Medallion3D`, `NightOracleDeck3D`), chuyển đổi mặt trước/sau bằng `opacity` nội suy quanh ngưỡng `±90deg` (`[89, 90, 91]`) thay vì chỉ dựa vào `backfaceVisibility: "hidden"` (dễ nháy trên một số GPU Android).
  3. **`PerspectiveCard3D` không được cướp thao tác cuộn**: dùng theo dõi chạm thụ động (`onStartShouldSetPanResponder: () => false`, `onMoveShouldSetPanResponder: () => false`, hoặc phản hồi nhấn `Pressable`) để không bao giờ chặn `FlatList`, `ScrollView`, `SpringBottomSheet` hay `TactilePressable`.
- **Bản đồ 2.5D/3D `VietnamGeoMap2D` (`pitchMode: "3d" | "flat"`)**: Giữ nguyên tên export `VietnamGeoMap2D` để tương thích ngược; mặc định `"3d"` (`28°` nghiêng, toggle `0°` tức thời và tự phẳng khi `useReducedMotion()` bật); dựng lớp đế nổi 3D dưới đường bao 34 tỉnh, vùng sáng đèn Fog-of-War, vệt chỉ vàng Cung Đường Đèn Lồng, và ghim 3D dựng thẳng ngoài `<Svg>` có thân trụ đổ bóng. Nhãn `Quần đảo Hoàng Sa (Việt Nam)` và `Quần đảo Trường Sa (Việt Nam)` luôn giữ thẳng đứng, tương phản cao, không bị cắt ở mọi mức nghiêng/zoom.
- **Màu *Chàm* đạt chuẩn WCAG AA & Font**: Thay toàn bộ `#22C55E` / `#166534` bằng *Chàm Cổ* `#2A5C55` (nền ngày `#F7F3E8`/`#FFFDF9`, tương phản ~6,9:1) và *Chàm Sương Sáng* `#8CBAB2` cho cặp chữ/nền đêm `#121417`/`#1C2026` (~7,8:1) kết hợp `#4B7F78` cho viền/tô không phải chữ. Mobile giữ nguyên `Lora` + `Be Vietnam Pro` trong `_layout.tsx`.
- **Âm thanh**: `LT_AUDIO_ENABLED = false`, `RadioAudioPlayer.tsx` giữ nguyên trong repo và không render.

### 4.2. Web `/demo` (`apps/web/src/components/chronicle/`) — Đồng Bộ 3D & SwiftShader
- **MapLibre 3D mặc định `40°` (`CHRONICLE_FOCUS_PITCH = 40`, toggle `0°` và tự phẳng khi `reducedMotion`)**: Bổ sung lớp `fill-extrusion` cho khối mốc đô thị **`chr-urban-pedestals`** (`14–36m`, sinh đa giác quanh tọa độ landmark từ `manifest.json`, không nâng khối công viên) và đế tỉnh **`chr-province-plinths`** đặt dưới `provinces-line`, `rivers` và `sovereignty-labels` để đường biên 34 tỉnh & Hoàng Sa / Trường Sa luôn sắc nét trên SwiftShader WebGL.
- **Font Web & *Chàm***: Tự host `Newsreader` + `Literata` + `Be Vietnam Pro`; đồng bộ `--chr-jade` / `--chr-cat-life` sang `#2A5C55` / `#8CBAB2` / `#4B7F78` (0 `#22c55e`/`#166534`).
- **Tương tác 3D CSS & Bất biến**: Thẻ `StoryDiscoveryDock` / `ChronicleFeedView` nghiêng theo con trỏ với vệt sáng `--chr-mx`, `--chr-my` (chỉ biến đổi `transform` GPU); `Medallion3DWeb` xoay kéo 360° trong `Passport34View`; `ChronicleReaderStage` có *Manh mối tiếp theo*; giữ 0 `transition: all`, 0 `!important`, 0 `scale(0)`, 0 `ease-in`, 0 URL ngoài, và `LT_AUDIO_ENABLED = false`.
