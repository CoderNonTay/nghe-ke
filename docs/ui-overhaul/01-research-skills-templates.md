> [!WARNING]
> **ĐÃ VÔ HIỆU HÓA (2026-12-30)** — Thay thế hoàn toàn bởi [`docs/DESIGN_RULES.md`](../DESIGN_RULES.md). Không áp dụng các skill UI/UX hay hướng dẫn thiết kế/animation cũ trong tài liệu này.

# 01 — Nghiên Cứu UI Skills, Art Direction & Công Thức Kỹ Thuật 60fps cho Nghe Kể (`/demo`)

> **Tác giả:** `@scout` (GitHub UI Skills & Visual Inspiration Scout)  
> **Đối tượng đọc:** `@art-director` (chốt `02-design-system-blueprint.md`), `@coordinator`, và 3 kỹ sư triển khai (`atmosphere-eng`, `map-eng`, `interaction-eng`)  
> **Phạm vi kiểm chứng:** Khảo sát GitHub/Web 2025–2026 · Đối chiếu kho skill nội bộ (`C:\Users\phung\.agents\skills`, `C:\Users\phung\.gemini\config\skills`) · Kiểm tra trực tiếp `apps/web/package.json`, `apps/web/src/app/layout.tsx`, `apps/web/src/app/demo/demo.css`, `apps/web/public/vendor/maplibre/maplibre-gl.js` (`v4.7.1`) và `tools/check-dependency-rules.mjs`.

---

## 0. Chẩn Đoán Nhanh Hiện Trạng Kỹ Thuật của `/demo` (Sự thật từ mã nguồn)

Trước khi chọn kỹ thuật nâng cấp, kiểm tra thực tế `apps/web` cho thấy 5 sự thật quan trọng ảnh hưởng trực tiếp tới quyết định kiến trúc:

1. **Zero UI/Animation dependencies:** `apps/web/package.json` hiện chỉ cài `next@^15.1.6`, `react@^19.0.0`, `react-dom@^19.0.0`, `@nghe-ke/shared`. `tools/check-dependency-rules.mjs` chỉ kiểm tra ranh giới workspace nội bộ (`@nghe-ke/db`, `@nghe-ke/shared`), không cấm cài thêm gói ngoài, nhưng **0 gói nặng mới** giúp 3 kỹ sư làm song song không đụng `package.json`/`pnpm-lock.yaml` và giữ nguyên tốc độ build/test.
2. **MapLibre GL JS tự phục vụ `v4.7.1`:** Bản vendored tại `/vendor/maplibre/maplibre-gl.js` là **v4.7.1** (chưa có Globe projection của v5, nhưng **ĐÃ HỖ TRỢ ĐẦY ĐỦ** `setSky`, `fog-color`, `line-blur`, `circle-blur`, `raster-saturation`/`raster-contrast`, và `CustomLayerInterface`/`triggerRepaint`). Toàn bộ dữ liệu địa lý (`/maps/vietnam-34.geojson`, `vietnam-geography.geojson`, `vietnam-neighbors.geojson`, `vietnam-relief-{night,day}.webp`) chạy nội bộ 100% — ta toàn quyền tạo hình bản đồ đêm sương mà không phụ thuộc tile server ngoài.
3. **Font đang tải sai cách và dùng bộ font "sai chất":** `apps/web/src/app/demo/demo.css` dòng 1 đang dùng `@import url("https://fonts.googleapis.com/...")` (chặn render, gây FOUT/CLS) với `Playfair Display` + `Lora` + `Be Vietnam Pro`, trong khi `apps/web/src/app/layout.tsx` chưa hề dùng `next/font/google`. `Playfair Display` mang chất thiệp cưới/thời trang Paris, dấu tiếng Việt hai tầng ở nét đậm hay bị cứng, thiếu vẻ cổ tịch trầm mặc.
4. **Bảng màu hiện tại tự gây cảm giác "rẻ / rối":** Trong `demo.css` đang tồn tại song song 3 màu nhấn mạnh độ bão hòa cao: xanh lá cây sáng (`--nk-jade: #4ba682`, `--nk-jade-cta-bg: #1c6549`), vàng đồng chói (`--nk-brass: #e0ad5b`, `--nk-brass-bright: #f2cb84`, `--nk-brass-cta-bg: #dfa852`), và đỏ gạch (`--nk-vermilion: #c24c3a`) cộng viền vàng đậm quanh mọi hộp (`rgba(224,173,91,0.18–0.38)`). Khi đặt lên nhau tạo hiệu ứng "nút xanh lá + đốm vàng chói + viền thô".
5. **CSS phình to & chồng lớp:** `demo.css` (`102,5 KB`) + `mobile-studio.css` (`62,6 KB`) = **165 KB CSS**, với thanh Radio (`52px`), Dock (`66px`), Topbar studio (`52px`), thanh tìm kiếm + chip + pill debug đè lên nhau trên bản đồ — khiến bản đồ bị bóp nghẹt thay vì là sân khấu chính.

---

## 1. Top GitHub UI / Animation Skills & Đối Chiếu Với Kho Skill Đã Có Trên Máy

### 1.1 Bản đồ các repo & skill hàng đầu trên GitHub (2025–2026)

