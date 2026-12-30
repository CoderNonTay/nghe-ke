# MOBILE-DESIGN.md — Nghe Kể Mobile Design System & Architecture

> **Cập nhật v2.3 (30/12/2026) — Nguồn chân lý duy nhất: [`docs/DESIGN_RULES.md`](./docs/DESIGN_RULES.md) (`TD-68`).**
> - **Mặc định khi mở app lần đầu:** **Giấy Dó (Sáng)** `#F6F1E7`, bề mặt `#FDFBF7` / `#EFE8DA`, mực nho `#1E1915`, chữ phụ `#6B6056`, nhấn Son ta `#9E3B28`, kẻ ngang `rgba(30,25,21,0.08)`.
> - **Đêm Phố Cổ (Tối):** Tông nâu mực / gỗ mun ấm `#14110F`, bề mặt `#1D1815` / `#26201C`, chữ `#EFE7DA` / `#A39688`, nhấn vàng đồng ấm `#C98A3A` (cấm slate/navy & `#F59E0B`).
> - **Anti-AI Slop:** Xóa tour 11 bước (`WelcomeGuideModal`) thay bằng 1 dòng gợi ý tự ẩn; tối đa 2 nút tròn phải trên Bản Đồ (`>= 75%` thoáng); 0 thẻ lồng thẻ; 1 thanh Audio Bar đồng bộ theme; bỏ banner `Dấu Đêm Hôm Nay / Quẻ Đêm 3D` khỏi `Feed`; lưới 2 cột tối giản cho Tủ Hiện Vật 3D; ẩn debug IP sau chạm 5 lần số phiên bản; hợp nhất 1 nguồn số Hộ Chiếu 34 tỉnh.
> - **Ghi chú:** Mọi quy tắc thiết kế & animation cũ học từ `suite.vita.day` đã vô hiệu hóa. Các mục bên dưới chỉ còn giá trị tham khảo kỹ thuật (RN 0.88.1 invariants, cấu trúc 5 tab).

## 1. App Read & Dials

```
APP READ: Location-anchored Vietnamese folklore & cultural history social app ("True 3D Spatial Cartographic Monograph")
for Vietnamese readers and urban explorers — grounded in Figma (`21qavLtDZ2yAT34K8EqVUv`, frame blueprint in `06-true-3d-ar-multilayer-spec.md`) & `C:\dev\open-ui` (`Bump` `2430882890`, `Any Distance` `2332445419`/`1251801025`/`1824293906`, `Corner` `2758626417`, `Apple Maps`, `Apple Books`, `AllTrails`)
over a tactile lacquer/do-paper depth hierarchy (`Giấy Dó` `#F7F3E8` / `Đêm Phố Cổ` `#121417` + *Chàm Cổ/Sương* `#2A5C55` / `#4B7F78` / `#8CBAB2`) with zero decorative AI `.webp` art on cards, readers, gazetteer, or artifact cabinet;
Expo 58 + Expo Router + React Native 0.88.1 hosting:
  - Offline Three.js (`^0.188.0`) WebGL2 engine via `ThreeWebViewHost` (`react-native-webview`) for True 3D Vietnam DEM Map (`VietnamMap3DCanvas`, `42°` default tilt, bearing orbit, 34 extruded province slabs, 3D landmarks, 3D lantern trails), True 3D PBR Objects (`Medallion3D`, `NightOracleDeck3D` + *Ống xóc quẻ 3D*, `WaxSeal3D`, `Artifact3DViewer`), and Sensor-Tracked Spatial AR (`ArExplorerModal` using `expo-camera` + `expo-sensors`),
  - Full RN `Animated` + `PanResponder` + `react-native-svg` (`28°` / `0°`) and 3D Studio fallback layers when `useReducedMotion()` is enabled or WebGL/camera is unavailable,
  - Synchronized 1:1 with Web `/demo` (`Chronicle` 40°/max 58° MapLibre + `ChronicleThreeMapLayer` `CustomLayerInterface` + Three.js 3D objects + Mobile 100% Immersive `390×844`).
