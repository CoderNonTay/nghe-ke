# Nghe Kể — Bộ Trình Diễn Cho Judge (`TD-68`)

> **Nhánh Git:** `origin/kiem-duyet/v2` · **Commit code:** `8621990`
> **Nguồn chân lý thiết kế:** [`docs/DESIGN_RULES.md`](../../DESIGN_RULES.md)
> **Tải trọn bộ (`.zip`):** [nghe-ke-judge-pack.zip](nghe-ke-judge-pack.zip) (2 video `.mp4` + 23 ảnh `.png` + `README.md`)
> **Kiểm thử tự động:** `pnpm lint` (Biome 0 lỗi, 7/7 typecheck, `check:restricted` 389 tệp, `check:deps`) · `pnpm test` (**726/726 test thực thi xanh**, 73/74 tệp, 1 tệp `wallet-concurrency.pg.test.ts` cần Docker bỏ qua) · `bundle:check` xanh · `next build` 46/46 trang · **0 console errors** trong phiên quay & chụp.

---

## 1. Video Walkthrough (`.mp4`, H.264, 30 fps)

| Nền tảng | Độ phân giải | Thời lượng | Dung lượng | Tệp |
| :--- | :--- | :--- | :--- | :--- |
| **Mobile** (`/demo`) | `504×692` (390×844 viewport) | `85,2s` (1.124 frame gốc) | `4,99 MB` | [videos/nghe-ke-mobile-walkthrough.mp4](videos/nghe-ke-mobile-walkthrough.mp4) |
| **Desktop** (`/demo` → `/`) | `1440×900` | `26,8s` (311 frame gốc) | `3,59 MB` | [videos/nghe-ke-desktop-walkthrough.mp4](videos/nghe-ke-desktop-walkthrough.mp4) |

*(Video quay từ ứng dụng Web `/demo` ở chế độ trình diễn độc lập không bật API cổng `4000`, chưa kèm track âm thanh.)*

---

## 2. Toàn Bộ 18 Màn Hình Mobile (`390×844`, DPR 2x)

### Bản đồ, Tìm kiếm & Khay khám phá
![01 Mobile Map Giấy Dó](screens/01-mobile-map-giay-do.png)
![02 Mobile Map Đêm Phố Cổ](screens/02-mobile-map-dem-pho-co.png)
![03 Mobile Layers & Settings](screens/03-mobile-map-layers-settings.png)
![04 Mobile Search Modal](screens/04-mobile-map-search.png)
![05 Mobile Map Sheet Expanded](screens/05-mobile-map-sheet-expanded.png)

### Trình đọc & Đài Nghe Kể
![06 Mobile Reader Unlocked Giấy Dó](screens/06-mobile-reader-unlocked-giay-do.png)
![07 Mobile Reader Locked 20%](screens/07-mobile-reader-locked-20pct.png)
![08 Mobile Reader Voice Popover](screens/08-mobile-reader-voice-popover.png)
![09 Mobile Night Radio](screens/09-mobile-night-radio.png)

### Bảng Tin, Kể Chuyện, Túi Ký Ức, Hộ Chiếu 34, Hiện Vật 3D & Hồ Sơ
![10 Mobile Feed](screens/10-mobile-feed.png)
![11 Mobile Compose](screens/11-mobile-compose.png)
![12 Mobile Passport 34](screens/12-mobile-pocket-passport-34.png)
![13 Mobile Pocket Saved](screens/13-mobile-pocket-saved.png)
![14 Mobile Artifacts 3D](screens/14-mobile-pocket-artifacts-3d.png)
![15 Mobile Quests](screens/15-mobile-pocket-quests.png)
![16 Mobile Profile](screens/16-mobile-profile.png)

### Dư Địa Chí tỉnh & Quẻ Đêm
![17 Mobile Gazetteer Province](screens/17-mobile-gazetteer-province.png)
![18 Mobile Night Oracle](screens/18-mobile-night-oracle.png)

---

## 3. Toàn Bộ 5 Màn Hình Desktop (`1440×900`)

![19 Desktop Map Giấy Dó](screens/19-desktop-map-giay-do.png)
![20 Desktop Map Đêm Phố Cổ](screens/20-desktop-map-dem-pho-co.png)
![21 Desktop Reader Giấy Dó](screens/21-desktop-reader-giay-do.png)
![22 Desktop Passport 34](screens/22-desktop-passport-34.png)
![23 Desktop Landing](screens/23-desktop-landing.png)

---

## 4. Ghi chú trung thực cho Judge (các điểm nhỏ ngoài phạm vi cốt lõi)
- **Landing `/` (`23-desktop-landing.png`):** vẫn dùng giao diện tối kiểu cũ (ngoài phạm vi `TD-68` chỉ tái thiết kế `apps/mobile` + Web `/demo` Chronicle); có thể đồng bộ sang Giấy Dó ở task riêng nếu cần.
- **Một vài chi tiết bố cục nhỏ trên Mobile `390×844` ở các modal phụ:**
  - `03-mobile-map-layers-settings.png`: cạnh dưới popover chạm nhẹ lên trên thanh MiniDock.
  - `15-mobile-pocket-quests.png`: cụm `180/300 Đốm Lửa` ngắt 3 dòng do chia 3 cột trên chiều rộng `390px`.
  - `17-mobile-gazetteer-province.png`: hàng chip chọn tỉnh (`01 · Hà Nội`, `04 · Cao Bằng`…) bị cắt chiều cao trên `390px`.
  - `18-mobile-night-oracle.png`: thẻ quẻ tre sơn mài giữ nền đen truyền thống bên trong modal Giấy Dó sáng (không phải trình phát audio).
- **Trạng thái ngoại tuyến:** Do không bật API cổng `4000`, màn Trình Đọc (`06` / `21`) hiển thị đoạn mở đầu mẫu công khai từ fixture; khi nối API thật toàn văn 80% hiển thị đầy đủ trong cùng cột đọc sạch này. Chưa có ảnh/video chụp từ máy thật Android/iOS Expo.