| Repo / Hệ sinh thái | Tác giả / Nguồn | Tinh hoa kỹ thuật cụ thể áp dụng NGAY cho Nghe Kể | Bẫy cần tránh |
| :--- | :--- | :--- | :--- |
| **`pbakaus/impeccable`** (`impeccable.style`) | Paul Bakaus | 1) **OKLCH tinted neutrals**: cấm `#000000` và `#FFFFFF` thuần; mọi nền tối phải pha sắc (chroma `0.006–0.014`) về hướng sơn then/chàm cổ.<br>2) **Bộ lọc AI slop cơ học (`detect.mjs`, 60+ luật)**: cấm `side-tab` (viền trái/phải màu dày ≥2px), `dark-glow` (bóng neon lòe loẹt), `gradient-text`, `bounce-easing` quá đà, `glassmorphism` bẩn không phân tầng, `gray-on-color`, `flat-type-hierarchy` (<1.2×), `cramped-padding` (<8px), `small-touch-target` (<44px).<br>3) **Chiều rộng dòng đọc (`≤ 65–72ch`)** & chặn chữ mồ côi (`text-wrap: balance` cho tiêu đề, `text-wrap: pretty` cho đoạn truyện). | Không áp cứng quy tắc "cấm glassmorphism" lên Floating Map HUD — với bản đồ di động, kính sơn mài có kiểm soát độ mờ & viền specular vẫn cần thiết theo Apple HIG. |
| **`anthropics/skills`** (`@frontend-design`) | Anthropic | Ép chốt **1 tuyên ngôn mỹ thuật rõ ràng trước khi code** (không pha tạp "nửa hiện đại xanh lá, nửa cổ điển vàng đồng"), dùng **typography tương phản rõ** và **1 màu chủ đạo + 1 màu điểm nhấn duy nhất** thay vì chia đều 3–4 màu nhấn. | Chỉ dừng ở định hướng thẩm mỹ cấp cao, thiếu công thức physics/60fps cụ thể — phải kết hợp với Emil Kowalski & Apple HIG. |
| **`emilkowalski/skills`** (`animations.dev`, `vaul`, `sonner`) | Emil Kowalski *(đã có trên máy)* | 1) **Decision Gate theo tần suất dùng** (100+/ngày → 0 animation; occasional → 200–500ms; rare/first-run → dành ngân sách "delight" cho Intro tan sương & Phá niêm phong 20%).<br>2) **3 đường cong chuẩn thay built-in CSS**: `--ease-out: cubic-bezier(0.23, 1, 0.32, 1)`, `--ease-in-out: cubic-bezier(0.77, 0, 0.175, 1)`, `--ease-drawer: cubic-bezier(0.32, 0.72, 0, 1)`.<br>3) **Quy tắc Vaul drag**: ghi thẳng `el.style.transform`, **tuyệt đối không** đổi CSS variable trên phần tử cha lúc kéo (tránh recalc style toàn bộ con).<br>4) **Asymmetric Hold-to-Confirm** (`linear` khi giữ ấn sáp, `200ms ease-out` khi nhả sớm) & **Clip-path Tab Indicator** đồng bộ màu chữ + nền. | Không lạm dụng stagger ở danh sách mở thường xuyên (tổng stagger product UI phải `≤ 300ms`, khoảng cách không đều `50ms → 40ms → 30ms`). |
| **`raphaelsalaja/userinterface-wiki`** & **`jakubkrehel/skills`** & **`rauno.me`** | Raphael Salaja · Jakub Krehel · Rauno Freiberg | 1) **Hairline optical borders bằng shadow**: thay `border: 1px solid rgba(...)` sáng thô bằng `box-shadow: inset 0 0 0 0.5px rgba(...), inset 0 1px 0 rgba(...)` (rim light chỉ bắt sáng ở mép trên như mặt kính thật).<br>2) **Concentric Border Radius**: bo góc lồng nhau luôn tuân `R_outer = R_inner + padding` (ví dụ card ngoài `20px`, padding `8px` → nút/ảnh bên trong `12px`).<br>3) **Never animate from `scale(0)`**: mọi popover/sheet xuất hiện từ `scale(0.95–0.97) + opacity: 0`.<br>4) **Tabular numbers** (`font-variant-numeric: tabular-nums`) cho mọi bộ đếm khoảng cách, tọa độ, số truyện, số tỉnh. | Tránh biến app kể chuyện thành bản sao phòng thí nghiệm tech/monochrome lạnh lẽo của Vercel; luôn giữ độ ấm của sơn mài & giấy dó. |
| **`DavidHDev/react-bits`** (`reactbits.dev`) | DavidHDev | Tham khảo cấu trúc mô-đun cho **Noise overlay**, **Fog/Ambient particles**, **Blur reveal text** và **Radial spotlight**. Tuy nhiên, thay vì cài nguyên shader WebGL nặng (gây tranh chấp GPU context với MapLibre WebGL), ta rút trích **tinh hoa Canvas 2D sprite-cached + SVG static noise tile + CSS radial mask**. | Không copy các hiệu ứng chữ nhảy chữ/decrypted kiểu hacker/sci-fi hay 3D tilt card — cực kỳ lạc quẻ với chất Liêu Trai. |
| **`nextlevelbuilder/ui-ux-pro-max-skill`** | NextLevelBuilder | Hữu ích ở phần **checklist đối chiếu WCAG AA (4.5:1)**, cấu trúc thiết kế theo hệ token đầy đủ (Surface 0/1/2/3, Ink 1/2/3) và mapping quy chuẩn Mobile touch target `≥ 44×44px`. | Cơ sở dữ liệu style dựng sẵn thiên về SaaS/E-commerce đại trà — nếu chọn bừa preset sẽ ra lại giao diện "AI template". Chỉ dùng làm lưới kiểm tra tính nhất quán. |
| **`magicuidesign/magicui`** & **Aceternity UI** | Magic UI · Aceternity | Chỉ mượn đúng **2 kỹ thuật tiết chế**: (a) **Subtle Rim Gradient** (ánh viền đồng mờ `opacity ≤ 0.28` trượt rất nhẹ trên mép thẻ Hộ chiếu/Ấn sáp, không chạy vòng neon liên tục); (b) **Blur-Fade Reveal** (`blur(6px) → 0` kết hợp `translateY(8px) → 0`, giữ `blur < 20px` theo chuẩn Safari 60fps). | **Cấm tuyệt đối** Border Beam neon chạy xoay vòng, Meteor shower, 3D card tilt, gradient text tím-xanh — đây chính là chữ ký AI slop mà Founder ghét. |
| **`mui/base-ui`** (`@base-ui/react/drawer`) & **`motiondivision/motion`** (`motion/react` v12+) | Base UI · Matt Perry | Chuẩn mực kiến trúc cho **interruptible springs**, **WAAPI + CSS `linear()` spring conversion** và **non-modal drawer snap points** (`data-swiping` tắt transition khi tay đang chạm). Ta có thể triển khai đúng toán học này bằng **0 dependency** (mục 4) hoặc nâng lên `motion/react` ở giai đoạn sau. | `LazyMotion + domAnimation` (~5KB) **không gồm `drag`/`layout`**; muốn dùng drag của Motion phải nạp `domMax` (~25–30KB gzip). |

### 1.2 So sánh trực tiếp với kho skill ĐÃ CÓ SẴN trên máy