platforms: iOS first-class · Android first-class (`app-release.apk` via `C:\dev\android-toolchain`) · web `/demo` Mobile 100% Immersive mode
posture: unified-brand (Antique Lacquer & Do-Paper Monograph + 5-Layer Phase 1A Exploration System)
audio: LT_AUDIO_ENABLED = true (server-streamed via /api/v1/audio/catalog & /api/v1/audio/stream/:id; zero full-catalog .m4a bundling into APK; 5 regional voices; unlocked stories only for full narration)
places_and_vignettes: >1,000 famous places across 34 provinces + Hoang Sa & Truong Sa with 2D vector SVG vignettes + zoom-tier & viewport culling (zero .webp art)
offline: PocketScreen offline reading + pre-compiled 34-province cartography & `80×108` DEM grid + >1,000 offline place search index + 24+ story staging sandbox fallback (`sessionMode = "sandbox"`)
```

- **`DESIGN_EXPRESSION: 9`** — Bản sắc địa chí sơn mài có chiều sâu 3D thực thụ (`VietnamMap3DCanvas` địa hình DEM & thềm lục địa Biển Đông + 34 khối tỉnh nổi + 8 di tích/hải đăng 3D, `Medallion3D` đồng/vàng/sơn mài chạm khắc 2 mặt, `NightOracleDeck3D` kèm *Ống xóc quẻ tre 3D*, `WaxSealHoldButton` vỡ 6–8 mảnh sáp tứ diện 3D, `Artifact3DViewer` 12 hiện vật văn hóa trên bệ sơn mài, `ArExplorerModal` không gian); giữ `PerspectiveCard3D` phản ứng chạm nhẹ thụ động không cướp cuộn và loại bỏ hoàn toàn ảnh AI `.webp` và sắc xanh lá `#22C55E`/`#166534`.
- **`MOTION_INTENSITY: 8`** — Chuyển động vật lý có lý do (`apps/mobile/src/theme/motion.ts`): xoay/nghiêng/phóng camera bản đồ 3D (`MAP_TRUE_3D_PITCH_DEG = 42`, `MAP_3D_PITCH_DEG = 28` cho fallback SVG), nghiêng chạm thụ động `±6°` không cướp cuộn trên `PerspectiveCard3D`, xoay kéo 360° trên `Medallion3D` & `Artifact3DViewer`, lắc ống xóc quẻ + lật 3D `180°` trên `NightOracleModal`, ngăn kéo 3 nấc lò xo `SpringBottomSheet` (`collapsed` mặc định giữ `≥ 72%` bản đồ thoáng), nghi thức **Khai Ấn `WaxSealHoldButton` (`HOLD_TO_UNLOCK_DURATION_MS = 950`)**, chuyển về phẳng/tĩnh/3D Studio tức thời theo `useReducedMotion` và tạm dừng `rAF` qua `paused` khi WebView khuất màn hình.
- **`VISUAL_DENSITY: 4`** — Thoáng, nhịp biên tập sách/tạp chí cổ điển (`Apple Books` / `Bear`); giữ thanh nổi trên bản đồ `≤ 104px` và `≥ 72%` bản đồ thoáng ở nấc `collapsed` (`≥ 65%` ở nấc `peek`); mọi thao tác chính đặt trong vùng ngón cái; vùng chạm tối thiểu `44×44pt` (`48dp` Android).

## 2. Nav Read (Khớp cứng `docs/07` mục 2)

