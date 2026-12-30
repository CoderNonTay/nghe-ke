# 03 — Kiến Trúc Tái Thiết Từ Số 0: Nghe Kể Studio V2 (`Sơn Mài Đêm Sương · Full-Bleed Cinematic Atlas`)

- **Phiên bản:** `2.0.0` (25/12/2026)
- **Người lập:** Zero-Based Experience & System Architect (`architect`)
- **Đầu vào đã kiểm chứng 100%:**
  - Nghiên cứu hành vi & bản đồ đô thị: `docs/ui-v2-zero/01-anti-slop-and-ux-research.md` (`@ux-researcher`)
  - Bộ 10 tài sản nghệ thuật độc bản (`apps/web/public/art/*.webp`, đã kiểm định trực tiếp từng tệp ảnh): `docs/ui-v2-zero/02-art-assets-catalog.md` (`@art-studio`)
  - Hợp đồng API & dữ liệu hiện hữu: `apps/web/src/components/demo/{demo-api.ts, demo-data.ts, demo-story-assist-types.ts}`, `packages/shared/src/{business-rules.ts, provinces.ts, schemas/*}`, `apps/web/test/demo-ui.test.ts`
- **Tài liệu gốc được đồng bộ trước khi code (`AGENTS.md` #1):** `docs/07-thiet-ke-ui-ux-va-luong-man-hinh.md` (Bản `1.3`)

---

## 0. Tuyên Ngôn Tái Thiết & 12 Ràng Buộc Bất Khả Xâm Phạm

Bản thiết kế này **đập bỏ hoàn toàn** khung vỏ cũ (`StudioShowcaseFrame` nhốt Desktop trong iPhone đen, bản đồ zoom thành phố rỗng xám, danh sách text đơn điệu 0% hình ảnh, ấn sáp CSS 2D đặt trên skeleton giả chữ, ngôn ngữ lộ demo). Toàn bộ giao diện mới được xây sạch từ số 0 trong hai thư mục độc lập:
- **Mã nguồn React/Map/Art:** `apps/web/src/components/studio-v2/**`
- **Hệ CSS sạch (0 kế thừa `demo.css` / `mobile-studio.css` / `lt-*.css`):** `apps/web/src/app/demo/v2/**`
- **Điểm nối duy nhất:** `apps/web/src/app/demo/page.tsx` chuyển sang render `<StudioV2Workspace />`.
- **Giữ nguyên 100% các file cũ trong `apps/web/src/components/demo/`** (`demo-api.ts`, `demo-data.ts`, `demo-story-assist-types.ts`, `RadioAudioPlayer.tsx`, `motion/lt-spring.ts`, `motion/lt-motion.ts`, `map/camera.ts`, `map/lantern-source.ts`, `VietnamMapCanvas.tsx`, `CreateStoryModal.tsx`, `WalletPassportModal.tsx`, `StoryBrowseModal.tsx`) để tái sử dụng tầng API/toán học đã kiểm chứng và bảo đảm **0 hồi quy** đối với toàn bộ bộ test cũ (`demo-ui.test.ts`, admin, SEO, pháp lý).

### Kiểm soát 12 quy tắc `AGENTS.md` trong Kiến Trúc V2

| Quy tắc | Ràng buộc cứng trong Studio V2 | Cách kiểm chứng tự động |
| :--- | :--- | :--- |
| **#1 Tài liệu trước, code sau** | `03-zero-rebuild-blueprint.md` & `docs/07` (v1.3) chốt xong trước Đợt 2. | Kiểm tra git diff tài liệu trước code. |
| **#2 Không lộ tọa độ gốc, toàn văn 80%, SĐT** | Tuyệt đối **không** render 80% toàn văn vào DOM (kể cả `opacity: 0` hay `blur`) trước khi `fetchStoryFull()` trả về sau mở khóa; không hiển thị số `lat/lng` thô trên UI (chỉ hiển thị `place_label`, `ward_display_name, province_name` và `unlock_radius_m`). | Unit test `StoryReaderStage` với `fullStory = null` xác nhận 0 byte toàn văn trong HTML. |
| **#3 Số dư qua `wallet_apply`** | Chỉ gọi `unlockStoryRemote` / `claimDailyQuest` trong `demo-api.ts` kèm `Idempotency-Key`. | Tái sử dụng 100% `demo-api.ts`. |
| **#4 Hằng số từ `BUSINESS_RULES`** | Mọi con số (`20` Đốm Lửa, trần `300`, `250–2.500` từ, `120` ký tự tiêu đề, `1.000` ký tự bình luận, `7` ngày chuỗi, `+5/+25/+30`) đọc trực tiếp từ `BUSINESS_RULES`. | Quét code `studio-v2/` 0 magic number nghiệp vụ. |
| **#5 Không lưu lịch sử vị trí** | Geolocation chỉ gọi khi người dùng bấm nút sau thẻ giải thích mềm (`docs/07` §3.1), giữ trong React state RAM duy nhất (0 `localStorage`, 0 `sessionStorage` cho tọa độ). | Quét `localStorage`/`sessionStorage` trong `studio-v2/`. |
| **#6 Phase 1A — 0 tiền thật** | Không hiển thị `Xu Vàng`, `VIP`, `Ngọc Kể`, lọc bỏ hoàn toàn `REWARDED_AD` khỏi Trạm Đốm Lửa. | Test `expectPhase1ACompliant` trên SSR mọi màn hình. |
| **#7 34 tỉnh/thành, không cấp huyện** | Đọc `VIETNAM_PROVINCES` (34 tỉnh: 15 Bắc · 11 Trung · 8 Nam), chỉ dùng `Phường / Xã / Đặc khu`, cấm `63 tỉnh`, `quận/huyện`. | Test kiểm đủ 34 mã tỉnh trên Hộ Chiếu & Kể Chuyện. |
| **#8 Luôn hiển thị Hoàng Sa & Trường Sa** | Phủ cứng 2 nhãn **Quần đảo Hoàng Sa (Việt Nam)** & **Quần đảo Trường Sa (Việt Nam)** trên mọi mức zoom `4–18` + có mặt trong SSR HTML; dữ liệu đô thị lọc sạch mọi thẻ `boundary`/`place=sea`. | Test SSR `DemoPage` + test validator trong `build-urban-layers.mjs` + chụp ảnh zoom 4..14. |
| **#9 Test tự động bắt buộc** | Giữ xanh 100% test cũ + bổ sung `apps/web/test/studio-v2.test.ts`. | `pnpm --filter @nghe-ke/web test` + `pnpm lint`. |
| **#10 Ảnh tải lên qua API** | Không thêm upload trực tiếp R2 ở `/demo`. | Không áp dụng upload trực tiếp. |
| **#11 Tên endpoint chuẩn `docs/06`** | 0 endpoint backend mới; giữ nguyên toàn bộ endpoint trong `demo-api.ts` và `/api/demo-story-assist`. | Tái sử dụng `demo-api.ts` nguyên trạng. |
| **#12 Cập nhật `CHECKLIST-TON-DONG.md`** | Ghi nhận tiến độ vào checklist khi nghiệm thu hoàn tất Đợt 2. | Kiểm tra commit cuối. |
| **Bổ sung Founder (24–25/12)** | **Tạm ẩn âm thanh Radio (`LT_AUDIO_ENABLED = false`)**, giữ nguyên `RadioAudioPlayer.tsx`, xóa chữ `"Podcast"` lạc quẻ trên giao diện; xóa sạch demo-speak (`@app_reviewer`, `Người Khám Phá Demo`, `Mô phỏng bạn đang đứng...`, nút `Điền mẫu` nổi góc trên). | Test SSR `not.toContain("Radio Đêm Khuya")` & kiểm tra ngữ cảnh UI. |

---

## 1. Hệ Thống Token Thẩm Mỹ, Màu Sắc & Kiểu Chữ (`v2-tokens.css`)

### 1.1. Căn chỉnh màu khớp tuyệt đối với 10 tác phẩm `apps/web/public/art/*.webp`

Qua kiểm định trực tiếp toàn bộ 10 tệp `.webp` (Ô Quan Chưởng, Cầu Trường Tiền, Rừng Thông Đà Lạt, Cầu Móng, Rừng Tràm U Minh, Hải Đăng Biển Đông, Ngõ Cổ Đèn Lồng, Ấn Sáp Lý–Trần, Giấy Dó `#F3EDE0`, Tiểu Cảnh Hộ Chiếu Sơn Then), điểm then chốt để tranh **hòa tan tự nhiên không lộ đường cắt hộp** là lấy đúng **Sơn Then Đêm lạnh `#0A0D12`** (thay vì nâu bùn `#0E0C0A` của bản cũ) làm nền gốc chế độ Đêm, và lấy đúng **Giấy Dó Ngà `#F3EDE0`** làm chất liệu chế độ Ngày.

| Token CSS (`--v2-*`) | Đêm Sơn Mài (`data-theme="night"`, mặc định) | Giấy Dó Cổ (`data-theme="day"`) | Tương phản WCAG & Vai trò |
| :--- | :---: | :---: | :--- |
| `--v2-bg-canvas` | `#0A0D12` | `#ECE4D4` | Nền gốc khớp tuyệt đối viền sơn then của cả 10 tác phẩm; 0 ranh giới hộp khi phủ vignette. |
| `--v2-bg-surface` | `#12151C` | `#F6F1E5` | Bề mặt thẻ nổi, trang đọc, sổ Hộ Chiếu. |
| `--v2-bg-elevated` | `#181C25` | `#FBF8F0` | Trạng thái thẻ nổi bật / hover. |
| `--v2-bg-glass` | `rgba(11, 14, 20, 0.82)` | `rgba(246, 241, 229, 0.88)` | Kính sơn mài / kính giấy dó cho Top Bar & Story Rail (`backdrop-filter: blur(20px) saturate(1.15)`). |
| `--v2-bg-glass-thin` | `rgba(13, 17, 24, 0.72)` | `rgba(246, 241, 229, 0.80)` | Nút bản đồ, Rich Map Preview Card (`blur(14px)`). |
| `--v2-border-hairline` | `rgba(201, 155, 86, 0.14)` | `rgba(110, 80, 40, 0.16)` | Đường chỉ vàng quỳ / mực nâu cực mảnh. |
| `--v2-border-strong` | `rgba(201, 155, 86, 0.34)` | `rgba(143, 93, 30, 0.38)` | Viền thẻ đang chọn, khung nẹp đồng cổ. |
| `--v2-ink-primary` | `#EFE7D6` *(Vỏ Trứng)* | `#1D1915` *(Mực Mộc Bản)* | **14.8:1** (Đêm) · **15.5:1** (Ngày) — AAA. Cấm `#000`/`#FFF` thuần. |
| `--v2-ink-secondary` | `#B9AE9A` | `#4E453B` | **8.4:1** (Đêm) · **8.3:1** (Ngày) — AAA. Trích đoạn, địa danh. |
| `--v2-ink-muted` | `#8B8273` | `#6A5F51` | **4.9:1** (Đêm) · **5.5:1** (Ngày) — AA. Metadata, thời gian đọc. |
| `--v2-gold` | `#C99B56` *(Vàng Quỳ)* | `#8F5D1E` *(Đồng Hun)* | **7.3:1** trên `#12151C` · **5.0:1** trên `#F6F1E5`. Đốm Lửa, đèn truyện, CTA văn bản. *(Ngày: chỉ dùng chữ thường trên `#F6F1E5`, không đặt chữ nhỏ trên `#ECE4D4`.)* |
| `--v2-gold-bright` | `#E2BE7F` | `#724612` | Điểm sáng hover & tia lửa. |
| `--v2-vermilion` | `#A83429` *(Son Ta)* | `#9A2D22` *(Son Ta Cổ)* | Ấn sáp, triện Hộ Chiếu 34 tỉnh, Drop-Cap. |
| `--v2-vermilion-text` | `#E69486` | `#9A2D22` | **8.0:1** (Đêm) · **6.7:1** (Ngày). Chữ nhãn son / cảnh báo nhẹ. |
| `--v2-jade` | `#4B7F78` *(Chàm Sương)* | `#2A5C55` *(Chàm Cổ)* | Tín hiệu GPS, nút *"Quét quanh đây (0đ)"*, con dấu Thực địa. **0 xanh lá, 0 tím neon.** |
| `--v2-jade-text` | `#8CBAB2` | `#2A5C55` | **8.5:1** (Đêm) · **6.7:1** (Ngày). |
| `--v2-cat-mystery` | `#D96857` | `#9A2D22` | Đèn & nhãn *Bí ẩn & Tin đồn*. |
| `--v2-cat-history` | `#DFBA7B` | `#8F5D1E` | Đèn & nhãn *Lịch sử*. |
| `--v2-cat-life` | `#E9DFCB` | `#52493F` | Đèn & nhãn *Đời sống*. |
| `--v2-scrim` | `rgba(5, 7, 11, 0.72)` | `rgba(26, 21, 15, 0.56)` | Màn mờ sau Trang Đọc Split-Stage & Command Palette. |
| `--v2-shadow-panel` | `0 24px 60px rgba(0, 0, 0, 0.58)` | `0 20px 50px rgba(34, 24, 12, 0.16)` | Chiều sâu vật liệu sơn mài / giấy bồi. |

### 1.2. Hệ Kiểu Chữ Tiếng Việt (`next/font`, 0 tải font ngoài lúc chạy)

Kế thừa trực tiếp `apps/web/src/app/demo/fonts.ts` (`--font-lt-display`, `--font-lt-read`, `--font-lt-ui`):
- **Display & Địa danh (`--v2-font-display`):** `Newsreader` (có `opsz` & italic) — tiêu đề truyện, wordmark *Nghe Kể*, số đếm lớn Hộ Chiếu, nhãn sông hồ/chủ quyền trên bản đồ.
- **Văn bản truyện (`--v2-font-read`):** `Literata` — đoạn móc câu 20%, toàn văn 80%, vùng viết thư Kể Chuyện.
- **Giao diện & Điều khiển (`--v2-font-ui`):** `Be Vietnam Pro` 400/500/600 — điều hướng, chip lọc, metadata. Mọi chỉ số (`420 m`, `180 Đốm Lửa`, `7/34`) bật `font-variant-numeric: tabular-nums`.

| Cấp chữ | Class | Cỡ chữ & Chiều cao dòng | Ứng dụng |
| :--- | :--- | :--- | :--- |
| Display Hero | `.v2-t-display` | `clamp(26px, 2.4vw, 34px)` / `1.22` (`Newsreader` 500) | Tiêu đề trang đọc, Hero Tuyển Tập. |
| Editorial Title | `.v2-t-title` | `21px` / `1.28` (`Newsreader` 500) | Tiêu đề Thẻ Tiêu Điểm, đầu trang Sổ Hộ Chiếu. |
| Card Title | `.v2-t-card` | `15.5px` / `1.36` (`Newsreader` 500) | Hàng truyện trong Cột Dẫn Chuyện & Lưới Tuyển Tập. |
| Reading Prose | `.v2-t-prose` | `var(--v2-reader-size, 18.5px)` / `1.82` (`Literata` 400) | Văn bản truyện (`max-width: 60ch`). |
| UI Body | `.v2-t-body` | `14px` / `1.55` (`Be Vietnam Pro` 400) | Trích đoạn ngắn, mô tả, giải thích. |
| UI Label | `.v2-t-label` | `12.5px` / `1.4` (`Be Vietnam Pro` 500) | Chip, địa danh, nút, nhãn tab. |
| Micro Kicker | `.v2-t-micro` | `11px` / `1.3` (`Be Vietnam Pro` 600, `letter-spacing: 0.08em`, uppercase) | Nhãn vùng miền, mốc thời gian, trạng thái. |

### 1.3. Quy Tắc Chất Liệu Giấy Dó & Quy Chuẩn Mobile-Native (`v2-tokens.css`)

1. **Vân Giấy Dó Thật (`texture-giay-do.webp`):** Không áp trực tiếp kéo giãn trên phần tử cuộn dài; đặt qua lớp giả `::before` cố định (`position: fixed` / `sticky` nền, `pointer-events: none`, `opacity: 0.36`, `background: url('/art/texture-giay-do.webp') center / cover no-repeat`) phủ dưới chữ ở `data-theme="day"` và ở chế độ giấy đọc `data-paper="giay-do"` — giữ sợi vỏ dó tự nhiên và độ tương phản chữ `#1D1915` đạt **> 13:1**.
2. **Nền tảng Mobile-Native (Bắt buộc):**
   - `html`: `-webkit-tap-highlight-color: transparent; -webkit-text-size-adjust: 100%; overscroll-behavior: none;`
   - App shell dùng `height: 100dvh` (fallback `100vh`), vùng cuộn nội bộ dùng `overscroll-behavior: contain`.
   - `input, textarea, select` có `font-size: 16px` tại `@media (pointer: coarse)` (chặn iOS Safari tự phóng to).
   - `button, a, [role="button"]`: `touch-action: manipulation; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none;` (KHÔNG bao giờ đặt `user-select: none` lên thân bài truyện).
   - Mọi quy tắc `:hover` có chuyển động/đổi màu phải bọc trong `@media (hover: hover) and (pointer: fine)` để triệt tiêu sticky hover trên cảm ứng.
   - Đệm vùng tai thỏ/home bar bằng `env(safe-area-inset-top, 0px)` và `env(safe-area-inset-bottom, 0px)`.

---

## 2. Cuộc Cách Mạng 1 — Bố Cục Desktop-First Cinematic Atlas & Adaptive Mobile

### 2.1. Điểm gãy đáp ứng (Breakpoints) & Nguyên tắc không gian

| Khung nhìn | Chế độ bố cục | Hành vi cốt lõi |
| :--- | :--- | :--- |
| **Desktop (`≥ 1024px`)** *(Mặc định)* | **Full-Bleed Cinematic Atlas** | Bản đồ phủ trọn `100vw × 100dvh`; `TopNavBarV2` nổi `56px` trên đỉnh; `StoryDiscoveryRail` nổi bên trái (`392px`, cách mép `16px`, nút thu gọn `⟨` thành 1 viên nén nhỏ); `StoryReaderStage` mở dạng Split Editorial Stage 2 cột (`42% Tranh | 58% Chữ`, `min(92vw, 1240px) × min(88dvh, 860px)`); Hộ Chiếu mở 2 trang sách. |
| **Desktop — Chế độ xem thử Di Động** *(Tùy chọn, tắt mặc định)* | **Mobile Preview Stage** | Chỉ kích hoạt khi người dùng bấm nút phụ nhỏ `Di động` góc phải `TopNavBarV2`. Đặt toàn bộ `StudioV2Workspace` vào khung `396×852px` bo góc thanh lịch ở giữa sân khấu tối `#07090D`, kích hoạt đúng trải nghiệm Mobile (`data-preview-mobile="true"`), có nút 1 chạm `Quay lại toàn màn hình`. **Tuyệt đối không là mặc định.** |
| **Tablet (`768px – 1023px`)** | **Compact Atlas** | `StoryDiscoveryRail` gọn `336px` (có thể thu gọn), `StoryReaderStage` giữ Split 2 cột `38% | 62%`, Tuyển Tập 2 cột. |
| **Mobile (`< 768px`)** | **Native Mobile Atlas** | Ẩn `TopNavBarV2` desktop & nút `Di động`. Bản đồ `100vw × 100dvh`; trên đỉnh là dải tìm kiếm + chọn thành phố mảnh `44px`; ở đáy nổi **Mini Illustrated Peek Sheet** (cao `~122px` trên thanh 5 tab, 3 nấc lò xo `peek/half/full` dùng `lt-spring.ts`); thanh 5 tab cố định ở đáy (`56px + env(safe-area-inset-bottom)`, vùng chạm mỗi nút `≥ 44×44px`). |

### 2.2. Giải cứu 0–3 giây đầu (Zero-Click Visceral Hook)

```
┌──────────────────────────────────────────────────────────────────────────────┐
│ [Nghe Kể •]    Bản Đồ · Tuyển Tập · Kể Chuyện · Hộ Chiếu · Hồ Sơ   [⌘K][🔥180][◐][📱] │  56px Floating Bar
├──────────────────────────────────────────────────────────────────────────────┤
│ ┌──────────────────────────────┐                                             │
│ │ ĐANG KHÁM PHÁ · HỒ GƯƠM   [⟨]│       [Hồ Tây]      • •     [Sông Hồng]     │
│ │ [Hà Nội][Huế][Hội An][Đà Lạt]│                 ╭───────────╮  Cầu Long Biên│
│ │ [Tất cả][Bí ẩn][Lịch sử][Đời]│                 │ [Ảnh 56px]│  (vàng quỳ)   │
│ │ ┌──────────────────────────┐ │                 │ Ô Quan    │               │
│ │ │  TRANH SƠN MÀI 16:9      │ │                 │ Chưởng... │  ● Đèn Bí ẩn  │
│ │ │  hanoi-o-quan-chuong     │ │                 │ 380m · 20%│               │
│ │ │  [Bí ẩn · 380m · Mở 0đ]  │ │                 ╰─────▼─────╯               │
│ │ └──────────────────────────┘ │                 [Hồ Hoàn Kiếm]              │
│ │ Tiếng gõ cửa Ô Quan Chưởng   │               (mực chàm + Đảo Ngọc Sơn)     │
│ │ "Đêm đông gió bấc lùa qua    │                                             │
│ │  vòm gạch rêu phong..."      │             [36 Phố Phường lưới phố thật]   │
│ │ [Mở 20% đọc thử →]           │                                             │
│ ├──────────────────────────────┤                                             │
│ │ [Ảnh] Chuyện Tháp Rùa  420m  │                                         [+] │
│ │ [Ảnh] 300 Kim Mã       1.8km │                                         [−] │
│ │ [Ảnh] Cầu Long Biên    1.1km │                                         [◎] │
│ ├──────────────────────────────┤                                        [VN] │
│ │ [◎ Quét quanh đây · Mở 0đ]   │                                             │
│ └──────────────────────────────┘                                             │
└──────────────────────────────────────────────────────────────────────────────┘
```

- **Quy tắc dữ liệu giây 0 (Featured Story Selection):**
  - Ngay khi `stories` tải về, tự động chọn `featuredStory`: ưu tiên `hoveredStory` / `selectedStory` nếu có, nếu không lấy câu chuyện gần vị trí `mapFocus` nhất (ưu tiên `LEGEND_MYSTERY` trong bán kính `5 km` quanh tâm thành phố đang đứng để mở ngay chất ma mị sơn mài).
  - Trong lúc chờ API (`loadingFeed && stories.length === 0`), hiển thị **tĩnh lặng khung tranh `/art/hanoi-o-quan-chuong.webp`** cùng tiêu đề mềm *"Đang lắng nghe nhịp phố cổ Hà Nội…"* (không dùng skeleton nhấp nháy rẻ tiền!).
- **Trên Mobile (`< 768px`) ở nấc `peek`:**
  - Hiển thị ngay **Thẻ Mồi Câu Thu Gọn (`Mini Illustrated Card`)**: ảnh vuông `64×64px` (bo `10px`, tranh sơn mài của `featuredStory`) | cột giữa: nhãn `QUANH BẠN · Hồ Gươm` + tiêu đề `1` dòng sắc nét + `1` dòng trích đoạn móc tò mò | góc phải: nút tròn Chàm Sương `Quét 0đ` (`44×44px`). Bấm vào thẻ mở thẳng Trang Đọc; vuốt lên kéo sang nấc `half` xem toàn bộ danh sách truyện quanh đây.

### 2.3. Chuẩn hóa SSR & Khả năng truy cập (Khớp 100% `demo-ui.test.ts`)

1. Thanh điều hướng 5 tab (cả Desktop Top Bar lẫn Mobile Bottom Bar) luôn gắn đúng `<nav aria-label="Điều hướng 5 tab chính Nghe Kể">`.
2. Cột Dẫn Chuyện (Desktop) / Ngăn kéo đáy (Mobile) luôn gắn `aria-label="Câu chuyện quanh bạn"`.
3. `AtlasMapCanvasV2` luôn render sẵn khối chú dẫn chủ quyền truy cập được (hiển thị đẹp trong chế độ fallback và trên bản đồ) chứa nguyên văn `"Quần đảo Hoàng Sa (Việt Nam)"` và `"Quần đảo Trường Sa (Việt Nam)"` ngay ở SSR.
4. Sạch 100% chuỗi cấm: không chứa `Bản đồ vector nội bộ`, `Radio Đêm Khuya`, `Xu Vàng`, `Ngọc Kể`, `63 tỉnh`, `quận/huyện`, `VIP`, `reviewer@ngheke.vn`, `FUZZY_ZONE`, `HTTP 403`.
5. Sanitizer danh tính Demo: hàm `formatTravelerIdentity(user)` chuyển mọi tài khoản mẫu hệ thống (`username === "reviewer"` hoặc `display_name` chứa `"Demo"` / `"Reviewer"`) thành *"Lữ Khách Phố Cổ"* / `@lu_khach_viet` trên tầng hiển thị (không sửa dữ liệu backend).

---

## 3. Cuộc Cách Mạng 2 — Bản Đồ Phố Phường Đêm Sương Tự Chủ 2 Tầng (`Self-Hosted Dual-Scale Lacquer Atlas`)

### 3.1. Kiến trúc 2 tầng dữ liệu (0 external runtime calls · 100% an toàn chủ quyền)

```mermaid
flowchart TB
    subgraph BuildTime["Build-Time (Chạy 1 lần khi tạo gói tĩnh — KHÔNG chạy lúc người dùng mở web)"]
        O["OSM Overpass API\n(maps.mail.ru fallback overpass-api.de)"] --> S["tools/build-urban-layers.mjs\n• Chỉ lấy water/riverbank/park/highway/bridge\n• OSM Relation Multipolygon Ring-Stitcher\n• Cấm tuyệt đối boundary / place=sea\n• Land-Bounds Sovereignty Validator"]
        S --> U["apps/web/public/maps/urban/\n• manifest.json + curated landmarks\n• 6 đô thị: hanoi, hue, danang-hoian, dalat, hcm, cantho\n• provincial-cores.geojson (28 tỉnh lỵ còn lại)"]
    end
    subgraph Runtime["Runtime (100% Self-Hosted trong apps/web/public/ — 0 external requests)"]
        N["Tầng Quốc Gia (z 4.2–10.2)\nvietnam-relief-{night,day}.webp\nvietnam-34.geojson + vietnam-geography.geojson"] --> M["MapLibre GL JS v4.7.1\n(vendored /vendor/maplibre/)"]
        U --> L["urban-pack-loader.ts\nLazy-load theo viewport bbox (z ≥ 9.2)\nMerge vào source 'v2-urban' (0 style reload)"]
        L --> M
        SOV["Lớp Chủ Quyền Cứng (z 4–18)\nQuần đảo Hoàng Sa (Việt Nam)\nQuần đảo Trường Sa (Việt Nam)"] --> M
        LAN["Đèn Lồng Tụ Khí WebGL\n+ Rich Map Preview Card\n+ Hover Sync 2 chiều"] --> M
    end
```

### 3.2. Đặc tả bắt buộc cho `tools/build-urban-layers.mjs`

1. **Bộ nối vòng OSM Multipolygon (`stitchRelationRings`) — BẮT BUỘC:**
   - Theo phát hiện thực nghiệm của `@ux-researcher`, **Hồ Hoàn Kiếm (`relation 198437`)**, **Sông Hồng (`relation 21400745`)**, **Hồ Tây**, **Sông Hương (Cồn Hến)**, **Sông Sài Gòn** đều là OSM `relation[type=multipolygon]`.
   - Truy vấn Overpass phải dùng `out body; >; out skel qt;` (hoặc `out geom;`), tách member `role === "outer"` và `role === "inner"`, ghép nối các chuỗi `way` cùng đầu/cuối thành vòng khép kín (`first === last`), tính diện tích có dấu (shoelace) để ghép đúng lỗ đảo (`inner` nằm trong `outer` tương ứng — ví dụ Đảo Ngọc Sơn & Tháp Rùa nổi giữa Hồ Hoàn Kiếm!) thành GeoJSON `Polygon` / `MultiPolygon` hợp lệ.
2. **Danh mục gói xuất tĩnh (`apps/web/public/maps/urban/`):**
   - **6 đô thị trọng điểm** (đủ nước, công viên, 3 cấp đường + lõi phố cổ + cầu, `eps = 0.00008°`, 5 chữ số thập phân):
     1. `hanoi.geojson`: `[105.775, 20.975, 105.915, 21.085]` + lõi phố cổ `[105.843, 21.022, 105.862, 21.042]`
     2. `hue.geojson`: `[107.535, 16.415, 107.635, 16.505]` + lõi Kinh thành/Sông Hương `[107.568, 16.458, 107.595, 16.480]`
     3. `danang-hoian.geojson`: `[108.160, 15.860, 108.370, 16.105]` + lõi Phố cổ Hội An `[108.320, 15.872, 108.338, 15.884]`
     4. `dalat.geojson`: `[108.400, 11.885, 108.495, 11.985]` + lõi Hồ Xuân Hương `[108.430, 11.930, 108.462, 11.955]`
     5. `hcm.geojson`: `[106.640, 10.735, 106.745, 10.825]` + lõi Bến Nghé/Cầu Móng `[106.688, 10.762, 106.712, 10.785]`
     6. `cantho.geojson`: `[105.710, 9.995, 105.795, 10.085]` + lõi Bến Ninh Kiều `[105.775, 10.025, 105.792, 10.042]`
   - **28 tỉnh lỵ còn lại (`provincial-cores.geojson`):** bán kính `~6 km` quanh `(centerLat, centerLng)` của 28 tỉnh còn lại trong `VIETNAM_PROVINCES`, lấy `natural=water`, `waterway=river`, `highway=trunk|primary|secondary`, `eps = 0.00012°`.
   - **`manifest.json`:** chứa metadata 7 gói (`id`, `url`, `bbox`, `minZoom`) + danh sách địa danh đô thị tuyển chọn (`landmarks` 6–10 điểm/đô thị: *Hồ Hoàn Kiếm, Hồ Tây, Sông Hồng, Cầu Long Biên, 36 Phố Phường, Văn Miếu, Sông Hương, Cầu Trường Tiền, Đại Nội Huế, Sông Hàn, Cầu Rồng, Phố Cổ Hội An, Hồ Xuân Hương, Đồi Cù, Sông Sài Gòn, Cầu Móng, Chợ Bến Thành, Bến Ninh Kiều...*).
3. **Sovereignty & Hygiene Gate trong script:**
   - Từ chối ghi bất kỳ đối tượng nào có `tags.boundary`, `tags.place === "sea"`, `tags.place === "ocean"`, hoặc có tọa độ nằm ngoài khung đất liền `[102.1, 8.3] → [109.6, 23.4]`.
   - Chuẩn thuộc tính gọn: `properties: { k: "water" | "park" | "waterway" | "road_major" | "road_minor" | "road_historic" | "bridge", n?: string }`.
   - Cập nhật `apps/web/public/maps/ATTRIBUTION.md` ghi rõ nguồn `© OpenStreetMap contributors` (ODbL 1.0) cho thư mục `urban/`.

### 3.3. Phối màu lớp bản đồ & Quy tắc Camera V2 (`lacquer-map-style.ts` & `v2-camera.ts`)

1. **Thứ tự xếp lớp MapLibre (dưới → trên):**
   - `ocean-bg` (`#070A0F` Đêm / `#DFD7C5` Ngày)
   - `relief-raster` (tắt êm từ `z 7.5 → 10.2`) → `neighbors-veil` → `neighbors-border` → `graticule-lines` → `archipelago-ring-fill` & `archipelago-ring-line` → `vietnam-coast-glow`
   - `provinces-fill` (`#10151B` Đêm / `#F2ECE0` Ngày, `fill-opacity`: `z 7.5: 0 → z 9.5: 0.94`) → `provinces-highlight-fill`
   - `rivers` (sông quốc gia, mờ dần `z 9.8 → 11.2` nhường chỗ cho mặt nước đô thị thật!)
   - **Nhóm Đô Thị (`source: "v2-urban"`):**
     - `v2-urban-parks` (`fill`, `z ≥ 10.0`, `#121F1C` Đêm / `#E1E5D6` Ngày, fade `z 10.0 → 10.8`)
     - `v2-urban-water-fill` (`fill`, `z ≥ 9.2`, `#060B11` Đêm / `#CFD9D7` Ngày, fade `z 9.2 → 10.0`) + `v2-urban-water-rim` (`line`, `z ≥ 9.5`, `rgba(143, 184, 176, 0.24)` Đêm / `rgba(42, 92, 85, 0.28)` Ngày, `0.8px`)
     - `v2-urban-waterway` (`line`, `z ≥ 10.2`, `rgba(108, 150, 154, 0.34)` Đêm / `rgba(66, 108, 114, 0.38)` Ngày, `1 → 2.4px`, `layout: { "line-cap": "round", "line-join": "round" }`)
     - `v2-urban-road-historic` (`line`, `z ≥ 12.0`, `rgba(237, 229, 213, 0.08)` Đêm / `rgba(82, 73, 63, 0.12)` Ngày, `0.5 → 1.0px`)
     - `v2-urban-road-minor` (`line`, `z ≥ 11.0`, `rgba(237, 229, 213, 0.12)` Đêm / `rgba(82, 73, 63, 0.18)` Ngày, `0.6 → 1.5px`)
     - `v2-urban-road-major` (`line`, `z ≥ 9.6`, `rgba(201, 155, 86, 0.24)` Đêm / `rgba(116, 88, 52, 0.30)` Ngày, `0.9 → 2.6px`)
     - `v2-urban-bridges` (`line`, `z ≥ 10.8`, `rgba(223, 186, 123, 0.54)` Đêm / `rgba(143, 93, 30, 0.58)` Ngày, `1.5 → 3.0px`)
   - `provinces-line` → `vietnam-national-rim` → `provinces-highlight-border` → `sovereignty-islands-glow` → `sovereignty-islands` → `selected-zone-fill` & `selected-zone-ring`
   - **Lớp Đèn Lồng Tụ Khí (`buildLanternLayers`):** mở rộng thêm lớp `v2-lantern-focus-ring` (vòng vàng quỳ mảnh `r: 14px` chạy mượt khi hover/chọn 1 truyện từ Cột Dẫn Chuyện hoặc bản đồ).
   - **Cấm tuyệt đối:** không đặt `line-cap` hay `line-join` vào `paint` (phải nằm trong `layout`), không khai báo `glyphs` ngoài.
2. **Camera & Padding V2 (`v2-camera.ts`):**
   - `V2_FOCUS_ZOOM = 12.5` (kẹp `[11.6, 13.2]`), `V2_FOCUS_PITCH = 26°`, `V2_OVERVIEW_PITCH = 0°`.
   - **Padding động:**
     - Desktop có Rail mở: `{ top: 76, bottom: 32, left: 432, right: 32 }`
     - Desktop Rail thu gọn: `{ top: 76, bottom: 32, left: 48, right: 48 }`
     - Mobile (`< 768px`): `{ top: 72, bottom: 184, left: 16, right: 16 }`
   - **Adapter sẵn cho `TD-04` (`docs/10a`):** Helper `resolveVnVectorTileStyleUrl()` trả `process.env.NEXT_PUBLIC_VN_TILE_STYLE_URL?.trim() || null`; khi `null` (mặc định `/demo`) chạy 100% tự chủ 0 external calls.
3. **Rich Map Preview Card & Đồng Bộ 2 Chiều:**
   - Khi rê chuột lên đèn truyện (`@media (hover: hover)`) hoặc chạm 1 lần vào đèn trên mobile/desktop:
     - Hiển thị `RichMapPreviewCard` định vị sát đèn (tự lật trên/dưới/trái/phải để không tràn khung, `transform-origin` hướng đúng về tâm đèn, phóng nhẹ `scale(0.96) → scale(1)` trong `140ms var(--v2-ease-out)`).
     - Nội dung thẻ: ảnh sơn mài `56×56px` (`resolveStoryArtwork`), chấm màu thể loại, tiêu đề trọn vẹn (tối đa 2 dòng, `Newsreader`), địa danh + khoảng cách, 1 dòng hook, nút `"Đọc 20% →"`.
     - Đồng thời gửi `onHoverStory(story.id)` để thẻ tương ứng trong `StoryDiscoveryRail` sáng viền đồng cổ (`--v2-border-strong`).
4. **Luồng Xin Quyền Vị Trí Mềm (`docs/07` §3.1):**
   - Không bao giờ bật `navigator.geolocation.getCurrentPosition` ngay khi vừa mở trang!
   - Khi người dùng bấm `Vị trí của tôi ◎` hoặc `Quét quanh đây (0đ)` lần đầu trong phiên, mở **Thẻ Giải Thích Thực Địa** nhẹ (kính sơn mài, 2 nút: *"Cho phép định vị 1 lần"* | *"Tiếp tục xem tại Hà Nội"*), ghi rõ: *"Vị trí chỉ dùng 1 lần để mở khóa miễn phí truyện quanh bạn — Nghe Kể không lưu lịch sử di chuyển."* Chỉ khi người dùng đồng ý mới gọi Geolocation (giữ duy nhất trong React state).

---

## 4. Cuộc Cách Mạng 3 — Thư Viện Tranh, Trang Đọc Split Editorial Stage & Ấn Sáp 3D Thật

### 4.1. Bộ Ánh Xạ Nghệ Thuật 3 Tầng (`apps/web/src/components/studio-v2/art/story-artwork.ts`)

Phủ **100% 34/34 tỉnh/thành + Hoàng Sa/Trường Sa + 406 truyện** từ 7 tranh vùng miền + 3 vật phẩm chất liệu trong `apps/web/public/art/`:

```ts
export type StoryArtworkId =
  | "hanoi-o-quan-chuong"
  | "hue-cau-truong-tien"
  | "dalat-rung-thong"
  | "saigon-cau-mong"
  | "mekong-rung-tram"
  | "biendong-hai-dang"
  | "vietnam-mystery-lantern";

export interface StoryArtworkAsset {
  readonly id: StoryArtworkId;
  readonly src: `/art/${StoryArtworkId}.webp`;
  readonly alt: string;
  readonly objectPosition: string;
  readonly regionMood: string;
  /** Vùng trống âm bản an toàn đặt chữ trên tranh */
  readonly safeTextZone: "left" | "top-left" | "top" | "bottom";
}

export const TACTILE_ART_ASSETS = {
  waxSeal: "/art/artifact-wax-seal.webp",
  giayDoTexture: "/art/texture-giay-do.webp",
  passportEmblem: "/art/passport-lacquer-emblem.webp",
} as const;
```

- **Thứ tự ưu tiên của `resolveStoryArtwork(story, options?: { variantIndex?: number })`:**
  1. **Tầng 1 (Khớp địa danh/từ khóa theo ranh giới từ bằng `normalizeVietnameseSearch`):** Biển đảo & Hoàng Sa/Trường Sa (`biendong-hai-dang`) → Hà Nội/Phố cổ (`hanoi-o-quan-chuong`) → Huế/Sông Hương (`hue-cau-truong-tien`) → Đà Lạt/Tây Nguyên (`dalat-rung-thong`) → Sài Gòn/Cầu Móng (`saigon-cau-mong`) → Miền Tây/Rừng tràm (`mekong-rung-tram`) → Đèn lồng/Ngõ cổ/Hội An (`vietnam-mystery-lantern`).
  2. **Tầng 2 (Sắc thái `LEGEND_MYSTERY` ngoài 6 điểm neo & chống lặp lưới Editorial):** Khi `variantIndex` lẻ hoặc truyện `LEGEND_MYSTERY` chưa khớp từ khóa đặc hiệu, xen kẽ hợp lý giữa `vietnam-mystery-lantern`, `dalat-rung-thong` (vùng núi/cao nguyên) và `mekong-rung-tram` (vùng sông nước) để lưới Tuyển Tập luôn giàu nhịp điệu.
  3. **Tầng 3 (Ánh xạ mặc định đủ 34/34 mã tỉnh theo `02-art-assets-catalog.md` §4.1):**
     - `hanoi-o-quan-chuong`: `01, 24, 25, 33, 37` (5 tỉnh)
     - `vietnam-mystery-lantern`: `19, 20, 38, 40, 42` (5 tỉnh)
     - `dalat-rung-thong`: `04, 08, 11, 12, 14, 15, 52, 66, 68` (9 tỉnh)
     - `hue-cau-truong-tien`: `44, 46, 48` (3 tỉnh — đất liền/Hội An)
     - `biendong-hai-dang`: `22, 31, 51, 56` (4 tỉnh biển + toàn bộ truyện Hoàng Sa `48` / Trường Sa `56`)
     - `saigon-cau-mong`: `75, 79, 80` (3 tỉnh)
     - `mekong-rung-tram`: `82, 86, 91, 92, 96` (5 tỉnh)
     - **Tổng = 34/34 tỉnh/thành.**
- **Chuẩn chống CLS (`Cumulative Layout Shift = 0`):** Mọi khung tranh đều khóa cứng `aspect-ratio` (`16 / 9`, `4 / 3`, `1 / 1`), tranh Hero/Featured dùng `loading="eager" fetchPriority="high"`, các thẻ danh sách dùng `loading="lazy" decoding="async"`.

### 4.2. Trang Đọc Điện Ảnh `Split Editorial Stage` (`StoryReaderStage.tsx`)

- **Desktop (`≥ 768px`):** Hộp triển lãm căn giữa `width: min(92vw, 1240px)`, `height: min(88dvh, 860px)`, chia 2 cột:
  - **Cột Trái (`42%`, cố định toàn chiều cao):**
    - Tranh minh họa sơn mài `100%` chiều cao (`object-fit: cover`, `object-position` lấy từ `StoryArtworkAsset`).
    - Hai lớp phủ chuyển sắc hòa liền mạch vào trang chữ (không bao giờ có đường cắt cứng):
      - Ngang: `linear-gradient(90deg, transparent 58%, var(--v2-reader-bg) 100%)`
      - Đáy: `linear-gradient(180deg, rgba(10,13,18,0) 48%, rgba(10,13,18,0.88) 100%)`
    - Chú dẫn xuất xứ tinh tế ở góc dưới trái (luôn đọc rõ trên nền tối đáy tranh): thể loại · `place_label` · `ward_display_name, province_name` · `Vùng mờ bán kính ${unlock_radius_m} m` · nhãn nguồn gốc (`ORIGIN_LABELS`) · tác giả · phút đọc.
  - **Cột Phải (`58%`, cuộn dọc độc lập, `overscroll-behavior: contain`):**
    - Thanh tiến độ đọc `2px` màu Vàng Quỳ (`transform: scaleX(ratio)`, cập nhật trực tiếp qua DOM ref, 0 React re-render khi cuộn!).
    - Thanh công cụ dính trên đỉnh: Trạng thái (`Đọc thử 20%` / `Đã mở trọn vẹn`) · 3 chất liệu giấy đọc (**Đêm** `#101319` | **Giấy Dó** `#F3EDE0` + vân `texture-giay-do.webp` | **Sáng** `#FAF8F4`) · cỡ chữ `A− / A+` (`17 / 19 / 21px`) · Lưu truyện · Đóng `×`.
    - Nội dung: Tiêu đề `Newsreader` + đoạn mở đầu có **Drop-Cap Son Ta** (`Literata`).
    - **Cổng Khóa 20% (`!isUnlocked || ritualPending`):**
      - 3 dòng cuối của `hook_preview` tan dần bằng `mask-image: linear-gradient(180deg, #000 54%, transparent 100%)` — **XÓA SỔ 100% vạch skeleton giả chữ!**
      - **Bức Thiệp Niêm Phong** với **`WaxSealRitual3D`**:
        - Hiển thị ảnh thật `/art/artifact-wax-seal.webp` (`88×88px` trong khung tròn viền đồng cổ, phóng `scale(1.38)` kết hợp `radial-gradient` mask ở chế độ Đêm và viền đồng nổi + bóng đổ mềm ở chế độ Giấy Dó — **tuyệt đối không lộ nền vuông** và **không in chữ đè lên hoa văn mây-sen Lý–Trần!**).
        - Vòng đồng tiến độ SVG (`r = 49`, `pathLength = 100`) nạp từ `0 → 100` trong `650ms linear` khi người dùng nhấn giữ (`onPointerDown`); nhả sớm trước `650ms` thu hồi mượt `200ms var(--v2-ease-out)`; nhấn `Enter`/`Space` xác nhận tức thì cho người dùng bàn phím.
        - Nhãn hành động bằng `Newsreader` ngay dưới ấn sáp (*"Giữ 0,6 giây để phá niêm phong"* / *"Đang mở niêm phong…"*).
        - 2 lựa chọn mở khóa Phase 1A thanh lịch bên dưới (0 demo-speak):
          1. **`Đến tận nơi · Mở miễn phí 0đ`** — *"Xác nhận thực địa trong bán kính vùng kể chuyện để mở 0đ và đóng triện Hộ Chiếu"*
          2. **`Mở từ xa · ${price} Đốm Lửa`** — *"Ví hiện có ${balance} Đốm Lửa"* (nếu thiếu Đốm Lửa: hiện nút nhẹ dẫn sang Trạm Đốm Lửa miễn phí).
      - **Bảo mật tuyệt đối `AGENTS.md` #2:** Khối `UnveilBlock` (80% phần còn lại sau `remainderAfterPreview`) CHỈ được mount khi `fullStory !== null` (tức đã qua API mở khóa thực).
    - **Sau khi mở trọn 100%:**
      - `source_note` (nếu có) · Con dấu Thực địa (nếu mở bằng GPS) · 3 Biểu cảm (`Cuốn hút` · `Hoài niệm` · `Rợn gáy`) · Bình luận 2 khu vực chống lộ kết (`Cảm nhận chung` | `Bàn luận sau khi đọc`) · **Thẻ "Câu chuyện kế tiếp gần đây"** (có ảnh sơn mài `64×64px`, nối tiếp hành trình khám phá!).
- **Mobile (`< 768px`):** Trượt lên phủ toàn màn hình `100dvh` bằng lò xo `animateSpring` (`lt-spring.ts`), hỗ trợ vuốt tay 1:1 xuống để đóng; ảnh sơn mài `16:9` tràn mép trên (`full-bleed`) tan xuống tiêu đề truyện.

---

## 5. Cuộc Cách Mạng 4 — Tuyển Tập Tạp Chí, Sổ Hộ Chiếu 2 Trang, Kể Chuyện & Hồ Sơ

### 5.1. Tuyển Tập — Dòng Chảy (`EditorialFeedView.tsx`)
- Khung biên tập `max-width: 1180px`, căn giữa, padding thoáng.
- Header tạp chí + 3 phân luồng (`Quanh bạn` · `Thịnh hành` · `Đang theo dõi` — đồng bộ `docs/07` §2) + ô tìm nhanh + dải lọc thể loại & tỉnh tiêu biểu.
- **Bài Hero Biên Tập (khi không tìm kiếm):** Lưới bất đối xứng `1.35fr / 1fr` — trái là tranh sơn mài `16:9` tràn khung (`fetchPriority="high"`), phải là kicker `Chọn lọc đêm nay · {tỉnh}`, tiêu đề `Newsreader 30px`, địa danh, 4 dòng `hook_preview_content`, tác giả, thời gian đọc, nút `"Mở 20% đọc thử →"`.
- **Lưới Biên Tập 3 cột** (`2` cột trên tablet, `1` cột trên mobile): Mỗi thẻ có khung ảnh `4:3` (`resolveStoryArtwork(story, { variantIndex: i })` chống lặp ảnh khi cùng tỉnh!), hover nhấc nhẹ `-2px` & ảnh zoom `1.03` bên trong khung (`@media (hover: hover)`), tiêu đề tối đa 2 dòng, trích đoạn 2 dòng, chân thẻ có địa danh + dấu trạng thái (`20%` / `Đã mở`).

### 5.2. Sổ Hộ Chiếu Dư Địa Chí 34 Tỉnh, Túi Ký Ức & Trạm Đốm Lửa (`PassportPocketView.tsx`)
- 3 ngăn rõ ràng trên cùng: **`Hộ Chiếu 34 Tỉnh`** (mặc định khi bấm tab Hộ Chiếu) · **`Túi Ký Ức (${count})`** · **`Trạm Đốm Lửa`**.
- **Sổ Hộ Chiếu 34 Tỉnh — Bố cục Mở Đôi 2 Trang Sách (`max-width: 1160px`, Desktop `40% | 60%`, có đường gáy sách mảnh ở giữa):**
  - Chất liệu nền: vân giấy dó thật (`/art/texture-giay-do.webp` nhẹ) ở chế độ Ngày và sơn mài đen `#12151C` viền vàng quỳ mảnh ở chế độ Đêm.
  - **Trang Trái (Bìa & Tổng quan hành trình):**
    - Bức tiểu cảnh sơn mài **`/art/passport-lacquer-emblem.webp`** (`16:9`) đóng khung nẹp đồng mảnh, tiêu đề *"Hộ Chiếu Dư Địa Chí"* đặt trang trọng trên khoảng trời sơn then phía trên (`0%–33%` chiều cao ảnh).
    - Số đếm lớn `Newsreader`: `${visited} / 34` *tỉnh, thành đã đặt chân*.
    - **3 thanh tiến độ theo 3 miền chuẩn địa giới 34 tỉnh** (phá hiệu ứng nản lòng `0/34`):
      - **Bắc Bộ:** `x / 15` (`01, 04, 08, 11, 12, 14, 15, 19, 20, 22, 24, 25, 31, 33, 37`)
      - **Trung Bộ & Tây Nguyên:** `y / 11` (`38, 40, 42, 44, 46, 48, 51, 52, 56, 66, 68`)
      - **Nam Bộ:** `z / 8` (`75, 79, 80, 82, 86, 91, 92, 96`)
    - Lời cam kết riêng tư (*"Chỉ hiển thị riêng với bạn — Nghe Kể không lưu lịch sử di chuyển"*) + nút mời *"Khám phá tỉnh đầu tiên trên Bản Đồ"* khi `visited === 0`.
  - **Trang Phải (34 Ấn Triện Chạm Khắc):**
    - Bộ lọc nhanh (`Tất cả 34` · `Đã đóng triện` · `Chưa đặt chân`) + chia 3 nhóm theo 3 miền rõ ràng.
    - **Không dùng ô viền đứt nét (`dashed`) rẻ tiền!** Ô chưa đến là phiến khắc chìm tinh tế (viền hairline, tên tỉnh ngắn gọn, số truyện đang chờ); ô đã mở thực địa hiển thị **Ấn Triện Son Ta** chạm khung vuông bo mềm nghiêng cố định `-3° ± 2°` (`stampRotationDeg`) kèm số lần thực địa & ngày đóng dấu. Chạm bất kỳ ô nào → bay thẳng tới tỉnh đó trên Bản Đồ!
- **Trạm Đốm Lửa:** 7 ngọn đèn dầu minh họa chuỗi 7 ngày (`BUSINESS_RULES.QUEST_STREAK_LENGTH_DAYS`, thưởng `+5/ngày`, mốc ngày 7 `+25`) + danh sách nhiệm vụ 1 chạm (lọc sạch `REWARDED_AD`, ghi rõ trần `BUSINESS_RULES.DOM_LUA_BALANCE_CAP`).
- **Túi Ký Ức:** Lưới 2–3 cột các truyện đã mở hoặc đã lưu (có tranh minh họa + trạng thái sẵn sàng đọc).

### 5.3. Kể Chuyện (`StoryComposerView.tsx`)
- Bố cục 2 cột tĩnh lặng (`max-width: 1160px`, Desktop `64% Giấy viết | 36% Cột Trợ lý biên tập`, Mobile xếp dọc có nút bật/ẩn Trợ lý).
- **Cột Trái (Tờ giấy sáng tác là nhân vật chính):**
  - Trình tự 3 bước tự nhiên theo `docs/07`: (1) Vùng đất trong 34 tỉnh/thành + `Phường/Xã/Đặc khu` + `Địa danh gắn chuyện` + mức hiển thị (`Vùng mờ riêng tư` / `Địa danh công cộng`); (2) Chủ đề & Nguồn gốc (bắt buộc `sourceNote` với `REAL_HISTORICAL`); (3) Tiêu đề `Newsreader` lớn + khung viết `Literata` rộng rãi kèm thanh tiến độ từ `wordCount / BUSINESS_RULES.STORY_MIN_WORDS` (`250–2.500` từ) và hiển thị rõ các cảnh báo luật cứng Tầng 1 nếu API trả lỗi `422`.
- **Cột Phải (Trợ lý biên tập nội bộ — gọi `/api/demo-story-assist`):**
  - 3 nút tác vụ gọn gàng, sạch bóng chữ `"Podcast"`:
    - `Mở rộng từ ý thô` (`mode: "expand_draft"`)
    - `Chỉnh nhịp kể sâu lắng` (`mode: "podcast_polish"` — giữ nguyên mã API backend!)
    - `Gợi ý tiêu đề & rà luật` (`mode: "title_and_audit"`)
  - Hỗ trợ áp dụng 1 chạm, hoàn tác bản trước, chọn tiêu đề gợi ý, hiển thị nhận xét móc câu 20% & ghi chú an toàn.
  - Ở chân cột phụ đặt duy nhất 1 liên kết mờ *"Thử điền bản nháp minh họa"* (bỏ hoàn toàn nút `"Điền mẫu"` nổi góc trên phải).

### 5.4. Hồ Sơ Lữ Khách (`TravelerProfileView.tsx`)
- Bố cục 2 cột thanh lịch (`max-width: 1040px`):
  - **Cột Trái (Danh tính & Tùy chỉnh):** Ấn chữ cái đầu kiểu sơn mài, tên hiển thị sạch (*"Lữ Khách Phố Cổ"* thay cho `"Người Khám Phá Demo"`), 3 chỉ số gọn (`Đã mở` · `Hộ Chiếu X/34` · `Chuỗi N đêm`), công tắc **Đêm Sơn Mài / Giấy Dó Cổ**, cam kết quyền riêng tư & xóa dữ liệu vị trí.
  - **Cột Phải (Ví Đốm Lửa & Sổ cái):** Hiển thị số dư `dom_lua_balance / BUSINESS_RULES.DOM_LUA_BALANCE_CAP` kèm thanh đồng cổ, chú thích 0đ (không có bất kỳ dòng nào về Xu Vàng / VIP / Ngọc Kể), nút mở nhanh Trạm Đốm Lửa & Hộ Chiếu, cùng danh sách lịch sử giao dịch (`WALLET_TX_LABELS`).

---

## 6. Hệ Thống Chuyển Động & Biên Đạo (Motion & Choreography Specification)

Tuân thủ tuyệt đối `emil-design-eng`, `choreograph`, `animation-performance`, và `mobile-native`:
- **3 đường cong duy nhất (`v2-tokens.css`):**
  - `--v2-ease-out: cubic-bezier(0.23, 1, 0.32, 1)` (nhập cảnh, popover, phản hồi nhấn)
  - `--v2-ease-in-out: cubic-bezier(0.77, 0, 0.175, 1)` (tan sương 80%, dịch chuyển trên màn hình)
  - `--v2-ease-drawer: cubic-bezier(0.32, 0.72, 0, 1)` (đóng sheet/drawer)
- **5 lệnh cấm tuyệt đối trong toàn bộ `v2-*.css`:**
  1. **0** `transition: all` (luôn khai báo đích danh `transform`, `opacity`, `background-color`, `border-color`, `color`).
  2. **0** `scale(0)` ở trạng thái ẩn/nhập (luôn bắt đầu từ `scale(0.95)` hoặc `scale(0.96)` + `opacity: 0`; ngoại lệ duy nhất là thanh tiến độ đọc `scaleX(0)`).
  3. **0** `ease-in` trên điều khiển UI.
  4. **0** animation khi mở Command Palette (`⌘K` — hành động bàn phím tần suất cao phải hiện tức thì `0ms`).
  5. **0** `setState` theo từng khung hình kéo/cuộn (kéo sheet Mobile dùng `animateSpring` ghi thẳng `ref.current.style.transform`; cuộn trang đọc ghi thẳng `progressRef.current.style.transform`).

### Bảng Biên Đạo 4 Khoảnh Khắc Chữ Ký

#### Khoảnh khắc 1 — Khai mở Bản Đồ Đêm (`Initial Atlas Settle`, không chặn tương tác)
| Phần tử | Vai trò | Bắt đầu | Thời lượng | Chuyển động | Quan hệ |
| :--- | :--- | :---: | :---: | :--- | :--- |
| Bản đồ phố & Đèn lồng WebGL | Lead | `0ms` | `380ms` | Đèn lồng tăng opacity `0 → target` | — |
| `StoryDiscoveryRail` (Desktop) / `MiniPeek` (Mobile) | Support | `60ms` | `280ms` | `opacity: 0→1` + `translateY(10px → 0)` (`--v2-ease-out`) | Gối nhẹ sau đèn |
| `TopNavBarV2` | Decoration | `0ms` | `220ms` | `opacity: 0→1` (không trượt) | Cùng nhịp bản đồ |
| Các hàng truyện bên trong Rail | Static | — | — | **Không stagger riêng** (1 container = 1 entrance) | Theo container cha |

#### Khoảnh khắc 2 — Rê chuột / Chạm Đèn Bản Đồ (`RichMapPreviewCard`)
| Phần tử | Vai trò | Bắt đầu | Thời lượng | Chuyển động | Quan hệ |
| :--- | :--- | :---: | :---: | :--- | :--- |
| `v2-lantern-focus-ring` trên WebGL | Lead | `0ms` | `160ms` | Vòng đồng sáng quanh đèn | Tức thì |
| `RichMapPreviewCard` | Support | `0ms` | `140ms` | `opacity: 0→1` + `scale(0.96 → 1)` từ `transform-origin` hướng về đèn | Đồng thời với đèn |
| Hàng truyện tương ứng trong Rail | Decoration | `0ms` | `140ms` | Đổi `border-color` → `--v2-border-strong` | Đồng bộ 2 chiều |

#### Khoảnh khắc 3 — Nghi Thức Phá Niêm Phong Sáp Thật (`20% → 80%`)
| Phần tử | Vai trò | Bắt đầu | Thời lượng | Chuyển động | Quan hệ |
| :--- | :--- | :---: | :---: | :--- | :--- |
| Vòng đồng SVG (khi nhấn giữ) | Lead | `pointerdown` | `650ms` (`linear`) | `stroke-dashoffset: 100 → 0`; ấn sáp nén `scale(0.96)` | Có chủ đích; nhả sớm thu `200ms ease-out` |
| 4 mảnh sáp vỡ WAAPI (`artifact-wax-seal.webp` clip 4 góc) | Lead | Khi `fullStory` về (`0ms`) | `380ms` (`--v2-ease-out`) | Tách ra 4 góc `14–18px`, xoay `±10°`, `opacity: 1→0` | Kích hoạt bởi API |
| 2 vòng sáng đồng nở rộng | Support | `0ms` & `80ms` | `460ms` (`--v2-ease-out`) | `scale(0.92 → 2.15)`, `opacity: 0.7→0` | Cộng hưởng lúc vỡ |
| Khối 80% toàn văn (`UnveilBlock`) | Lead (hậu) | `110ms` | `640ms` (`--v2-ease-in-out`) | `clip-path: inset(0 0 100% 0) → inset(0 0 0 0)` + `blur(4px → 0)` | Gối sát sau lúc nứt |

#### Khoảnh khắc 4 — Đóng Triện Hộ Chiếu & Lưới Tuyển Tập
- **Lưới Tuyển Tập (lần mở đầu tiên trong phiên):** Chỉ 4 thẻ đầu có độ trễ giảm dần phi tuyến `[0ms, 45ms, 80ms, 105ms]`, trượt `translateY(8px → 0)` + `opacity: 0 → 1` (`240ms var(--v2-ease-out)`), tổng `≤ 300ms`; từ thẻ thứ 5 trở đi hiện cùng nhịp, không lặp lại khi quay lại tab.
- **Triện mới ở Hộ Chiếu:** Ấn son rơi nhẹ `scale(1.12) → scale(1)` ở góc nghiêng `-3° ± 2°` (`260ms var(--v2-ease-out)` + rung nhẹ `10ms`).
- **Tắt chuyển động (`prefers-reduced-motion: reduce`):** Gỡ toàn bộ `translate`, `scale`, `blur`, `clip-path` và độ trễ; chỉ giữ chuyển đổi `opacity` tối đa `180ms` để mọi nội dung luôn hiện đủ và dễ đọc.

---

## 7. Kiến Trúc Tệp Mã Nguồn & Hợp Đồng Giao Diện TypeScript (`studio-v2`)

### 7.1. Cây thư mục đầy đủ (100% tệp mới — không đè mã cũ)

```text
tools/
└── build-urban-layers.mjs                          # [Eng 1] Build-time OSM extractor + multipolygon stitcher

apps/web/public/maps/
├── ATTRIBUTION.md                                  # [Eng 1] Bổ sung OSM ODbL 1.0
└── urban/                                          # [Eng 1] Sinh từ build-urban-layers.mjs (0 runtime external calls)
    ├── manifest.json
    ├── hanoi.geojson
    ├── hue.geojson
    ├── danang-hoian.geojson
    ├── dalat.geojson
    ├── hcm.geojson
    ├── cantho.geojson
    └── provincial-cores.geojson

apps/web/src/app/demo/
├── page.tsx                                        # [Eng 4] Nối sang <StudioV2Workspace /> + import ./v2/*.css
└── v2/
    ├── v2-tokens.css                               # [Eng 4] Hệ token Đêm/Ngày, typography, mobile-native, reduced-motion
    ├── v2-shell.css                                # [Eng 4] TopBar, Story Rail, Command Palette, Mobile Peek & 5-Tab, Preview Frame
    ├── v2-map.css                                  # [Eng 1] Atlas canvas, Rich Preview Card, Landmarks, Controls, Sovereignty
    ├── v2-reader.css                               # [Eng 2] Split Editorial Stage, 3 giấy đọc, Drop-Cap, 3D Wax Seal, Comments
    ├── v2-editorial.css                            # [Eng 3] Tuyển Tập tạp chí (Hero + 3-col grid)
    ├── v2-passport.css                             # [Eng 3] Sổ Hộ Chiếu 2 trang, 34 ấn triện, Túi Ký Ức, Trạm Đốm Lửa
    └── v2-compose-profile.css                      # [Eng 3] Bàn viết Kể Chuyện 2 cột & Hồ Sơ Lữ Khách

apps/web/src/components/studio-v2/
├── types.ts                                        # [Eng 4] Hợp đồng kiểu dùng chung (khóa chuẩn tại §7.2)
├── art/
│   └── story-artwork.ts                            # [Eng 2] Ánh xạ 10 tài sản nghệ thuật 34/34 tỉnh
├── map/
│   ├── v2-camera.ts                                # [Eng 1] Zoom 12.5, padding thích ứng Desktop/Mobile
│   ├── urban-pack-loader.ts                        # [Eng 1] Lazy-loader & merger GeoJSON theo viewport
│   ├── lacquer-map-style.ts                        # [Eng 1] MapLibre v8 Dual-Scale Lacquer Style
│   └── AtlasMapCanvasV2.tsx                        # [Eng 1] Bản đồ toàn khung, hover 2 chiều, Rich Preview Card, GPS mềm
├── reader/
│   ├── WaxSealRitual3D.tsx                         # [Eng 2] Ấn sáp 3D thật /art/artifact-wax-seal.webp + nứt 4 mảnh
│   └── StoryReaderStage.tsx                        # [Eng 2] Split Editorial Stage Desktop + Full-Bleed Mobile Sheet
├── views/
│   ├── EditorialFeedView.tsx                       # [Eng 3] Tab Tuyển Tập (Dòng Chảy)
│   ├── PassportPocketView.tsx                      # [Eng 3] Tab Hộ Chiếu 34 Tỉnh · Túi Ký Ức · Trạm Đốm Lửa
│   ├── StoryComposerView.tsx                       # [Eng 3] Tab Kể Chuyện 2 cột + Trợ lý biên tập
│   └── TravelerProfileView.tsx                     # [Eng 3] Tab Hồ Sơ & Ví Đốm Lửa
└── shell/
    ├── TopNavBarV2.tsx                             # [Eng 4] Thanh điều hướng nổi 56px trên Desktop
    ├── CommandPaletteV2.tsx                        # [Eng 4] Tìm kiếm tức thì ⌘K (0ms)
    ├── StoryDiscoveryRail.tsx                      # [Eng 4] Cột Dẫn Chuyện Desktop + Mini Illustrated Sheet Mobile
    └── StudioV2Workspace.tsx                       # [Eng 4] Bộ điều phối trạng thái & API (tái sử dụng demo-api.ts)

apps/web/test/
└── studio-v2.test.ts                               # [Eng 4] Bộ test tự động chuyên biệt V2
```

### 7.2. Hợp Đồng Kiểu Dùng Chung (`apps/web/src/components/studio-v2/types.ts` — Khóa Cứng)

Các kỹ sư thi công song song dựa đúng vào các kiểu và chữ ký props dưới đây (mọi kiểu nghiệp vụ tái import từ `@nghe-ke/shared` và `../demo/*`):

```ts
import type {
  CommentItem,
  CommentZone,
  CreateStoryInput,
  DailyQuestsResponse,
  FeedStory,
  MapProvinceCluster,
  PassportResponse,
  ReactionType,
  ScanNearbyResponse,
  StoryCategory,
  StoryFull,
  StoryPreview,
  WalletBalance,
  WalletLedgerEntry,
} from "@nghe-ke/shared";
import type { CreateStoryResponse } from "../demo/demo-api";
import type { DemoTheme, MapFlyTarget, MapFocus } from "../demo/VietnamMapCanvas";

export type StudioV2Tab = "map" | "feed" | "compose" | "passport" | "profile";
export type PassportSegment = "passport" | "pocket" | "quests";
export type VietnamRegionId = "BAC" | "TRUNG" | "NAM";

export interface StoryDistanceRow {
  readonly story: FeedStory;
  readonly distanceKm: number;
}

export interface StudioToast {
  readonly id: number;
  readonly kind: "gold" | "jade" | "error";
  readonly text: string;
  readonly leaving: boolean;
}

export interface AtlasMapCanvasV2Props {
  theme: DemoTheme;
  stories: readonly FeedStory[];
  allStories: readonly FeedStory[];
  provinceClusters: readonly MapProvinceCluster[];
  selectedProvinceCode: string;
  selectedStory: FeedStory | null;
  hoveredStoryId: string | null;
  flyTarget: MapFlyTarget | null;
  railCollapsed: boolean;
  isMobileLayout: boolean;
  scanning: boolean;
  scanResult: ScanNearbyResponse | null;
  scanAnchorLabel: string | null;
  mapFocus: MapFocus;
  onFocusChange: (focus: MapFocus) => void;
  onVisibleStoriesChange: (storyIds: readonly string[]) => void;
  onHoverStory: (storyId: string | null) => void;
  onSelectStory: (story: FeedStory) => void;
  onOpenStoryReader: (story: FeedStory) => void;
  onSelectProvince: (
    provinceCode: string,
    coords?: { lat: number; lng: number; zoom?: number },
  ) => void;
  onSelectSovereignty: (id: string, provinceCode: string, lat: number, lng: number) => void;
  onResetOverview: () => void;
  onRequestSoftGps: () => void;
  onDismissScanResult: () => void;
  onSelectNearbyStoryId: (storyId: string) => void;
}

export interface StoryReaderStageProps {
  open: boolean;
  appTheme: DemoTheme;
  isMobileLayout: boolean;
  selectedFeedStory: FeedStory | null;
  preview: StoryPreview | null;
  fullStory: StoryFull | null;
  nearbyNextStories: readonly StoryDistanceRow[];
  loadingPreview: boolean;
  loadingFull: boolean;
  unlockBusy: "remote" | "gps" | null;
  unlockFeedback: { kind: "info" | "error"; text: string } | null;
  domLuaBalance: number | null;
  isAuthenticated: boolean;
  comments: readonly CommentItem[];
  commentZone: CommentZone;
  loadingComments: boolean;
  postingComment: boolean;
  onClose: () => void;
  onChangeCommentZone: (zone: CommentZone) => void;
  onUnlockRemote: (storyId: string) => void;
  onUnlockGps: (story: StoryPreview) => void;
  onReact: (storyId: string, reactionType: ReactionType) => void;
  onToggleBookmark: (storyId: string, nextBookmarked: boolean) => void;
  onPostComment: (storyId: string, body: string, isSpoilerZone: boolean) => Promise<boolean>;
  onSelectNextStory: (story: FeedStory) => void;
  onOpenQuests: () => void;
}

export interface EditorialFeedViewProps {
  theme: DemoTheme;
  stories: readonly FeedStory[];
  loading: boolean;
  selectedStoryId: string | null;
  activeProvinceCode: string;
  focusCoords: { lat: number; lng: number };
  onSelectStory: (story: FeedStory) => void;
  onSelectProvince: (provinceCode: string) => void;
}

export interface PassportPocketViewProps {
  theme: DemoTheme;
  segment: PassportSegment;
  onChangeSegment: (seg: PassportSegment) => void;
  stories: readonly FeedStory[];
  wallet: WalletBalance | null;
  passport: PassportResponse | null;
  questsData: DailyQuestsResponse | null;
  claimingQuestCode: string | null;
  onClaimQuest: (questCode: string) => void;
  onSelectStory: (story: FeedStory) => void;
  onSelectProvince: (provinceCode: string) => void;
  onGoToMap: () => void;
}

export interface StoryComposerViewProps {
  isAuthenticated: boolean;
  defaultProvinceCode: string;
  onSubmitStory: (input: CreateStoryInput) => Promise<CreateStoryResponse>;
  onDoneGoMap: () => void;
}

export interface TravelerProfileViewProps {
  theme: DemoTheme;
  onChangeTheme: (next: DemoTheme) => void;
  displayName: string;
  username: string;
  unlockedCount: number;
  currentStreak: number;
  wallet: WalletBalance | null;
  ledger: readonly WalletLedgerEntry[];
  passport: PassportResponse | null;
  onOpenPassport: () => void;
  onOpenQuests: () => void;
}
```

### 7.3. Quy ước phân chia 3 Miền 34 Tỉnh (`VIETNAM_REGION_MAP` — dùng chung cho Hộ Chiếu)

```ts
export const VIETNAM_REGIONS: ReadonlyArray<{
  readonly id: VietnamRegionId;
  readonly label: string;
  readonly provinceCodes: readonly string[];
}> = [
  {
    id: "BAC",
    label: "Bắc Bộ",
    provinceCodes: ["01", "04", "08", "11", "12", "14", "15", "19", "20", "22", "24", "25", "31", "33", "37"],
  },
  {
    id: "TRUNG",
    label: "Trung Bộ & Tây Nguyên",
    provinceCodes: ["38", "40", "42", "44", "46", "48", "51", "52", "56", "66", "68"],
  },
  {
    id: "NAM",
    label: "Nam Bộ",
    provinceCodes: ["75", "79", "80", "82", "86", "91", "92", "96"],
  },
];
```
*(Tổng: `15 + 11 + 8 = 34` tỉnh/thành — khớp 100% `packages/shared/src/provinces.ts` và `tools/build-selfhosted-map.mjs`.)*

---

## 8. Kế Hoạch Thi Công Song Song Đợt 2 (4 Kỹ Sư · 0 Trùng Tệp) & Tiêu Chí Nghiệm Thu

### 8.1. Phân chia sở hữu tệp độc lập (Zero File-Collision Matrix)

| Kỹ sư Đợt 2 | Phạm vi sở hữu tệp độc quyền (`filesGlob`) | Cấm chạm | Tiêu chí bàn giao riêng |
| :--- | :--- | :--- | :--- |
| **`map-urban-eng`** | `tools/build-urban-layers.mjs`, `apps/web/public/maps/urban/**`, `apps/web/public/maps/ATTRIBUTION.md`, `apps/web/src/components/studio-v2/map/**`, `apps/web/src/app/demo/v2/v2-map.css` | Không sửa `components/demo/**`, `reader/`, `views/`, `shell/` | Chạy `node tools/build-urban-layers.mjs` sinh đủ 6 đô thị + `provincial-cores.geojson` + `manifest.json` (có Hồ Gươm + Đảo Ngọc Sơn multipolygon thật, Sông Hồng, Sông Hương, Hồ Xuân Hương, Sông Sài Gòn); `0` external URL trong runtime; `0` lỗi Biome/TS. |
| **`reader-ritual-eng`** | `apps/web/src/components/studio-v2/art/story-artwork.ts`, `apps/web/src/components/studio-v2/reader/**`, `apps/web/src/app/demo/v2/v2-reader.css` | Không sửa `components/demo/**`, `map/`, `views/`, `shell/` | `resolveStoryArtwork` phủ đủ `34/34` tỉnh + Hoàng Sa/Trường Sa; `WaxSealRitual3D` dùng `/art/artifact-wax-seal.webp` hòa nền sạch Đêm/Ngày; `StoryReaderStage` có 0 byte 80% trong DOM khi locked; 3 giấy đọc (gồm `texture-giay-do.webp`); `0` lỗi Biome/TS. |
| **`editorial-passport-eng`** | `apps/web/src/components/studio-v2/views/**`, `apps/web/src/app/demo/v2/{v2-editorial.css, v2-passport.css, v2-compose-profile.css}` | Không sửa `components/demo/**`, `map/`, `reader/`, `shell/` | Tuyển Tập Hero + lưới 3 cột có tranh; Hộ Chiếu 2 trang có `passport-lacquer-emblem.webp` + `texture-giay-do.webp` + 3 miền 15/11/8; Kể Chuyện 2 cột bỏ chữ `"Podcast"` & nút `"Điền mẫu"` nổi; Hồ Sơ sạch demo-speak & 0 Phase 1B; `0` lỗi Biome/TS. |
| **`shell-core-eng`** | `apps/web/src/components/studio-v2/types.ts`, `apps/web/src/components/studio-v2/shell/**`, `apps/web/src/app/demo/v2/{v2-tokens.css, v2-shell.css}`, `apps/web/src/app/demo/page.tsx`, `apps/web/test/studio-v2.test.ts` | Không sửa `components/demo/**`, `map/`, `reader/`, `views/` | Khởi tạo `types.ts` + `v2-tokens.css` đầu tiên; hoàn thiện Full-Bleed Top Bar, `⌘K` Command Palette (`0ms`), Collapsible Story Rail + Mobile 3-detent Mini Illustrated Sheet; nối `/demo/page.tsx`; viết & chạy xanh toàn bộ `pnpm lint` + `@nghe-ke/web test` + `next build`. |

> **Điều phối khởi chạy Đợt 2:**
> - Bước 2A (Tức thì): `shell-core-eng` ghi ngay `types.ts` & `v2-tokens.css` và `reader-ritual-eng` ghi ngay `art/story-artwork.ts` (đều đã có hợp đồng nguyên văn trong mục §4.1 & §7.2 của tài liệu này — mất < 2 phút), đồng thời `map-urban-eng` chạy `tools/build-urban-layers.mjs` trích xuất 7 gói đô thị song song!
> - Bước 2B (Song song tối đa): Cả 4 kỹ sư triển khai trọn vẹn cụm file riêng của mình không đụng nhau.
> - Bước 2C (Tích hợp & Kiểm định): `shell-core-eng` chạy `pnpm lint`, `pnpm --filter @nghe-ke/web test`, `pnpm --filter @nghe-ke/web build`, sau đó bàn giao cho QA Critic chụp ảnh kiểm chứng trực quan (`1440×900` Đêm/Ngày, `390×844` Mobile, Split-Stage Reader, 3D Wax Seal, Tuyển Tập, Sổ Hộ Chiếu 2 trang, Kể Chuyện, và Bộ ảnh Chủ quyền Hoàng Sa & Trường Sa zoom `4..14`).

### 8.2. Cổng Nghiệm Thu Cuối (Exit Criteria trước khi trình Founder)

1. **Kỹ thuật & Tuân thủ:** `0` lỗi Biome (`pnpm lint`), `typecheck` 7/7 xanh, `check:restricted` & `check:deps` xanh, `demo-ui.test.ts` + `studio-v2.test.ts` + toàn bộ test `@nghe-ke/web` xanh, `next build` xanh.
2. **Thẩm mỹ & Hiệu năng:** `0` `transition: all`, `0` `scale(0)` (trừ thanh tiến độ `scaleX`), `0` `ease-in`, `0` external map request, `0` lỗi console/404 ảnh `.webp` hay `.geojson`, tổng 10 ảnh `/art/*.webp` nạp sạch với `CLS = 0`.
3. **Thử nghiệm 3 giây đầu (Founder Eye Test):** Mở `http://localhost:3000/demo` ở `1440×900` thấy ngay:
   - Toàn màn hình bản đồ phố cổ Hà Nội sơn mài đêm với **Hồ Gươm (có đảo), Hồ Tây, Sông Hồng, Cầu Long Biên, 36 Phố Phường** sắc nét;
   - Cột Dẫn Chuyện nổi bên trái có **bức tranh sơn mài Ô Quan Chưởng 16:9 + tiêu đề + 2 dòng hook tò mò** ngay giây 0;
   - Bấm truyện mở **Split Editorial Stage 2 cột (Tranh sơn mài | Văn bản `Literata` + Ấn Sáp Son Ta 3D thật)**;
   - Chuyển sang Tuyển Tập thấy **tạp chí có tranh**, sang Hộ Chiếu thấy **cuốn sổ 2 trang giấy dó / sơn mài 3 miền 34 tỉnh**, sang Toàn cảnh thấy rõ **Quần đảo Hoàng Sa (Việt Nam)** & **Quần đảo Trường Sa (Việt Nam)**.