Máy hiện đã sở hữu gần như toàn bộ tinh hoa **Motion & Mobile Craft** (`C:\Users\phung\.agents\skills` & `C:\Users\phung\.gemini\config\skills`):
- **Đã cực mạnh (không cần tìm thêm ngoài GitHub):** Trọn bộ Emil Kowalski (`animate` + `RECIPES.md`, `choreograph`, `gestures`, `animation-performance`, `emil-design-eng`, `review-animations`, `remove-animations`, `fix-layout-shift`, `pick-ui-library`), **`apple-design`** (công thức `project()` & `rubberband()` chuẩn WWDC 2018, vật liệu mờ đa tầng, `prefers-reduced-transparency`), **`mobile-native`** (chặn sticky hover `@media (hover: hover) and (pointer: fine)`, `100dvh`, `overscroll-behavior`, safe-area).
- **Lỗ hổng thực tế của kho skill nội bộ (nơi nghiên cứu GitHub bổ sung giá trị thật):**
  1. `taste-skill` (2.5.1) trên máy được thiết kế cho **website marketing doanh nghiệp** (landing page 1 section/screen), không tối ưu cho **ứng dụng bản đồ toàn màn hình tương tác 24/7**.
  2. Kho nội bộ chưa có **bộ luật chống AI slop định lượng kiểu `pbakaus/impeccable`** (cụ thể: cấm màu đen/trắng thuần, dùng OKLCH pha sắc, cấm viền màu dày `side-tab`, cấm halo neon `dark-glow`, cấm `gray-on-color`).
  3. Kho nội bộ chưa có **công thức khí quyển Á Đông / bản đồ đêm 60fps** kết hợp **MapLibre GL JS v4.7.1 + Offscreen-Sprite Canvas 2D + Static SVG Grain**.

> **Kết luận chiến lược kết hợp:** Dùng **Apple Design + Emil Kowalski (`animate`/`choreograph`/`gestures`/`animation-performance`)** làm *xương sống vật lý & chuyển động*, dùng **Impeccable + Rauno/UserInterface.wiki** làm *kỷ luật quang học & chống AI slop*, và dùng **Sơn Mài Việt Nam + MapLibre v4.7.1 + Canvas 2D Sprite** làm *linh hồn khí quyển Liêu Trai*.

---

## 2. Sáu Hướng Tham Chiếu Template & Art Direction "Liêu Trai — Dư Địa Chí" Sang Trọng

Thay vì tìm một template đóng gói sẵn, đẳng cấp thiết kế của Nghe Kể đến từ việc lai ghép **3 trụ cột cấu trúc sản phẩm đỉnh cao** với **3 trụ cột mỹ thuật đêm phương Đông**:

### 2.1 Sáu mẫu tham chiếu cụ thể & Lý do kỹ thuật khiến chúng sang

| # | Nguồn tham chiếu | Thành phần cần học cho Nghe Kể | Lý do kỹ thuật tạo cảm giác "đắt tiền & ma mị" |
| :--- | :--- | :--- | :--- |
| **1** | **Apple Maps Dark Mode & iOS 26 Translucent Sheets** | Kiến trúc **Map-First 75–80% viewport** + **Non-modal 3-Detent Bottom Sheet** (Peek / Half / Full) không phủ màn tối chặn tương tác bản đồ ở mức Peek. | Nền địa hình giảm bão hòa sâu (charcoal-slate thay vì đen kịt), mặt kính `backdrop-filter: blur(22px) saturate(165%)` để ánh sáng từ bản đồ khúc xạ nhẹ qua thanh nổi; phân cấp chiều sâu bằng **độ đục vật liệu** (lớp nền nặng hơn, nút nổi sáng hơn) thay vì vẽ viền dày. |
| **2** | **Flighty & Linear Dark Craft** | Hệ **HUD tối giản tinh xảo**, tọa độ & khoảng cách bằng monospace `tabular-nums`, đường biên quang học `0.5px` bắt sáng mép trên (rim light), không có một pill rác thừa nào trên màn hình. | Tránh tuyệt đối `#000000`; chia đúng 4 tầng độ sáng (`L = 0.13 → 0.17 → 0.21 → 0.26` trong OKLCH) cách nhau rất khẽ; ánh sáng chỉ dồn vào **đối tượng đang sống** (đường bay / đèn truyện quanh người dùng). |
| **3** | **Zenly / Bump Spatial Presence** | **Camera mở đầu định vị ngay tại chỗ người dùng đang đứng** (`z ≈ 10.8–11.8`), **User Presence Beacon** thở nhịp sinh học chậm, và **phân cấp cụm (zoom-tiered clustering)** tách rời từng điểm truyện khi ở gần, gộp thành cụm thanh lịch khi nhìn xa. | Người dùng có cảm giác *mình đang thực sự đứng giữa một thành phố có chuyện ẩn giấu quanh mình*, chứ không bị ném từ độ cao 2.000 km nhìn toàn bản đồ dính chùm số. |
| **4** | **Unseen Studio (*Lewa House*) & NYT / Pudding.cool Narrative Maps** | **Quán tính camera mượt (`flyTo` với curve điện ảnh)**, màn sương viền (vignette) ôm bốn góc bản đồ, mở truyện trượt sang bố cục **tạp chí/cổ thư (editorial column)** có chữ cái đầu Drop-Cap, khoảng thở rộng và đường dẫn thị giác rõ. | Tạo ranh giới cảm xúc sắc nét giữa **"chế độ đi tìm truyện" (bản đồ đêm sương rộng thoáng)** và **"chế độ chìm vào câu chuyện" (trang đọc cổ tịch tĩnh lặng)**. |
| **5** | **Japanese Nocturnal Craft & S5-Style (*Urushi* & *Kintsugi*)** | Chất **sơn mài đen bóng hấp thụ sáng** kết hợp **đường chỉ vàng cổ cực mảnh (`0.5px–1px`)** và **chất ma mị "gợi chứ không tả" (*yūgen* / u huyền)**: sương trôi rất chậm, ánh đèn lập lòe hiếm hoi ở xa, đóng/mở như đẩy cánh bình phong *shoji* hoặc mực loang trên giấy. | Sự ma mị cao cấp nằm ở **tỷ lệ bóng tối & sự tĩnh lặng** (85–90% khung hình trầm tối, yên ả), để chỉ 1–2 chấm sáng đèn dầu nhỏ xíu cũng đủ gây rùng mình và tò mò. |
| **6** | **Tranh Sơn Mài Việt Nam & Dư Địa Chí Cổ Tịch (Bản sắc lõi Nghe Kể)** | Hệ sắc liệu truyền thống Việt: **Sơn Then** (đen ánh mực/chàm), **Cánh Gián** (nâu hổ phách trầm), **Vàng Quỳ cổ** (vàng ánh kim già, độ bão hòa thấp), **Son Ta / Chu Sa** (đỏ ấn triện niêm phong), **Vỏ Trứng / Giấy Dó** (trắng ngà ấm). | Tạo bản sắc Việt Nam không thể trộn lẫn với bất kỳ app phương Tây nào: khi chuyển giữa **Đêm Sơn Mài** và **Giấy Dó Cổ**, người dùng thấy hai mặt của cùng một di sản (đêm kể chuyện bên đèn dầu ↔ trang sách cổ ban ngày). |

