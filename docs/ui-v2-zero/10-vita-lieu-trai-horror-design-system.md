> [!WARNING]
> **ĐÃ VÔ HIỆU HÓA (2026-12-30)** — Thay thế hoàn toàn bởi [`docs/DESIGN_RULES.md`](../DESIGN_RULES.md). Toàn bộ quy tắc học animation/token từ `suite.vita.day` không còn được áp dụng cho Nghe Kể.

# HỆ THỐNG THIẾT KẾ "LIÊU TRAI · KINH DỊ DÂN GIAN" (CHUYỂN THỂ KỸ NGHỆ `suite.vita.day`)

- **Ngày ban hành:** 2026-12-29 (`TD-66`)
- **Nguồn đối chứng trực tiếp:** Chụp 9 khung hình thực tế (`1440×900` + `390×844`) & trích xuất 1.497 dòng computed CSS token từ `https://suite.vita.day/`.
- **Mục tiêu:** Chuyển hóa toàn bộ kỷ luật kỹ nghệ của `suite.vita.day` (thanh kính lỏng `56px`, thang bo góc đồng tâm `8/12/16/20/32/9999px`, 4 đường cong vật lý CSS `linear()` 32 điểm, lưới chấm nền `24px`, Bento bất đối xứng có vi-tương tác, 4 chương sticky-stacking phân thế giới màu, poster kính sọc khúc xạ ánh sáng và chân trang bo `32px`) sang mỹ học **Liêu Trai · Kinh Dị Dân Gian Việt Nam** (*Đêm Sơn Mài · Huyết Chu Sa · Lục Ma Trơi · Giấy Bùa Cũ*), không máu me rẻ tiền và không dấu vết AI slop.

---

## 1. Bảng Màu & Vật Liệu (Đã Kiểm Định Tương Phản WCAG AA ≥ 4,5:1)

### 1.1. Bề mặt tối chủ đạo (*Đêm Sơn Mài & Sương Ma Trơi*)
| Token | Giá trị | Vai trò | Tương phản |
| :--- | :--- | :--- | :--- |
| `--lt-bg-void` | `#07080B` | Hắc Mực Đêm Khuya (Khung rạp khởi đêm) | Base |
| `--lt-bg-canvas` | `#0B0D12` | Sơn Mài Khuya (Nền trang chủ đạo) | Base |
| `--lt-surface-1` | `#12151C` | Bản Khắc Sơn Mài (Thẻ, Accordion, Footer) | Elevated +1 |
| `--lt-surface-2` | `#191D26` | Mặt Tráp Gỗ Mun (Widget nổi, hộp thoại) | Elevated +2 |
| `--lt-surface-3` | `#222733` | Bệ Đá Mờ Sương (Chip đang chọn, hover) | Elevated +3 |
| `--lt-ink-bone` | `#EFE8DA` | Giấy Xương Ngà (Tiêu đề & chữ chính) | `15,7:1` trên `#0B0D12` |
| `--lt-ink-ash` | `#C4BCB0` | Tro Hương Cổ (Đoạn dẫn & mô tả) | `10,2:1` trên `#0B0D12` |
| `--lt-ink-mist` | `#949AA6` | Sương Chiều Tàn (Tọa độ, canh giờ, metadata) | `6,8:1` trên `#0B0D12` |
| `--lt-cinnabar-fill` | `#B0252A` | Huyết Chu Sa (CTA chính, ấn sáp phá niêm phong) | `#FFFBF5` trên `#B0252A` = `6,45:1` |
| `--lt-cinnabar-text` | `#F07C7E` | Hồng Chu Sa Sáng (Chữ nhấn trên nền tối) | `7,2:1` trên `#0B0D12` |
| `--lt-wisp-core` | `#2E8B82` | Ngọc Ma Trơi (Sóng âm, radar — cấm `#22c55e`/`#166534`) | Icon / viền |
| `--lt-wisp-text` | `#7CD4C8` | Lân Tinh Bích (Chữ audio & tín hiệu GPS 0đ) | `11,1:1` trên `#0B0D12` |
| `--lt-amber-flame` | `#D98A2B` | Ngọn Đèn Dầu (Hào quang & icon Đốm Lửa) | Icon / glow |
| `--lt-amber-text` | `#F0B85A` | Ánh Bấc Hổ Phách (Chỉ số Đốm Lửa & Canh Giờ) | `10,7:1` trên `#0B0D12` |

