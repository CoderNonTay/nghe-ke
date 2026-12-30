> [!WARNING]
> **ĐÃ VÔ HIỆU HÓA (2026-12-30)** — Thay thế hoàn toàn bởi [`docs/DESIGN_RULES.md`](../DESIGN_RULES.md). Không áp dụng bảng màu tối mặc định, quy tắc `suite.vita.day`, hay hướng dẫn animation cũ trong tài liệu này.

# 02 — Bản Thiết Kế Cách Tân "Liêu Trai Dạ Đàm · Sơn Mài & Ánh Đèn Dầu" cho `/demo`

> **Tác giả:** `@art-director` · **Đầu vào:** ảnh chụp `/demo` hiện tại (`final_step_4.png`), mã nguồn `apps/web/src/components/demo/*`, `apps/web/src/app/demo/*.css`, skill `animate` / `emil-design-eng` / `apple-design`, báo cáo `01-research-skills-templates.md` của `@scout`.
> **Người thi công:** `atmosphere-eng`, `map-eng`, `interaction-eng` (chạy song song, mỗi người một bộ file, xem §6).
> **Phạm vi:** chỉ giao diện & chuyển động của `/demo`. **Không** đổi luật nghiệp vụ `docs/04`, không đổi API, không đổi logic mở khóa / cắt 20% / quyền đọc (test bắt buộc ở `docs/10` mục 6 phải xanh nguyên trạng).

---

## 0. Chẩn đoán thẳng: vì sao bản hiện tại trông rẻ, rối, thô

Bảng theo định dạng review của Emil Kowalski (Hiện trạng → Thay bằng → Vì sao). Số thứ tự được tham chiếu lại ở các mục sau.

| # | Hiện trạng (nhìn thấy trên ảnh / trong mã) | Thay bằng | Vì sao |
| --- | --- | --- | --- |
| D1 | Thanh studio desktop có 5 cụm pill viền riêng (logo, "Mobile 1:1 · Bản Đồ", công tắc 3 thiết bị nền vàng đặc, ví 200 Đốm Lửa, nút giao diện) | Khung trưng bày (`StudioShowcaseFrame`) không có thanh nào: cột chữ biên tập bên trái + máy đặt trong "phòng sơn mài" | Thanh công cụ nhựa tranh sự chú ý với chính sản phẩm; 5 hộp viền cùng độ nặng thì không còn thứ bậc |
| D2 | Vàng `#E0AD5B` **tô đặc** cho mọi trạng thái active: pill thiết bị, chip "Tất cả", nút `+`, nút play, viền cụm | Vàng Quỳ hạ bão hòa `#C99B56`, chỉ dùng cho **ánh sáng** (lõi đèn, chấm chỉ báo tab, chữ nhấn). Active = chữ sáng + gạch/chấm, không tô khối | Một màu nhấn tô đặc ở 6 chỗ thì không chỗ nào còn là điểm nhấn |
| D3 | Nút khối xanh lá `#1F6B50` "Quét quanh đây (0đ)" + CTA xanh trong reader | Bỏ hẳn xanh lá. Quét = nút chữ yên lặng trong Peek sheet. Tín hiệu GPS = **Chàm Sương** `#588A82`, chỉ ở nét mảnh | Xanh lá bão hòa lạc quẻ với vàng + đỏ; chữ "(0đ)" đọc như nhãn giá |
| D4 | Mở ở zoom 4.5 toàn quốc, ~20 vòng số (10, 11, 13, 15, 20…) dồn chùm dọc bờ biển, đè nhau, viền vàng 2px | Mở tại vị trí người dùng `z 11.2`; ghim là **đèn WebGL không có số**, gom cụm bằng `cluster` gốc của MapLibre; toàn cảnh dùng đèn tỉnh to nhỏ theo số truyện | Số chồng số = nhiễu thị giác; độ sáng/kích thước truyền tải mật độ mà không cần chữ |
| D5 | Pill debug "Bản đồ vector nội bộ · 34 tỉnh/thành" đè lên cụm và nhãn biển | Gỡ bỏ | Thông tin dành cho lập trình viên, không dành cho người đọc |
| D6 | Nhãn Hoàng Sa / Trường Sa là pill có viền + nền, cùng độ nặng với nút bấm, bị cụm số đè | Nhãn chữ Newsreader nghiêng màu đồng, có quầng chữ, không khung; luôn nằm trên mọi lớp ghim | Nhãn chủ quyền cần **trang trọng**, không phải trông như nút bấm |
| D7 | Hoa la bàn clip-art (`CompassRoseWatermark`) + cụm zoom `+ − ⌖` chiếm vùng biển | Bỏ hoa la bàn. Trên điện thoại bỏ `+ −` (đã có pinch). Chỉ còn 2 nút: **Vị trí của tôi**, **Toàn cảnh** | Trang trí không có chức năng + điều khiển thừa trên thiết bị cảm ứng |
| D8 | Bản đồ chỉ chiếm ~35% chiều cao điện thoại; phía dưới chồng 4 dải: hàng nút, dải thẻ ngang, Radio, tab bar | Bản đồ phủ 100% màn, chrome là kính mảnh; vùng không bị che ≥ 75% ở trạng thái Peek | Founder: "map-first". Bốn dải ngang = cảm giác app nhồi nhét |
| D9 | Dải thẻ truyện ngang bị cắt mép phải, tiêu đề cắt "…" | Bỏ dải thẻ; danh sách dọc kiểu tạp chí trong bottom sheet 3 nấc | Thẻ ngang bị cắt + chữ bị cắt = trông chưa hoàn thiện |
| D10 | Thanh "Radio Đêm Khuya" 52px với nút play vàng, EQ giả `▮▮▮▮▮`, chip "5 giọng"; EQ nhảy trên Dynamic Island | Tạm ngừng âm thanh: không render Radio ở bất cứ đâu (`LT_AUDIO_ENABLED = false`), giữ nguyên code | Yêu cầu trực tiếp của Founder |
| D11 | Tab bar: nút `+` vuông vàng nổi, badge "200" đè lên biểu tượng & chữ "Hồ Sơ", vạch vàng trên tab active | 5 tab cùng trọng lượng, "Kể Chuyện" dùng biểu tượng bút lông; active = biểu tượng sáng + **chấm lửa 4px** trượt; badge số → chấm son 6px | Nút nổi chói + badge đè chữ là hai dấu hiệu "template" rõ nhất |
| D12 | Mọi hộp đều có viền 1px `rgba(224,173,91,0.18–0.38)` + nền riêng; kính ở mọi nơi cùng một độ dày | Viền quang học `0.5px` bằng `box-shadow inset` + ánh mép trên; **2 độ dày kính**: mỏng (nổi trên bản đồ) và dày (sheet, tab bar) | Phân lớp bằng vật liệu và độ sâu, không kẻ khung (Apple HIG §12) |
| D13 | Font tải bằng `@import` Google Fonts ở dòng 1 `demo.css` (chặn render, FOUT); Playfair + Lora + Be Vietnam Pro, ba họ nặng ngang nhau | `next/font/google` tự host lúc build: **Newsreader** (display) + **Literata** (đọc) + **Be Vietnam Pro** (UI) | Playfair mang chất thiệp cưới; dấu tiếng Việt hai tầng bị cứng; FOUT làm trang trông lỗi |
| D14 | Quầng cyan/teal quanh bờ biển + quầng vàng (`vietnam-coast-halo-outer`) | Bỏ quầng cyan; chỉ một quầng vàng quỳ rất khẽ | Neon cyan + vàng = dấu hiệu "bản đồ fantasy AI" |
| D15 | Nút đổi giao diện xuất hiện 2 lần (thanh studio và góc bản đồ); số dư Đốm Lửa xuất hiện 2 lần | Đổi giao diện: khung trưng bày (desktop) + tab Hồ Sơ. Số dư: chỉ ở Hồ Sơ và trong reader khi cần mở | Một việc, một chỗ (Apple: Familiarity) |
| D16 | Chuyển động chủ yếu là keyframe trang trí lặp vô hạn (`nk-eq-dance`, `nk-lantern-ripple`, `nk-ember-breathe`), không có intro, mọi thứ hiện cùng lúc | Chuyển động mang mục đích: intro tan sương 1 lần/phiên, sheet lò xo có vận tốc, nghi thức phá niêm phong, ấn triện. Lặp vô hạn chỉ còn ở lớp khí quyển (rất thưa) | Emil: mỗi chuyển động phải trả lời được "vì sao nó chuyển động" |
| D17 | 165 KB CSS (`demo.css` + `mobile-studio.css`) đè lớp lên nhau; `NgheKeDemoWorkspace.tsx` 60 KB một khối | Không gian tên mới `lt-*` trong 7 file CSS theo chủ sở hữu; CSS cũ **đóng băng**, dọn một lần ở cuối (§6.5) | Đè lớp chồng lớp chính là nguồn gốc của "rối" |
| D18 | Ảnh địa hình `vietnam-relief-*.webp` chỉ có độ phân giải **z=7**; nếu chỉ đổi zoom mở đầu lên 11 thì ảnh bị phóng 16 lần thành một mảng nhòe | Ảnh địa hình **mờ dần và tắt hẳn** từ z 7.5 đến z 9.5; ở zoom thành phố, đất liền là mặt sơn mài phẳng có vân + đường biên tỉnh + sông + nhãn | Lỗi này `01-research` chưa nêu; nếu bỏ qua, camera mở đầu mới sẽ trông hỏng |

---

## 1. Tuyên ngôn mỹ thuật

**"Liêu Trai Dạ Đàm"**: một đêm kể chuyện bên ngọn đèn dầu. Màn hình tối và yên **85–90%**. Ánh sáng chỉ thuộc về **những câu chuyện quanh bạn** và **chính bạn**. Sương vờn ở mép, không che. Chữ là chữ sách in, thanh và trầm. Ma mị nằm ở **chỗ gợi mà không tả** (u huyền), không phải ở sọ người, máu đỏ hay sương trắng đục.

