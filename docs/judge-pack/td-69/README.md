# Nghe Kể — Bộ Trình Diễn Cho Judge (`TD-69`)

> **Nhánh Git:** `kiem-duyet/v2` · **Nguồn chân lý thiết kế:** [`docs/DESIGN_RULES.md`](../../DESIGN_RULES.md) (đã bổ sung **Mục E: Hệ thống Chiều sâu & Xúc giác TD-69**)
> **Tải trọn bộ (`.zip`):** [`nghe-ke-judge-pack-td69.zip`](../nghe-ke-judge-pack-td69.zip) (2 video `.mp4` + 32 ảnh `.png` + `README.md`)
> **Kiểm chứng trình duyệt trực tiếp (Chromium SwiftShader):** `0` console errors · `0` page exceptions · `0` tràn ngang (`overflowX: false`) · `0` cắt cụt nút (`...`) · HTTP `206` audio thật trên cả `/` và `/demo`.

---

## 1. Bảng Đối Chiếu Trước / Sau (`TD-68` → `TD-69`)

| Hạng mục | Thực trạng `TD-68` | Kết quả `TD-69` (Đã kiểm chứng) |
| :--- | :--- | :--- |
| **MiniDock & đệm đáy (`R2.1`)** | Luôn hiện sẵn khi chưa bấm phát; danh sách cuộn dùng padding tĩnh. | Mặc định **ẩn** lúc mới vào (`data-mini-dock="false"`). Chỉ trượt lên khi kích hoạt phát âm thanh (`data-mini-dock="true"`), đồng thời cộng động `--chr-dock-pad: 88px` (Web) / `MINI_DOCK_CLEARANCE_PX = 88` (Mobile) cho mọi danh sách cuộn; tiêu đề dài tự mờ mép phải bằng `mask-image`, không đè sóng âm/`5 giọng`. |
| **Phần trên Bản đồ Mobile (`R2.2`)** | Hộp trắng 2 dòng lớn ở trên đè lên Hà Nội; hint hiện lại khi remount. | Loại bỏ hộp trắng ở trên; thay bằng thủy ấn mảnh 1 dòng ở mép dưới (`bottom` + `background: transparent`) + 2 nhãn Biển Đông; phần trên chỉ còn thanh tìm kiếm + 1 hàng chip lọc; gợi ý chạm tắt sau lần chạm đầu tiên và giữ nguyên cả phiên. |
| **Chữ nền bản đồ dưới tiểu họa 2D (`R2.3`)** | `syncViewportVignettes` chạy sau vòng va chạm; nhãn nền đường/công viên giữ opacity cao. | `syncViewportVignettes` chạy **trước** vòng va chạm; `buildAntiqueOpenMapTilesLayers({ dimBaseLabels: true })` & `setPaintProperty` hạ `text-opacity <= 0.22` dưới tiểu họa 2D (`Cầu Long Biên`, `Khuê Văn Các`, `Tháp Rùa`, `Chùa Trấn Quốc`…). |
| **Dải chip tỉnh Dư Địa Chí (`R2.4`)** | Bị xén nửa dưới trên màn hình `390px`. | `.chr-gazetteer__province-strip` đặt `flex-shrink: 0; flex-wrap: nowrap; min-height: 44px;`, chip `32px` hiển thị trọn vẹn chiều cao kèm mờ mép cuộn ngang (`linear-gradient` `20px`); `ProvinceGazetteerSheet` trên Mobile đã đồng bộ dải chip 34 tỉnh. |
| **Ví Đốm Lửa Trạm Đốm Lửa (`R2.5`)** | 3 cột chật khiến `180 / 300 Đốm Lửa` vỡ 3 dòng trên `390px`. | Tái cấu trúc **2 tầng thoáng**: tầng trên icon ngọn lửa + `180 / 300 Đốm Lửa` nằm gọn **1 dòng duy nhất** (`height <= 40px`); tầng dưới thanh tiến trình + 1 câu mô tả ngắn. |
| **Đồng bộ `apps/mobile` (`R2.6`)** | Thiếu token chiều sâu 3 tầng, `MorphIcon`, `EdgeFadeScrollView`, Bento 4 chất liệu, 3 ấn xòe quạt, Editorial Cover Card. | Đồng bộ 100% `ELEVATION.low/med/high`, `RADII.outer/card/inner/badge` (`28 > 20 > 14 > 10`), `MorphIcon` (`260ms` spring + `useReducedMotion`), `EdgeFadeScrollView`, `ArtifactCabinetView` 4 chất liệu di sản Việt, `PassportGrid` 3 ấn xòe quạt, `StoryFeedCard` Editorial Cover Card, `DoPaperGrainOverlay` (`0.03`). |
| **Chiều sâu & Xúc giác (`R3.1–R3.5`)** | Thiếu tầng bóng ấm, kính mờ specular, icon biến hình, edge fade và chất liệu Bento. | Bổ sung **Mục E** vào `docs/DESIGN_RULES.md`: bóng 3 tầng nâu mực ấm, bề mặt kính mờ + specular top highlight, `MorphIcon` 2 lớp SVG, `useEdgeFadeScroll` (`CallbackRef + MutationObserver + ResizeObserver`), Tủ Hiện Vật Bento 4 chất liệu di sản Việt (*Sơn mài son trầm*, *Đồng hun*, *Gốm men ngọc*, *Giấy Dó ngà*) + nghiêng 3D, Hộ Chiếu 3 ấn xòe quạt, Bảng Tin Editorial Cover Card (`0.08` SVG motif), vân Giấy Dó `0.03` + quầng sáng đèn lồng quanh sáp `NGHE KỂ`, giữ nguyên `Reader` tĩnh lặng. |
| **Trang Landing `/` (`R4.1–R4.4`)** | Giao diện đen "Quỷ Thoại" cũ lệch bản sắc Giấy Dó. | Lột xác toàn bộ sang **Nghe Kể** mặc định **Giấy Dó (`#F6F1E7`)** + nút đổi **Đêm Phố Cổ (`#14110F`)**, truyền tải đủ 3 mảng *Văn hóa – Lịch sử · Chuyện phố phường · Truyền thuyết – Bí ẩn*, Floating Glass Header chuyển pill khi cuộn, Hero 2 cột (`perspective: 1600px`) + audio thật `/api/demo-audio/v6-s01-bac-nam`, **3 Thẻ Sticky Stacking** (`overflow-x: clip`, Thẻ 1 bản đồ tương tác + Thẻ 2 Sơn Mài 5 giọng 3 miền phát audio thật + Thẻ 3 Men Tràm ấn triện 3D xoay), Bento Quyền riêng tư `7:5` & `5:7`, và CTA cuối trang + đầy đủ liên kết pháp lý. |