### 1.2. Bề mặt tương phản sáng chiến lược (*Giấy Bùa Cũ*)
| Token | Giá trị | Vai trò | Tương phản |
| :--- | :--- | :--- | :--- |
| `--lt-paper-bg` | `#ECE4D3` | Giấy Bùa Cũ (Thẻ trích đoạn 20%, Bento nguồn truyện, Thẻ Hỏi Ông Bà) | Base |
| `--lt-paper-elevated` | `#F5EFE2` | Giấy Dó Mộc (Nút CTA sáng trên banner đỏ son) | Base |
| `--lt-paper-ink` | `#181614` | Mực Tàu Đen | `14,3:1` trên `#ECE4D3` |
| `--lt-paper-muted` | `#4E4841` | Mực Phai | `7,1:1` trên `#ECE4D3` |
| `--lt-paper-cinnabar` | `#941E22` | Triện Son Cổ | `6,7:1` trên `#ECE4D3` |
| `--lt-paper-jade` | `#1E5953` | Chàm Dư Địa | `6,4:1` trên `#ECE4D3` |

### 1.3. Bốn Thế Giới Màu Cho 4 Chương Xếp Chồng (`#tu-chuong`)
1. **Chương I — Bản Đồ Âm Dương (Huyết Chu Sa):** `#4B1016 → #7C1821 → #340B10`
2. **Chương II — Đài Quỷ Thoại · 5 Giọng Đêm Khuya (Lục Ma Trơi):** `#092629 → #103F42 → #071B1E`
3. **Chương III — Nghi Lễ Phá Ấn 20% → 80% (Đèn Dầu Hổ Phách & Sáp Đỏ + Giấy Bùa Cũ):** `#1E150D → #332111 → #150F0A`
4. **Chương IV — Hộ Chiếu 34 Tỉnh & Dị Vật 3D (Lam Canh Ba):** `#0D1629 → #162647 → #09101E`

---

## 2. Chữ Viết, Bo Góc Đồng Tâm & Vật Lý Lò Xo (`linear()`)

- **Phông chữ tự host 100% (`next/font/google`, 0 `@import` ngoài):** `Newsreader` (Display serif, optical sizing, italic), `Literata` (văn xuôi kể chuyện), `Be Vietnam Pro` (UI, nút, bảng biểu `tabular-nums`), kết hợp `ui-monospace` cho tọa độ vùng mờ và mốc canh giờ.
- **Thang bo góc đồng tâm (`R_inner = max(8px, R_outer - padding)`):** `8px · 12px · 16px · 20px · 32px · 9999px`.
- **4 đường cong lò xo CSS `linear()` 32 điểm (chuyển thể trực tiếp từ `suite.vita.day`):**
  - `--lt-ease-standard: cubic-bezier(0.24, 1, 0.4, 1)`
  - `--lt-ease-spring-snappy` (`0.464s`) · `--lt-ease-spring-bouncy` (`0.544s`) · `--lt-ease-spring-smooth` (`0.624s`) · `--lt-ease-spring-gentle` (`0.916s`)
- **Giảm chuyển động (`prefers-reduced-motion: reduce`):** Tắt toàn bộ vòng trượt marquee, lơ lửng, chập chờn đèn dầu, con trỏ `why-press`; nút giữ phá ấn 950ms mở ngay bằng 1 chạm/Enter.

---

## 3. Kiến Trúc 8 Phân Đoạn Trang Chủ `/` (`apps/web`)