Ba luật thẩm mỹ, áp dụng cho mọi quyết định:
1. **Ánh sáng = thông tin.** Thứ gì phát sáng thì phải là thứ người dùng cần nhìn (đèn truyện, beacon, chấm tab đang chọn). Không phát sáng để trang trí.
2. **Vật liệu thay cho đường kẻ.** Phân lớp bằng độ đục kính, độ sâu bóng đổ, ánh mép, không bằng khung viền.
3. **Một màu nhấn, một màu nghi lễ, một tín hiệu.** Vàng Quỳ (ánh đèn) · Son Ta (niêm phong, triện) · Chàm Sương (chỉ cho GPS / thực địa). Tỷ lệ diện tích: ≤ 2% cho cả ba.

**Cấm** (kiểm tra khi review): xanh lá bão hòa; tím, cyan neon; `#000`/`#fff` thuần; gradient trên chữ; viền màu dày ≥ 2px; viền xoay vòng (border beam); thẻ nghiêng 3D; `scale(0)`; `transition: all`; `ease-in` trên UI; lò xo nảy ở chuyển động không đến từ cú vuốt; huy hiệu số đè lên chữ; nút tô vàng đặc.

---

## 2. Hệ token (`apps/web/src/app/demo/lt-tokens.css`, do `atmosphere-eng` viết **nguyên văn** như dưới)

Gốc áp dụng: phần tử gốc của workspace có cả `class="nk-demo-root lt-root"` lẫn `data-theme="night|day"` (thuộc tính `data-theme` đã có sẵn ở `NgheKeDemoWorkspace.tsx:850`).

```css
/* ===== 2.1 Hằng số không đổi theo theme ===== */
.lt-root {
  /* Đường cong: chỉ 3 đường này + `ease` cho hover + `linear` cho thời gian giữ. Không tự chế. */
  --lt-ease-out: cubic-bezier(0.23, 1, 0.32, 1);
  --lt-ease-in-out: cubic-bezier(0.77, 0, 0.175, 1);
  --lt-ease-drawer: cubic-bezier(0.32, 0.72, 0, 1);

  /* Thời lượng */
  --lt-d-press: 120ms;   /* nhấn nút */
  --lt-d-fast: 160ms;    /* hover, chip, đổi màu */
  --lt-d-tab: 220ms;     /* chấm lửa tab trượt */
  --lt-d-pop: 200ms;     /* popover chọn vị trí, gợi ý tìm kiếm */
  --lt-d-sheet: 420ms;   /* reader mở (tween dự phòng khi không dùng spring) */
  --lt-d-exit: 280ms;    /* reader đóng: thoát nhanh hơn vào */
  --lt-d-toast: 400ms;

  /* Bo góc — đồng tâm: R_ngoài = R_trong + padding */
  --lt-r-xs: 6px;
  --lt-r-sm: 10px;
  --lt-r-md: 14px;
  --lt-r-lg: 20px;
  --lt-r-sheet: 24px;
  --lt-r-pill: 999px;

  /* Khoảng cách 4pt */
  --lt-s-1: 4px; --lt-s-2: 8px; --lt-s-3: 12px; --lt-s-4: 16px;
  --lt-s-5: 20px; --lt-s-6: 24px; --lt-s-8: 32px; --lt-s-10: 40px;

  /* Kích thước khung điện thoại (dùng cho bố cục & camera, §4) */
  --lt-status-h: 54px;
  --lt-strip-top: 62px;      /* = status + 8 */
  --lt-strip-h: 44px;
  --lt-tabbar-h: 84px;       /* 58 tab + 26 home indicator */
  --lt-peek-h: 76px;
  --lt-rail-btn: 44px;

  /* Lớp z */
  --lt-z-map: 0; --lt-z-atmos: 10; --lt-z-chrome: 30; --lt-z-sheet: 40;
  --lt-z-tabbar: 50; --lt-z-reader: 60; --lt-z-modal: 70; --lt-z-toast: 80; --lt-z-intro: 90;

  /* Chữ */
  --lt-font-display: var(--font-lt-display), "Iowan Old Style", Georgia, serif;
  --lt-font-read: var(--font-lt-read), Georgia, serif;
  --lt-font-ui: var(--font-lt-ui), system-ui, -apple-system, sans-serif;

  /* Đường chỉ tóc: 0.5px trên màn hình mật độ cao, 1px nhạt hơn trên màn hình thường */
  --lt-hair: 0.5px;
}
@media (max-resolution: 1.5dppx) { .lt-root { --lt-hair: 1px; } }

/* ===== 2.2 Đêm Sơn Mài (mặc định) ===== */
.lt-root[data-theme="night"] {
  color-scheme: dark;
  /* Bản đồ: lạnh (đêm chàm) — chrome: ấm (sơn mài). Ấm đặt trên lạnh tạo chiều sâu. */
  --lt-map-sea: #070A0E;          /* Sơn Then Chàm */
  --lt-map-land: #10151A;         /* Đá Phiến Đêm */
  --lt-map-neighbor: #080B0E;
  --lt-map-border: rgba(201, 155, 86, 0.26);
  --lt-map-river: rgba(150, 176, 172, 0.30);
  --lt-map-label: rgba(237, 229, 213, 0.62);
  --lt-map-label-halo: rgba(7, 10, 14, 0.9);

  --lt-bg: #0E0C0A;               /* nền trang / khung trưng bày */
  --lt-surface-1: #15120E;        /* Sơn Mài Đen — bề mặt đặc */
  --lt-surface-2: #1C1814;        /* Sơn Cánh Gián tối — thẻ nổi, hàng đang chọn */
  --lt-surface-3: #24201A;        /* hover/pressed */

  --lt-glass-thin: rgba(21, 18, 14, 0.62);
  --lt-glass-thick: rgba(18, 15, 12, 0.80);
  --lt-glass-blur-thin: blur(18px) saturate(150%);
  --lt-glass-blur-thick: blur(28px) saturate(140%);

  --lt-ink-1: #EDE5D5;            /* Vỏ Trứng Sáng */
  --lt-ink-2: #B6AC9A;            /* Vỏ Trứng Trầm */
  --lt-ink-3: #8A8172;            /* Tro Hương — ≥ 4.6:1 trên surface-1, chỉ dùng ≥ 12px */

  --lt-accent: #C99B56;           /* Vàng Quỳ đèn dầu */
  --lt-accent-bright: #DFBA7B;
  --lt-accent-glow: rgba(223, 186, 123, 0.34);
  --lt-seal: #A8382B;             /* Son Ta ấn sáp */
  --lt-seal-bright: #C9452C;
  --lt-seal-ink: #E5988B;         /* chữ son trên nền tối */
  --lt-signal: #588A82;           /* Chàm Sương — CHỈ cho GPS/thực địa */
  --lt-signal-ink: #8FB8B0;

  --lt-hairline: rgba(226, 198, 146, 0.12);
  --lt-hairline-strong: rgba(226, 198, 146, 0.22); /* chỉ cho focus/selected */
  --lt-rim: rgba(255, 244, 222, 0.08);             /* ánh mép trên của kính */
  --lt-shadow-1: 0 1px 2px rgba(6, 3, 0, 0.45), 0 8px 24px -10px rgba(14, 6, 0, 0.55);
  --lt-shadow-2: 0 2px 6px rgba(6, 3, 0, 0.4), 0 22px 48px -18px rgba(14, 6, 0, 0.7);
  --lt-scrim: rgba(5, 4, 3, 0.55);

  /* Màu đèn theo thể loại (lõi đèn trên nền tối) */
  --lt-cat-mystery: #D46A58;      /* Bí ẩn — son */
  --lt-cat-history: #DFBA7B;      /* Lịch sử — vàng quỳ */
  --lt-cat-life: #E9DFCB;         /* Đời sống — đèn dầu trắng */

  --lt-grain-opacity: 0.038;
  --lt-grain-blend: overlay;
}

/* ===== 2.3 Giấy Dó Cổ ===== */
.lt-root[data-theme="day"] {
  color-scheme: light;
  --lt-map-sea: #DDD5C3;          /* Giấy Mộc Trầm */
  --lt-map-land: #F3EDE0;         /* Giấy Dó Ngà */
  --lt-map-neighbor: #E6DFCF;
  --lt-map-border: rgba(110, 80, 40, 0.34);
  --lt-map-river: rgba(70, 104, 112, 0.42);
  --lt-map-label: rgba(29, 25, 21, 0.62);
  --lt-map-label-halo: rgba(243, 237, 224, 0.92);

  --lt-bg: #E9E1CF;
  --lt-surface-1: #F6F1E5;
  --lt-surface-2: #FBF7EE;
  --lt-surface-3: #EFE8D8;

  --lt-glass-thin: rgba(246, 241, 229, 0.74);
  --lt-glass-thick: rgba(246, 241, 229, 0.86);
  --lt-glass-blur-thin: blur(16px) saturate(135%);
  --lt-glass-blur-thick: blur(24px) saturate(130%);

  --lt-ink-1: #1D1915;            /* Mực Mộc Bản */
  --lt-ink-2: #52493F;            /* Mực Phai */
  --lt-ink-3: #6B6152;            /* ≥ 5:1 trên surface-1 */

  --lt-accent: #8F5D1E;           /* Đồng Hun Cổ — 5.0:1 trên surface-1; chỉ 4.3:1 trên --lt-bg → chữ nhỏ màu này chỉ đặt trên surface */
  --lt-accent-bright: #A86E25;
  --lt-accent-glow: rgba(143, 93, 30, 0.22);
  --lt-seal: #9A2D22;
  --lt-seal-bright: #B23A2B;
  --lt-seal-ink: #9A2D22;
  --lt-signal: #2A5C55;
  --lt-signal-ink: #2A5C55;

  --lt-hairline: rgba(80, 58, 30, 0.16);
  --lt-hairline-strong: rgba(80, 58, 30, 0.30);
  --lt-rim: rgba(255, 252, 244, 0.7);
  --lt-shadow-1: 0 1px 2px rgba(60, 40, 15, 0.12), 0 8px 24px -12px rgba(60, 40, 15, 0.22);
  --lt-shadow-2: 0 2px 6px rgba(60, 40, 15, 0.12), 0 22px 48px -20px rgba(60, 40, 15, 0.3);
  --lt-scrim: rgba(40, 30, 18, 0.28);

  --lt-cat-mystery: #9A2D22;
  --lt-cat-history: #8F5D1E;
  --lt-cat-life: #52493F;

  --lt-grain-opacity: 0.055;
  --lt-grain-blend: multiply;
}

/* ===== 2.4 Ánh xạ token cũ để các modal chưa viết lại (CreateStoryModal, WalletPassportModal,
   StoryBrowseModal) tự khoác bảng màu mới. Không thêm token --nk-* mới. ===== */
.lt-root[data-theme] {
  --nk-ink: var(--lt-ink-1);
  --nk-ink-secondary: var(--lt-ink-2);
  --nk-ink-muted: var(--lt-ink-3);
  --nk-brass: var(--lt-accent);
  --nk-brass-bright: var(--lt-accent-bright);
  --nk-brass-cta-bg: var(--lt-accent);
  --nk-jade: var(--lt-signal);
  --nk-jade-text: var(--lt-signal-ink);
  --nk-jade-cta-bg: var(--lt-signal);
  --nk-vermilion: var(--lt-seal);
  --nk-vermilion-text: var(--lt-seal-ink);
  --nk-wax-bg: var(--lt-seal);
  --nk-surface: var(--lt-surface-1);
  --nk-surface-raised: var(--lt-surface-2);
  --nk-surface-hover: var(--lt-surface-3);
  --nk-ease: var(--lt-ease-out);
  --nk-ease-drawer: var(--lt-ease-drawer);
  --nk-font-display: var(--lt-font-display);
  --nk-font-serif: var(--lt-font-read);
  --nk-font-sans: var(--lt-font-ui);
}

/* ===== 2.5 Vật liệu dùng chung ===== */
.lt-glass-thin {
  background: var(--lt-glass-thin);
  -webkit-backdrop-filter: var(--lt-glass-blur-thin);
  backdrop-filter: var(--lt-glass-blur-thin);
  box-shadow: inset 0 0 0 var(--lt-hair) var(--lt-hairline), inset 0 1px 0 var(--lt-rim), var(--lt-shadow-1);
}
.lt-glass-thick {
  background: var(--lt-glass-thick);
  -webkit-backdrop-filter: var(--lt-glass-blur-thick);
  backdrop-filter: var(--lt-glass-blur-thick);
  box-shadow: inset 0 0 0 var(--lt-hair) var(--lt-hairline), inset 0 1px 0 var(--lt-rim), var(--lt-shadow-2);
}
.lt-tabular { font-variant-numeric: tabular-nums; }
/* Vân giấy/sơn: ảnh SVG tĩnh 140px, trình duyệt raster 1 lần. CẤM filter:url(#feTurbulence) sống. */
.lt-grain {
  position: absolute; inset: 0; pointer-events: none;
  opacity: var(--lt-grain-opacity); mix-blend-mode: var(--lt-grain-blend);
  background-size: 140px 140px;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='140' height='140'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.82' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E");
}

@media (prefers-reduced-transparency: reduce) {
  .lt-glass-thin, .lt-glass-thick { background: var(--lt-surface-1); -webkit-backdrop-filter: none; backdrop-filter: none; }
}
@media (prefers-contrast: more) {
  .lt-root[data-theme] { --lt-hairline: var(--lt-hairline-strong); --lt-ink-3: var(--lt-ink-2); }
}
```