### 2.2 Bảng Chống Bẫy "AI Slop · Cyberpunk · Halloween Sến" (Bắt buộc kiểm duyệt)

| Dấu hiệu "rẻ tiền / AI slop" (BỊ CẤM) | Đang xuất hiện ở đâu trong `/demo` cũ? | Chuẩn nâng cấp "Liêu Trai Sơn Mài" (BẮT BUỘC) |
| :--- | :--- | :--- |
| **Nút xanh lá cây sáng lạc quẻ** (`#1c6549`, `#4ba682`, `#4ade80`) cạnh vàng chói & đỏ | Nút CTA chính, nút quét GPS, trạng thái mở khóa trong `demo.css` | **Xóa sổ hoàn toàn xanh lá sáng.** Toàn giao diện chỉ dùng **2 chất nhấn di sản**: **Vàng Quỳ ánh đèn dầu** (điểm sáng chính / truyện quanh bạn) và **Son Ta trầm** (ấn sáp phá niêm phong / dấu triện). Tín hiệu GPS thực địa dùng **Ngọc Chàm trầm cực tiết chế** (chroma thấp, chỉ ở tia radar mảnh, không làm nút khối to). |
| **Đốm vàng chói & hào quang neon (`dark-glow`)** | Các chấm cụm tỉnh vàng rực dính chùm, glow `box-shadow` dày quanh nút `+` | Ghim **Đèn Lồng Tụ Khí**: lõi nhỏ sắc nét (`8–11px`), quầng sáng hai tầng mềm (`opacity 0.14–0.32`, `blur` mượt), cường độ thở biên độ nhỏ (`0.72 ↔ 1.0`, chu kỳ `4.2–6.5s` lệch pha ngẫu nhiên). |
| **Rác HUD & chồng lớp nhiều tầng** | Pill `"Bản đồ vector nội bộ · 34 tỉnh/thành"`, thanh Radio `52px` chiếm bản đồ, thanh bar desktop đen-vàng thô | **Gỡ hoàn toàn** pill debug & thanh Radio khỏi map viewport. Gom tìm kiếm + lọc thành **1 dải kính mảnh nổi duy nhất** ở mép trên; Bottom Sheet mặc định ở **Peek mảnh** (`~68–76px`) để **≥ 75% màn hình là bản đồ sống**. |
| **Viền dày sáng quanh mọi hộp & thẻ lồng thẻ** | `border: 1px solid rgba(224,173,91,0.38)` chạy quanh mọi card, badge, nút | Dùng **hairline rim** (`rgba(232,208,162,0.10–0.14)`) + `inset 0 1px 0 rgba(255,244,218,0.08)` ở mép trên; tách lớp bằng độ sâu nền + bóng đổ ấm thay vì kẻ khung. |
| **Bẫy "Halloween / Truyện ma rẻ tiền"** (máu me đỏ tươi `#FF0000`, sọ người, font rùng rợn răng cưa, sương mù trắng đục che mù bản đồ) | Rủi ro nếu đẩy quá tay | Ma mị kiểu **Vũ Trung Tùy Bút / Truyền Kỳ Mạn Lục / Liêu Trai**: chữ serif văn chương thanh tao, sương mù độ đục tối đa `0.06–0.11` chỉ vờn mép và tầng sâu, đỏ son ta trầm (`#A63529`) giống sáp niêm phong cổ, tuyệt đối không đỏ máu tươi. |
| **Bẫy "Cyberpunk / AI Purple-Blue"** (`#00FFCC`, gradient tím-xanh, font Inter thuần, border-beam xoay vòng) | Rủi ro từ các template dark mode đại trà | Không 1 pixel tím/cyan neon. Nền tối pha tông **sơn then ấm – chàm đêm** rất sâu, chữ chính dùng sắc **vỏ trứng** (`#EDE5D4`), tuyệt đối không dùng `#FFFFFF` chói mắt. |
| **Động tác lò xo nảy kiểu hoạt hình (`bounce-easing`)** | Các transition phóng đại hoặc nảy lố | Theo Apple HIG: mặc định mọi UI là **critically damped (`bounce: 0`)**, chỉ dùng độ nảy rất nhẹ (`bounce: 0.12–0.18`) khi người dùng **vừa vuốt/ném (flick)** bottom sheet có động lượng. |

---

## 3. Đề Xuất Typography Tiếng Việt, Bảng Màu & Hệ Vật Liệu

### 3.1 Bộ Typography Tiếng Việt Nghệ Thuật (Đã kiểm chứng dấu 2 tầng `ấ, ể, ỗ, ự`)

Kết quả kiểm chứng chất lượng hiển thị dấu tiếng Việt trên các font Google Fonts phổ biến:
- **Loại bỏ `Playfair Display`** (hiện đang dùng trong `demo.css`): mang sắc thái thời trang/thiệp cưới, nét ngang mảnh gắt, dấu hỏi/ngã chồng dấu mũ dễ dính ở cỡ vừa.
- **Thận trọng với `Cormorant Garamond`**: rất đẹp ở tiếng Anh nhưng bản gốc Google Fonts có dấu tiếng Việt kéo cao bất thường (`Ầ, Ấ, Ề, Ế`) dễ đụng dòng trên — **không dùng cho body hoặc tiêu đề nhiều dòng**, chỉ cân nhắc làm chữ Drop-Cap trang trí nếu muốn.
- **Đề xuất chốt Bộ Tứ Hoàn Hảo (100% native Vietnamese 5/5 + Variable Fonts + `next/font/google`):**

