# Biên Bản Nghiệm Thu & Kiểm Định `TD-59` — Map 3D Thực Thụ, Hệ Vật Thể 3D Three.js, AR Không Gian & Khám Phá Đa Tầng

- **Ngày lập**: 2026-12-26 (`2026-12-26T15:27:00Z`)
- **Nhánh làm việc**: `kiem-duyet/v2` (`HEAD` đã kiểm chứng `0bc0991`, `main` giữ nguyên tại `db49abf` — **0** `git push`, **0** gộp vào `main`)
- **Phạm vi**: Phase 1A (*Mở Lối*, 0 tiền thật) trên `apps/mobile` (trọng tâm, đóng gói APK qua `C:\dev\android-toolchain`), đồng bộ 1:1 với `apps/web` (`/demo` Chronicle) và lõi dùng chung `@nghe-ke/shared`
- **Tài liệu thiết kế đối chiếu**: `docs/04-prd-dac-ta-san-pham.md` (v1.3), `docs/07-thiet-ke-ui-ux-va-luong-man-hinh.md` (v1.7), `docs/ui-v2-zero/06-true-3d-ar-multilayer-spec.md`, `MOBILE-DESIGN.md`

---

## 1. Tóm Tắt Phạm Vi & Tuân Thủ Phase 1A

1. **Map 3D thực thụ (Mobile & Web)**:
   - Sinh tĩnh 100% ngoại tuyến lưới DEM & thềm lục địa `80×108` (`vietnam-dem-grid.json`, `bounds: [100.0..119.5, 5.5..24.5]`) qua `tools/build-mobile-3d-data.mjs`.
   - Mobile (`VietnamMap3DCanvas` + `VietnamGeoMap2D`): Three.js WebGL2 nội tuyến (`MAP_TRUE_3D_PITCH_DEG = 42`), xoay phương vị `bearingDeg` + nút la bàn `N`, 34 khối tỉnh nổi theo trạng thái sương mù Dư Địa Chí, 8 địa danh/hải đăng 3D, ống cung đường đèn lồng 3D, bộ chuyển 5 lớp bản đồ (`MapLayerVisibility`), giữ trọn lớp fallback RN/SVG (`MAP_3D_PITCH_DEG = 28` / `0°`) khi bật `useReducedMotion()` hoặc lỗi WebGL.
   - Web (`/demo` `ChronicleMapStage` + `ChronicleThreeMapLayer.ts`): MapLibre `maxPitch: 58°` + `CustomLayerInterface` WebGL2 tự gắn lại qua `style.load` (Đêm/Ngày) + `fill-extrusion` (`chr-province-plinths`, `chr-urban-landmarks-3d`), đồng bộ bộ chuyển 5 lớp bản đồ & tự phẳng về `0°` khi `reducedMotion`.
   - Chuẩn **34 tỉnh/thành (không cấp huyện)** và luôn hiển thị rõ **Quần đảo Hoàng Sa (Việt Nam)** & **Quần đảo Trường Sa (Việt Nam)**.
2. **Hệ vật thể 3D tương tác thật (Three.js PBR)**:
   - Gói nội tuyến tree-shaken `three` (`^0.188.0`) qua `tools/build-mobile-3d-bundle.mjs` -> `apps/mobile/src/three/bundle-html.ts` (0 gọi mạng ngoài).
   - 4 nhóm vật thể 3D đồng bộ Mobile & Web: `Medallion3D` / `Medallion3DWeb` (ấn triện 2 mặt đồng/vàng/đá xám), `NightOracleDeck3D` + *Ống xóc quẻ tre 3D* (lắc xóc & 3 thẻ quẻ lật `180°`, chỉ hiện 20% `hook_preview`), `WaxSeal3D` (`WaxSealHoldButton` chỉ mount WebGL2 `interactive={false}` khi nhấn giữ/khai ấn, vỡ 6–8 mảnh sáp tứ diện 3D + `WaxSealRitualWeb`), và `Artifact3DViewer` (12 hiện vật văn hóa trên bệ sơn mài).
   - Bảng màu chuẩn *Đêm Sơn Mài / Giấy Dó* + *Chàm* (`#2A5C55` / `#4B7F78` / `#8CBAB2`, **0** `#22C55E`/`#166534`), **0** ảnh AI `.webp` trên thẻ/đọc/tủ hiện vật, và `LT_AUDIO_ENABLED = false` (`RadioAudioPlayer.tsx` giữ nguyên trạng thái ngủ đông, không render).