### 2.6 Chữ (`apps/web/src/app/demo/fonts.ts`, `atmosphere-eng`)

| Vai trò | Font | Biến `next/font` | Dùng ở đâu |
| --- | --- | --- | --- |
| Display | **Newsreader** (variable, trục `opsz`, có italic) | `--font-lt-display` | Tiêu đề truyện, số đếm lớn trong Peek, nhãn bản đồ (nghiêng), tiêu đề tab, wordmark |
| Đọc | **Literata** (variable, có italic) | `--font-lt-read` | Thân truyện 20% / 80%, trích dẫn nguồn |
| UI | **Be Vietnam Pro** 400 / 500 / 600 (không dùng 700+) | `--font-lt-ui` | Tìm kiếm, chip, tab, meta, nút |

```ts
// apps/web/src/app/demo/fonts.ts
import { Be_Vietnam_Pro, Literata, Newsreader } from "next/font/google";
export const ltDisplay = Newsreader({ subsets: ["latin", "vietnamese"], axes: ["opsz"], style: ["normal", "italic"], display: "swap", variable: "--font-lt-display" });
export const ltRead = Literata({ subsets: ["latin", "vietnamese"], style: ["normal", "italic"], display: "swap", variable: "--font-lt-read" });
export const ltUi = Be_Vietnam_Pro({ subsets: ["latin", "vietnamese"], weight: ["400", "500", "600"], display: "swap", variable: "--font-lt-ui" });
```

- `page.tsx` bọc: `<div className={`${ltDisplay.variable} ${ltRead.variable} ${ltUi.variable} lt-font-host`}><NgheKeDemoWorkspace /></div>` với `.lt-font-host { display: contents; }` (biến CSS vẫn kế thừa qua `display: contents`).
- Xóa dòng `@import` Google Fonts ở dòng 1 `demo.css` (thay đổi duy nhất được phép trên `demo.css` trong lúc thi công).
- **Không dùng JetBrains Mono** (khác đề xuất của scout): font mono mang chất phòng lab/Flighty, lạc quẻ với truyện chí dị và tốn thêm một họ font. Số liệu dùng Be Vietnam Pro + `font-variant-numeric: tabular-nums` (`.lt-tabular`).
- Nếu môi trường build không có mạng tới Google Fonts: chuyển sang `next/font/local` với WOFF2 trong `apps/web/public/fonts/` (cùng tên biến), không quay lại `@import`.

**Thang chữ (điện thoại).** Khoảng chữ âm cho cỡ lớn, dương cho cỡ nhỏ (Apple §15).

| Token class | Font | Cỡ / dòng | Đậm | Khoảng chữ | Dùng cho |
| --- | --- | --- | --- | --- | --- |
| `.lt-t-display` | display | 30 / 1.08 | 500 | −0.015em | Tiêu đề reader (`text-wrap: balance`) |
| `.lt-t-title` | display | 22 / 1.18 | 500 | −0.01em | Tiêu đề tab, số đếm Peek |
| `.lt-t-card` | display | 17 / 1.28 | 500 | −0.005em | Tiêu đề hàng truyện (tối đa 2 dòng) |
| `.lt-t-read` | read | 18 / 1.78 (bộ đổi cỡ 16 / 18 / 20) | 400 | 0 | Thân truyện, `max-width: 34em`, `text-wrap: pretty` |
| `.lt-t-body` | ui | 15 / 1.5 | 400 | 0 | Văn bản UI |
| `.lt-t-label` | ui | 13 / 1.35 | 500 | +0.005em | Chip, meta, nút chữ |
| `.lt-t-micro` | ui | 11 / 1.3 | 500 | +0.04em | Nhãn tab, nhãn nhóm |
| `.lt-t-map-city` | display italic | 13 / 1 | 500 | +0.01em | Nhãn đô thị |
| `.lt-t-map-sea` | display italic, VIẾT HOA | 12 / 1 | 400 | +0.28em | "BIỂN ĐÔNG", "VỊNH BẮC BỘ" |
| `.lt-t-map-sov` | display italic | 13 / 1.15 | 500 | +0.01em | Quần đảo Hoàng Sa (Việt Nam) / Quần đảo Trường Sa (Việt Nam) |

---

## 3. Hằng số chuyển động dùng chung (`apps/web/src/components/demo/motion/lt-motion.ts`, `atmosphere-eng` tạo ở bước 0, mọi người **chỉ đọc**)

```ts
export const LT_EASE_OUT = "cubic-bezier(0.23, 1, 0.32, 1)";
export const LT_EASE_IN_OUT = "cubic-bezier(0.77, 0, 0.175, 1)";
export const LT_EASE_DRAWER = "cubic-bezier(0.32, 0.72, 0, 1)";
/** easeOutQuart cho camera MapLibre (easeTo/flyTo nhận hàm JS) */
export const ltEaseOutQuart = (t: number): number => 1 - (1 - t) ** 4;

export const LT_INTRO = {
  storageKey: "lt-intro-v1",   // sessionStorage: chỉ chạy 1 lần mỗi phiên (cờ boolean, không chứa vị trí)
  mistMs: 680,                 // màn sương tan
  holeMs: 760,                 // lỗ sương mở theo bán kính từ beacon
  cameraMs: 780,               // camera settle
  cameraZoomFrom: -1.0,        // bắt đầu thấp hơn zoom đích 1 mức
  cameraPitchFrom: 0,
  beaconDelayMs: 80,
  lanternsDelayMs: 180,
  lanternsFadeMs: 420,
  chromeDelayMs: 220,
  chromeMs: 380,
} as const;

/** Lò xo kiểu Apple: response (s) + dampingRatio. Đổi sang k/c: k=(2π/response)², c=4π·ζ/response (m=1). */
export const LT_SPRING = {
  settle: { response: 0.38, dampingRatio: 1 },    // bấm nút / chuyển nấc không có quán tính
  flick: { response: 0.38, dampingRatio: 0.86 },  // nhả tay khi vừa vuốt nhanh
  drawer: { response: 0.42, dampingRatio: 1 },    // reader mở/đóng
} as const;

export const LT_PROJECT_DECEL = 0.99;        // Apple project(): bản "snappier" cho sheet
export const LT_FLICK_MIN_PX_PER_MS = 0.5;   // ≥ 0.5 px/ms thì chắc chắn sang ít nhất 1 nấc theo hướng vuốt
export const LT_DRAG_SLOP_PX = 10;           // ngưỡng chống rung trước khi khóa hướng kéo
export const LT_RUBBERBAND = 0.55;

export const LT_SEAL = {
  holdMs: 900,        // giữ để phá niêm phong (linear, có chủ đích)
  releaseMs: 200,     // nhả sớm → thu hồi (ease-out)
  fractureMs: 420,    // vỡ ấn
  ringMs: 520,        // vòng đồng nở
  unveilDelayMs: 120,
  unveilMs: 700,      // sương mực rẽ ra lộ 80%
  blurPx: 6,
} as const;

export const LT_AUDIO_ENABLED = false;       // Founder: tạm ngừng âm thanh. Giữ code, không render.

export function ltPrefersReducedMotion(): boolean {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}
```