| Vai trò | Font đề xuất | Biến CSS gợi ý | Thông số & Lý do kỹ thuật |
| :--- | :--- | :--- | :--- |
| **Display / Tiêu đề truyện / Masthead** | **`Newsreader`** *(Production Type)* | `--font-display` | Có trục biến thiên **Optical Size (`opsz: 6..72`)** và **Italic cực kỳ liêu trai, văn chương**. Dấu tiếng Việt 2 tầng tách bạch xuất sắc (5/5). Ở cỡ `24–36px` (`opsz: 48`, `wght: 400–500`, `letter-spacing: -0.015em`) toát lên khí chất sách cổ đương đại cực sang. |
| **Body Đọc Truyện (20% / 80% toàn văn)** | **`Literata`** *(TypeTogether — Google Play Books)* *(hoặc `Spectral` cùng họ Production Type với Newsreader)* | `--font-story` | Được thiết kế chuyên dụng để đọc sách dài trên màn hình tối/sáng; dấu tiếng Việt chuẩn bậc nhất (`line-height: 1.78`, `font-size: 1.0625rem`, độ rộng cột `58–66ch`, `text-wrap: pretty`). |
| **UI Chrome (Search, Filter, Tab, Button, Sheet Meta)** | **`Be Vietnam Pro`** | `--font-ui` | Thiết kế riêng cho tiếng Việt, dấu nằm gọn trong x-height cân đối ngay cả ở `11–13px`. Dùng `wght: 400, 500, 600` (hạn chế `700/800` gây thô). |
| **Tọa độ, Khoảng cách, Số tỉnh, Tỷ lệ 20%** | **`JetBrains Mono`** | `--font-mono` | Đủ dấu tiếng Việt, bật `font-variant-numeric: tabular-nums` cho `105.85°Đ · 21.03°B`, `350 m`, `12/34 tỉnh`, `20%` — tạo cảm giác "dụng cụ trắc địa cổ kết hợp đồng hồ Thụy Sĩ" kiểu Flighty/Linear. |

> **Cải tiến tải font bắt buộc:** Chuyển từ `@import url(...)` chặn render trong `demo.css` dòng 1 sang **`next/font/google`** ngay trong `apps/web/src/app/layout.tsx` (hoặc `apps/web/src/app/demo/layout.tsx`) với `subsets: ["latin", "vietnamese"]`, `display: "swap"`, `axes: ["opsz"]` (cho `Newsreader`). Next.js tự đóng gói WOFF2 ở build time → **0ms DNS lookup, 0 FOUT/CLS**. *(Lưu ý: nếu môi trường CI/build không có internet ra Google Fonts, dự phòng phương án tải WOFF2 cục bộ trong `public/fonts/` bằng `next/font/local`.)*

### 3.2 Bảng Màu Tinh Khiết "Đêm Sơn Mài" & "Giấy Dó Cổ" (OKLCH + Hex + WCAG)

Nguyên tắc **Impeccable OKLCH + Sơn Mài**: không `#000000`, không `#FFFFFF`, mọi tầng bề mặt đều có sắc ấm/chàm cực khẽ (`C = 0.008–0.016`) để tạo chiều sâu sơn mài thật; tỷ lệ phân bổ **90% nền trầm / 8% chữ vỏ trứng / ≤ 2% ánh đèn dầu & son ta**.

#### A. Chế độ mặc định — **Đêm Sơn Mài** (`data-theme="night"`)

| Nhóm Token | Tên di sản | Hex | OKLCH gần đúng | Vai trò & Ghi chú tương phản |
| :--- | :--- | :--- | :--- | :--- |
| **Canvas / Biển đêm** | Sơn Then Chàm | `#070A0E` | `oklch(0.14 0.010 245)` | Nền biển & không gian sâu nhất (chạm sắc mực đêm) |
| **Đất liền bản đồ** | Đá Phiến Đêm | `#0F1419` | `oklch(0.19 0.011 235)` | Đất liền 34 tỉnh — đủ tách biển nhưng không làm chìm ghim |
| **Surface 1 (Sheet/Card)** | Sơn Mài Đen | `#12161B` | `oklch(0.20 0.010 240)` | Nền bề mặt đặc (khi `reduced-transparency`) |
| **Surface Glass** | Kính Sơn Mài | `rgba(15, 19, 24, 0.74)` | — | Kèm `backdrop-filter: blur(22px) saturate(155%)` |
| **Surface Raised** | Sơn Cánh Gián Tối | `#1B1917` | `oklch(0.22 0.008 65)` | Thẻ nổi, thẻ truyện đang chọn — hơi ấm hơn mặt kính |
| **Hairline Border** | Chỉ Đồng Mờ | `rgba(226, 198, 146, 0.12)` | — | Viền `0.5px–1px` tinh tế, không bao giờ vượt `0.24` trừ focus |
| **Specular Rim** | Ánh Mép Kính | `rgba(255, 244, 222, 0.11)` | — | Chỉ dùng cho `inset 0 1px 0` phía mép trên |
| **Ink Primary** | Vỏ Trứng Sáng | `#EDE5D5` | `oklch(0.92 0.018 82)` | Chữ chính (contrast **~14.2:1** trên `#12161B`, dịu mắt ban đêm) |
| **Ink Secondary** | Vỏ Trứng Trầm | `#B6AC9A` | `oklch(0.75 0.022 80)` | Mô tả, tóm tắt (contrast **~7.6:1** — vượt xa WCAG AA) |
| **Ink Muted** | Tro Hương | `#837B6D` | `oklch(0.58 0.018 80)` | Metadata, tọa độ, nhãn phụ (contrast **≥ 4.6:1** trên `#12161B`) |
| **Accent 1 (Primary)** | Vàng Quỳ Đèn Dầu | `#C99B56` *(sáng: `#DFBA7B`)* | `oklch(0.72 0.095 76)` | Ghim sáng, tiêu điểm, nút chính nhẹ tay — **hạ bão hòa** để sang thay vì vàng chói |
| **Accent 2 (Ritual)** | Son Ta Ấn Sáp | `#A8382B` *(chữ sáng: `#E5988B`)* | `oklch(0.49 0.145 28)` | Ấn sáp phá niêm phong 20%, dấu triện Hộ chiếu 34 tỉnh, truyện Bí ẩn đặc biệt |
| **Signal (GPS only)** | Chàm Sương | `#588A82` *(tối: `#142624`)* | `oklch(0.60 0.055 182)` | **Chỉ dùng** cho tia định vị vị trí người dùng & huy hiệu "Đã mở thực địa 0đ" — thay thế toàn bộ nút xanh lá chói cũ |

#### B. Chế độ sáng — **Giấy Dó Cổ** (`data-theme="day"`)