3. **Hệ thống Khám phá Đa tầng (Phase 1A)**:
   - `@nghe-ke/shared/retention`: `gazetteer.ts` (đủ 34 tỉnh/thành), `lantern-trails.ts` (5 tuyến đa chặng + manh mối + ấn hoàn thành), `artifacts.ts` (12 hiện vật phi tiền tệ), `journey-notebook.ts` (*Sổ Tay Hành Trình Lữ Khách*), `reader-layers.ts` (*Lề sách Dư Địa Chí* chỉ suy diễn từ siêu dữ liệu công khai, tuyệt đối không lộ 80% thân bài khi `LOCKED`).
   - Mobile (`ProvinceGazetteerSheet`, `TrailProgressBar` đa chặng, `ArtifactCabinetView` + `ArtifactInspectorModal`, `JourneyNotebookView` lưu bưu thiếp qua MMKV, `ReaderScreen` marginalia) đồng bộ 1:1 với Web (`/demo` `ProvinceGazetteerDrawer`, `LanternTrailBar`, `ArtifactCabinetWeb`, `ChronicleProfileView` dùng React state — 0 `localStorage`/`sessionStorage`).

---

## 2. Kết Quả Kiểm Định Tự Động, APK & SwiftShader (Gate 1 & Gate 2)