---

## 4. Kiến trúc bố cục Map-First

### 4.1 Khung điện thoại (iPhone 16 Pro, 402 × 874 CSS px) — trạng thái mặc định (Peek)

```
y=0    ┌──────────────────────────────┐  status bar 54 (giả lập, trong StudioShowcaseFrame)
y=62   │ ( ⌕  Tìm địa danh, tỉnh/thành…) │  dải kính mỏng 44px, cách mép 12px — DUY NHẤT trên đỉnh
y=106  │                              │
       │        BẢN ĐỒ SỐNG           │  ← khí quyển (canvas) + vân + vignette nằm trên bản đồ, dưới chrome
       │     ·  ✦ đèn   ◉ bạn  ✦      │
       │                         [◎]  │  rail 2 nút 44px: Vị trí của tôi
       │                         [VN] │                   Toàn cảnh (bóng VN + 2 chấm sao HS/TS)
y=714  │ ──── grabber ────────────── │  Peek 76px (kính dày)
       │ QUANH BẠN · Hồ Gươm, Hà Nội ▾│
       │ 7 câu chuyện trong tầm mắt ⟲ │
y=790  ├──────────────────────────────┤  tab bar 58 + home indicator 26 (kính dày)
       │ Bản Đồ Dòng Chảy Kể Chuyện Túi Ký Ức Hồ Sơ │
y=874  └──────────────────────────────┘
```

- Bản đồ phủ **toàn màn hình** (kể cả dưới status bar & tab bar). Vùng không bị chrome che: y 106 → 714 = 608 / 874 ≈ **70%**; tính cả phần nhìn xuyên kính Peek/tab bar ≈ **80%**.
- **Gỡ khỏi map pane:** pill debug (D5), Radio host + mini pill (D10), hàng "Quét quanh đây / Thu gọn", dải thẻ ngang (D9), nút theme góc phải (D15), hoa la bàn (D7), chip rail nổi (chuyển vào sheet).
- **Thanh tìm kiếm:** chỉ còn ô tìm kiếm. Khi focus: bảng gợi ý kính dày bo `--lt-r-lg` mở ngay dưới, `transform-origin: top center`, `opacity 0→1` + `scale(0.97→1)` `--lt-d-pop` `--lt-ease-out`; nội dung gợi ý giữ nguyên 3 nhóm hiện có.
- **Rail điều khiển** (thuộc map): `right: 12px; bottom: calc(var(--lt-tabbar-h) + var(--lt-peek-h) + 12px)`; một khối kính mỏng, 2 nút 44×44 ngăn bởi đường chỉ tóc. Khi sheet ở `half`/`full`: `opacity 0` + `pointer-events: none` (`--lt-d-fast`). Desktop "Toàn màn hình" và `(pointer: fine)` thêm `+`/`−` ở trên cùng khối.

### 4.2 Camera (`map-eng`, `apps/web/src/components/demo/map/camera.ts`)

| Hằng số | Giá trị | Ghi chú |
| --- | --- | --- |
| `LT_FOCUS_ZOOM` | `11.2` | Zoom "vừa phải" mặc định |
| `LT_FOCUS_ZOOM_MIN` / `MAX` | `10.2` / `11.8` | Kẹp khi tính theo mật độ |
| `LT_FOCUS_PITCH` | `20` | Nghiêng nhẹ có chiều sâu, không méo chữ. Toàn cảnh: `0` |
| `LT_CAMERA_PADDING` | `{ top: 122, bottom: 184, left: 24, right: 24 }` | top = 62 + 44 + 16; bottom = 84 + 76 + 24 → beacon nằm giữa vùng trống |
| `LT_OVERVIEW_BOUNDS` | `[[101.8, 6.4], [117.6, 23.6]]` (giữ nguyên `VIETNAM_OVERVIEW_BOUNDS`) | Bao trọn 34 tỉnh + Hoàng Sa + Trường Sa |
| `LT_PRESETS` | Hà Nội · Hồ Gươm `21.0285, 105.8542` / Huế `16.4637, 107.5909` / Đà Lạt `11.9404, 108.4583` / TP.HCM `10.7769, 106.7009` | Lấy từ `DEMO_HOTSPOTS`, không nhập tay lại |

**`computeFocusZoom(center, stories)`** (hàm thuần, có test): bắt đầu `11.2`; đếm truyện nằm trong khung nhìn ước tính (theo bán kính mét tương ứng zoom và kích thước khung); nếu `< 3` thì giảm `0.5` mỗi bước tới `10.2`; nếu `> 14` thì tăng `0.3` tới `11.8`.