```
NAV READ
platforms: iOS + Android (+ Web `/demo` Mobile 100% Immersive mode)
tabs (5): Bản Đồ · Bảng Tin · Kể Chuyện · Túi Ký Ức · Hồ Sơ
app/
  (tabs)/
    index        Bản Đồ     — `VietnamAntiqueVectorMap` (MapLibre Vector Tiles + 3 antique styles `woodblock`/`inkwash`/`hybrid` + `AntiqueUserBeaconGlyph`) + `VietnamGeoMap2D` offline SVG fallback (`0°` locked for main map) + `>1,000` famous places & 2D SVG vignettes with zoom-tier + viewport culling + `MapSearchBox` (`34` provinces incl. mergedFrom, `>1,000` places, online street search sanitized) + `ExplorerToolsSheet` (Thắp Đèn, Quẻ Đêm 3D, Cung Đường, Dư Địa Chí, Radio Đêm Khuya) + `MapSettingsSheet` (`?` help per setting) + `WelcomeGuideModal` 10-step coach-mark tour + `SpringBottomSheet` (`collapsed` default >= 72% map) + persistent Mini Audio Bar (`<= 54px` when streaming) + Hoàng Sa/Trường Sa in East Sea (never overlapping zoomed streets)
    feed         Bảng Tin   — Editorial Monograph list (`StoryFeedCard` inside non-stealing `PerspectiveCard3D`, 3px category bar, zero `.webp`) + `Dấu Đêm` streak & `Quẻ Đêm` strip + 3 streams (`Quanh bạn · Đang theo dõi · Thịnh hành`) + `?` explainer + category/34-province filters
    compose      Kể Chuyện  — 3-step ceremonial wizard (blurred 300m–500m location · origin · 250–2500 word story) + 34-province picker + inline Tier-1 validation
    pocket       Túi Ký Ức  — 4 Segments (`PocketTabSection = "pocket" | "passport" | "artifacts" | "quests"`):
                              1. Đã mở khóa (`PerspectiveCard3D`, zero `.webp`, 9:16 Postcard -> saves `PostcardArchiveItem` in MMKV)
                              2. Hộ chiếu 34 tỉnh (`PassportGrid` with `RegionalSealSvg` 8 woodcuts -> tap opens `Medallion3D` 360° upright `CircleGeometry` spin modal + `Xem Dư Địa Chí` trigger)
                              3. Hiện vật 3D (`ArtifactCabinetView` -> 12 Phase 1A cultural artifacts -> tap opens `ArtifactInspectorModal` 360° Three.js viewer)
                              4. Trạm Nhiệm Vụ (7 oil-lamp flame streak + non-monetary daily quests)
                              + Quick link to `JourneyNotebookView`
    profile      Hồ Sơ      — `SealAvatar` SVG crest + `JourneyNotebookView` summary & launcher + Đốm Lửa summary (Phase 1A only) + LAN/Sandbox status (`parseEnv` LAN `http://` in preview) + theme & 3 antique map style selectors with `SettingHelpRow` `?` + `Quyền riêng tư & Xóa tài khoản`
  story/[id]                — Full Editorial Monograph reader (`FadeOverlay` 20% mist veil → `WaxSealHoldButton` idle SVG / active `WaxSeal3D` 950ms 6–8 shard shatter → Drop-Cap serif reader, zero `.webp` + server-streamed `StoryAudioBar` with 5 regional voice switcher gated behind unlock + toggleable `ReaderMarginalia` Dư Địa Chí layer + `ProvinceGazetteerSheet` shortcut + `NextStoryBreadcrumbs` + 2-tier comments)
  truyen/[slug]             — Deep link parity (works offline via sandbox fallback)
modals:
  - `RadioAudioModal` (server-streamed `/api/v1/audio/catalog` & `/api/v1/audio/stream/:id`, 5 regional voices, single active stream)
  - `NightOracleModal` (Three.js *Ống xóc quẻ tre 3D* + 3 fanned/flipped 3D slips + RN cross-gate fallback)
  - `Medallion3D` Province Inspection Modal (Three.js dual-sided PBR bronze/gold/slate coin with upright `CircleGeometry` + RN fallback)
  - `ArtifactInspectorModal` (Three.js `Artifact3DViewer` 12 cultural artifacts on lacquer plinth)
  - `WelcomeGuideModal` (10-step spotlight & SVG arrow coach-mark tour)
sheets:
  - `ProvinceGazetteerSheet`, `JourneyNotebookView`, `PreviewSheet`, `SpringBottomSheet`, `ReaderSettingsSheet`, `ProvincePickerSheet`, `ExplorerToolsSheet`, `MapSettingsSheet`
