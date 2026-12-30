# DESIGN_RULES.md — Luật Thiết Kế Duy Nhất Cho Nghe Kể (Mobile & Web)

> **Nguồn chân lý duy nhất** áp dụng bắt buộc cho toàn bộ giao diện `apps/mobile` và `apps/web` (`/demo` Chronicle).
> Ban hành: **2026-12-30** (`TD-68`).
> Toàn bộ skill UI/UX cũ, rule thiết kế mặc định trước đây và quy tắc animation học từ `suite.vita.day` đã được **gỡ bỏ / vô hiệu hóa**.
>
> **Tinh thần:** *Một cuốn Dư Địa Chí di sản & bản đồ kể chuyện thanh lịch — người dùng mới hiểu ngay trong 10 giây đầu.*
> **Nguyên tắc quyết định:** **XÓA BỚT ĐỂ RÕ RÀNG, KHÔNG CỘNG DỒN.** Dừng thêm tính năng mới và dừng nhồi hiệu ứng animation.

---

## A. Bảng màu & Chế độ mặc định

### 1. Giấy Dó (Sáng) — **Chế độ mặc định khi mở app lần đầu**
| Vai trò | Mã màu | Ghi chú |
| :--- | :--- | :--- |
| Nền chính (`background`) | `#F6F1E7` | Giấy Dó ấm dịu, không trắng chói |
| Bề mặt nâng (`surface`) | `#FDFBF7` | Phân lớp bằng độ sáng nhẹ, không viền đậm |
| Bề mặt phụ (`surfaceSubtle`) | `#EFE8DA` | Dải audio, chip nhẹ, ô trạng thái |
| Chữ chính — Mực nho (`textPrimary`) | `#1E1915` | Không dùng `#000000` thuần |
| Chữ phụ (`textMuted`) | `#6B6056` | Metadata, phụ đề, dòng hướng dẫn |
| Màu nhấn duy nhất — Son ta / Đất nung (`primaryAccent` / `primaryAccessible`) | `#9E3B28` | Tương phản `6,00:1` trên `#F6F1E7` |
| Tín hiệu thực địa GPS (`secondaryField`) | `#2A5C55` | Chàm Cổ — chỉ dùng cho GPS/thực địa |
| Đường kẻ ngăn cách mảnh (`border`) | `rgba(30, 25, 21, 0.08)` | Kẻ ngang 1px kiểu sách/tạp chí |

### 2. Đêm Phố Cổ (Tối) — **Tông nâu mực / gỗ mun ấm**
| Vai trò | Mã màu | Ghi chú |
| :--- | :--- | :--- |
| Nền chính (`background`) | `#14110F` | Nâu mực ấm |
| Bề mặt nâng (`surface`) | `#1D1815` | Gỗ mun ấm |
| Bề mặt phụ (`surfaceSubtle`) | `#26201C` | Phân lớp nhẹ, không viền sáng |
| Chữ chính (`textPrimary`) | `#EFE7DA` | Giấy ngà ấm |
| Chữ phụ (`textMuted`) | `#A39688` | Tương phản `6,10:1` trên `#1D1815` |
| Màu nhấn — Vàng đồng ấm (`primaryAccent` / `primaryAccessible`) | `#C98A3A` | Đèn lồng trầm, tương phản `6,02:1` trên `#1D1815` |
| Tín hiệu thực địa GPS (`secondaryField`) | `#8CBAB2` | Chàm Sương Sáng |
| Nhấn bí ẩn / cảnh báo (`alertMystery`) | `#E07A68` | Đất nung sáng ấm |
| Đường kẻ ngăn cách mảnh (`border`) | `rgba(239, 231, 218, 0.09)` | Mảnh, không chói |

