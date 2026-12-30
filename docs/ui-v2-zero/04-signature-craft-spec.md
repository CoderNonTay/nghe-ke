# Nghe Kể Studio V2 — Đặc tả 6 Tính Năng Chữ Ký (Signature Craft)

Tài liệu thiết kế trước code (`AGENTS.md` #1) cho gói nâng cấp 6 tính năng chữ ký trên `/demo` (Nghe Kể Studio V2), giữ nguyên toàn bộ quy tắc bất biến Phase 1A (`docs/04`, `docs/10`, 34 tỉnh/thành, Hoàng Sa – Trường Sa, không lưu lịch sử GPS, không lộ 80% toàn văn khi chưa mở khóa).

## 1. Bản đồ sống + Thắp Đèn Dần (Fog-of-War) + Canh Giờ Việt Nam
- **Canh giờ Việt Nam (`map/vietnam-time.ts`):** ánh xạ giờ thực sang 10 mốc truyền thống (`Canh Một` 19–21h, `Canh Hai` 21–23h, `Canh Ba` 23–01h, `Canh Tư` 01–03h, `Canh Năm` 03–05h, `Rạng Đông` 05–07h, `Sớm Mai` 07–11h, `Chính Ngọ` 11–14h, `Xế Chiều` 14–17h, `Hoàng Hôn` 17–19h) cùng phụ đề bản đồ (`formatMapAwakeSubtitle`).
- **Lớp khí quyển (`map/MapAtmosphereOverlay.tsx`):** Canvas 2D offscreen sprite nhẹ (`DPR ≤ 1.5`, dừng `rAF` khi `document.hidden`, `paused`, hoặc `prefers-reduced-motion`), sương chàm-bạc + 14 tàn đèn dầu ở Đêm Sơn Mài; tối đa 6 hạt bụi giấy mờ ở Giấy Dó Cổ; `pointer-events: none`.
- **Thắp đèn dần (`v2-unlocked-pools` trong `lacquer-map-style.ts`):** tính hoàn toàn từ truyện có `viewer.unlock_state !== "LOCKED"` (không lưu lịch sử vị trí người dùng — `AGENTS.md` #5), phủ quầng đèn dầu ấm lên góc phố đã mở khóa và bảo toàn nguyên vẹn khi `setStyle()` đổi Đêm ↔ Ngày.

## 2. Nghi thức Gieo Quẻ Đêm Nay (`rituals/NightOracleModal.tsx`)
- Mở từ nút `Gieo Quẻ` trên `TopNavBarV2`, `StoryDiscoveryRail` và `EditorialFeedView`.
- Xếp 3 thẻ tre sơn mài úp mặt (chọn ngẫu nhiên 3 truyện thuộc 3 tỉnh khác nhau, ưu tiên truyện chưa mở khóa).
- Chạm 1 thẻ → lật 3D (`rotateY(180deg)`, `520ms var(--v2-ease-out)`, hạ cấp crossfade `180ms` dưới `prefers-reduced-motion`) hiện tranh sơn mài `16:9`, địa danh và câu móc câu trích từ `hook_preview_content` (tuyệt đối 0 byte toàn văn 80%).
- Hành động **`Theo dấu quẻ này →`** đóng modal, chuyển về tab `"map"`, bay camera (`flyTarget`) tới vị trí câu chuyện và mở `StoryReaderStage`.

## 3. Vệt Đèn Dẫn Lối (`map/lantern-trails.ts` + lớp `v2-trail`)
- `buildLanternTrails(allStories)` tự dựng tối đa 5 tuyến đi bộ 3–5 điểm từ truyện thật hiện có theo chuỗi gần nhất (`nearest-neighbor`, tính quãng đường Haversine):
  1. *Đêm Thăng Long Quanh Hồ Gươm* (`01`)
  2. *Dấu Xưa Sông Hương* (`46`)
  3. *Đà Lạt Trong Màn Sương* (`68`)
  4. *Sài Gòn Đêm Mưa* (`79`)
  5. *Hải Trình Biển Đảo* (`48` / `56`, ưu tiên Hoàng Sa – Trường Sa – Côn Đảo)
- Lớp WebGL `v2-trail-glow` + `v2-trail-line` (chỉ vàng quỳ đứt nét, `line-cap`/`line-join` đặt trong `layout`, không đặt trong `paint`) kết hợp huy hiệu chặng La Mã (`I`..`V`) và Thẻ Tuyến Đang Đi.

## 4. In Bưu Thiếp Ký Ức `9:16` (`rituals/postcard-renderer.ts` & `MemoryPostcardModal.tsx`)
- Kết xuất 100% trên Canvas trình duyệt khổ chuẩn `1080 × 1920` (`9:16`), không cần máy chủ: tranh sơn mài nửa trên, nền **Giấy Dó Cổ** (`/art/texture-giay-do.webp`) hoặc **Đêm Sơn Mài** nửa dưới, câu trích dẫn `Newsreader` tự xuống dòng tiếng Việt, con dấu Son Ta đỏ vuông ghi tỉnh + canh giờ, chân thiệp `NGHE KỂ · DƯ ĐỊA CHÍ 34 TỈNH THÀNH VIỆT NAM`.
- Kích hoạt từ nút **`In Bưu Thiếp`** trong `StoryReaderStage` (chỉ hiện khi truyện **đã mở khóa trọn vẹn**) và từ Thẻ Triện Phóng To của từng tỉnh trong `PassportPocketView`.

## 5. Ấn Triện Chạm Khắc Riêng 34 Tỉnh + Thẻ Triện Phóng To (`views/RegionalSealGlyphs.tsx` & `PassportPocketView.tsx`)
- 8 bộ họa tiết mộc bản SVG nét mảnh (`strokeWidth="1.35"`) phủ đủ `34/34` mã tỉnh trong `VIETNAM_PROVINCES`: `thap-rua`, `mai-dinh`, `non-cao`, `hai-dang`, `ngo-mon`, `rung-thong`, `cau-vong`, `song-nuoc`.
- Ô chưa đặt chân khắc chìm thanh mảnh; ô đã đóng triện mang nền son ta `#9E2E24`, mực `#F6E5D4` và góc nghiêng thủ công.
- Chạm vào ô tỉnh mở **Thẻ Chi Tiết Triện Tỉnh** phóng to kèm tranh sơn mài đại diện, tối đa 3 truyện tiêu biểu, nút bay tới tỉnh trên Bản Đồ và nút In Bưu Thiếp tỉnh.

## 6. Chế độ Ngắm Phố 100% (Mobile Immersive Map) & Siết bố cục Tuyển Tập
- Trên Mobile (`isMobileLayout` ở tab `"map"`): chạm vào nền bản đồ trống hoặc nút `Ngắm phố` (`≥ 44×44px`) bật `immersiveMap`.
- Khi `immersiveMap === true`: đồng bộ trượt ẩn dải tìm kiếm đỉnh (`.v2-mobile-strip` → `translateY(-130%)`), Mini Peek Sheet (`translateY(120%)`) và thanh 5 tab đáy (`.v2-tabbar` → `translateY(120%)`) trong `260ms var(--v2-ease-drawer)`, đồng thời hiện viên thuốc kính **`Hiện thanh công cụ`** góc dưới phải (`≥ 44px`).
- Siết khoảng trống đầu trang Tuyển Tập trên Mobile (`v2-editorial.css`) để khung Hero sơn mài lộ cao ngay màn hình đầu tiên, kèm nút **`Gieo Quẻ Đêm Nay`**.

## Hợp đồng kiểu dùng chung (`types.ts` v2.1)
- Thêm `LanternTrailStop`, `LanternTrail`, `PostcardPayload`.
- Mở rộng optional props trên `AtlasMapCanvasV2Props`, `StoryReaderStageProps`, `EditorialFeedViewProps`, `PassportPocketViewProps` để bảo đảm tương thích ngược 100%.

## Ràng buộc kiểm chứng
- Không chứa từ cấm Phase 1B (`Xu Vàng`, `Ngọc Kể`, `VIP`, `63 tỉnh`, `quận/huyện`, `REWARDED_AD`).
- Không lộ 80% toàn văn khi chưa mở khóa, không lưu lịch sử vị trí vào `localStorage`/`sessionStorage`, không URL bản đồ bên ngoài.
- Toàn bộ CSS Studio V2 (`v2-*.css`) có 0 `transition: all`, 0 `scale(0)`, 0 `ease-in`, 0 `!important`.
- Xanh 100%: `biome lint --diagnostic-level=error`, `pnpm typecheck`, `pnpm --filter @nghe-ke/web test`, `pnpm check:restricted`, `pnpm check:deps`, `pnpm --filter @nghe-ke/web build`.