| Hạng mục kiểm tra | Lệnh / Quy trình | Kết quả | Số liệu & Bằng chứng cụ thể |
| :--- | :--- | :---: | :--- |
| **Lint, Typecheck & Quy tắc tĩnh** | `pnpm lint` | **PASS** (exit `0`) | `biome lint .` (`491` tệp, `0` lỗi); `pnpm typecheck` **7/7** workspace PASS; `check:restricted` (`354` tệp, `0` vi phạm); `check:deps` PASS |
| **`@nghe-ke/shared`** | `pnpm -r --workspace-concurrency=1 test` | **PASS** | **8 files** · **143/143 tests PASS** (`td59-acceptance.test.ts` 5/5, `td59-regression.test.ts` 1/1, `retention.test.ts` 15/15) |
| **`@nghe-ke/mobile`** | `pnpm -r --workspace-concurrency=1 test` | **PASS** | **16 files** · **191/191 tests PASS** (`td59-acceptance.test.ts` 5/5, `td59-regression.test.ts` 5/5, `spatial-3d-m3.test.ts` 18/18, `retention-m4.test.ts` 12/12) |
| **`@nghe-ke/web`** | `pnpm -r --workspace-concurrency=1 test` | **PASS** | **11 files** · **90/90 tests PASS** (`td59-acceptance.test.ts` 4/4, `studio-v2.test.ts` 13/13, `demo-ui.test.ts` 8/8) |
| **`@nghe-ke/db`** | `pnpm -r --workspace-concurrency=1 test` | **PASS** | **4 passed, 1 skipped (5 files)** · **23 passed, 4 skipped (27 tests)** (`wallet-concurrency.pg.test.ts` skip do chưa bật Docker PostgreSQL `TD-07`; `codegen`, `db.integration`, `rules-sync`, `migrate` PASS) |
| **`workers/moderator`** | `pnpm -r --workspace-concurrency=1 test` | **PASS** | **9 files** · **130/130 tests PASS** |
| **`@nghe-ke/api`** | `pnpm -r --workspace-concurrency=1 test` | **PASS** | **15 files** · **108/108 tests PASS** (`59.31s`; kiểm chứng `wallet_apply`, mở khóa, vùng mờ, đọc thử 20%, bảo vệ bảng/toàn văn hạn chế, `stories-moderation`, `wave2-hardening`, `launch-readiness.e2e`) |
| **`tools/seed-import`** | `pnpm -r --workspace-concurrency=1 test` | **PASS** | **2 files** · **4/4 tests PASS** |
| **Tổng bộ test toàn Repo** | `pnpm -r --workspace-concurrency=1 test` | **PASS** (exit `0`) | **65 passed, 1 skipped (66 files)** · **689 passed, 4 skipped (693 tests)** |
| **Mobile JS/Hermes Bundle** | `pnpm --filter @nghe-ke/mobile run bundle:check` | **PASS** (exit `0`) | `1566 modules` đóng gói sạch; `_expo/static/js/android/entry-716e8cf1a4ef1be46475117c6fafbf14.hbc` (**5.2 MB**) |
| **Android Release APK** | `APP_ENV=preview` + `C:\dev\android-toolchain` (`.\gradlew.bat assembleRelease --no-daemon`) | **PASS** (exit `0`) | `BUILD SUCCESSFUL in 1m 17s` (`1065` tasks: `79` executed, `986` up-to-date); `apps/mobile/android/app/build/outputs/apk/release/app-release.apk` = **`130,803,478` bytes**; `aapt2` xác nhận có `CAMERA`, `ACCESS_COARSE_LOCATION`, `ACCESS_FINE_LOCATION`, **0** `RECORD_AUDIO`, **0** `ACCESS_BACKGROUND_LOCATION`; kiểm tra Zip xác nhận **0** `art/*.webp` (`1379` mục, chỉ có `10` biểu tượng mipmap `res/*.webp`) |
| **Web `next build` & Headless Chromium SwiftShader** | `pnpm --filter @nghe-ke/web build` + Chromium `--use-angle=swiftshader --enable-unsafe-swiftshader --enable-webgl --ignore-gpu-blocklist` | **PASS** (exit `0`) | `next build` **46/46** routes PASS; WebGL2 SwiftShader hoạt động (`ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)`); kiểm thử `/` · `/tinh/ha-noi` · `/demo` ở Desktop `1440×900` & Mobile `390×844` (Đêm & Giấy Dó, Map 3D/2D, Layer Switcher, Dư Địa Chí 34 + Hoàng Sa, Quẻ Đêm 3D, Lề sách + Ấn sáp 3D, Ấn Triện 3D lật 2 mặt, Tủ Hiện Vật 12 + Inspector 3D, Sổ Tay Hành Trình); **0** uncaught `pageerror`, **0** HTTP 404/500, **0** lỗi console JS/Three.js/MapLibre, **0** URL bản đồ/CDN ngoài, **0** tiến trình sót trên `:3000`, `:4000`, `:8081` |
| **Gate 2 Review & Empirical Challenger** | Reviewers Shard A & Shard B + Empirical Challenger + Repair Wave 1 | **PASS** | Reviewers Shard A & B: **PASS (`0 CRITICAL`, `0 SHOULD FIX`)**. Empirical Challenger phát hiện 4 lỗi tinh vi (`BUG-1` căn chỉnh Mercator DEM, `BUG-2` giải phóng GPU `CanvasTexture`/`BufferGeometry`, `BUG-3` tự chọn hiện vật theo tỉnh trong `ArExplorerModal`, `BUG-4` lọc trường nhạy cảm/non-allowlist ở `pickOracleCards`/`pickOracleStories` cho truyện khóa) — đã vá triệt để trong Repair Wave 1 kèm test hồi quy vĩnh viễn tại `packages/shared/test/td59-regression.test.ts` (**1/1 PASS**) & `apps/mobile/test/td59-regression.test.ts` (**5/5 PASS**). |

---

## 3. Biên Bản Khả Thi & Kiến Trúc AR Trên Mobile (`apps/mobile`)