### 3. Màu sắc BỊ CẤM tuyệt đối
- **TUYỆT ĐỐI CẤM** nền xanh-xám slate/navy: `#0F141B`, `#111827`, `#121417`, `#0A0D12`, `#161A22`, `#1C2026`.
- **TUYỆT ĐỐI CẤM** vàng cam neon: `#F59E0B`, `#FBBF24`.
- **CẤM** nhúng khối tối (dark card) vào giữa trang Giấy Dó sáng — đặc biệt là thanh Audio Player trong Trình Đọc. Mọi component phải đồng bộ 100% theo theme hiện tại.

---

## B. Luật Cấm Tuyệt Đối (Anti-AI Slop)

1. **CẤM thẻ lồng thẻ (No Nested Cards):** Không đặt hộp có viền bo góc bên trong một hộp bo góc khác. Tối đa 1 lớp bề mặt nổi.
2. **Xóa 80% viền 1px sáng màu:** Phân tách khối bằng khoảng trắng (`16–24px`), phân cấp cỡ chữ, hoặc đường kẻ ngang mảnh `1px` kiểu sách/tạp chí.
3. **Giới hạn Pill/Badge:** Tối đa **2 pill/tag** trên mỗi thẻ hoặc đầu màn hình đọc. Metadata phụ (thời gian đọc, phường, khoảng cách) viết thành 1 dòng chữ thường nối bằng dấu `·`, không đóng khung pill.
4. **CẤM cắt cụt chữ (`...`) trên nút bấm và tiêu đề chính:** Nếu nhãn bị cắt kiểu `Quanh bạn · 4 câu ...`, `Đang ...`, `Khám`, phải rút gọn câu chữ hoặc sửa bố cục, không che bằng dấu `...`.
5. **CẤM trùng lặp Audio Player:** Mỗi màn hình chỉ có **ĐÚNG 1** điểm điều khiển âm thanh. Khi MiniDock đang hiện ở đáy, ẩn banner audio ở đầu trang và nút `"Đang phát"` trên bản đồ. Mọi danh sách cuộn phải có `paddingBottom` đủ lớn để MiniDock không bao giờ đè lên nội dung cuối.
6. **CẤM lộ thuật ngữ dev/kỹ thuật ra UI người dùng:**
   - Gỡ bỏ `Máy chủ sẵn sàng`, `Thử lại`, `Đổi IP`, `phát luồng từ máy chủ` khỏi màn Đài Nghe Kể (nếu cần debug IP, giấu vào màn Hồ Sơ → chạm 5 lần số phiên bản).
   - Gỡ bỏ `34 đơn vị hành chính`, `BIÊN TẬP THỰC ĐỊA`, `Tự động lưu nháp mỗi 5 giây trên thiết bị của bạn`, `TÌM FULL ĐỊA DANH`.
   - Đổi toàn bộ `20đ Đốm Lửa` → `20 Đốm Lửa` (không dùng `đ` gây hiểu nhầm tiền thật ở Phase 1A).
   - Rút gọn câu lặp nghĩa `Đủ điều kiện mở miễn phí · Mở miễn phí 0đ` → `Bạn đang ở ngay đây · Mở miễn phí`.

---

## C. Luật Sản Phẩm Bất Biến (KHÔNG ĐƯỢC PHÁ)

- Bảo toàn 100% bản đồ 2D cổ, 3 chất liệu bản đồ (**Khắc Gỗ Cổ**, **Thủy Mặc**, **Bích Họa**) và hệ tiểu họa địa danh vẽ tay.
- Đủ **34 tỉnh/thành** Việt Nam (luôn có **Quần đảo Hoàng Sa** và **Quần đảo Trường Sa**), không dùng `"63 tỉnh"` hay `"quận/huyện"`.
- Giữ nguyên cơ chế đọc thử **20%**, mở khóa miễn phí qua GPS thực địa hoặc **20 Đốm Lửa** từ xa (Phase 1A hoàn toàn miễn phí, không tiền thật).
- Hợp nhất **1 nguồn dữ liệu duy nhất** cho Hộ Chiếu 34 tỉnh (`computeCanonicalPassportSummary` trong `@nghe-ke/shared`) để Túi Ký Ức, Hộ Chiếu và Hồ Sơ luôn hiển thị cùng một con số `X/34`.