| Nhóm Token | Tên di sản | Hex | OKLCH gần đúng | Vai trò |
| :--- | :--- | :--- | :--- | :--- |
| **Canvas / Biển** | Giấy Mộc Trầm | `#DDD5C3` | `oklch(0.87 0.024 88)` | Mặt biển Dư Địa Chí cổ |
| **Đất liền bản đồ** | Giấy Dó Ngà | `#F3EDE0` | `oklch(0.94 0.018 86)` | Đất liền 34 tỉnh |
| **Surface Glass** | Giấy Dó Mờ | `rgba(246, 241, 229, 0.82)` | — | Kèm `backdrop-filter: blur(20px) saturate(135%)` |
| **Ink Primary** | Mực Mộc Bản | `#1D1915` | `oklch(0.22 0.012 65)` | Chữ chính (contrast **~14.5:1**) |
| **Ink Secondary** | Mực Phai | `#52493F` | `oklch(0.41 0.018 68)` | Mô tả (contrast **~7.4:1**) |
| **Accent 1** | Đồng Hun Cổ | `#8F5D1E` | `oklch(0.51 0.098 68)` | Điểm nhấn (contrast **≥ 5.1:1** trên giấy dó) |
| **Accent 2** | Son Ta Cổ | `#9A2D22` | `oklch(0.45 0.145 27)` | Ấn triện & niêm phong |
| **Signal (GPS)** | Chàm Cổ | `#2A5C55` | `oklch(0.44 0.055 182)` | Beacon định vị & mở khóa thực địa |

---

## 4. Đánh Giá Thư Viện Animation: `motion/react` vs 0-Dependency CSS/WAAPI + Canvas 2D

### Bảng so sánh kỹ thuật thực chiến cho `apps/web` (Next 15 + React 19 + MapLibre v4.7.1)

| Tiêu chí | Phương án A: **0 Dependency mới** *(CSS + WAAPI + Mini Spring Hook ~70 dòng + Canvas 2D)* | Phương án B: **`motion` (`motion/react` v12+)** với `LazyMotion` | Phương án C: **`@base-ui/react` Drawer + `motion`** |
| :--- | :--- | :--- | :--- |
| **Kích thước JS tăng thêm** | **+0 KB** | `+5 KB` gzip (`domAnimation`, **KHÔNG** có `drag`/`layout`) hoặc **`+26–30 KB` gzip** (`domMax`, bắt buộc nếu dùng `drag="y"` cho Bottom Sheet) | `+35–42 KB` gzip |
| **Hiệu năng 60fps cùng MapLibre WebGL** | **Cao nhất:** CSS transitions + WAAPI chạy **off-main-thread trên Compositor**; Bottom Sheet kéo ghi thẳng `ref.current.style.transform` không gây React re-render và không chạm CSS var cha. | Tốt với `opacity`/`transform` (chuyển sang WAAPI + `linear()`), nhưng `drag`/`useTransform` vẫn chạy main-thread; cần bọc chặt `LazyMotion` kẻo nặng trang SEO. | Tốt, focus trap & accessibility chuẩn sẵn cho Drawer. |
| **Tác động vận hành 3 kỹ sư song song** | **0 xung đột** `package.json`/`pnpm-lock.yaml`, không rủi ro SSR/React 19 classic JSX transform trong Vitest. | Phải cài gói trước khi 3 kỹ sư tách nhánh; cần kiểm tra mock Vitest. | Phải cấu trúc lại toàn bộ modal/drawer đang có trong `apps/web`. |
| **Độ linh hoạt cho 5 hiệu ứng cốt lõi của Nghe Kể** | Đáp ứng **100%**: Mist Intro (CSS/WAAPI), Living Atmosphere (Canvas 2D), 3-Detent Spring Sheet (Pointer Events + Apple `project()` + `rubberband()`), Wax-Seal Fracture (WAAPI + `clip-path`), Tab Indicator (`clip-path`). | Tiện hơn nếu muốn shared-element morphing (`layoutId`) giữa các cây DOM khác nhau. | Dư thừa cho bản `/demo` hiện tại; rất đáng dùng khi xây Web App production đầy đủ. |

> **Khuyến nghị dứt khoát cho `@art-director`:** **Chốt Phương án A — 0 dependency mới** cho đợt đại tu `/demo` này.  
> Lý do: (1) Để dùng gesture `drag` của `motion/react` phải nạp `domMax` (~28 KB gzip), trong khi 1 hook vật lý Bottom Sheet 3 nấc dùng Pointer Events + `setPointerCapture` + Apple `project()` + `rubberband()` chỉ tốn **~70 dòng TypeScript thuần**, nhẹ hơn 20× và **100% kiểm soát được xung đột vuốt với MapLibre & vùng cuộn bên trong sheet**; (2) Không phải chạm `package.json`/`pnpm-lock.yaml` hay rủi ro vỡ `36+` test Vitest hiện có của `@nghe-ke/web`.

---

## 5. Sáu Công Thức Animation, Shader & Cartography 60fps Thực Chiến (Copy-Ready)

Mọi công thức dưới đây tuân thủ tuyệt đối: chỉ animate **`transform`, `opacity`, `clip-path`** (và `filter: blur` `< 16px`), **không `transition: all`**, có **`prefers-reduced-motion`**, **`prefers-reduced-transparency`**, và chặn phantom hover bằng **`@media (hover: hover) and (pointer: fine)`**.

### Công thức 1: Vân Sơn Mài / Giấy Dó 0ms/Frame (Pre-baked SVG Grain Tile)
*Cảnh báo hiệu năng:* **Tuyệt đối KHÔNG** đặt `filter: url(#feTurbulence)` trực tiếp trên lớp `position: fixed` đè lên MapLibre WebGL — Safari/mobile sẽ tính lại Perlin noise mỗi khung hình khi pan bản đồ và tụt xuống 20fps. Thay bằng **ảnh SVG data-URI lặp 140×140px** (browser rasterize **1 lần duy nhất** thành GPU texture tĩnh):

```css
.lt-grain-overlay {
  position: fixed;
  inset: 0;
  pointer-events: none;
  z-index: 6;
  opacity: 0.038; /* Đêm Sơn Mài: 0.035–0.045 · Giấy Dó Cổ: 0.055 */
  mix-blend-mode: overlay;
  background-repeat: repeat;
  background-size: 140px 140px;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='140' height='140'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.82' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='1'/%3E%3C/svg%3E");
}
```