android back: default pop everywhere; tab switches use animation: "none" (peers never slide)
```

## 3. Token Architecture & Hard Invariants

1. **Color Tokens & Surface Layers (`apps/mobile/src/theme/tokens.ts` + `design-system.ts`)**:
   - **Khóa nền gốc đồng bộ Splash (`app.config.ts`)**: `THEME_TOKENS.night.background === "#121417"` (*Đêm Phố Cổ*) và `THEME_TOKENS.day.background === "#F7F3E8"` (*Giấy Dó*). Mọi cặp trong `TEXT_ON_BACKGROUND_PAIRS` phải đạt `>= 4.5:1` WCAG AA.
   - **Thống nhất bảng màu *Chàm* (0 xanh lá `#22C55E` / `#166534`)**: `secondaryField`, `jadeSignal`, `STREET_LIFE`, `userGpsDot` và `story-artwork.ts` bắt buộc dùng **Chàm Cổ `#2A5C55`** (trên nền ngày `#F7F3E8`/`#FFFDF9`, ~6,9:1), **Chàm Sương Sáng `#8CBAB2`** (cho cặp chữ/tín hiệu `night.secondaryField` trên `#121417`/`#1C2026`, ~7,8:1) và **Chàm Sương `#4B7F78`** (chỉ dùng cho viền/tô không phải chữ).
   - **Bảng vật liệu *Sơn Mài Đêm Sương* (`SURFACE_LAYERS` & `ELEVATION`)**:
     - *Đêm (`night`)*: `lacquerDeep: "#0A0D12"`, `lacquerPlate: "#161A22"`, `goldHairline: "rgba(201,155,86,0.28)"`, `waxCrimson: "#A83429"`, `jadeSignal: "#4B7F78"` (tô/viền) · `"#8CBAB2"` (chữ/tín hiệu), `oilLampGlow: "rgba(245,158,11,0.16)"`.
     - *Ngày (`day`)*: `doPaperDeep: "#ECE4D4"`, `doPaperPlate: "#FCF9F2"`, `brassHairline: "rgba(143,93,30,0.22)"`, `vermilionSeal: "#9A2D22"`, `jadeSignal: "#2A5C55"`.
   - **Khóa `READER_THEMES` (`useReaderPrefs.ts`)**: Giữ nguyên đúng 3 mã, nhãn và màu nền: `giay_do` (`"Giấy Dó"`, `#F7F3E8`), `sang` (`"Sáng"`, `#FFFFFF`), `dem_khuya` (`"Đêm Khuya"`, `#121417`).
   - **Tab bar & Ngôn ngữ chữ**: Tab bar dùng cố định 5 nhãn `["Bản Đồ", "Bảng Tin", "Kể Chuyện", "Túi Ký Ức", "Hồ Sơ"]`.
   - **Âm thanh truyền phát qua Server (`LT_AUDIO_ENABLED = true`)**: Xuất hằng số `LT_AUDIO_ENABLED = true` trong theme/motion; phát audio trực tiếp qua API `/api/v1/audio/catalog`, `/api/v1/audio/stream/:id` (`Range 206`) và `/api/v1/stories/:idOrSlug/audio-meta` bằng `AudioWebViewHost` (HTML5 `<audio>` headless trên `react-native-webview`, **0 module native âm thanh mới `expo-av`/`expo-audio`**, không xin `RECORD_AUDIO` và **tuyệt đối không đóng gói kho `.m4a` vào APK**). Đổi 5 giọng vùng miền giữ nguyên tỷ lệ tiến độ đang nghe; khóa audio toàn bài đối với truyện `LOCKED`.
   - **Hiển thị >1.000 địa danh & tiểu họa 2D SVG (`viewport culling`)**: Phân tầng zoom (zoom `4–7.5` chỉ hiện địa danh biểu tượng cấp quốc gia + Hoàng Sa/Trường Sa; zoom `7.6–12.5` cắt khung nhìn tối đa `28` tiểu họa ưu tiên theo `priority`; zoom `12.6+` hiện đủ tiểu họa trong vùng nhìn) giữ 60fps trên CPU-only.
