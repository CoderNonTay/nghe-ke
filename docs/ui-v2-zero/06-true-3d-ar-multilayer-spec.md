# Nghe Kể `TD-59` — Đặc Tả Bản Đồ 3D Thực Thụ, Hệ Vật Thể 3D Three.js, AR Không Gian & Khám Phá Đa Tầng (Phase 1A)

- **Ngày lập**: 2026-12-26 (Milestone M0 — Pre-Code Gate, `AGENTS.md` #1)
- **Nhánh làm việc**: `kiem-duyet/v2` (`c:\dev\nghe-ke`)
- **Trọng tâm**: `apps/mobile` (Expo `~58.0.26`, React Native `0.88.1`, đóng gói APK qua `C:\dev\android-toolchain`), đồng bộ 1:1 với `apps/web` (`/demo` Chronicle) và lõi dùng chung `@nghe-ke/shared`
- **Tài liệu liên quan**: `docs/04-prd-dac-ta-san-pham.md` (v1.3), `docs/07-thiet-ke-ui-ux-va-luong-man-hinh.md` (v1.7), `MOBILE-DESIGN.md`, `docs/ui-v2-zero/05-figma-and-3d-retention-spec.md` (`TD-58`)
- **Ranh giới bắt buộc**: **Phase 1A (*Mở Lối*, 0 tiền thật)** · **34 tỉnh/thành (không cấp huyện)** · **Luôn hiển thị Quần đảo Hoàng Sa & Trường Sa (Việt Nam)** · **0 ảnh AI `.webp` trên thẻ/đọc truyện** · **`LT_AUDIO_ENABLED = false`**

---

## 1. Hồ Sơ Đồng Bộ Figma (`21qavLtDZ2yAT34K8EqVUv`) & Bản Thiết Kế Frame Chuẩn

### 1.1. Trạng thái kết nối Figma MCP tại M0 (Ghi nhận trung thực)

- **URL File**: `https://www.figma.com/design/21qavLtDZ2yAT34K8EqVUv` (`fileKey: 21qavLtDZ2yAT34K8EqVUv`)
- **Kết quả gọi `whoami` (2026-12-26)**:
  - `user_id`: `1430827230883860005`
  - `handle`: `dphung1308`
  - `email`: `phung352100@gmail.com`
  - `plan`: `Phụng Đăng's team` (`key: "team::1430827233057259516"`, `tier: "starter"`, `seat: "Full"`, `role: "admin"`, `specs_enabled: true`, `code_layers_enabled: true`)
- **Kết quả gọi `create_session`**: Thành công (`sessionId: "6c45aa34-0e9e-47ed-9239-abbdf496d38e"`).
- **Lỗi hạn mức khi gọi `use_figma` (2026-12-26)**:
  > `Encountered error in tool execution: You've reached the Figma MCP tool call limit on the Starter plan. Upgrade your plan for more tool calls: https://www.figma.com/files/team/1430827233057259516/all-projects?upgrade=mcp_rate_limit_paywall Use the whoami tool for more plan details. Learn more: https://developers.figma.com/docs/figma-mcp-server/rate-limits-access/`
- **Xử lý theo quy tắc**: Dừng gọi lại Figma MCP ngay khi gặp lỗi quota gói Starter, ghi nguyên văn tài khoản `whoami` + thông báo lỗi vào tài liệu này và `CHECKLIST-TON-DONG.md` (`TD-59`), đồng thời khóa đầy đủ bản vẽ hệ thống token, component và từng khung màn hình dưới đây để khi gói Figma hết hạn mức hoặc nâng cấp có thể dựng/đồng bộ 1:1 ngay bằng `use_figma` + `get_screenshot`.

### 1.2. Bảng Token & Quy Tắc Chống Cắt Chữ / Tràn Khung Cho Figma Blueprint

1. **Bảng màu khóa cứng (*Đêm Sơn Mài / Giấy Dó* + *Chàm*, 0 `#22C55E` / `#166534`)**:
   - **Đêm Sơn Mài (`night`, mặc định)**:
     - Nền gốc: `#121417` · Biển Đêm: `#070A0F` / `#0D1117` · Đế Sơn Mài: `#0A0D12` (`lacquerDeep`) · Khối nổi: `#161A22` (`lacquerPlate`) / `#1C2026` (`surface`)
     - Nhấn chính (*Vàng Quỳ / Đèn dầu*): `#C99B56` / `#F59E0B` · Ánh quầng đèn: `rgba(245, 158, 11, 0.16)` · Viền vàng mảnh: `rgba(201, 155, 86, 0.28)`
     - Nghi lễ (*Son Ta*): `#A83429` · Chữ Son trên nền tối: `#E69486`
     - Tín hiệu thực địa & `STREET_LIFE` (*Chàm Sương*): tô/viền `#4B7F78`, chữ/tín hiệu `#8CBAB2` (tương phản ~7,8:1 trên `#121417`/`#1C2026`)
     - Chữ chính: `#EAE6DF` / `#EFE7D6` · Chữ phụ: `#9CA3AF` / `#B9AE9A`
   - **Giấy Dó (`day`)**:
     - Nền gốc: `#F7F3E8` · Biển Dó: `#DFD7C5` · Đế Dó: `#ECE4D4` (`doPaperDeep`) · Thẻ nổi: `#FCF9F2` (`doPaperPlate`) / `#FFFDF9` (`surface`)
     - Nhấn chính (*Đồng Hun Cổ*): `#9A4F12` (chữ nhấn/nút chính) · `#8F5D1E` / `#C86D1F` (viền/biểu tượng) · Viền đồng mảnh: `rgba(143, 93, 30, 0.22)`
     - Nghi lễ (*Son Ta Cổ*): `#9A2D22`
     - Tín hiệu thực địa & `STREET_LIFE` (*Chàm Cổ*): `#2A5C55` (tương phản ~6,9:1 trên `#F7F3E8`/`#FFFDF9`)
     - Chữ chính: `#1F2328` / `#1D1915` · Chữ phụ: `#5B5F66` / `#4E453B`
2. **Typography & Auto-Layout trên Figma**:
   - Mobile (`390×844`): Display & Đọc truyện dùng `Lora` (Regular / Bold), UI & Số đếm dùng `Be Vietnam Pro` (Regular / SemiBold, `tabular-nums`).
   - Web (`1440×900`): Tiêu đề & Nhãn địa danh dùng `Newsreader`, thân bài đọc dùng `Literata`, UI dùng `Be Vietnam Pro`.
   - Mọi khung Auto-Layout trên Figma đặt `textAutoResize = "HEIGHT"` kèm chiều rộng cố định trong container để không bao giờ bị cắt chữ tiếng Việt dấu 2 tầng (`Ắ`, `Ậ`, `Ự`, `Ồ`), `padding` tối thiểu `12–16px`, `minTouchTarget >= 44×44px`, và **0 ảnh `.webp` trên mọi thẻ truyện/hồ sơ/hiện vật**.

### 1.3. Bản Thiết Kế Đầy Đủ 3 Trang Figma (`01` → `03`)

#### Trang 1 (`0:1`): `01 · Design Tokens & 3D Components`
- **Khung Tokens (`1:36`)**: Bổ sung biến màu lớp bản đồ 3D (`demReliefHighlight`, `demBathymetryDeep`, `arOverlayHud`, `gazetteerCardTint`) và thông số góc nghiêng chuẩn (`MAP_TRUE_3D_PITCH_DEG = 42`, `MAP_3D_PITCH_DEG = 28` fallback, `CHRONICLE_FOCUS_PITCH = 40`, `CHRONICLE_MAX_PITCH = 58`).
- **Thư viện Component 3D (`1:95`)**:
  - `PerspectiveCard3D` (`1:98`): Giữ thẻ nghiêng thụ động `±6°` (0 WebGL context trên feed).
  - `Medallion3D` (`1:107`): Nâng cấp thông số PBR 3 bậc (`field_stamped` Đồng + Son Ta `#A83429`, `remote_unlocked` Vàng Quỳ `#C99B56`, `unexplored` Đá Xám `#2A303C`), viền khía 3D (`TorusGeometry` / beveled edge), mặt trước nổi họa tiết `RegionalSealSvg`, mặt sau khắc `loreSummary` + trạng thái + nút `Lật mặt sau` / `Xem Dư Địa Chí`.
  - `NightOracleDeck3D` (`1:116`): Bổ sung **Ống xóc quẻ tre sơn mài 3D** (thân trụ tre sơn đen viền đai đồng, 3 thẻ quẻ nhô lên `Quẻ I · II · III`), trạng thái xóc `±18°`, xòe quạt 3 lá và lật `180°` chỉ hiện 20% `hook_preview`.
  - `WaxSeal3D` (`1:127`): Ấn sáp Son Ta 3D có viền sáp chảy hữu cơ, vòng đồng nạp tiến trình `0..360°` trong `950ms`, trạng thái vỡ 6–8 mảnh tứ diện + tia lửa vàng, kèm ghi chú kiến trúc *"Idle = SVG nhẹ · Holding/Committed = WebGL2 `interactive={false}`"*.
  - `Artifact3DViewer` *(Mới — `TD-59`)*: Khung trưng bày `280×240` trên Mobile / `360×300` trên Web gồm bệ sơn mài đen, 1 đèn dầu ấm + 1 rim light Chàm/Vàng, 12 mô hình hình học thủ công (*Khuê Văn Các*, *Đèn Lồng Hội An*, *Hải Đăng Biển Đảo*, *Trống Đồng Cổ*, *Ấn Triện Hoàng Thành*, *Nón Lá Bài Thơ*, *Gốm Biên Hòa*, *Xuồng Ba Lá*, *Đàn Đá Tây Nguyên*, *Ngói Âm Dương*, *Tháp Chàm Kalan*, *Ống Quẻ Sơn Mài*).

#### Trang 2 (`1:3`): `02 · Mobile 390×844 — Focus` (10 Frames `M1..M10`)
| Frame | Kích thước | Tên chuẩn Figma | Thành phần & Ràng buộc trực quan (Đêm & Giấy Dó) |
| :--- | :---: | :--- | :--- |
| **M1** | `390×844` | `M1 Bản Đồ 3D Thực Thụ + Bộ Chuyển Lớp + Chủ Quyền` | Thanh tìm kiếm nổi `≤ 104px` + nút `3D/2D`, nút la bàn `N`, nút `AR`; bản đồ 3D nghiêng `42°` với địa hình DEM, 34 khối tỉnh nổi sáng theo Fog-of-War, địa danh 3D (*Tháp Rùa*, *Ngọ Môn*, *Hải đăng Hoàng Sa/Trường Sa*), ống vàng cung đường đèn lồng; thanh **Lớp Bản Đồ** (`Địa hình 3D`, `Sương mù`, `Cung đường`, `Địa danh 3D`, `Chủ quyền`); dải `Thắp Đèn Đêm Nay` + `Quẻ Đêm`; **2 nhãn `Quần đảo Hoàng Sa (Việt Nam)` & `Quần đảo Trường Sa (Việt Nam)`** không bị cắt chữ/che khuất; `SpringBottomSheet` mặc định `collapsed` mở `≥ 72%` bản đồ. |
| **M2** | `390×844` | `M2 Nghi Lễ Ống Xóc Quẻ Tre 3D & 3 Lá Quẻ` | Nền modal sơn mài mờ; giữa khung là **Ống xóc quẻ tre 3D** lắc xòe 3 thẻ `Quẻ I · II · III` từ 3 tỉnh khác nhau; mặt lật hiện tên truyện, tỉnh, và tối đa 20% `hook_preview`; nút `Xóc lại ống quẻ` & `Đi tới câu chuyện` (`≥ 44px`). |
| **M3** | `390×844` | `M3 Đọc Thử 20% + Khai Ấn Sáp Son 3D` | Header thuần typography (không `.webp`), Drop-Cap Son Ta, `FadeOverlay` 3 dòng cuối, cổng *Thực địa 0đ* (viền Chàm `#4B7F78`/`#2A5C55`) vs *20 Đốm Lửa* (viền Vàng Quỳ), `WaxSealHoldButton` (`950ms` + nút 1-chạm `Chạm để khai ấn` cho `reducedMotion`). |
| **M4** | `390×844` | `M4 Đọc Trọn Vẹn + Lề Sách Dư Địa Chí + Manh Mối` | Thanh công cụ đọc có nút **Lề sách Dư Địa Chí** bật/tắt thẻ ghi chú phương ngữ, di sản, chặng cung đường & lối tắt mở *Dư Địa Chí Tỉnh*; 100% văn bản, dấu mộc thực địa/từ xa, biểu cảm hình học, nút `In Bưu Thiếp 9:16` và cụm `NextStoryBreadcrumbs`. |
| **M5** | `390×844` | `M5 Dòng Chảy 3D Depth Feed` | Thanh `Dấu Đêm Hôm Nay` + `Quẻ Đêm`, 3 luồng, bộ lọc 34 tỉnh/thành & 3 danh mục, danh sách thẻ `PerspectiveCard3D` vạch `3px` không ảnh `.webp`. |
| **M6** | `390×844` | `M6 Túi Ký Ức + Hộ Chiếu 34 Tỉnh + Tủ Hiện Vật 3D` | 4 segment (`Đã mở`, `Hộ chiếu 34`, `Hiện vật 3D`, `Nhiệm vụ`): lưới `15 Bắc · 11 Trung · 8 Nam` với `RegionalSealSvg`, modal xoay 360° `Medallion3D` 2 mặt, lưới **12 Hiện vật 3D** kèm tiến độ mở khóa phi tiền tệ, và modal `ArtifactInspectorModal` có nút `Đặt vào AR`. |
| **M7** | `390×844` | `M7 Kể Chuyện 3 Bước + Hồ Sơ & Sổ Tay Hành Trình` | Trình đăng 3 bước (vùng mờ 300–500m, nguồn gốc, kiểm tra luật cứng) + màn Hồ Sơ hiển thị thẻ tổng hợp **Sổ Tay Hành Trình Lữ Khách**, Ví Đốm Lửa (0 tiền thật) và Quyền riêng tư/Xóa tài khoản. |
| **M8** | `390×844` | `M8 Chế Độ AR Không Gian (La Bàn AR & Đặt Hiện Vật)` | **Trạng thái A (Camera AR)**: `CameraView` toàn màn, thanh chuyển `La bàn AR` / `Đặt Hiện Vật 3D`, thước la bàn chân trời (`Bắc · Đông · Nam · Tây`), đèn lồng 3D lơ lửng theo phương vị công khai `display_geog`, nút đóng `×` (`≥ 44px`). **Trạng thái B (Fallback 3D Studio)**: nền *Đêm Sơn Mài*, banner lịch sự giải thích vì sao tắt camera (thiếu quyền / giảm chuyển động / thiết bị không hỗ trợ) + xoay kéo 3D đầy đủ. |
| **M9** | `390×844` | `M9 Hồ Sơ Dư Địa Chí 34 Tỉnh/Thành (Gazetteer Sheet)` | Sheet trượt lên hiển thị huy hiệu vùng miền, tên tỉnh chuẩn 34 tỉnh + thông tin hợp nhất (`mergedFrom`), `Medallion3D` thu nhỏ, dải *Địa hình & Khí hậu*, *Di sản văn hóa*, *Giai thoại dân gian*, *Làng nghề & Phương ngữ*, *Địa danh nổi bật* (chạm bay bản đồ 3D), và *Ghi chú chủ quyền* (nếu là Đà Nẵng `48` Hoàng Sa / Khánh Hòa `56` Trường Sa). |
| **M10** | `390×844` | `M10 Sổ Tay Hành Trình & Cung Đường Đa Chặng` | Phía trên: *Sổ Tay Hành Trình Lữ Khách* (Danh hiệu *Lữ Khách Khai Lối* → *Người Giữ Đèn* → *Chưởng Ấn Dư Địa Chí*, 4 dấu mộc vùng `Bắc · Trung · Nam · Biển Đảo`, nhật ký manh mối đã mở, kho Bưu Thiếp 9:16 đã lưu). Phía dưới: *Cung Đường Đèn Lồng Đa Chặng* dạng stepper `Chặng I..V` hiện manh mối mở khóa, gợi ý hướng la bàn và ấn hoàn thành tuyến. |

#### Trang 3 (`1:4`): `03 · Web Chronicle 1440×900` (7 Frames `W1..W7`)
| Frame | Kích thước | Tên chuẩn Figma | Đồng bộ 1:1 với Mobile |
| :--- | :---: | :--- | :--- |
| **W1** | `1440×900` | `W1 Chronicle True 3D Atlas (40°..58° + Three.js Layer + Switcher)` | `ChronicleTopBar` (`52px`) có nút `3D / 2D`, nút La bàn `N`, cụm bật/tắt **5 Lớp Bản Đồ**; `ChronicleThreeMapLayer` dựng địa danh 3D, hải đăng Hoàng Sa – Trường Sa & cung đường ống vàng trên nền MapLibre `fill-extrusion`; `StoryDiscoveryDock` bên trái có nút mở **Dư Địa Chí 34 Tỉnh** & stepper **Cung Đường Đa Chặng**. |
| **W2** | `1440×900` | `W2 Editorial Reader + Wax Seal 3D + Lề Sách Dư Địa Chí` | Đọc biên tập tập trung (0 `.webp`), `WaxSealRitualWeb` Three.js WebGL2, nút bật/tắt **Lề sách Dư Địa Chí** ở cột phụ đọc truyện + nút mở nhanh `ProvinceGazetteerDrawer` + `NextStoryBreadcrumbs`. |
| **W3** | `1440×900` | `W3 Hộ Chiếu 34 + Ấn Triện 3D + Tủ Hiện Vật 3D (12 Món)` | `Passport34View` có đủ 4 tab (`Hộ chiếu 34` · `Túi ký ức` · `Hiện vật 3D` · `Nhiệm vụ`), modal `Medallion3DWeb` Three.js PBR, lưới 12 hiện vật `ArtifactCabinetWeb` + modal xoay 3D 360° trên bệ sơn mài, Bưu thiếp `9:16`. |
| **W4** | `1440×900` | `W4 Ống Xóc Quẻ 3D + Lưới Thẻ Dòng Chảy 3D` | `NightOracleModal` với ống xóc quẻ 3D & 3 thẻ lật 3D + lưới thẻ `Dòng Chảy` nghiêng theo con trỏ (`--chr-mx`, `--chr-my`). |
| **W5** | `1440×900` | `W5 Ngăn Kéo Dư Địa Chí 34 Tỉnh (`ProvinceGazetteerDrawer`)` | Ngăn kéo bên phải rộng `420px` đồng bộ nội dung 1:1 với `M9`, có nút bay camera bản đồ 3D tới từng địa danh trong tỉnh. |
| **W6** | `1440×900` | `W6 Hồ Sơ & Sổ Tay Hành Trình Lữ Khách` | Bố cục 2 cột: thông tin lữ khách & Ví Đốm Lửa (trái) + **Sổ Tay Hành Trình** (danh hiệu, mốc tiến độ, nhật ký manh mối, kho Bưu Thiếp 9:16 lưu trong state React — không `localStorage`). |
| **W7** | `390×844` | `W7 Mobile 100% Immersive Mode trên /demo` | Đồng bộ 1:1 với Mobile (`M1`, `M6`, `M9`, `M10`) gồm switcher 5 lớp bản đồ, la bàn `N`, 4 segment trong `Túi Ký Ức` và ngăn `Dư Địa Chí`. |

---

## 2. Kiến Trúc Bản Đồ 3D Thực Thụ (Mobile + Web)

### 2.1. Dữ liệu Địa Hình & Thềm Lục Địa Tiền Biên Dịch (`100%` Ngoại tuyến)

- Tệp sinh dữ liệu: `tools/build-mobile-3d-data.mjs` (thuần Node, chạy offline, không tải tile/DEM từ Internet).
- Nguồn đầu vào nội bộ repo:
  - `apps/web/public/maps/vietnam-34.geojson`
  - `apps/web/public/maps/vietnam-geography.geojson`
  - `apps/mobile/src/features/map/cartography/vietnam-cartography.json`
- Đầu ra tĩnh:
  - `apps/mobile/src/features/map/cartography/vietnam-dem-grid.json` (~30–45 KB)
  - `apps/web/public/maps/vietnam-dem-grid.json` (bản đồng bộ cho Web)
- Cấu trúc lưới DEM:
  - Phạm vi phủ kín đất liền 34 tỉnh + Biển Đông + Hoàng Sa + Trường Sa: `bounds: [100.0, 5.5, 119.5, 24.5]` (`minLng, minLat, maxLng, maxLat`).
  - Độ phân giải: **`80` cột × `108` hàng** (`8.640` mẫu `Int16` lượng tử hóa độ cao tính bằng mét: từ thềm lục địa Biển Đông `-120m..-10m`, đồng bằng Sông Hồng / Sông Cửu Long `2m..25m`, Tây Nguyên `500m..1.500m`, Trường Sơn `800m..2.400m`, đến đỉnh Hoàng Liên Sơn / Phan Xi Păng `3.143m`, cộng nổi nhẹ cho các bãi san hô/đảo Hoàng Sa – Trường Sa).
  - Giữ nguyên `vietnam-cartography.json` để bảo đảm tương thích ngược 100% cho `VietnamGeoMap2D` SVG fallback.

### 2.2. Hợp đồng Điều khiển Map 3D Dùng Chung (`@nghe-ke/shared/retention`)

```ts
export interface MapLayerVisibility {
  readonly terrain3d: boolean;
  readonly fogOfWar: boolean;
  readonly lanternTrails: boolean;
  readonly landmarks3d: boolean;
  readonly sovereigntyLabels: boolean;
}
```

- `DEFAULT_MAP_LAYER_VISIBILITY`: tất cả `true`.
- `pitchMode: "3d" | "flat"`:
  - Mobile Three.js (`VietnamMap3DCanvas`): mặc định `MAP_TRUE_3D_PITCH_DEG = 42` (dải kéo nghiêng `0°..58°`), chuyển về `0°` trong chế độ `"flat"` hoặc khi `useReducedMotion()` bật.
  - Mobile SVG 2.5D fallback (`VietnamGeoMap2D`): giữ nguyên `MAP_3D_PITCH_DEG = 28` và `resolveEffectivePitchDeg("3d", false) === 28` để bảo toàn toàn bộ test hồi quy.
  - Web MapLibre (`ChronicleMapStage`): mặc định `CHRONICLE_FOCUS_PITCH = 40`, nâng `maxPitch` từ `45` lên `58`, tự phẳng `CHRONICLE_FLAT_PITCH = 0` khi `reducedMotion` hoặc bấm nút `3D / 2D`.
- `bearingDeg: number`: góc xoay phương vị `-180..+180`, có nút la bàn `N` đưa về `0°` mượt mà.

### 2.3. Mobile True 3D Atlas (`VietnamMap3DCanvas.tsx` + `VietnamGeoMap2D.tsx`)

1. **Giữ tương thích ngược `VietnamGeoMap2D.tsx`**:
   - Giữ nguyên tất cả export cũ (`VietnamGeoMap2D`, `clamp2DMapZoom`, `MAP_2D_MIN_ZOOM`, `MAP_2D_MAX_ZOOM`, `MAP_STAGE_PERSPECTIVE`, `resolveEffectivePitchDeg`, `projectStagePoint`) và giữ nguyên nhánh fallback SVG (`StaticVietnamCartographyLayer`, `vietnamSlab`, `fogPoolPaths`, `trailPathD`, `beaconStem`, `beaconFoot`, `SOVEREIGNTY_ANCHORS`, `hitSlop={8}`).
   - Khi chạy trên thiết bị thật (`!reduceMotion` và không chạy trong môi trường Node test không có WebView), `VietnamGeoMap2D` hiển thị `VietnamMap3DCanvas` làm lớp bản đồ 3D chính, nằm dưới thanh HUD RN, nút chuyển lớp, la bàn và 2 nhãn chủ quyền được chiếu tọa độ hoặc ghim gọn trong vùng an toàn.
   - Nếu `reduceMotion === true` hoặc WebView báo `WEBGL_ERROR` / quá hạn `2500ms` chưa sẵn sàng → tự chuyển sang `StaticVietnamCartographyLayer` mà không gây crash hay gián đoạn thao tác.
2. **Dựng cảnh Three.js trong `map-3d-scene.ts`**:
   - **Địa hình & Thềm lục địa (`PlaneGeometry(W, H, 79, 107)`)**: Nâng đỉnh `z` từ `vietnam-dem-grid.json`, tính lại pháp tuyến mượt, tô màu độ cao theo *Đêm Sơn Mài / Giấy Dó* kèm ánh xanh thềm lục địa nhẹ quanh Vịnh Bắc Bộ, Hoàng Sa & Trường Sa.
   - **34 Khối Tỉnh Nổi (`THREE.ExtrudeGeometry`)**:
     - Tách từng đoạn `M...Z` trong `PROVINCE_CARTOGRAPHY` thành các `THREE.Shape` riêng cho các tỉnh nhiều đảo/bờ biển (như Quảng Ninh `"22"`, Hải Phòng `"31"`).
     - Loại bỏ đỉnh trùng liên tiếp và lọc bỏ các đa giác con suy biến (`< 3` đỉnh phân biệt hoặc diện tích có dấu `< 1e-4`) để tránh lỗi tam giác hóa `ShapeUtils`.
     - Chiều cao & vật liệu phản ánh **Vùng Sương Mù Dư Địa Chí**: `field_stamped` (nổi cao hơn, sơn son `#A83429`/`#9A2D22` viền vàng quỳ), `remote_unlocked` (ấm vàng quỳ `#C99B56`), `unexplored` (sơn mài trầm `#18202A` / giấy dó `#EFE8D6`).
   - **8 Công trình Địa danh & Hải đăng 3D trên bản đồ**: Dựng hình khối thủ công thu nhỏ bằng Three.js tại vị trí công khai: *Tháp Rùa / Ô Quan Chưởng* (`01`), *Ngọ Môn* (`46`), *Cầu Rồng / Chùa Cầu* (`48`), *Ga Đà Lạt* (`68`), *Bến Nhà Rồng* (`79`), *Chợ Nổi Ninh Kiều* (`92`), *Hải đăng Hoàng Sa* (`48`), *Hải đăng Trường Sa* (`56`) kèm nguồn sáng đèn hải đăng dịu.
   - **Sương mù Sơn Mài, Cung Đường Đèn Lồng & Cột Đèn 3D**: `THREE.FogExp2` theo theme + `getVietnamCanhInfo()`, đĩa sáng `unlockedPools`, đường ống vàng `CatmullRomCurve3` + `TubeGeometry` nối các chặng cung đường, cột đèn lục giác 3D cho `visiblePins`, và đốm sáng cụm tỉnh/ô.
   - **Cử chỉ & Cầu nối (`postMessage`)**:
     - Cử chỉ trực tiếp trong WebGL canvas: kéo 1 ngón xoay/trượt pan, chụm 2 ngón phóng/thu (`4.6..16`), xoay 2 ngón đổi `bearingDeg` / nghiêng `pitchDeg (0°..58°)`.
     - RN → WebView: `SET_SCENE_STATE`, `SET_PAUSED`.
     - WebView → RN: `WEBGL_READY`, `WEBGL_ERROR`, `CAMERA_CHANGED` (tiết lưu + chốt khi nhả tay → `onRegionDidChange`), `PIN_TAP`, `PROVINCE_TAP`, `CLUSTER_TAP`, `ISLAND_TAP`.

### 2.4. Web Synchronized True 3D Map (`ChronicleMapStage.tsx` + `ChronicleThreeMapLayer.ts`)

- Giữ nguyên toàn bộ layer `fill-extrusion` (`chr-province-plinths`, `chr-urban-landmarks-3d`) và thứ tự layer mà `studio-v2.test.ts` đang kiểm tra.
- Bổ sung `apps/web/src/components/chronicle/three/ChronicleThreeMapLayer.ts` cài đặt giao diện `CustomLayerInterface` của MapLibre GL JS:
  - **Vòng đời đổi Night/Day (`style.load`)**: Vì `map.setStyle(...)` trong MapLibre xóa mọi custom layer cũ, `ChronicleMapStage` phải lắng nghe `map.on("style.load", ...)` để gắn lại `ChronicleThreeMapLayer` và chỉ tăng `styleReadySeq` bên trong `style.load`.
  - **An toàn WebGL2 & SwiftShader**: Kiểm tra `typeof WebGL2RenderingContext !== "undefined" && gl instanceof WebGL2RenderingContext` trước khi tạo `THREE.WebGLRenderer({ canvas: map.getCanvas(), context: gl, antialias: false })` (`autoClear = false`, gọi `renderer.resetState()` trước mỗi frame). Dùng ma trận `MercatorCoordinate` (`THREE.Matrix4().fromArray(matrix)`). Bọc toàn bộ trong `try/catch` để nếu môi trường không hỗ trợ chia sẻ ngữ cảnh WebGL2 thì MapLibre `fill-extrusion` vẫn chạy mượt với `0` lỗi console.
  - **Ngân sách khung hình**: Chỉ gọi `map.triggerRepaint()` khi người dùng đang tương tác/hover hoặc trong nhịp chuyển động ngắn; không tạo vòng lặp `triggerRepaint` vô hạn khi đứng yên hay khi `reducedMotion` bật.
  - **Hiển thị đồng bộ theo `mapLayers`**: Bật/tắt độc lập 3D landmarks (kể cả hải đăng Hoàng Sa – Trường Sa), ống cung đường đèn lồng 3D và cột đèn lồng nổi.

---

## 3. Hệ Mô Hình 3D Tương Tác Thật (Three.js PBR)

### 3.1. Công cụ đóng gói & Kiểm soát ngân sách WebGL2 trên Mobile

- **Quyết định kỹ thuật (`TD-59`)**: Dùng `three` (`^0.188.0`) + `@types/three` chạy trong `WebView` (`react-native-webview`) trên Mobile và trực tiếp trên `<canvas>` WebGL2 ở Web.
- **Lý do chọn `three` + `react-native-webview` thay cho `expo-gl`**:
  1. `react-native-webview` là mã Java/Kotlin thuần (`androidx.webkit`), biên dịch ổn định với `C:\dev\android-toolchain` (JDK 17, API 36/37, Build-Tools 37.0.0) mà không thêm mã C++/NDK/CMake.
  2. `three` trong WebView có sẵn DOM `CanvasTexture` + `Path2D`, vẽ sắc nét dấu tiếng Việt và toàn bộ 8 họa tiết `RegionalSealSvg` làm `bumpMap`/`map` cho mặt ấn triện, thẻ quẻ và bia địa danh mà Hermes thuần của `expo-gl` không có sẵn.
  3. Hỗ trợ nền trong suốt (`androidLayerType="hardware"`, `backgroundColor: "transparent"`, `WebGLRenderer({ alpha: true })`) để phủ trực tiếp lên `CameraView` ở chế độ AR.
- **Đóng gói ngoại tuyến (`tools/build-mobile-3d-bundle.mjs`)**:
  - Tree-shake `three` qua `esbuild` (`0.28.2`, minify, xóa comment & URL ngoài) thành tệp `apps/mobile/src/three/bundle-html.ts` nạp qua `originWhitelist={["*"]}`.
  - Bắt buộc chạy bước tự kiểm tra hậu đóng gói bằng đúng các regex cấm của `motion-rituals.test.ts` (`fontWeight`, `StyleSheet.absoluteFillObject`, `allowFontScaling={false}`, `Xu Vàng`, `VIP`, `Ngọc Kể`, `#22c55e`, `#166534`, `quận`, `huyện`, v.v.) và `biome lint` để fail-fast nếu chuỗi trong `three` hoặc scene vô tình đụng quy tắc quét tĩnh.
- **4 Quy tắc chống rò WebGL & cướp chạm (`ThreeWebViewHost.tsx`)**:
  1. Thẻ danh sách (`PerspectiveCard3D`) **không** tạo WebView — giữ nguyên RN `Animated` / CSS tilt.
  2. `ThreeWebViewHost` hỗ trợ `interactive?: boolean` (khi `false` đặt `pointerEvents="none"` lên WebView và container để `Pressable` / `ScrollView` cha xử lý nhấn, giữ, cuộn gốc).
  3. `WaxSealHoldButton` hiển thị SVG nhẹ ở trạng thái nghỉ và chỉ mount `WaxSeal3D` (`interactive={false}`) khi `phase === "holding" || phase === "committed"`.
  4. `VietnamMap3DCanvas` nhận `paused?: boolean` gửi `SET_PAUSED` dừng `requestAnimationFrame` ngay khi mở modal (`PreviewSheet`, `NightOracleModal`, `ArExplorerModal`, `ProvinceGazetteerSheet`) hoặc rời tab Bản Đồ.

### 3.2. Đặc tả 4 Nhóm Vật Thể 3D (Đồng bộ Mobile & Web)

| Vật thể | Thành phần Mobile / Web | Hình khối & Vật liệu Three.js (`MeshStandardMaterial`) | Tương tác & Bảo toàn Test/Fallback |
| :--- | :--- | :--- | :--- |
| **1. Ấn Triện 2 Mặt** | `Medallion3D.tsx` / `Medallion3DWeb.tsx` | Đĩa đồng/vàng vát cạnh (`LatheGeometry`) + vành khía ngoài (`TorusGeometry`) + `CanvasTexture` nổi (`bumpMap`) mặt trước (`RegionalSealSvg` + `MÃ <code>` + `sealTitle`) & mặt sau (`loreSummary` + trạng thái); 3 vật liệu (`field_stamped`: đồng & Son Ta `#A83429`, `remote_unlocked`: Vàng Quỳ `#C99B56`, `unexplored`: đá xám `#2A303C`). | Kéo xoay 360° có quán tính, nút `Lật mặt sau` / `Lật mặt trước`; giữ nguyên `resolveMedallionTone`, `wrapMedallionAngleDeg`, `snapMedallionAngle`, `onFlipFaceChange` và DOM SSR Web (`Thực địa 0đ · Triện Son Ta`, `In Bưu Thiếp 9:16`). |
| **2. Ống Xóc Quẻ & 3 Lá Quẻ** | `NightOracleModal.tsx` (Mobile & Web) | **Ống xóc quẻ tre sơn mài** (`CylinderGeometry` + 2 đai đồng + vòng mây khắc nổi) chứa 3 thẻ tre (`Quẻ I · II · III`). Chạm `Xóc lại ống quẻ` làm ống nghiêng lắc `±18°` rồi đẩy 3 thẻ xòe quạt 3D; chạm thẻ đưa ra trước và lật `180°` với vệt sáng vàng quỳ. | Bảo toàn `extractOracleHookPreview`, `pickOracleCards`, chỉ hiện tối đa 20% `hook_preview` (không lộ toàn văn), giữ fallback RN cross-gate `±90°` & DOM SSR Web (`Quẻ I..III`, `Xóc lại ống quẻ`). |
| **3. Ấn Sáp Khai Ấn** | `WaxSealHoldButton.tsx` / `WaxSealRitualWeb.tsx` | Đĩa sáp Son Ta (`CylinderGeometry` + viền sáp chảy gợn sóng + triện khắc nổi) + vòng đồng tiến độ (`TorusGeometry` `thetaLength: 0..2π`). Đủ `950ms` vỡ tung thành **6–8 mảnh sáp tứ diện 3D** bay xoay + tia lửa vàng. | Mobile chỉ bật WebGL2 khi `holding`/`committed` (`interactive={false}`); giữ nguyên `createWaxSealHoldController`, `computeDualRingAngles`, `resolveWaxSealLabel`, `HOLD_TO_UNLOCK_DURATION_MS = 950`, và nút chạm 1 lần khi `useReducedMotion()` bật. |
| **4. Đèn Lồng & 12 Hiện Vật 3D** | `Artifact3DViewer` (`ArtifactInspectorModal.tsx` & `ArtifactCabinetWeb.tsx`) | 12 hình khối thủ công trên bệ sơn mài đen (`khue-van-cac`, `den-long-hoi-an`, `hai-dang-bien-dao`, `trong-dong-co`, `an-trien-hoang-thanh`, `non-la-bai-tho`, `gom-bien-hoa`, `xuong-ba-la`, `dan-da-tay-nguyen`, `ngoi-am-duong`, `thap-cham-kalan`, `ong-que-son-mai`), 1 đèn dầu `PointLight` + 1 rim light. | Kéo xoay 360° + chụm/lăn phóng to thu nhỏ; trên Mobile có nút `"Đặt vào AR"` chuyển thẳng hiện vật sang `ArExplorerModal`. |

---

## 4. Biên Bản Đánh Giá Khả Thi & Kiến Trúc AR Trên Mobile (`apps/mobile`)

### 4.1. Đánh giá khả thi kỹ thuật (Expo SDK 58 · RN 0.88.1 · `C:\dev\android-toolchain`)

| Phương án | Cơ chế | Rủi ro trên Windows + `C:\dev\android-toolchain` | Kết luận |
| :--- | :--- | :--- | :--- |
| `@reactvision/react-viro` | ARCore / ARKit SLAM toàn phần | Kéo nhiều thư viện C++ bản địa nặng, yêu cầu Google Play Services for AR trên máy người dùng, rủi ro xung đột NDK 27 / CMake / New Architecture `0.88.1` rất cao. | **Loại** ở Phase 1A. |
| `expo-gl` + `three` | WebGL C++ qua JSI/EXGL | Thiếu DOM `CanvasTexture`/`Path2D` trong Hermes để vẽ dấu tiếng Việt & 8 họa tiết triện; dễ mất ngữ cảnh EGL khi đóng mở nhiều modal trên Android. | **Loại** (dùng WebView WebGL2 sạch hơn). |
| **`expo-camera` + `expo-sensors` + `react-native-webview` (`three` WebGL2 nền trong suốt)** | **Sensor-Tracked Markerless Spatial AR** | Toàn bộ là module Kotlin/Java chính chủ Expo SDK 58 (`npx expo install`), **0 mã C++/CMake mới**, dùng chung scene Three.js với phần 3D. | **CHỌN** — Khả thi cao, nhẹ APK, an toàn tuyệt đối với fallback 3D Studio. |

*(Cổng kiểm chứng thực tế tại Milestone M2: sau khi cài `expo-camera`, `expo-sensors`, `react-native-webview`, M2 chạy `npx expo-doctor`, `npx expo prebuild --platform android --no-install` và `.\gradlew.bat assembleRelease`. Nếu phát sinh lỗi biên dịch native không lường trước từ module camera/cảm biến, M2 sẽ cập nhật ngay ghi nhận lỗi tại mục này, đặt cờ `AR_CAMERA_SUPPORTED = false` và giữ trọn chế độ **Phòng Trưng Bày 3D (3D Studio)**.)*

### 4.2. Hai Chế Độ AR Không Gian (`ArExplorerModal.tsx`) & Fallback Đa Tầng

1. **Chế độ 1 — La bàn Kể Chuyện AR (*Spatial Story Radar*)**:
   - Đọc hướng nhìn từ `DeviceMotion` (yaw/pitch/roll) + `Magnetometer` (phương vị Bắc) và kết hợp với `latestFix` **duy nhất trong RAM** để tính góc phương vị và khoảng cách tới các truyện lân cận bằng tọa độ công khai `display_geog` (`MapPin.lat`, `MapPin.lng`).
   - Dựng các **đèn lồng 3D lơ lửng** quanh đường chân trời trên lớp WebGL2 trong suốt đè lên `CameraView`; chạm vào một đèn lồng mở `PreviewSheet` **20% đọc thử** (tuyệt đối không lộ 80% toàn văn).
2. **Chế độ 2 — Đặt Hiện Vật 3D Trong Không Gian (*AR Artifact / Medallion Showcase*)**:
   - Đặt bất kỳ hiện vật nào đã mở trong *Tủ Hiện Vật 3D* hoặc *Ấn Triện Tỉnh* lên khung hình camera trực tiếp với hiệu ứng thị sai 3DoF theo cảm biến + xoay/phóng bằng tay.
3. **Kiểm tra năng lực, vòng đời & 2 tầng Fallback (`ar-capabilities.ts`)**:
   - `checkArCapabilities()` kiểm tra: `Platform.OS !== "web"`, quyền `Camera` (`granted` / `undetermined` / `denied` / `!canAskAgain` → nút mở Cài đặt OS), `DeviceMotion.isAvailableAsync()`, **`Magnetometer.isAvailableAsync()`**, và `!reduceMotion`.
   - **Tầng Fallback 1 (Touch-Look AR)**: Nếu camera được cấp quyền nhưng thiết bị giá rẻ thiếu con quay hồi chuyển (`DeviceMotion`) hoặc từ kế (`Magnetometer`), vẫn mở `CameraView` và cho phép vuốt tay xoay hướng la bàn/hiện vật mượt mà.
   - **Tầng Fallback 2 (Phòng Trưng Bày 3D — 3D Studio)**: Nếu thiết bị không có camera, người dùng từ chối quyền camera, hoặc đang bật `useReducedMotion()`, hiển thị ngay chính sân khấu Three.js 3D đó trên nền *Đêm Sơn Mài* với điều khiển xoay/chạm đầy đủ và thanh thông báo nhã nhặn (không khóa luồng).
   - **Vòng đời phần cứng**: Gỡ bỏ hoàn toàn `<CameraView>` khỏi cây render ngay khi `visible === false` để giải phóng camera ngay lập tức.

### 4.3. Quyền Android & Bất Biến Riêng Tư AR

- Cấu hình plugin `expo-camera` trong `apps/mobile/app.config.ts` với `recordAudioAndroid: false`, `microphonePermission: false`, thêm `"CAMERA"` vào `android.permissions`, và giữ nguyên `"android.permission.RECORD_AUDIO"` + `"android.permission.ACCESS_BACKGROUND_LOCATION"` trong `android.blockedPermissions`.
- **Không ghi âm, không chụp ảnh, không quay video, không tải khung hình lên server** (`CameraView` chỉ làm nền xem trước trực tiếp).
- **Không lưu lịch sử vị trí GPS**: Chỉ đọc `latestFix` hiện có trong state RAM của `MapScreen`.
- **Không đọc tọa độ gốc**: Mọi vị trí đèn lồng AR chỉ lấy từ `display_geog` công khai.

---

## 5. Hệ Thống Khám Phá Đa Tầng 34 Tỉnh/Thành (Mobile + Web Sync)

Toàn bộ dữ liệu nền và hàm tính toán thuần đặt trong `packages/shared/src/retention/` để Mobile và Web đồng bộ 100% logic, trạng thái và tiêu chuẩn kiểm thử.

### 5.1. Tầng 1 — Hồ sơ Dư Địa Chí 34 Tỉnh/Thành (`gazetteer.ts`)

- `PROVINCE_GAZETTEER_CATALOG` gồm đúng **34** mục tương ứng 1:1 với `VIETNAM_PROVINCES` (`15 Bắc · 11 Trung · 8 Nam`), hàm `getProvinceGazetteer(code)`.
- Mỗi hồ sơ gồm: `code`, `name`, `unitType` (`"TINH" | "THANH_PHO"`), `region`, `regionLabel`, `mergedFrom` (thông tin hợp nhất hành chính mới, 0 từ `"63 tỉnh"` hay `"quận/huyện"`), `elevationBand` (`"coastal" | "delta" | "midland" | "highland"`), `terrainClimate`, `culturalHeritage`, `folkloreNotes`, `craftAndDialect`, `archipelagoNote` (ghi chú chủ quyền Hoàng Sa cho Đà Nẵng `"48"`, Trường Sa cho Khánh Hòa `"56"`), và `landmarks` (3–4 địa danh công khai `name, lat, lng, summary` để chạm bay bản đồ 3D).
- Giao diện: `ProvinceGazetteerSheet.tsx` (Mobile) & `ProvinceGazetteerDrawer.tsx` (Web) mở được từ bản đồ 3D (`Xem Dư Địa Chí <Tỉnh>`), từ ô Hộ chiếu 34 tỉnh, từ modal `Medallion3D`, và từ Lề sách trong màn đọc.

### 5.2. Tầng 2 — Cung Đường Đèn Lồng Đa Chặng (`lantern-trails.ts`)

- Giữ nguyên 5 tuyến chuẩn (`thang-long-ho-guom`, `dau-xua-song-huong`, `da-lat-man-suong`, `sai-gon-dem-mua`, `hai-trinh-bien-dao` gồm Hoàng Sa & Trường Sa) cùng toàn bộ hàm cũ.
- Bổ sung `computeTrailProgress(trail)` trả về `LanternTrailProgress`: tiến độ hoàn thành (`completedCount/totalCount`, `isCompleted`), `completionSealTitle`, `rewardArtifactId`, và danh sách chặng `LanternTrailStageMeta` gồm `milestoneLabel`, `cluePrompt` (chặng I luôn mở; chặng kế mở dần khi chặng trước đã mở khóa), và `directionalHint` (gợi ý hướng đi dựa trên `display_geog`).
- Giao diện: Nâng cấp `TrailProgressBar.tsx` (Mobile) và `LanternTrailBar.tsx` (Web) thành thanh tiến độ đa chặng có bảng stepper `Chặng I..V` mở ra được, dẫn thẳng tới hiện vật thưởng khi hoàn thành tuyến.

### 5.3. Tầng 3 — Tủ Hiện Vật 3D Sưu Tầm (`artifacts.ts`)

- `ARTIFACT_CATALOG` gồm **12 hiện vật văn hóa – địa danh 3D** gắn 100% điều kiện mở khóa **phi tiền tệ trong Phase 1A** (ví dụ: mở 1 truyện tại Hà Nội → *Khuê Văn Các thu nhỏ*; hoàn thành *Hải Trình Biển Đảo* → *Hải Đăng Biển Đảo*; đóng triện thực địa 1 tỉnh → *Ấn Triện Hoàng Thành*; chuỗi 3 đêm liên tiếp → *Đèn Lồng Hội An*; mở 10 truyện toàn quốc → *Trống Đồng Cổ*; mở truyện tại Tây Nguyên → *Đàn Đá Tây Nguyên*, v.v.), kèm hàm thuần `computeArtifactUnlockStates`.
- Giao diện: Thêm segment thứ 4 `"artifacts"` (*Hiện vật 3D*) vào `PocketScreen.tsx` (`PocketTabSection = "pocket" | "passport" | "artifacts" | "quests"`) & `Passport34View.tsx` (`PassportSegment`), hiển thị lưới thẻ hiện vật (0 ảnh `.webp`) và mở `ArtifactInspectorModal` / `ArtifactCabinetWeb` xoay Three.js 3D 360° trên bệ sơn mài (+ nút `"Đặt vào AR"` trên Mobile).

### 5.4. Tầng 4 — Sổ Tay Hành Trình Lữ Khách (`journey-notebook.ts`)

- `buildJourneyNotebook(...)` tổng hợp tất định:
  - `travelerRankTitle` (theo số tỉnh sáng đèn & hiện vật: *Lữ Khách Khai Lối* → *Người Giữ Đèn* → *Chưởng Ấn Dư Địa Chí*),
  - `milestones` (cột mốc 34 tỉnh, thực địa, 5 cung đường, 12 hiện vật, chuỗi đêm),
  - `regionalStamps` (4 nhóm: Bắc Bộ, Trung Bộ & Tây Nguyên, Nam Bộ, Biển Đảo),
  - `unlockedClueLog` (nhật ký các manh mối cung đường đã mở theo trình tự),
  - `postcardArchive` (`readonly PostcardArchiveItem[]` sinh khi người dùng bấm In Bưu Thiếp `9:16` từ `ShareCardModal` / `MemoryPostcardModal`).
- Lưu trữ Bưu Thiếp: trên Mobile dùng **MMKV** qua `apps/mobile/src/lib/storage.ts`; trên Web Chronicle giữ trong **React state** của `ChronicleWorkspace.tsx` (tuyệt đối **không** dùng `localStorage` hay `sessionStorage` trong `apps/web/src/components/chronicle/**`).
- Giao diện: `JourneyNotebookView.tsx` tích hợp tại Tab 5 (`ProfileScreen` / `ChronicleProfileView`) và có lối dẫn nhanh từ Tab 4 (`PocketScreen` / `Passport34View`).

### 5.5. Tầng 5 — Các Lớp Tương Tác Sâu Bản Đồ, Khai Ấn & Đọc Truyện (`reader-layers.ts`)

- **Bản đồ 3D**: Bộ chuyển 5 lớp (`Địa hình 3D` · `Sương mù` · `Cung đường` · `Địa danh 3D` · `Chủ quyền`) + `3D / 2D` + La bàn `N` + `AR` (Mobile).
- **Khai Ấn 3 tầng**: Lớp 1 (Sương mờ 20% + Khoảng cách/Phương vị) → Lớp 2 (Thực địa 0đ vs 20 Đốm Lửa) → Lớp 3 (`WaxSeal3D` giữ `950ms` + vỡ 6–8 mảnh sáp tứ diện 3D).
- **Lề sách Dư Địa Chí (`buildReaderMarginalia`)**: Sinh các ghi chú bật/tắt gọn trong màn đọc (`dialect`, `heritage`, `geography`, `trail`) chỉ từ siêu dữ liệu công khai (`category`, `origin_declaration`, `province_code`, `place_label`, `ward_display_name`) và `PROVINCE_GAZETTEER_CATALOG`. **Không bao giờ** đọc hay làm lộ 80% nội dung khi `unlock_state === "LOCKED"`.

---

## 6. Bất Biến Phase 1A, RN 0.88.1, Bảo Mật & Tiêu Chí Nghiệm Thu (`M1–M5`)

1. **Ràng buộc `tools/check-restricted-tables.mjs`**: Script này quét toàn văn bản thô (kể cả comment/JSDoc) trong `packages/shared/src/**`, `apps/mobile/src/**` và `apps/web/src/**`. Khi viết code/comment ở M1–M4, **tuyệt đối không** viết tên định danh bảng/cột bị hạn chế (hãy dùng diễn giải tiếng Việt như *"toàn văn truyện chưa mở khóa"*, *"tọa độ gốc"*, *"số điện thoại"*).
2. **Bất biến Phase 1A & Địa giới**: 0 tiền thật (`Xu Vàng`, `VIP`, `Ngọc Kể`, `quảng cáo`, `REWARDED_AD`), mọi thay đổi số dư đi qua `wallet_apply` (hoặc sandbox staging), đúng **34** tỉnh/thành (`0` `"63 tỉnh"`, `0` `"quận/huyện"`), luôn hiện **Hoàng Sa & Trường Sa**, 0 lưu lịch sử GPS.
3. **Bất biến Giao diện & RN 0.88.1**: 0 `#22C55E`/`#166534`, 0 `.webp` trên thẻ/đọc/tủ hiện vật, `LT_AUDIO_ENABLED = false` (`RadioAudioPlayer.tsx` còn nguyên không render), 0 `fontWeight`, 0 `StyleSheet.absoluteFillObject`, 0 `allowFontScaling={false}`, 0 URL bản đồ ngoài (`cartocdn`/`unpkg`/`mapbox`/`openstreetmap`) trong `chronicle/**`, 0 `localStorage`/`sessionStorage` trong `chronicle/**`, 0 `transition: all`/`!important`/`scale(0)`/`ease-in` trong CSS Chronicle.
4. **Cổng kiểm định cuối (M5)**:
   - `pnpm lint` (Biome + typecheck 7/7 + `check:restricted` + `check:deps`) & `pnpm test` PASS 100%.
   - `pnpm --filter @nghe-ke/mobile run bundle:check` + đóng gói sạch `apps/mobile/android/app/build/outputs/apk/release/app-release.apk` bằng `C:\dev\android-toolchain` (xác minh `aapt2` có `0` `RECORD_AUDIO`, `0` `ACCESS_BACKGROUND_LOCATION`, `0` `art/*.webp`).
   - `pnpm --filter @nghe-ke/web build` + kiểm định trình duyệt headless Chromium `--use-angle=swiftshader --enable-unsafe-swiftshader` trên Desktop `1440×900` & Mobile `390×844` (Đêm & Giấy Dó, Map 3D, vật thể 3D, đa tầng) đạt `0` lỗi console/network, dọn sạch tiến trình trên `:3000`, `:4000`, `:8081`, và **không** tự `git push` hay gộp vào `main`.