---

## D. Quy Chuẩn Từng Màn Hình

### 1. Bản Đồ (chiếm >= 75% diện tích hiển thị)
- **Xóa Tour hướng dẫn 11 bước (`WelcomeGuideModal`):** Thay bằng 1 dòng gợi ý mảnh duy nhất cho người dùng mới (`"Chạm vào một địa danh bất kỳ để đọc thử"`), nền đồng bộ theme, tự ẩn ngay khi chạm bản đồ.
- **Phía trên:** 1 thanh tìm kiếm gọn + hàng 4 chip lọc (`Tất cả`, `Văn hóa`, `Phố phường`, `Bí ẩn`) không cắt chữ. Xóa nút `?` góc phải trên.
- **Cạnh phải bản đồ:** Xóa `+`, `−`, `VN`, `Đang...`, `Khám`. Chỉ giữ tối đa **2 nút tròn gọn**:
  1. Định vị của tôi / Toàn cảnh VN.
  2. Lớp bản đồ & Cài đặt.
- **Xóa hộp thông báo màu đen nổi ở giữa bản đồ.**
- **Khay kéo đáy (Bottom Sheet)** khi thu gọn chỉ cao 1 hàng gọn (`"X câu chuyện quanh đây"` + nút mở rộng), không đặt nút `"Đang phát"` cạnh tiêu đề, không cắt chữ `...`.

### 2. Màn Xem Trước (`PreviewSheet`)
Gọn còn **4 khối thẳng hàng** (không thẻ lồng thẻ):
1. Địa điểm & thể loại.
2. Tiêu đề + tác giả.
3. 3–4 dòng đọc thử 20%.
4. Thanh hành động đáy (`Đọc tiếp` / `Mở miễn phí tại đây` / `Mở bằng 20 Đốm Lửa` + nút phụ `Nghe thử`).

### 3. Trình Đọc (`Reader` — cả bản khóa 20% và đã mở)
- **Thanh trên cùng:** `←` bên trái, tên địa danh ngắn ở giữa (`Ô Quan Chưởng · Hà Nội`), nút `Aa` bên phải.
- **Header đầu bài:** KHÔNG đóng khung thẻ, KHÔNG dùng 6 pill. Chỉ gồm: 1 dòng phân loại nhỏ (`Văn hóa – Lịch sử · Tư liệu · 3 phút đọc`) → Tiêu đề truyện font Serif lớn → 1 dòng tác giả & khoảng cách.
- **Audio Bar tối giản đúng 1 hàng ngang**, đồng bộ theo theme Giấy Dó / Sáng / Đêm Phố Cổ: nút Play tròn nhỏ + thanh tiến trình mảnh + thời lượng + 1 nút chọn giọng (`Giọng Bắc ▾`) mở popover 5 giọng khi chạm. KHÔNG bày sẵn 5 nút pill chiếm màn hình.
- **Nội dung truyện xuất hiện ngay ở nửa trên màn hình** (ít nhất 8–10 dòng chữ ngay khi mở mà chưa cần cuộn), lề ngang `20–24px`, line-height `1.65–1.75`.
- Metadata phụ (`Lề sách Dư Địa Chí`, `Cung Đường Đèn Lồng`, `Dư Địa Chí tỉnh`, `Chia sẻ bưu thiếp`) đẩy xuống cuối bài đọc, dạng danh sách sạch không lồng thẻ.

### 4. Đài Nghe Kể
- Không hiện `Máy chủ sẵn sàng`, `Thử lại`, `Đổi IP`, `phát luồng từ máy chủ`.
- Danh sách tập dạng hàng phẳng ngăn cách đường kẻ mảnh, đồng bộ theme.