2. **Typography, Three.js WebGL2 & React Native 0.88.1 Hard Invariants (`apps/mobile/src/theme/typography.ts`, `src/three/`)**:
   - **Serif (`Lora` / `Lora_700Bold`)** cho tiêu đề truyện và thân bài đọc dài (`18pt`, giãn dòng `>= 1.5x`).
   - **Sans (`BeVietnamPro` / `BeVietnamPro_600SemiBold`)** cho giao diện, tab (`["Bản Đồ", "Bảng Tin", "Kể Chuyện", "Túi Ký Ức", "Hồ Sơ"]`), chip, nhãn và số đếm (`tabular-nums`).
   - **BẤT BIẾN RN 0.88.1 & ANDROID APK (`C:\dev\android-toolchain`)**:
     - **KHÔNG** dùng `fontWeight` (độ đậm lấy qua tên family trong `THEME_TOKENS.fonts.*`).
     - **KHÔNG** dùng `StyleSheet.absoluteFillObject`.
     - **KHÔNG** dùng `allowFontScaling={false}` trên bất kỳ văn bản nào.
     - **KHÔNG** cài thư viện C++/CMake nặng dễ gãy NDK/Hermes (`react-native-reanimated`, `react-native-gesture-handler`, `expo-gl`, `@reactvision/react-viro`) và **KHÔNG** chạy `expo prebuild --clean` (bảo toàn đường dẫn ngắn Windows CMake `../../../.tmp/c0..cN`, `-DCMAKE_OBJECT_PATH_MAX=240`, và `usesCleartextTraffic="true"`).
     - **Kiến trúc 3D & AR thay thế (`TD-59`)**: Dùng `three` (`^0.188.0`) + `@types/three` được `tools/build-mobile-3d-bundle.mjs` tree-shake qua `esbuild` thành gói nội tuyến không gọi mạng ngoài (`apps/mobile/src/three/bundle-html.ts`), chạy trong `react-native-webview` (pure Java/Kotlin `androidx.webkit`) kết hợp module Expo SDK 58 Kotlin (`expo-camera` + `expo-sensors`).
     - **Kiểm soát ngân sách WebGL2 & Chạm**:
       1. `PerspectiveCard3D` trong danh sách luôn dùng RN `Animated` (không tạo WebView cho thẻ feed).
       2. `ThreeWebViewHost` nhận `interactive?: boolean` (khi `false` đặt `pointerEvents="none"` để `Pressable`/`ScrollView` cha nhận chạm/giữ/cuộn bình thường) và `paused?: boolean` (gửi `SET_PAUSED` dừng `requestAnimationFrame` khi modal mở hoặc chuyển tab).
       3. `WaxSealHoldButton` hiển thị SVG nhẹ ở trạng thái nghỉ và **chỉ nạp** lớp Three.js `WaxSeal3D` (`interactive={false}`) khi `phase === "holding" || phase === "committed"`.
       4. Mọi component 3D đều có fallback RN/SVG tức thì khi `useReducedMotion()` bật, lỗi WebGL hoặc chạy dưới Vitest Node mock; mọi mảng `transform` RN fallback chứa `rotateX`/`rotateY` vẫn đặt `{ perspective: <number> }` ở **vị trí đầu tiên** và dùng nội suy `opacity` quanh `±90deg`.