**Luồng vị trí khi vào trang** (không lưu lịch sử vị trí — AGENTS #5; chỉ giữ trong bộ nhớ React, không `localStorage`, không `console.log` tọa độ):
1. Khung hình đầu tiên: camera đặt ngay tại preset Hà Nội (`zoom = đích − 1`), màn sương phủ.
2. Cùng lúc gọi `navigator.geolocation.getCurrentPosition` **một lần** (`enableHighAccuracy: false, timeout: 4000, maximumAge: 60000`; không `watchPosition`).
3. Có vị trí trước khi intro bắt đầu → intro bay thẳng tới vị trí thật. Có vị trí sau → `flyTo` 1200ms `ltEaseOutQuart` (bỏ qua nếu lệch < 500 m).
4. Bị từ chối / hết giờ / nằm ngoài khung Việt Nam → giữ preset; dòng phụ Peek ghi "Chưa lấy được vị trí · Đang xem quanh Hồ Gươm" (hoặc "Bạn đang ở ngoài Việt Nam · …").
5. Bộ chọn vị trí (popover kính dày từ nút ◎ hoặc từ dòng "QUANH BẠN ▾" trong Peek): `Dùng vị trí thật` · Hà Nội · Huế · Đà Lạt · TP.HCM. `transform-origin` đặt tại nút bấm, `--lt-d-pop`.

**Toàn cảnh 1 chạm:** `fitBounds(LT_OVERVIEW_BOUNDS, { padding: LT_CAMERA_PADDING, pitch: 0, duration: 900, easing: ltEaseOutQuart })`. Biểu tượng nút là bóng dải đất Việt Nam kèm **2 chấm sao Hoàng Sa, Trường Sa**: chủ quyền hiện diện ngay trên điều khiển, kể cả khi camera đang ở zoom thành phố. Ở chế độ toàn cảnh, hai nhãn chủ quyền hiển thị cỡ `.lt-t-map-sov`, màu `--lt-accent`, không khung.

### 4.3 Kiểu bản đồ (`buildSelfHostedVietnamStyle`, `map-eng`)

| Lớp | Đêm Sơn Mài | Giấy Dó Cổ | Theo zoom |
| --- | --- | --- | --- |
| `ocean-bg` | `--lt-map-sea` `#070A0E` | `#DDD5C3` | — |
| `relief-raster` | `raster-saturation −0.55`, `raster-brightness-max 0.42`, `raster-contrast 0.25` | `raster-saturation −0.35` | `raster-opacity`: z ≤ 7.5 → 0.85; **z ≥ 9.5 → 0** (D18) |
| `neighbors-veil` | `#080B0E`, opacity 0.78 | `#E6DFCF`, 0.6 | — |
| `provinces-fill` (đất sơn mài) | `#10151A` | `#F3EDE0` | opacity: z ≤ 7.5 → 0, z ≥ 9.5 → 0.94 (thay chỗ ảnh địa hình) |
| `provinces-line` | `rgba(201,155,86,0.26)` | `rgba(110,80,40,0.34)` | width z4 0.5 → z10 0.9 |
| `vietnam-coast-glow` | `rgba(201,155,86,0.16)`, width 6, blur 6 | `rgba(143,93,30,0.14)` | — |
| `vietnam-coast-halo-outer` (cyan) | **xóa** (D14) | **xóa** | — |
| `graticule-lines` | `rgba(201,155,86,0.04)` | `rgba(110,80,40,0.08)` | `maxzoom: 8` |
| `rivers` (layer `river`) | `rgba(150,176,172,0.30)` | `rgba(70,104,112,0.42)` | width z6 0.6 → z11 1.6, `line-blur 0.6` |
| `archipelago-ring-*` | viền đứt `rgba(201,155,86,0.35)`, fill `rgba(201,155,86,0.04)` | `rgba(143,93,30,0.32)` | luôn hiện |
| Ô tỉnh đang chọn | fill `rgba(201,155,86,0.10)`, viền `--lt-accent` 1.2 | tương tự bằng `#8F5D1E` | — |

Nhãn DOM (giữ cơ chế marker hiện có vì không có glyph server): đô thị `.lt-t-map-city` màu `--lt-map-label` + `text-shadow: 0 0 6px var(--lt-map-label-halo)`, chỉ hiện ở z ≥ 6; biển `.lt-t-map-sea` màu `--lt-accent` 38%, ẩn ở z ≥ 8. Chủ quyền: luôn hiện, z-index trên mọi ghim.

### 4.4 Đèn Lồng Tụ Khí (ghim truyện) — WebGL, không DOM

Theo đề xuất của scout (Công thức 3), ghim chuyển sang **lớp `circle` WebGL** để pan/zoom luôn 60fps và tránh hàng trăm DOM node. **Trên bản đồ không có chữ số nào** (D4).

- Nguồn `lt-stories`: GeoJSON từ `stories` (lat/lng **công khai** của `FeedStory`, không bao giờ dùng `story_locations_private` — AGENTS #2), thuộc tính `{ id, cat, unlocked }`, `cluster: true`, `clusterRadius: 44`, `clusterMaxZoom: 13`, `minzoom: 7`.
- Nguồn `lt-provinces`: từ `provinceClusters` (đã có), chỉ hiện ở `maxzoom: 7`. Đèn tỉnh: bán kính lõi `step` theo `story_count` (1–4 → 4px, 5–14 → 5.5px, ≥ 15 → 7px), quầng gấp 3.2 lần.
- Lớp (từ dưới lên):
  1. `lt-lantern-halo`: `circle-radius` `['interpolate',['linear'],['zoom'],7,10,11,16,14,22]`, `circle-blur 1`, `circle-opacity 0.26`, màu theo `cat` (`--lt-cat-*`, giá trị hex lấy từ `CATEGORY_META` mới, §6.2).
  2. `lt-lantern-core`: `circle-radius` 7 → 3.5, 11 → 4.5, 14 → 5.5; `circle-color` theo `cat`; `circle-stroke-width 0.75`, `circle-stroke-color rgba(237,229,213,0.55)` (đêm) / `rgba(29,25,21,0.45)` (ngày). Truyện đã mở: `circle-stroke-color` = Chàm Sương `--lt-signal-ink`, stroke 1.
  3. `lt-cluster-halo` / `lt-cluster-core`: màu `--lt-accent`; lõi `step` theo `point_count` (2–4 → 6px, 5–9 → 8px, ≥ 10 → 10px). Không có số. Chạm vào → `getClusterExpansionZoom` → `easeTo` 520ms `ltEaseOutQuart`.
- **Không có animation từng khung trên WebGL** (không gọi `setPaintProperty` theo nhịp, để tránh vẽ lại bản đồ liên tục). Sự sống đến từ lớp khí quyển (§5.2) và đèn đang chọn.
- **Đèn đang chọn** = DOM marker duy nhất ngoài beacon (`.lt-lantern-selected`): lõi 12px gradient lửa, quầng 56px thở `opacity 0.72 ↔ 1` chu kỳ 4.8s (`ease-in-out`, CSS animation chạy trên compositor), một vòng chỉ tóc nở **một lần** khi chọn (`scale 0.6→2.2`, `opacity 0.8→0`, 600ms `--lt-ease-out`). Phía trên có thẻ kính mỏng ghi tên truyện `.lt-t-card` 1 dòng, tối đa 220px.
- **Va chạm nhãn:** nhãn đô thị nằm gần đèn đang chọn hoặc beacon (trong vòng 28px màn hình) được ẩn (`opacity 0`), tính lại khi `moveend`.

### 4.5 La bàn định vị (User Presence Beacon) — DOM marker

`.lt-beacon`: chấm 12px màu `--lt-ink-1`, vòng 2px `--lt-map-sea`, bao bởi vòng Chàm Sương 1px; hai gợn sóng `--lt-signal` (`scale 1→3.2`, `opacity 0.45→0`, 3.6s `--lt-ease-out`, gợn thứ hai lệch 1.8s; dưới 0.2 Hz là ngưỡng an toàn tiền đình). Nguồn preset/fallback: chấm rỗng (viền, không lõi) và không có gợn, để không nói dối rằng "bạn đang đứng đây". Reduced motion: không gợn.

### 4.6 Bottom sheet 3 nấc (`interaction-eng`, `LieuTraiSheet.tsx`)

| Nấc | Vị trí đỉnh sheet (khung 874) | Nội dung |
| --- | --- | --- |
| `peek` | `H − 84 − 76` = 714 | Grabber · dòng `QUANH BẠN · <nhãn vị trí> ▾` (`.lt-t-micro`, `--lt-ink-3`) · `<N> câu chuyện trong tầm mắt` (`.lt-t-title`, số `.lt-tabular`) · nút **Quét** 44px bên phải (biểu tượng vòng sóng, màu `--lt-signal-ink`) |
| `half` | `0.5 · H` = 437 | + chip rail (Tất cả · Bí ẩn · Lịch sử · Đời sống · chip tỉnh khi có lọc) + danh sách |
| `full` | `--lt-strip-top` = 62 | Danh sách cuộn được |

- `N` = số truyện đang nằm trong khung nhìn (map phát `onVisibleStoriesChange`). **Không đặt thêm hằng số bán kính** (tránh tạo con số nghiệp vụ ngoài `business-rules.ts`). `N = 0` → "Chưa có câu chuyện nào trong tầm mắt" + nút chữ "Xem toàn cảnh".
- **Hàng truyện** `.lt-story-row` (cao tối thiểu 72px, vùng chạm cả hàng): chấm đèn 8px màu thể loại · tiêu đề `.lt-t-card` 2 dòng · meta `.lt-t-label` `--lt-ink-3`: `<ward_display_name>, <province_name> · <x,x km> · <n> phút đọc` · bên phải: dấu ấn nhỏ `20%` (vòng son 0.5px, chữ `--lt-seal-ink`) hoặc `Đã mở` (Chàm Sương). Phân cách bằng đường chỉ tóc thụt lề 16px trái. Sắp xếp theo khoảng cách tới tâm vị trí.
- Chọn đèn trên bản đồ → sheet lên `half`, hàng truyện đó ghim đầu danh sách ở dạng mở rộng: tiêu đề + 2 dòng `hook_preview_content` + nút chữ "Đọc 20% mở đầu →" (mở reader).
- Chip active: chữ `--lt-ink-1` + gạch chân 1.5px `--lt-accent` (không tô nền). Chip thường: chữ `--lt-ink-2`, nền trong suốt, viền chỉ tóc.
- **Vật lý** (Apple §2–§9 + Emil):
  - Kéo được trên grabber và header ở mọi nấc; kéo trên vùng danh sách chỉ được khi đang ở `full` **và** `scrollTop === 0` **và** hướng kéo xuống (giao lại cho cuộn trong các trường hợp còn lại).
  - `pointerdown` → `setPointerCapture`, ghi nhớ độ lệch chỗ nắm; trước khi vượt `LT_DRAG_SLOP_PX` thì chưa khóa hướng; bỏ qua ngón tay thứ hai.
  - Khi đang kéo: ghi thẳng `el.style.transform = translate3d(0, y px, 0)`, **không `setState`, không biến CSS trên phần tử cha**. Vượt quá `full` hoặc thấp hơn `peek` → `rubberband(overshoot, H, LT_RUBBERBAND)`.
  - Vận tốc = trung bình 4 mẫu `pointermove` cuối (px/ms). Khi nhả: `projected = y + project(v·1000, LT_PROJECT_DECEL)` → nấc gần `projected` nhất; nếu `|v| ≥ LT_FLICK_MIN_PX_PER_MS` mà nấc chọn trùng nấc cũ thì sang 1 nấc theo hướng vuốt.
  - Hoạt ảnh tới nấc bằng `lt-spring.ts`: `LT_SPRING.flick` nếu `|v| ≥ 0.5 px/ms`, ngược lại `LT_SPRING.settle`; vận tốc ban đầu = vận tốc ngón tay (bàn giao liền mạch, không có đường nối). Bị chạm lại giữa chừng → đọc giá trị `transform` đang hiển thị rồi tiếp tục kéo từ đó (có thể ngắt bất cứ lúc nào).
  - A11y: grabber là `<button aria-label="Mở rộng danh sách truyện">` chuyển vòng peek → half → full → peek; `Esc` đưa về `peek`; sheet có `role="region"` + `aria-label`.
  - Reduced motion: tới nấc bằng tween `transform` 200ms `--lt-ease-out`, không lò xo.
- Reader mở → sheet `translateY(100%)` theo đường `--lt-ease-drawer` 280ms, trở lại đúng nấc cũ khi reader đóng.

### 4.7 Tab bar

`.lt-tabbar`: kính dày, cao 58 + home indicator 26, 5 nút chia đều, **không nút nổi**. Biểu tượng 22px nét 1.5px; nhãn `.lt-t-micro`. Thường: `--lt-ink-3`. Active: biểu tượng + nhãn `--lt-ink-1`, **chấm lửa** `.lt-tab__flame` 4px `--lt-accent-bright` + `box-shadow: 0 0 8px var(--lt-accent-glow)` nằm phía trên biểu tượng, **một phần tử duy nhất** trượt giữa các tab bằng `transform: translateX()` `--lt-d-tab` `--lt-ease-in-out` (không animate `left`). "Kể Chuyện": biểu tượng bút lông (thêm `BrushIcon` vào `DemoIcons.tsx`). Badge số bị bỏ → chấm son 6px ở góc trên phải biểu tượng khi có mục mới. Nhấn: `scale(0.96)` `--lt-d-press`.

### 4.8 Khung trưng bày desktop (`atmosphere-eng`, `StudioShowcaseFrame.tsx` + `lt-showcase.css`)

- **≥ 1100px:** lưới 2 cột. Trái (rộng 360px, căn giữa theo chiều dọc): wordmark "Nghe Kể" (Newsreader italic 40, `--lt-ink-1`) · tagline "Mỗi góc đất Việt giấu một câu chuyện chưa kể" (`.lt-t-body`, `--lt-ink-2`) · 3 dòng chỉ tóc: *Đọc thử 20%* · *Mở khóa 0đ khi đến tận nơi* · *34 tỉnh/thành cùng Quần đảo Hoàng Sa và Trường Sa* · điều khiển phân đoạn **iPhone 16 Pro | Toàn màn hình** · điều khiển **Đêm Sơn Mài | Giấy Dó Cổ** · liên kết "Về trang chủ". Phải: máy.
- **720–1099px:** máy ở giữa, hai điều khiển phân đoạn nằm dưới máy dạng chữ nhỏ.
- **< 720px (điện thoại thật):** luôn toàn màn hình, không có khung máy, không có cột chữ (bỏ qua giá trị `device`).
- **Máy luôn vừa khít chiều cao cửa sổ** (yêu cầu của coordinator, #5): `height: min(874px, calc(100dvh - 36px)); aspect-ratio: 402 / 874; max-width: 402px;`. Ở 1280×760 vẫn thấy trọn status bar lẫn tab bar, trang không bao giờ phải cuộn.
- **Bỏ preset Android** (`StudioDevicePreset = "iphone" | "fullscreen"`), giảm một nhánh giao diện không ai yêu cầu.
- Nền phòng: `--lt-bg` + `radial-gradient(ellipse 60% 50% at 62% 38%, rgba(201,155,86,0.07), transparent 70%)` + `.lt-grain`; bóng sàn dưới máy: elip `radial-gradient` đen 50% mờ 40px.
- Vỏ máy: titan tối `linear-gradient(160deg, #2A2621, #14110E)`, mép chỉ tóc đồng `rgba(201,155,86,0.22)`, không bóng nhựa; nút phần cứng giữ nguyên. Status bar giả (giờ, 5G, pin) và Dynamic Island tĩnh nằm trong frame; **bỏ EQ trên Island**.
- **Chuyển iPhone ↔ Toàn màn hình (FLIP):** đo rect màn hình trước/sau, đặt `transform` ngược rồi về `none` trong 420ms `--lt-ease-drawer`; vỏ máy mờ dần 160ms. Gọi `onLayoutSettled` khi kết thúc để map `resize()` (map đã có ResizeObserver; nếu còn giật thì gọi thêm sau `transitionend`). Reduced motion: crossfade 200ms.

---

## 5. Biên đạo chuyển động

Cổng quyết định (Emil): **tần suất** → **mục đích** → công cụ rẻ nhất → chỉ `transform` / `opacity` / `clip-path` (+ `filter: blur` < 12px, chỉ cho nghi thức mở khóa).

| Chuyển động | Tần suất | Mục đích | Công cụ |
| --- | --- | --- | --- |
| Intro tan sương | 1 lần / phiên | Delight + định hướng không gian ("bạn ở đây") | CSS + `easeTo` |
| Khí quyển | Nền liên tục, rất thưa | Không khí (u huyền) | Canvas 2D sprite |
| Sheet 3 nấc | Hàng chục lần / phiên | Thao tác trực tiếp | Pointer Events + `lt-spring` |
| Reader mở / đóng | Thỉnh thoảng | Tính nhất quán không gian | `lt-spring` (drawer) |
| Phá niêm phong | Hiếm, cảm xúc cao | Phản hồi + delight | CSS transition + WAAPI |
| Đổi tab | Hàng chục lần | Chỉ báo trạng thái | Chấm lửa trượt 220ms; nội dung **không trượt**, chỉ `opacity` 140ms |
| Stagger Dòng Chảy | Lần đầu mở tab trong phiên | Tránh "mọi thứ hiện cùng lúc" | CSS animation |
| Đóng triện Hộ Chiếu | Hiếm | Delight + phản hồi thành tích | CSS transition |
| Hover desktop | Thường xuyên | Phản hồi | `ease` 160ms, bọc trong `@media (hover: hover) and (pointer: fine)` |

### 5.1 Intro "Rẽ Sương" (non-blocking, tổng ≤ 800ms, mọi nút bấm được ngay từ khung đầu)

Trigger: map phát `onReady({ beaconPx })` sau sự kiện `load` → workspace đặt `introRun = true` nếu `sessionStorage[LT_INTRO.storageKey]` chưa có, rồi ghi cờ.

| t (ms) | Phần tử | Chuyển động |
| --- | --- | --- |
| 0 | `.lt-mist-veil` (lớp sương phủ, `pointer-events: none`) | `opacity 0.85 → 0`, `scale 1.03 → 1`, 680ms `--lt-ease-out` |
| 0 | `.lt-mist-hole`: phần tử 300% × 300% khung, tâm đặt tại `beaconPx`, nền `radial-gradient(circle, transparent 0 18%, var(--lt-map-sea) 42%)` | `transform: scale(0.35) → scale(3)` 760ms `--lt-ease-out`; lỗ sương mở rộng từ vị trí bạn ra ngoài, đèn hiện ra theo bán kính (thay cho stagger từng đèn, vốn không làm được trên WebGL mà không vẽ lại từng khung) |
| 0 | Camera | `easeTo({ zoom: đích, pitch: 20 })` từ `đích − 1`, `pitch 0`, 780ms `ltEaseOutQuart` |
| 80 | Beacon | `opacity 0→1`, `scale 0.92→1`, 320ms `--lt-ease-out` |
| 180 | Đèn WebGL | `circle-opacity` 0 → giá trị chuẩn qua `*-opacity-transition { duration: 420 }` (một lần `setPaintProperty`, không theo dữ liệu) |
| 220 | Dải tìm kiếm / Peek | `translateY(-8px → 0)` / `translateY(14px → 0)` + `opacity 0→1`, 380ms `--lt-ease-out`; **không** stagger các nút con |
| — | Tab bar, rail | Đứng yên từ khung đầu |

Reduced motion: `jumpTo` camera, sương `opacity → 0` 200ms, không có lỗ sương, không trượt. Lần thứ 2 trong phiên: không intro.

### 5.2 Khí quyển sống (`LieuTraiAtmosphere.tsx`, `atmosphere-eng`)

Cấu trúc DOM bên trong map pane, ngay trên `VietnamMapCanvas`:
```html
<div class="lt-atmos" aria-hidden="true">       <!-- z: --lt-z-atmos, pointer-events:none -->
  <canvas class="lt-atmos__canvas"></canvas>     <!-- tàn đèn dầu + đom đóm + làn sương -->
  <div class="lt-atmos__vignette"></div>         <!-- tĩnh -->
  <div class="lt-grain"></div>                   <!-- tĩnh -->
  <div class="lt-mist-veil"></div><div class="lt-mist-hole"></div>  <!-- chỉ mount khi introRun -->
</div>
```
- **Sprite vẽ trước 1 lần khi mount** (không gọi `createRadialGradient`/`shadowBlur` trong vòng lặp): tàn đèn 32px (`rgba(242,190,120,1)` → `rgba(201,155,86,0.35)` → trong suốt), đom đóm 24px (`#F3E3B5`, **không xanh lục**), làn sương 256px (`rgba(182,172,154,0.5)` → trong suốt).
- Số lượng: tàn đèn `clamp(round(w·h / 22000), 12, 20)`; đom đóm 3 (chỉ đêm); làn sương 3. Tàn đèn: bán kính vẽ 0.6–1.6px (sprite thu nhỏ), bay lên 5–13 px/s, lắc ngang hình sin biên độ 6–14px chu kỳ 6–11s, vòng đời 8–16s, độ mờ đi theo hình tam giác, tối đa 0.55. Đom đóm: bay lang thang 3–6 px/s, sáng 1.2s / tắt 3–6s. Sương: trôi ngang 3–6 px/s, phóng 3–5 lần, độ mờ 0.05–0.09 (đêm) / 0.03 (ngày). Mọi chuyển động tính theo `dt` (không theo số khung), bỏ khung có `dt > 100ms`.
- Giấy Dó (ngày): không đom đóm; tàn đèn → 8 "bụi giấy" màu `rgba(82,73,63,1)`, độ mờ tối đa 0.04.
- DPR kẹp `Math.min(devicePixelRatio, 1.5)`; `ResizeObserver` cho canvas.
- **Dừng `requestAnimationFrame`** khi: `document.hidden`, `paused === true` (reader mở hoặc tab khác bản đồ), reduced motion (vẽ đúng 1 khung tĩnh rồi dừng).
- Ngân sách: ≤ 2ms / khung trên CPU giảm tốc 4× (DevTools).
- Vignette: `radial-gradient(ellipse 120% 90% at 50% 45%, transparent 55%, rgba(7,10,14,0.55) 100%)` (đêm) / `rgba(120,96,60,0.18)` (ngày).

### 5.3 Nghi thức "Phá Niêm Phong" (`WaxSeal.tsx` + `StoryReaderDrawer.tsx`, `atmosphere-eng`)

**Bố cục phần khóa** (thay khối `nk-unlock-sheet-box` hai nút xanh / vàng):
1. Đoạn 20% (`preview.hook_preview`, Literata) mờ dần ở 5 dòng cuối bằng `mask-image: linear-gradient(to bottom, #000 55%, transparent)`. Bên dưới là 6 "dòng ma" (thanh skeleton cao 0.6em, `--lt-ink-3` 10%) nằm sau một lớp sương. **Toàn văn 80% không có trong DOM trước khi API mở khóa trả về** (AGENTS #2).
2. Ấn sáp `.lt-seal` 76px ở giữa: SVG mép gợn không đều, `radial-gradient(#C9452C → #7E2216)`, bóng đổ trong (`inset`), chữ "Kể" Newsreader 26 dập nổi (`text-shadow` hai lớp sáng/tối). Vòng nạp SVG 88px (`stroke: --lt-accent-bright`, 1.5px) bao quanh.
3. Dưới ấn, hai dòng chữ yên lặng (không phải nút khối):
   - `◎ Đến tận nơi · Mở miễn phí 0đ` (`--lt-signal-ink`); dòng phụ: "Mô phỏng bạn đang đứng gần địa điểm này" (giữ nguyên ngữ nghĩa bản demo hiện tại).
   - `✦ Mở từ xa · <UNLOCK_PRICE_DOM_LUA> Đốm Lửa` (`--lt-accent`); dòng phụ: số dư hiện có / "chưa đủ". Giá lấy từ `BUSINESS_RULES` như code hiện tại (`domLuaPrice`), **không viết số trực tiếp**.
   - Chọn một dòng → dòng đó thành "cách mở" được chọn (gạch chân), ấn sáp sẵn sàng. Mặc định chọn GPS.

**Thời gian biểu:**

| Pha | t | Chuyển động |
| --- | --- | --- |
| Nhấn | `pointerdown` | Ấn `scale(0.95)` 120ms `--lt-ease-out` (phản hồi ngay khi chạm) |
| Giữ | 0 → 900ms | Vòng nạp `stroke-dashoffset` 100% → 0, `linear` (CSS transition trên class `.is-holding`). Gợi ý chữ: "Giữ để phá niêm phong" |
| Nhả sớm | — | Vòng thu về trong 200ms `--lt-ease-out`; ấn về `scale(1)` |
| Đủ 900ms | — | Gọi `onUnlockGps` / `onUnlockRemote` (logic hiện có, không đổi). `navigator.vibrate?.(12)` |
| Chờ API | — | Ấn thở `opacity 0.85 ↔ 1` (1.6s); vòng nạp đứng ở 100% |
| API lỗi | — | Ấn rung ngang `translateX ±3px` 3 lần trong 240ms, rồi hiện `unlockFeedback` như hiện tại |
| API xong (`fullStory` có dữ liệu) | 0 | **Vỡ ấn:** SVG chia sẵn 4 mảnh, mỗi mảnh `translate(10–18px hướng ra ngoài) rotate(±12°)` + `opacity → 0`, 420ms `--lt-ease-out` (WAAPI). Đồng thời 2 vòng chỉ tóc đồng `scale 0.92 → 2.15`, `opacity 0.7 → 0`, 520ms `--lt-ease-out`. `vibrate?.(18)` |
| | 120 → 820 | **Sương mực rẽ ra:** khối toàn văn `.lt-unveil` từ `clip-path: inset(0 0 100% 0); filter: blur(6px); opacity: 0.2` → `inset(0 0 0 0); blur(0); opacity: 1`, 700ms `--lt-ease-in-out`. Lớp sương (gradient + `mist-veil.png`) chạy theo mép dưới của vùng clip rồi mờ đi. Vị trí cuộn được neo ở cuối đoạn 20% để mắt đọc tiếp liền mạch, không nhảy |
| Reduced motion | — | Không vỡ mảnh, không vòng, không blur: ấn mờ 150ms, chữ `opacity 0→1` 220ms |

- **Bàn phím / trình đọc màn hình:** ấn sáp là `<button>`; `Enter`/`Space` xác nhận ngay (giữ không phù hợp với bàn phím); `aria-label="Phá niêm phong — <cách mở đang chọn>"`; `aria-live="polite"` báo "Đã mở trọn vẹn câu chuyện".
- Đã mở bằng GPS: giữ con dấu thực địa hiện có, đổi sang Chàm Sương (thay xanh lá).
- Giữ nguyên bộ chọn 3 nền đọc (Đêm / Giấy Dó / Sáng) và bộ đổi cỡ chữ; drop-cap đoạn đầu: Newsreader 3 dòng, `--lt-seal-ink`.
- `StoryRadioPlayerCard` trong reader: không render khi `LT_AUDIO_ENABLED === false`.
- Reader mở: drawer từ dưới lên bằng `LT_SPRING.drawer`; bản đồ phía sau bị phủ `--lt-scrim` (opacity) và `scale(0.97)` (chỉ transform, không `filter` trên canvas WebGL). Đóng: 280ms `--lt-ease-drawer`, có kéo xuống để đóng (vận tốc ≥ 0.5 px/ms hoặc kéo quá 30% chiều cao).

### 5.4 Dòng Chảy, Túi Ký Ức, Hộ Chiếu (`interaction-eng`, `MobileTabScreens.tsx`)

- **Dòng Chảy:** bố cục tạp chí một cột; mỗi mục: nhãn tỉnh `.lt-t-micro` VIẾT HOA `--lt-accent` · tiêu đề Newsreader 22/1.18 · 3 dòng `hook_preview_content` Literata 15/1.6 `--lt-ink-2` · meta. Phân cách bằng đường chỉ tóc, không thẻ, không viền. **Stagger chỉ 4 mục đầu** và chỉ ở lần đầu mở tab trong phiên: trễ `0 / 45 / 80 / 105ms`, `opacity 0→1` + `translateY(8px→0)` 280ms `--lt-ease-out`; từ mục thứ 5 hiện ngay; không chặn cuộn.
- **Hộ Chiếu 34 tỉnh:** lưới 5 cột triện vuông bo `--lt-r-xs`. Đã có: nền `--lt-seal` 92%, chữ tên tỉnh rút gọn Newsreader 600 màu `#F3E3D3`, nghiêng `rotate(-3deg)` lệch ngẫu nhiên ±2° theo mã tỉnh (cố định, không ngẫu nhiên mỗi lần render). Chưa có: viền đứt chỉ tóc, chữ `--lt-ink-3`. Tiêu đề: `12 / 34 tỉnh, thành` (`.lt-tabular`). **Đóng triện mới** (so sánh với passport trước đó trong phiên): `scale(1.18) rotate(-6deg) opacity 0` → `scale(1) rotate(-3deg) opacity 1`, 220ms `--lt-ease-out`, không nảy; quầng mực `::after` (son, `opacity 0 → 0.35 → 0.15`, 400ms); `vibrate?.(10)`.
- **Hồ Sơ:** thêm điều khiển phân đoạn "Đêm Sơn Mài | Giấy Dó Cổ" (đổi theme ở mobile thật); số dư Đốm Lửa hiển thị ở đây (Newsreader 28 + `.lt-tabular`). Không có Xu Vàng / VIP / Ngọc Kể (AGENTS #6).
- **Toast:** trên cùng, dưới status bar, kính mỏng, vào từ `translateY(-100%)` + `opacity`, `--lt-d-toast` `ease` (transition, không keyframe), ra theo cùng đường.

---

## 6. Hợp đồng kỹ thuật & phân chia file

### 6.1 Quyết định phụ thuộc

**0 gói npm mới.** Không cài `motion`. Lý do: gesture `drag` của Motion cần `domMax` (~26–30 KB gzip); một hàm lò xo + Pointer Events tự viết (~80 dòng) đủ cho sheet, reader và có toàn quyền xử lý xung đột vuốt giữa MapLibre và vùng cuộn. Không chạm `package.json` / `pnpm-lock.yaml` nên 3 nhánh không xung đột lockfile. `next/font/google` có sẵn trong Next.

### 6.2 Bảng chủ sở hữu file (không ai sửa file của người khác)

| Kỹ sư | Tạo mới | Sửa |
| --- | --- | --- |
| **`atmosphere-eng`** | `app/demo/fonts.ts`, `app/demo/lt-tokens.css`, `app/demo/lt-showcase.css`, `app/demo/lt-atmosphere.css`, `app/demo/lt-reader.css`, `components/demo/motion/lt-motion.ts`, `components/demo/LieuTraiAtmosphere.tsx`, `components/demo/StudioShowcaseFrame.tsx`, `components/demo/WaxSeal.tsx` | `app/demo/page.tsx`, `app/demo/demo.css` (**chỉ** xóa dòng `@import`), `components/demo/StoryReaderDrawer.tsx` |
| **`map-eng`** | `app/demo/lt-map.css`, `components/demo/map/camera.ts` (+ `camera.test.ts`), `components/demo/map/lantern-source.ts` (+ `lantern-source.test.ts`) | `components/demo/VietnamMapCanvas.tsx`, `components/demo/demo-data.ts` (**chỉ** màu trong `CATEGORY_META`) |
| **`interaction-eng`** | `app/demo/lt-shell.css`, `app/demo/lt-tabs.css`, `components/demo/LieuTraiSheet.tsx`, `components/demo/motion/lt-spring.ts` (+ `lt-spring.test.ts`, `sheet-detents.test.ts`) | `components/demo/NgheKeDemoWorkspace.tsx`, `components/demo/MobileTabScreens.tsx`, `components/demo/DemoIcons.tsx` |

(Đường dẫn tương đối từ `apps/web/src/`.) `demo.css` và `mobile-studio.css` **đóng băng** trong lúc thi công, trừ ngoại lệ ghi ở trên.

`CATEGORY_META` mới (`map-eng`): `LEGEND_MYSTERY { nightColor: "#D46A58", dayColor: "#9A2D22" }`, `CULTURE_HISTORY { nightColor: "#DFBA7B", dayColor: "#8F5D1E" }`, `STREET_LIFE { nightColor: "#E9DFCB", dayColor: "#52493F" }`; trường `color` = `nightColor`.

### 6.3 Bước 0 (`atmosphere-eng`, làm đầu tiên, ~10 phút, rồi đăng `[stubs ready]`)

1. Tạo `lt-motion.ts` đúng nguyên văn §3 và `lt-tokens.css` đúng nguyên văn §2.
2. Tạo các file CSS rỗng (chỉ một dòng chú thích chủ sở hữu): `lt-showcase.css`, `lt-atmosphere.css`, `lt-map.css`, `lt-shell.css`, `lt-reader.css`, `lt-tabs.css`.
3. `page.tsx` import theo đúng thứ tự: `demo.css`, `mobile-studio.css`, `lt-tokens.css`, `lt-showcase.css`, `lt-atmosphere.css`, `lt-map.css`, `lt-shell.css`, `lt-reader.css`, `lt-tabs.css`; thêm wrapper font (§2.6).
4. `map-eng` và `interaction-eng` có thể bắt đầu code ngay song song, nhưng chỉ commit những gì import `lt-motion.ts` sau khi thấy `[stubs ready]`.

### 6.4 Hợp đồng props

```ts
// ===== LieuTraiAtmosphere.tsx (atmosphere-eng) =====
export interface LieuTraiAtmosphereProps {
  theme: DemoTheme;                    // "night" | "day"
  paused: boolean;                     // workspace: readerOpen || activeTab !== "map"
  introRun: boolean;                   // false → true đúng 1 lần
  introOrigin: { x: number; y: number } | null;  // beaconPx từ map.onReady, tọa độ px trong map pane
  onIntroDone?: () => void;            // sau LT_INTRO.holeMs; workspace unmount lớp sương
}

// ===== StudioShowcaseFrame.tsx (atmosphere-eng) =====
export type StudioDevicePreset = "iphone" | "fullscreen";
export interface StudioShowcaseFrameProps {
  device: StudioDevicePreset;
  onDeviceChange: (d: StudioDevicePreset) => void;
  theme: DemoTheme;
  onThemeChange: (t: DemoTheme) => void;
  onLayoutSettled?: () => void;        // sau FLIP, để map resize
  children: React.ReactNode;           // nội dung bên trong màn hình (viewport các tab)
}
// Frame tự render: nền phòng, cột chữ, vỏ máy, status bar giả, Dynamic Island tĩnh, home indicator.

// ===== VietnamMapCanvas.tsx (map-eng) — props mới / thay đổi; props cũ giữ nguyên tên =====
export interface MapFocus {
  source: "gps" | "preset" | "fallback";
  label: string;                        // "Hồ Gươm, Hà Nội"
  notice?: string;                      // "Chưa lấy được vị trí · …"
  lat: number; lng: number;             // vị trí của CHÍNH người dùng / preset, chỉ trong bộ nhớ
}
interface VietnamMapCanvasPropsAdded {
  introRun: boolean;
  onReady: (info: { beaconPx: { x: number; y: number } }) => void;
  sheetDetent: SheetDetent;             // ẩn rail khi ≠ "peek"; KHÔNG truyền vị trí từng khung
  locationPickerOpen: boolean;
  onLocationPickerOpenChange: (open: boolean) => void;
  onFocusChange: (focus: MapFocus) => void;
  onVisibleStoriesChange: (storyIds: readonly string[]) => void;  // phát khi moveend
}
// Bỏ hiệu lực: drawerOpen (thay bằng scrim của workspace). Giữ: flyTarget, scan*, onSelect*, onResetOverview.
// Map tự sở hữu rail (◎ / Toàn cảnh / +− desktop), popover chọn vị trí, beacon, đèn chọn, nhãn chủ quyền.

// ===== LieuTraiSheet.tsx (interaction-eng) =====
export type SheetDetent = "peek" | "half" | "full";
export interface LieuTraiSheetProps {
  detent: SheetDetent;
  onDetentChange: (d: SheetDetent) => void;
  hidden: boolean;                      // true khi reader mở
  header: React.ReactNode;              // nội dung hàng Peek
  children: React.ReactNode;            // chip rail + danh sách
  ariaLabel: string;                    // "Câu chuyện quanh bạn"
}
// SheetDetent export từ đây; map-eng import type (chỉ type, không phụ thuộc runtime).

// ===== lt-spring.ts (interaction-eng) — hàm thuần, có test =====
export function projectVelocity(vPxPerSec: number, decel?: number): number;   // Apple project()
export function rubberband(overshoot: number, dimension: number, c?: number): number;
export function pickDetent(currentY: number, vPxPerMs: number, detentsY: readonly number[], fromIndex: number): number;
export function animateSpring(opts: {
  from: number; to: number; velocityPxPerMs: number;
  response: number; dampingRatio: number;
  onUpdate: (y: number) => void; onComplete?: () => void;
}): { stop: () => number };            // stop() trả về giá trị hiện tại để nối cử chỉ mới

// ===== WaxSeal.tsx (atmosphere-eng) =====
export interface WaxSealProps {
  method: "gps" | "remote";
  onMethodChange: (m: "gps" | "remote") => void;
  busy: boolean;                        // unlockBusy !== null
  disabled: boolean;                    // !isAuthenticated || (method === "remote" && !canAffordDomLua)
  fractured: boolean;                   // true khi fullStory đã về → chạy vỡ ấn
  priceDomLua: number;                  // domLuaPrice (từ BUSINESS_RULES)
  balanceDomLua: number | null;
  onConfirm: () => void;                // giữ đủ LT_SEAL.holdMs hoặc Enter/Space
}
// StoryReaderDrawerProps: giữ nguyên interface hiện có (workspace không phải đổi gì).
```

**Workspace (`interaction-eng`) điều phối:** `introRun`, `introOrigin`, `sheetDetent`, `locationPickerOpen`, `mapFocus`, `visibleStoryIds`; bọc toàn bộ bằng `<StudioShowcaseFrame>`; gốc có `className="nk-demo-root lt-root"` + `data-theme`; mount `<LieuTraiAtmosphere>` trong map pane ngay sau `<VietnamMapCanvas>`; không render Radio host khi `LT_AUDIO_ENABLED === false` (giữ import để code không chết, hoặc dùng lazy import, tùy kỹ sư, miễn là typecheck sạch).

### 6.5 Tiêu chí xong (mỗi kỹ sư) & dọn dẹp cuối

Chung cho cả ba:
- `pnpm --filter @nghe-ke/web typecheck` và `pnpm --filter @nghe-ke/web test` xanh; test hiện có về mở khóa / cắt 20% / quyền đọc không bị sửa.
- Kiểm tra trên trình duyệt ở 402×874 (iPhone) và 1440×900 (desktop), cả hai theme, cả chế độ giả lập `prefers-reduced-motion`.
- Không có `transition: all`, `scale(0)`, `ease-in`, `#000`/`#fff` thuần, màu xanh lá, hay hex viết trực tiếp ngoài `lt-tokens.css` và `CATEGORY_META` (ngoại lệ: các điểm dừng gradient của sprite canvas / ấn sáp được ghi trong blueprint này).
- Không đọc/hiển thị `story_locations_private` hay `story_bodies` ngoài luồng hiện có; không lưu vị trí người dùng.

Riêng từng người:
- **`map-eng`:** vào trang là thấy vị trí (GPS hoặc Hà Nội) ở z 10.2–11.8, không có số nào trên bản đồ, không có ảnh nhòe ở z ≥ 9.5; nút Toàn cảnh hiện đủ 34 tỉnh + 2 nhãn quần đảo không bị đè; test `computeFocusZoom` (kẹp min/max, mật độ thấp/cao) và `buildLanternGeoJson` (chỉ dùng lat/lng công khai, thuộc tính đúng).
- **`interaction-eng`:** sheet kéo theo ngón tay 1:1, vuốt nhanh sang nấc, kéo vượt biên có ma sát, chạm lại giữa chừng thì bắt được; test `projectVelocity`, `rubberband`, `pickDetent` (vuốt nhanh nhảy 1 nấc, vuốt chậm về nấc gần nhất), `animateSpring` hội tụ, không vượt đích khi `dampingRatio = 1`. Tab bar không còn badge số và không còn nút nổi.
- **`atmosphere-eng`:** font tự host (không còn request `fonts.googleapis.com`), canvas ≤ 2ms/khung và dừng khi tab ẩn; nghi thức phá niêm phong chạy đủ các pha và có nhánh reduced-motion; không có Radio trong reader.

**Dọn dẹp cuối** (`interaction-eng`, sau khi cả 3 nhánh đã gộp): xóa khỏi `demo.css` / `mobile-studio.css` mọi selector `nk-*` không còn được JSX tham chiếu (tìm bằng grep tên class trong `components/demo`), kiểm lại bằng ảnh chụp trước/sau. Đây là lượt sửa duy nhất trên 2 file cũ.

### 6.6 Thứ tự gộp

`atmosphere-eng` bước 0 → (song song) `map-eng` · `interaction-eng` · `atmosphere-eng` phần còn lại → gộp `map-eng` → gộp `atmosphere-eng` → gộp `interaction-eng` (người nối dây cuối cùng trong workspace) → dọn dẹp CSS → review chéo (`write: false`) theo AGENTS.md.

---

## 7. Tài liệu phải sửa trước khi code (AGENTS quy tắc 1) — cần `@coordinator` quyết

1. **`docs/07` §1.1 (bảng màu):** "Màu nhấn phụ (Thực địa)" đổi từ `#166534` / `#22C55E` (xanh lá) sang **Chàm Cổ `#2A5C55` (ngày) / Chàm Sương `#588A82` (đêm)**; "Nền chính đêm" `#121417` → `#0E0C0A` (trang) / bản đồ `#070A0E`; "Màu nhấn chính đêm" `#F59E0B` → `#C99B56`; "Cảnh báo / Bí ẩn đêm" `#EF4444` → `#D46A58`. Ngữ nghĩa giữ nguyên (thực địa vẫn có màu riêng); chỉ đổi sắc.
2. **`docs/07` §1.2 (font):** "Lora hoặc Literata" → **Literata** (đọc) + **Newsreader** (tiêu đề) + **Be Vietnam Pro** (UI).
3. **Radio Đêm Khuya / 5 giọng kể:** ghi chú trong `docs/07` rằng bản `/demo` tạm ẩn âm thanh theo yêu cầu Founder (code giữ nguyên, bật lại bằng `LT_AUDIO_ENABLED`).
4. Không có thay đổi nào chạm `docs/04` hay `docs/06` (không thêm endpoint, không đổi hằng số nghiệp vụ).

---

## 8. Rủi ro đã biết

| Rủi ro | Xử lý |
| --- | --- |
| Ở z 11 bản đồ chỉ còn đất sơn mài + biên tỉnh + 11 con sông + nhãn đô thị (không có đường phố vì không có vector tile) | Chủ đích thẩm mỹ: "đêm không thấy phố, chỉ thấy đèn". Khi tích hợp vector tile nhà cung cấp Việt Nam (`docs/10a`), thêm lớp đường phố dạng nét mực `opacity ≤ 0.12` |
| Build không tải được Google Fonts | `next/font/local` với WOFF2 tự host (§2.6) |
| `backdrop-filter` nặng trên máy yếu | Chỉ 4 bề mặt kính cùng lúc (dải tìm kiếm, rail, sheet, tab bar); `prefers-reduced-transparency` → nền đặc |
| Trình duyệt hỏi quyền vị trí ngay khi vào | Chấp nhận theo yêu cầu Founder; camera không chờ quyền (preset dưới sương), Peek ghi rõ "Vị trí chỉ dùng trên máy bạn, không lưu" ở lần đầu |
| `circle-opacity-transition` không áp dụng | Dự phòng: đèn hiện ngay ở t = 180ms; lỗ sương vẫn tạo hiệu ứng thắp theo bán kính |