### 5. Dòng Chảy / Bảng Tin (`Feed`)
- Xóa banner `Dấu Đêm Hôm Nay / Quẻ Đêm 3D` và xóa banner audio lặp ở đầu trang.
- Trình bày kiểu tạp chí (ngăn cách bằng đường kẻ mảnh, bỏ khung viền sáng và vạch màu dọc).
- Các nút cảm xúc (`Cuốn hút`, `Hoài niệm`, `Nổi da gà`) nằm gọn trên **1 hàng ngang duy nhất**.

### 6. Túi Ký Ức, Tủ Hiện Vật 3D, Hộ Chiếu 34 & Hồ Sơ
- **Tủ Hiện Vật 3D:** Bỏ thẻ lồng hộp rỗng + progress bar + pill rối mắt. Lưới **2 cột tối giản**: hình hiện vật lớn ở trên + tên hiện vật + 1 dòng điều kiện ngắn ở dưới.
- **Hộ Chiếu 34 & Hồ Sơ:** Rút gọn đoạn giải thích lặp lại thành tối đa 1 dòng ngắn; đổi hết `20đ Đốm Lửa` → `20 Đốm Lửa`; không còn thẻ lồng thẻ; debug IP ẩn sau **chạm 5 lần số phiên bản** trong Hồ Sơ.
- Số `X/34` đồng nhất tuyệt đối giữa Túi Ký Ức, Hộ Chiếu và Hồ Sơ.

---

## E. Hệ thống Chiều sâu & Xúc giác (TD-69)

> Áp dụng đồng bộ cho `apps/mobile`, `apps/web` (`/demo`), và trang Landing `/`. Mọi chuyển động bắt buộc tôn trọng `prefers-reduced-motion`.

### 1. Bóng đổ 3 tầng ấm (Layered Warm Elevation)
Dùng sắc nâu mực ấm `rgba(30, 25, 21, α)` ở chế độ Giấy Dó (không dùng bóng đen lạnh hay xám slate):
- **Thấp (`--shadow-low` / `--chr-shadow-low`)**: `0 1px 2px rgba(30, 25, 21, 0.05), 0 4px 12px -4px rgba(30, 25, 21, 0.08)` (Đêm Phố Cổ: `0 1px 2px rgba(0, 0, 0, 0.35), 0 4px 12px -4px rgba(0, 0, 0, 0.28)`). Dùng cho chip nổi, pill, card thường.
- **Trung (`--shadow-med` / `--chr-shadow-med`)**: `0 2px 4px rgba(30, 25, 21, 0.05), 0 12px 28px -8px rgba(30, 25, 21, 0.12)` (Đêm Phố Cổ: `0 2px 6px rgba(0, 0, 0, 0.44), 0 12px 28px -8px rgba(0, 0, 0, 0.40)`). Dùng cho Header nổi, Bento card, Editorial Cover Card, MiniDock.
- **Cao (`--shadow-high` / `--chr-shadow-high`)**: `0 4px 8px rgba(30, 25, 21, 0.06), 0 20px 44px -12px rgba(30, 25, 21, 0.18)` (Đêm Phố Cổ: `0 6px 12px rgba(0, 0, 0, 0.52), 0 20px 44px -12px rgba(0, 0, 0, 0.56)`). Dùng cho Drawer/Modal, Sheet, Popover chọn giọng.

### 2. Bề mặt Giấy Bồi Kính Mờ & Specular Top Highlight
Các bề mặt nổi trên Bản Đồ (thanh tìm kiếm, khay đáy, MiniDock, popover chọn giọng) và Header nổi dùng nền bán trong suốt kết hợp làm mờ nền và viền sáng mép trên:
- **Giấy Dó (`day`)**: `rgba(253, 251, 247, 0.84)` + `backdrop-filter: blur(20px)` + viền sáng mép trên `inset 0 1px 0 rgba(255, 255, 255, 0.75)`.
- **Đêm Phố Cổ (`night`)**: `rgba(29, 24, 21, 0.84)` + `backdrop-filter: blur(20px)` + viền sáng mép trên `inset 0 1px 0 rgba(255, 240, 220, 0.08)`.