3. **Motion, Cartography, AR & Signature 3D/Multi-Layer Components (`apps/mobile/src/theme/motion.ts`, `src/three/`, `src/features/`)**:
   - **Zero Runtime AI `.webp` Art (`src/lib/story-artwork.ts`)**: Không render bất kỳ ảnh `.webp` AI nào lên thẻ truyện, ngăn xem trước, màn đọc, Túi Ký Ức, Hộ Chiếu, Dư Địa Chí hay Tủ Hiện Vật (`story-artwork.ts` chỉ cung cấp bảng màu vùng miền chuẩn Chàm/Sơn Mài & monogram typographic cho thẻ biên tập). `ReactionBar` dùng biểu tượng SVG/View hình học sơn mài thay cho emoji thô.
   - **`PerspectiveCard3D`**: Thẻ 3D phản ứng chạm nhẹ (`±6°` `rotateX`/`rotateY`, `scale: 0.97`, vệt sáng phản chiếu) dùng **theo dõi chạm thụ động không cướp responder** (`onTouchStart`/`onTouchMove`/`Pressable`) — tuyệt đối không cướp thao tác cuộn `FlatList`/`ScrollView`/`SpringBottomSheet` hay chặn chạm `TactilePressable`.
   - **`Medallion3D`**: Ấn triện 3D hai mặt dựng bằng Three.js PBR (`field_stamped` đồng/Son Ta `#A83429`, `remote_unlocked` vàng quỳ `#C99B56`, `unexplored` đá xám `#2A303C`) kèm bump map từ `RegionalSealSvg` và mặt sau hồ sơ tỉnh; giữ trọn fallback RN `Animated` + `PanResponder` 360° + nút `"Lật mặt sau"` và fallback tĩnh khi `useReducedMotion()` bật.
   - **`NightOracleModal` & *Ống xóc quẻ 3D***: Gồm ống tre sơn mài 3D lắc xóc quẻ (`±18°`) đẩy 3 lá quẻ `Quẻ I · II · III` xòe quạt và lật `180°` hiện tối đa 20% `hook_preview`; giữ fallback RN cross-gate `±90°`.
   - **`WaxSealHoldButton`**: Nghi thức nhấn giữ `HOLD_TO_UNLOCK_DURATION_MS = 950` ms với ấn sáp SVG ở trạng thái nghỉ và Three.js `WaxSeal3D` khi nhấn giữ (`interactive={false}`), vòng nạp đồng `0° → 360°`, nổ 6–8 mảnh sáp tứ diện 3D khi khai ấn, thu hồi mượt (`220ms`) nếu thả sớm, và đường nhấn 1 chạm khi `useReducedMotion()` bật (`accessibilityRole="button"`).
   - **`ArtifactCabinetView` & `ArtifactInspectorModal` (`Artifact3DViewer`)**: Trưng bày 12 hiện vật/di tích văn hóa 3D mở khóa phi tiền tệ trong Phase 1A (`ARTIFACT_CATALOG`), xoay 360° trên bệ sơn mài, kèm nút `"Đặt vào AR"`.
   - **`VietnamMap3DCanvas` & `VietnamGeoMap2D` (`MAP_TRUE_3D_PITCH_DEG = 42` / `MAP_3D_PITCH_DEG = 28` fallback) & R2 GPS Preload**:
     - Giữ nguyên tên export `VietnamGeoMap2D` và toàn bộ export/fallback SVG tương thích ngược (`clamp2DMapZoom`, `MAP_2D_MIN_ZOOM`, `MAP_2D_MAX_ZOOM`, `MAP_STAGE_PERSPECTIVE`, `resolveEffectivePitchDeg`, `projectStagePoint`, `StaticVietnamCartographyLayer`).
     - Khi `!reduceMotion` trên runtime thật, `VietnamGeoMap2D` khởi chạy `VietnamMap3DCanvas` (Three.js WebGL2 dùng `vietnam-dem-grid.json` `80×108` + 34 khối tỉnh nổi có lọc đa đảo chống lỗi tam giác hóa + 8 địa danh 3D + sương mù Sơn Mài + đèn Fog-of-War + ống cung đường 3D + cột đèn lồng + xoay `bearingDeg` & nút `N` + bộ chuyển 5 lớp `MapLayerVisibility`).
     - Khi mở Bản Đồ, `useLocationPermission.initializeOnMapMount` kiểm tra `expo-location`, tự động xin quyền `When In Use` tối đa 1 lần/phiên (không xin quyền nền) và tải sẵn `latestFix` duy nhất lên bản đồ; tự cập nhật lại khi quay về từ Cài đặt OS (`AppState`). Nếu bị từ chối, người dùng vẫn xem bản đồ 3D và mở khóa bằng Đốm Lửa bình thường.
     - Hỗ trợ staging Mock GPS (`StagingMockGpsSheet` chỉ hiện khi `__DEV__ || appEnv !== "production"`) và đăng nhập LAN + sandbox cục bộ (`sessionMode = "api" | "sandbox"` với `24+` truyện seed phủ 5 tuyến đèn lồng & 3 tỉnh Quẻ Đêm).
     - Giữ nguyên `INITIAL_FOCUS_CAMERA` (`center: [105.8542, 21.0285]`, `zoom: 12.2`), `DEFAULT_MAP_CAMERA` (`zoom: 5.2` toàn cảnh VN), `MIN_PIN_ZOOM = 14`, `CITY_CAMERA_PRESETS`, và thanh **Chủ quyền & La Bàn** luôn hiển thị `Quần đảo Hoàng Sa (Việt Nam)` và `Quần đảo Trường Sa (Việt Nam)` thẳng đứng, rõ nét ở mọi mức zoom, góc xoay và độ nghiêng.
   - **`ArExplorerModal` (Sensor-Tracked Spatial AR + 3D Studio Fallback)**:
     - Kiểm tra `checkArCapabilities()` (`Platform.OS !== "web"`, quyền `Camera`, `DeviceMotion.isAvailableAsync()`, `Magnetometer.isAvailableAsync()`, `!reduceMotion`).
     - Hỗ trợ *La bàn Kể Chuyện AR* (lọc từ tọa độ công khai `display_geog`, chạm ghim mở `PreviewSheet` 20%) và *Đặt Hiện Vật 3D*; tự hạ cấp sang *Touch-Look AR* nếu thiếu con quay/từ kế, hoặc *3D Studio Fallback* trên nền *Đêm Sơn Mài* nếu không có camera/bị từ chối/bật Giảm chuyển động.
     - Gỡ `CameraView` khỏi cây React ngay khi `visible === false`; chặn `RECORD_AUDIO` và `ACCESS_BACKGROUND_LOCATION`; không chụp/lưu ảnh hay lưu lịch sử GPS.
   - **Đa tầng Khám phá (`ProvinceGazetteerSheet`, `TrailProgressBar`, `JourneyNotebookView`, `ReaderScreen` Marginalia)**:
     - Dùng chung dữ liệu tất định từ `@nghe-ke/shared/retention` (`PROVINCE_GAZETTEER_CATALOG`, `computeTrailProgress`, `computeArtifactUnlockStates`, `buildJourneyNotebook`, `buildReaderMarginalia`).
     - Lưu `postcardArchive` trên Mobile bằng MMKV (`storage.ts`), tuyệt đối không lưu lịch sử vị trí và không đọc toàn văn khi truyện `LOCKED`.
   - **`useReducedMotion()`**: Theo dõi `AccessibilityInfo?.isReduceMotionEnabled()` + `reduceMotionChanged` an toàn với Vitest mock (mọi API RN tùy chọn trong `motion.ts`/components đều có guard `?.`).
4. **Spacing, Geometry & Anti-Slop Guardrails**:
   - Lưới 4pt (`4 / 8 / 12 / 16 / 20 / 24 / 32 / 48`), lề ngang `16pt`, `borderCurve: "continuous"` (`chip 9999`, `button 14`, `card 20`, `sheet 28`).
   - Tuyệt đối không dùng emoji thay biểu tượng điều hướng (`TabGlyph` và `ReactionBar` dùng hình học/triện thuần RN/SVG).
   - Không hiển thị mục Phase 1B (`Xu Vàng`, `VIP`, `Ngọc Kể`, `quảng cáo`, `REWARDED_AD`), không dùng `"63 tỉnh"` hay `"quận/huyện"`, không lưu lịch sử di chuyển GPS, và không render văn bản 80% truyện khi `isUnlocked === false`.
   - Không viết tên định danh bảng/cột hạn chế theo `tools/check-restricted-tables.mjs` trong mã nguồn hay chú thích (`apps/mobile/src/**`, `packages/shared/src/**`, `apps/web/src/**`).