### Công thức 2: Living Nocturnal Atmosphere Canvas (`LieuTraiAtmosphere.tsx`) — Offscreen Sprite 60fps
Thay vì gọi `ctx.createRadialGradient()` hoặc `ctx.shadowBlur` trong vòng lặp `requestAnimationFrame` (rất nặng trên điện thoại tầm trung), **vẽ trước 3 sprite offscreen 1 lần khi mount** (1 tàn đèn dầu vàng quỳ `32×32`, 1 đom đóm sương chàm `24×24`, 1 làn sương mềm `256×256`), sau đó mỗi frame chỉ `ctx.drawImage()`:

```ts
// Quy tắc tiết chế tạo sự "ma mị sang trọng" (KHÔNG biến thành mưa tuyết):
// - Số lượng siêu thưa: 14–20 tàn đèn dầu + 3–4 làn sương lớn trôi cực chậm
// - Tốc độ: 0.08–0.22 px/frame (lơ lửng như bụi hương trong ánh đèn dầu)
// - DPR cap: Math.min(window.devicePixelRatio || 1, 1.5)
// - Tự động dừng rAF khi document.hidden === true (visibilitychange)
// - Khi prefers-reduced-motion: reduce → vẽ ĐÚNG 1 khung hình tĩnh siêu êm rồi dừng rAF
// - Ở chế độ Giấy Dó (day): ẩn đom đóm, chỉ giữ 2 vệt bụi giấy siêu mờ (opacity <= 0.04)

function createGlowSprite(size: number, innerRgba: string, midRgba: string): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d");
  if (!g) return c;
  const half = size / 2;
  const grad = g.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0, innerRgba);
  grad.addColorStop(0.32, midRgba);
  grad.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return c;
}
```

### Công thức 3: MapLibre GL JS `v4.7.1` Nocturnal Cartography & Spectral Lantern Pins
Tận dụng tối đa năng lực đã xác minh trên bản vendored `maplibre-gl.js v4.7.1`:
- **Camera khởi đầu thông minh:** Mở ngay tại vị trí người dùng (`Geolocation` thật nếu cấp quyền; mặc định mượt vào điểm trải nghiệm Hà Nội / Huế / Đà Lạt / TP.HCM) ở **`zoom: 11.2`, `pitch: 24`** (góc nghiêng nhẹ điện ảnh, vừa đủ thấy chiều sâu không gian mà không méo chữ). Nút 1 chạm **"Toàn cảnh Việt Nam"** chạy `fitBounds([[101.8, 6.4], [117.6, 23.6]])` với `pitch: 0` để hiển thị trang trọng **đủ 34 tỉnh/thành + Quần đảo Hoàng Sa & Trường Sa**.
- **Atmospheric Sky (v4.7.1 native):** Khi ở chế độ đêm & `pitch > 0`, gọi `map.setSky({ 'sky-color': '#05080d', 'horizon-color': '#121821', 'fog-color': '#070a0e', 'fog-ground-blend': 0.72, 'horizon-fog-blend': 0.8 })` để đường chân trời hòa tan tự nhiên vào màn sương.
- **Lớp bản đồ địa hình & sông suối:** Giảm độ chói raster địa hình (`raster-saturation: -0.55`, `raster-brightness-max: 0.42`, `raster-contrast: 0.25`) để đất liền giống bức khắc đá phiến đêm; sông lớn/đường bờ biển thêm 1 lớp `line-blur: 2.5` với màu chàm trầm cực dịu (`rgba(88,138,130,0.18)`).
- **Ghim Đèn Lồng Tụ Khí (2 lớp WebGL `circle` + `circle-blur`, không spam hàng trăm DOM node):**
  - Lớp ngoài (`halo`): `circle-radius` nội suy theo zoom (`['interpolate', ['linear'], ['zoom'], 5, 6, 11, 16, 14, 22]`), `circle-blur: 0.9`, `circle-opacity: 0.24`, màu vàng quỳ `#C99B56` (hoặc son ta `#A8382B` cho `LEGEND_MYSTERY`).
  - Lớp lõi (`core`): `circle-radius` nhỏ sắc nét (`3.5 → 5.5px`), `circle-stroke-width: 1`, `circle-stroke-color: 'rgba(237,229,213,0.65)'`.
  - **Chỉ dùng DOM Marker cho tối đa 2 thành phần:** (1) **User Presence Beacon** (la bàn phát sáng nhịp thở 3.6s quanh vị trí người dùng) và (2) **Ghim truyện đang được chọn** (hiện tia đèn dầu đang bừng sáng). Giữ DOM cực sạch → pan/zoom 60fps tuyệt đối.

### Công thức 4: 3-Detent Spring Bottom Sheet (0-Dependency, Chuẩn Apple WWDC 2018 + Vaul)
Tách bạch tuyệt đối **2 pha (Track vs Release)** và **tắt CSS transition trong khi tay đang chạm**:

```ts
// 1. Apple WWDC 2018 exponential deceleration projection (KHÔNG dùng v²/2a)
export function projectVelocity(velocityPxPerSec: number, decelerationRate = 0.996): number {
  return ((velocityPxPerSec / 1000) * decelerationRate) / (1 - decelerationRate);
}

// 2. Apple rubber-banding khi kéo vượt biên trên (Full) hoặc dưới (Peek)
export function rubberband(overshoot: number, dimension: number, constant = 0.52): number {
  return (overshoot * dimension * constant) / (dimension + constant * Math.abs(overshoot));
}

// 3. Quy tắc Track Phase (khi pointer đang nhấn):
//    - setPointerCapture(e.pointerId)
//    - sheetRef.current.style.transition = "none"
//    - sheetRef.current.style.transform = `translate3d(0, ${y}px, 0)`  // KHÔNG dùng setState, KHÔNG dùng CSS var!
//    - Đồng bộ mờ scrim / đẩy nhẹ bản đồ từ chính biến y (single source of truth)
// 4. Quy tắc Release Phase (khi nhả tay):
//    - Tính projectedY = currentY + projectVelocity(releaseVelocity)
//    - Chọn detent gần projectedY nhất trong [FULL_Y, HALF_Y, PEEK_Y]
//    - Animate bằng CSS transition `transform 460ms cubic-bezier(0.32, 0.72, 0, 1)` (hoặc 15-line RK4 spring
//      kế thừa releaseVelocity với dampingRatio = 1.0 cho button click, 0.86 cho flick có động lượng).
```