### 3. Bán kính Bo Góc Đồng Tâm (`Concentric Radii`)
Giữ tỉ lệ `R_inner ≈ R_outer - padding` xuyên suốt các lớp vỏ:
`28px` (khung/page/sheet ngoài) > `20px` (card/container) > `14px` (element bên trong) > `10px` (badge/tag/nút nhỏ).

### 4. Biểu tượng biến hình 2 lớp (`MorphIcon`) & Mờ mép cuộn ngang (`Edge Fade`)
- **`MorphIcon` (`Regular ↔ Solid`)**: Chứa 2 lớp SVG chồng nhau (`regular` nét mảnh và `solid` tô đặc). Khi chuyển trạng thái, lớp cũ thu nhỏ + mờ (`scale(0.35) blur(2px) opacity(0)`) và lớp mới bung ra theo đường cong lò xo `260ms cubic-bezier(0.34, 1.56, 0.64, 1)`, tự tắt sang chuyển tức thì khi `prefers-reduced-motion: reduce`. Áp dụng bắt buộc cho 5 icon điều hướng đáy, nút Play/Pause và 3 nút cảm xúc (`Cuốn hút`, `Hoài niệm`, `Rợn gáy`).
- **Mờ mép cuộn ngang (`20px`)**: Áp dụng `mask-image: linear-gradient(to right, transparent, #000 20px, #000 calc(100% - 20px), transparent)` cho mọi hàng chip và danh sách trượt ngang; tự tắt fade ở mép đã cuộn chạm kịch (`atStart` / `atEnd`).

### 5. Bento Chất liệu Di sản, Hộ Chiếu Fan-Out & Editorial Cover Card
- **Tủ Hiện Vật 3D**: Lưới Bento bất đối xứng ánh xạ 4 sắc thái chất liệu di sản Việt siêu nhẹ (*Sơn Mài son trầm*, *Đồng Hun ánh đồng ấm*, *Gốm Men Ngọc nhạt*, *Giấy Dó ngà*); hiện vật đã mở có nghiêng 3D nhẹ (`±5deg`) và vệt sáng lướt khi hover/chạm (tắt khi `prefers-reduced-motion`).
- **Hộ Chiếu 34 Tỉnh**: Phần đầu tổng quan có cụm 3 Ấn Triện xòe quạt (`fan-out`) với độ sâu bóng đổ.
- **Bảng Tin (`Feed`)**: Bài tiêu điểm đầu tiên hiển thị dạng Editorial Cover Card với tiêu đề Serif lớn (`26–30px` Desktop / `22–26px` Mobile), trích dẫn mở đầu thoáng, kèm tiểu họa địa danh/hoa văn mộc bản SVG mờ `opacity: 0.08` ở góc phải (0 thẻ `<img>` / `.webp`), tách biệt với các bài tiếp theo bằng đường kẻ mảnh `1px`.

### 6. Vân Giấy Dó, Ánh Đèn Lồng & Bất Biến Tĩnh Lặng Khi Đọc
- **Vân Giấy Dó & Khóa 20%**: Phủ lớp vân giấy tĩnh siêu mịn (`opacity: 0.03`) trên nền Giấy Dó và quầng sáng đèn lồng cực mờ phía sau con dấu sáp đỏ `NGHE KỂ` ở màn khóa 20%.
- **Reader Calm Invariant**: Trình Đọc (`Reader`) giữ nguyên sự tĩnh lặng và thanh lịch như TD-68 — không thêm hiệu ứng nghiêng, rung lắc hay chuyển động gây mỏi mắt lên vùng chữ đang đọc.