---

## 2. Video Walkthrough (`.mp4`, H.264, 30 fps)

| Nền tảng | Độ phân giải | Thời lượng | Dung lượng | Tệp |
| :--- | :--- | :--- | :--- | :--- |
| **Mobile** (`/` + `/demo`) | `390×844` (DPR 2x) | `107,7s` (`1.611` frame gốc) | `5,86 MB` | [videos/walkthrough-mobile-td69.mp4](videos/walkthrough-mobile-td69.mp4) |
| **Desktop** (`/demo` + `/` Sticky Stacking) | `1440×900` | `41,7s` (`446` frame gốc) | `6,45 MB` | [videos/walkthrough-desktop-td69.mp4](videos/walkthrough-desktop-td69.mp4) |

---

## 3. Toàn Bộ 20 Màn Hình Mobile (`390×844`, DPR 2x)

### Landing `/` mới (Giấy Dó mặc định & Đêm Phố Cổ)
![00a Mobile Landing Giấy Dó](screens/00a-mobile-landing-giay-do.png)
![00b Mobile Landing Đêm Phố Cổ](screens/00b-mobile-landing-dem-pho-co.png)

### Bản đồ, Tìm kiếm & Khay khám phá (`/demo`)
![01 Mobile Map Giấy Dó](screens/01-mobile-map-giay-do.png)
![02 Mobile Map Đêm Phố Cổ](screens/02-mobile-map-dem-pho-co.png)
![03 Mobile Layers & Settings](screens/03-mobile-map-layers-settings.png)
![04 Mobile Search Modal](screens/04-mobile-map-search.png)
![05 Mobile Map Sheet Expanded](screens/05-mobile-map-sheet-expanded.png)

### Trình đọc, MiniDock động & Đài Nghe Kể
![06 Mobile Reader Unlocked Giấy Dó](screens/06-mobile-reader-unlocked-giay-do.png)
![07 Mobile Reader Locked 20%](screens/07-mobile-reader-locked-20pct.png)
![08 Mobile Reader Voice Popover](screens/08-mobile-reader-voice-popover.png)
![09 Mobile Night Radio](screens/09-mobile-night-radio.png)

### Bảng Tin, Kể Chuyện, Hộ Chiếu 34, Túi Ký Ức, Tủ Hiện Vật Bento, Trạm Đốm Lửa & Hồ Sơ
![10 Mobile Feed](screens/10-mobile-feed.png)
![11 Mobile Compose](screens/11-mobile-compose.png)
![12 Mobile Passport 34](screens/12-mobile-pocket-passport-34.png)
![13 Mobile Pocket Saved](screens/13-mobile-pocket-saved.png)
![14 Mobile Artifacts 3D Bento](screens/14-mobile-pocket-artifacts-3d.png)
![15 Mobile Quests](screens/15-mobile-pocket-quests.png)
![16 Mobile Profile](screens/16-mobile-profile.png)

### Dư Địa Chí 34 tỉnh & Quẻ Đêm
![17 Mobile Gazetteer Province](screens/17-mobile-gazetteer-province.png)
![18 Mobile Night Oracle](screens/18-mobile-night-oracle.png)

---

## 4. Toàn Bộ 12 Màn Hình Desktop (`1440×900`)

### Ứng dụng Web `/demo`
![19 Desktop Map Giấy Dó](screens/19-desktop-map-giay-do.png)
![20 Desktop Map Đêm Phố Cổ](screens/20-desktop-map-dem-pho-co.png)
![21 Desktop Reader Giấy Dó](screens/21-desktop-reader-giay-do.png)
![22 Desktop Passport 34](screens/22-desktop-passport-34.png)
![22b Desktop Artifacts Bento](screens/22b-desktop-artifacts-bento.png)
![22c Desktop Feed Editorial](screens/22c-desktop-feed-editorial.png)

### Trang Landing `/` mới (Hero 3D · 3 Thẻ Sticky Stacking · Bento Quyền riêng tư & CTA)
![23 Desktop Landing Giấy Dó](screens/23-desktop-landing-giay-do.png)
![24 Desktop Landing Đêm Phố Cổ](screens/24-desktop-landing-dem-pho-co.png)
![25 Desktop Landing Sticky Card 1 Map](screens/25-desktop-landing-sticky-card1-map.png)
![26 Desktop Landing Sticky Card 2 Voice](screens/26-desktop-landing-sticky-card2-voice.png)
![27 Desktop Landing Sticky Card 3 Seal](screens/27-desktop-landing-sticky-card3-seal.png)
![28 Desktop Landing Bento & CTA](screens/28-desktop-landing-bento-cta.png)