1. **Thanh Điều Hướng Kính Lỏng Nổi (`56px`, `9999px`, `blur(18px)`):** Trong suốt ở đỉnh trang, biến thành viên nang kính tối viền ánh đèn dầu khi cuộn.
2. **Hero Động + Bệ 4 Widget Nổi (`#top`):** Câu hỏi luân phiên 5 viên nang ma mị (*Nghe Quỷ Thoại · Dò Phố Cổ · Phá Niêm Phong · Mở Hộ Chiếu · Kể Chuyện Ma*) đồng bộ sáng với 4 thẻ mini-UI nổi quanh khối cột đá Huyết Chu Sa trên lưới chấm sương `24px`.
3. **Khung Rạp Khởi Đêm (`#khoi-dem`, `32px`):** Sân khấu *"300 Kim Mã · 02:17 Canh Ba"* tự gõ trích đoạn 20%, màn sương mờ che 80%, nút tương tác **Giữ Phá Ấn (950ms / 1 chạm)** & công tắc **Sóng Âm 5 Giọng**.
4. **Bento Bất Đối Xứng 5 Ô (`#vi-sao`):** 1 ô cao có minh họa vector SVG *Cổng Cây Đa & Đèn Lồng Giấy Đỏ* kèm 6 chip địa danh tương tác (gồm *Hải Đăng Trường Sa*) + 4 ô vi-tương tác bên phải (Radar vùng mờ `300m`, Giấy Bùa Cũ duyệt 3 tầng, Con trỏ `why-press` bấm Ấn Sáp 0đ, 3 Triện Mộc Bản xòe quạt `why-fan`).
5. **Tứ Chương Xếp Chồng (`#tu-chuong`, `position: sticky`):** 4 khối `32px` toàn chiều ngang với 4 sân khấu mini-app tương tác thật (Radar 34 tỉnh + Hoàng Sa & Trường Sa, Bàn đổi 5 giọng kể thật từ `STORY_NARRATOR_VOICES`, Tờ Giấy Bùa Cũ phá ấn sáp 20%→80%, Lưới Hộ Chiếu 34 tỉnh + 12 hiện vật 3D).
6. **Dải Lời Thì Thầm Vô Tận (`#thi-tham`):** 6 trích dẫn độc giả Bắc–Trung–Nam trượt mượt vô tận có mask mờ hai biên và tự dừng khi di chuột.
7. **Giải Nghi Chia Đôi + Poster Kính Sọc Trăng Huyết (`#giai-nghi`):** Cột trái là poster đêm `#090C12` có quả cầu **Trăng Huyết & Đèn Dầu** khúc xạ qua **10 thanh kính sọc dọc (`backdrop-filter: blur(8px)`)** + thẻ liên hệ Giấy Bùa Cũ; cột phải là 7 câu hỏi Accordion mượt.
8. **Song Thẻ Hồ Sơ Đồng Hành (`readPublicForms`) + Banner 4 Ấn Triện Nổi + Chân Trang Bo `32px`:** Bảo toàn 100% liên kết đăng ký chờ ra mắt, chiến dịch *"Hỏi ông bà một chuyện"*, ghi chú xóa dữ liệu và đủ 6 đường dẫn pháp lý.

---

## 4. Lộ Trình Mở Rộng Sang `/demo` & `apps/mobile` (Pha 2 Sau Khi Duyệt `/`)

- **Web `/demo` (`chronicle-tokens.css`):** Đồng bộ canvas `#0B0D12`, surface `#12151C / #191D26`, kính lỏng `.lt-liquid-glass`, điểm nhấn Huyết Chu Sa `#B0252A` / Lục Ma Trơi `#7CD4C8`, 4 spring `linear()` và hiệu ứng kính sọc cho modal Quẻ Đêm & Cổng 20%.
- **Mobile (`apps/mobile/src/theme/{tokens,design-system,motion}.ts`):** Nâng `THEME_TOKENS.night` sang `#0B0D12 / #12151C / #EFE8DA / #F0B85A / #7CD4C8 / #F07C7E` (qua 100% `tokens.test.ts`), bổ sung `RADII.shell/page`, 4 `SPRING_CONFIGS` (`snappy/bouncy/smooth/gentle`) và `CARTOGRAPHY_PALETTE.night` đồng nhất với bản đồ Radar ở trang chủ.