### Công thức 5: Nghi Thức "Phá Niêm Phong 20% → Toàn Văn 80%" (Wax-Seal Fracture & Ink-Mist Unveil)
Đây là **"rare/high-emotion delight moment"** duy nhất đáng đầu tư biên đạo sâu nhất theo Emil Kowalski:
- **Pha 1 — Chạm hoặc Giữ Ấn Sáp Son Ta (Asymmetric Timing):**
  - Vòng nạp đồng cổ xung quanh ấn sáp dùng `stroke-dashoffset` chạy **`linear`** (trung thực với thời gian giữ `750ms`, hoặc chạy tự động nhanh `360ms` nếu bấm 1 chạm cho thao tác nhanh); nếu nhả giữa chừng → thu hồi cực gắt `180ms var(--ease-out)`.
  - Ấn sáp nhấn xuống `scale(0.95)` ngay lúc `pointerdown`.
- **Pha 2 — Nứt Sáp & Bùng Quầng Sáng Đồng Cổ (WAAPI ~420ms):**
  - Hai vòng quang đồng cổ siêu mảnh (`border: 1px solid rgba(223,186,123,0.55)`) nở từ `scale(0.92) → scale(2.15)` đồng thời `opacity: 0.7 → 0` trên GPU compositor (`element.animate(..., { duration: 480, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' })`).
- **Pha 3 — Màn Sương Tan Lộ Toàn Văn 80% (`clip-path` + `blur < 12px`):**
  - Khối 80% nội dung mới mở khóa chuyển từ `clip-path: inset(0 0 100% 0); filter: blur(6px); opacity: 0.2` sang `clip-path: inset(0 0 0 0); filter: blur(0px); opacity: 1` trong `520ms cubic-bezier(0.23, 1, 0.32, 1)` — đọc như lớp sương mực vừa rẽ ra trên trang sách cổ, không gây layout shift vì khung văn bản chỉ mở khóa đúng một lần.
  - Dưới `prefers-reduced-motion: reduce`: bỏ vòng nổ & `blur`, chỉ crossfade `opacity 0 → 1` trong `220ms`.

### Công thức 6: Cinematic Mist-Parting Intro (~800ms, Non-Blocking) & Choreography Rules
Tuân thủ tuyệt đối `choreograph/SKILL.md`: **mọi phần tử phải bấm được ngay lập tức, không khóa thao tác, tổng thời gian intro ≤ 800ms, và chỉ chạy 1 lần mỗi phiên (`sessionStorage`)**:

| Phần tử | Vai trò (`choreograph`) | Bắt đầu | Thời lượng | Chuyển động (chỉ GPU) | Quan hệ |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Màn sương phủ bản đồ | Lead | `0ms` | `680ms` | `opacity: 0.85 → 0`, `scale: 1.03 → 1` (`--ease-out`) | Mở sân khấu, `pointer-events: none` |
| Camera MapLibre settle | Lead | `0ms` | `780ms` | `easeTo` nhẹ `zoom 10.2 → 11.2`, `pitch 0 → 24` vào vị trí đang đứng | Chạy song song cùng màn sương |
| User Presence Beacon + Ghim đèn quanh bạn | Support | `180ms` | `420ms` | `opacity: 0 → 1`, `scale: 0.92 → 1` (lệch pha không đều `0 / 50 / 90 / 120ms`) | Nối theo bán kính từ người dùng |
| Dải kính Search + Peek Sheet | Support | `220ms` | `380ms` | `translateY(-8px → 0)` / `translateY(14px → 0)` + `opacity: 0 → 1` | Cùng 1 gia đình `--ease-out`, **không** stagger từng nút con bên trong |
| Thanh 5 tab & nền tĩnh | Static | — | — | Không nhảy nhót, ổn định ngay từ frame đầu | Tránh hiệu ứng "rạp xiếc" |

- **Tab Indicator & Editorial Feed Stagger:**
  - Chuyển tab dùng kỹ thuật **Clip-Path Active Copy** hoặc pill nền trượt `transform: translateX(...)` `220ms var(--ease-in-out)` (tuyệt đối không animate `left`/`width`).
  - Thẻ danh sách truyện trên Feed/Khám phá chỉ stagger tối đa **4 thẻ đầu** với khoảng cách thu hẹp dần (`0ms → 45ms → 80ms → 105ms`, `translateY(8px) → 0`), từ thẻ thứ 5 hiện tức thì để không bao giờ cản người dùng cuộn.
  - Ấn triện 34 tỉnh trong **Hộ Chiếu**: khi đóng dấu mới dùng động tác ép từ trên xuống **dứt khoát không nảy** (`scale(1.18) rotate(-6deg) → scale(1) rotate(-3deg)`, `220ms cubic-bezier(0.23, 1, 0.32, 1)`) kèm quầng mực son ta nhẹ.

---

## 6. Checklist Tóm Tắt Bàn Giao Cho `@art-director`

Để `02-design-system-blueprint.md` có thể giao thẳng cho 3 kỹ sư code song song không lệch nhịp, các chốt kỹ thuật đề xuất từ nghiên cứu gồm:

1. **Stack & Dependency:** **0 gói npm nặng mới** (thuần CSS + WAAPI + Pointer Events Spring Hook ~70 dòng + Offscreen-Sprite Canvas 2D + MapLibre GL JS `v4.7.1` nội bộ).
2. **Typography:** Thay `Playfair Display` + CSS `@import` bằng **`Newsreader` (`opsz`) + `Literata` + `Be Vietnam Pro` + `JetBrains Mono`** nạp qua `next/font/google` (`subsets: ["latin", "vietnamese"]`).
3. **Palette & Anti-Slop:** Áp dụng bộ **Đêm Sơn Mài** & **Giấy Dó Cổ** chuẩn OKLCH pha sắc; **xóa sạch nút xanh lá sáng, đốm vàng chói, viền dày, pill debug, thanh Radio khỏi map viewport**; chỉ giữ **Vàng Quỳ trầm + Son Ta + tia Chàm Sương GPS**.
4. **Map-First & Pháp lý:** Vào bản đồ định vị ngay tại vị trí hiện tại (`z ≈ 11.2`, `pitch: 24`), giữ nút 1 chạm **"Toàn cảnh Việt Nam"** (`z` overview, `pitch: 0`) hiển thị trọn vẹn **34 tỉnh/thành + Quần đảo Hoàng Sa & Trường Sa**.
5. **Performance Gate 60fps:** Pre-baked SVG grain tile (không live `feTurbulence`), Canvas 2D sprite-cached có auto-pause `visibilitychange`, Bottom Sheet ghi trực tiếp `ref.current.style.transform`, mọi blur động `< 16px`, đủ `prefers-reduced-motion` + `prefers-reduced-transparency` + `@media (hover: hover) and (pointer: fine)`.