- **Kiến trúc đã triển khai & biên dịch sạch APK**: **Sensor-Tracked Markerless Spatial AR** dùng module Kotlin chính chủ Expo SDK 58 (`expo-camera` + `expo-sensors`: `DeviceMotion` + `Magnetometer`) phủ lớp `ThreeWebViewHost` nền trong suốt (`androidLayerType="hardware"`, `WebGLRenderer({ alpha: true })`) qua `react-native-webview` — **không** dùng thư viện C++ ARCore SLAM nặng (`@reactvision/react-viro`) và **không** dùng `expo-gl`.
- **Chuỗi fallback an toàn**:
  1. Đủ camera + con quay (`DeviceMotion`) + từ kế (`Magnetometer`) + `!reduceMotion`: chạy **Spatial Story Radar** (*La bàn Kể Chuyện AR*) và **AR Artifact Showcase** (*Đặt Hiện Vật 3D*) trực tiếp trên `CameraView`.
  2. Thiếu cảm biến hướng trên thiết bị giá rẻ: tự hạ cấp sang **Touch-Look AR** (giữ `CameraView` + kéo chạm xoay 3D).
  3. Từ chối quyền camera, thiết bị không có camera hoặc bật `useReducedMotion()`: tự chuyển sang **Safe 3D Studio Fallback** trên nền *Đêm Sơn Mài* kèm thông báo giải thích nhã nhặn.
- **Bảo vệ quyền riêng tư & quyền OS**:
  - `CameraView` gỡ khỏi cây render ngay khi đóng `ArExplorerModal` (`visible === false`), chỉ làm nền xem trước (0 chụp ảnh, 0 quay video, 0 upload).
  - Tuyệt đối không lưu lịch sử vị trí GPS (chỉ đọc `latestFix` RAM từ `MapScreen`) và chỉ dùng tọa độ công khai `display_geog`.
  - Manifest APK xác minh qua `aapt2`: có `CAMERA`, `ACCESS_COARSE_LOCATION`, `ACCESS_FINE_LOCATION`; **0** `RECORD_AUDIO`, **0** `ACCESS_BACKGROUND_LOCATION`.

---

## 4. Trạng Thái Đồng Bộ Figma (`21qavLtDZ2yAT34K8EqVUv`) — Chặn Ngoài Repo (Starter Plan Quota)

- Khi thực hiện Gate M0 ngày 2026-12-26:
  - `whoami` xác nhận tài khoản: `user_id: "1430827230883860005"`, `handle: "dphung1308"`, `email: "phung352100@gmail.com"`, `plan: "Phụng Đăng's team"` (`tier: "starter"`, `seat: "Full"`, `role: "admin"`).
  - `create_session` thành công (`sessionId: "6c45aa34-0e9e-47ed-9239-abbdf496d38e"`).
  - Lệnh `use_figma` bị từ chối bởi hạn mức gói Figma Starter:
    > `Encountered error in tool execution: You've reached the Figma MCP tool call limit on the Starter plan. Upgrade your plan for more tool calls: https://www.figma.com/files/team/1430827233057259516/all-projects?upgrade=mcp_rate_limit_paywall Use the whoami tool for more plan details. Learn more: https://developers.figma.com/docs/figma-mcp-server/rate-limits-access/`
- Toàn bộ bản thiết kế token, component 3D và 17 khung màn hình (`M1..M10` Mobile `390×844` + `W1..W7` Web `1440×900` / `390×844`) đã được ghi chi tiết trong `docs/ui-v2-zero/06-true-3d-ar-multilayer-spec.md` §1 để đồng bộ ngay lên Figma (`use_figma` + `get_screenshot`) khi hết hạn mức hoặc sau khi nâng gói, nên mục `TD-59` trong `CHECKLIST-TON-DONG.md` được giữ `- [ ]` đúng Quy tắc #2 cho phần đồng bộ Figma ngoài repo này.
