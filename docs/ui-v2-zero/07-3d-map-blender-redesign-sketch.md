# Nghe Kể — Phác Thảo Kiến Trúc Bản Đồ 3D Thực Thụ & Bộ Model Blender (v2.0 — Dự Thảo Chờ Duyệt)

- **Ngày lập**: 2026-12-26
- **Trạng thái**: Dự thảo trình Founder duyệt **trước khi dựng model Blender & sửa code** (`AGENTS.md` Quy tắc #1)
- **Thay đổi định hướng đã chốt với Founder**:
  1. **Tạm bỏ hoàn toàn AR** (`ArExplorerModal`, nút AR, luồng camera AR) để dồn 100% nguồn lực làm **Bản đồ 3D có chiều sâu + Bộ Model 3D kiến trúc tinh xảo**.
  2. **Giữ nguyên bảng màu đã được duyệt**: *Đêm Sơn Mài* (`#121417` / `#161A22`) · *Giấy Dó* (`#F7F3E8` / `#FFFDF9`) · *Chàm* (`#2A5C55` / `#4B7F78` / `#8CBAB2`) · *Đèn Dầu Hổ Phách* (`#F59E0B` / `#C86D1F`) · *Son Đỏ* (`#A83429`).
  3. **Dựng Model 3D bằng Blender (Hướng 1 — miễn phí 100%)**, xuất `.glb` nén Draco (`150–380 KB/model`), tuyệt đối không ghép 3 khối hình trụ/nón sơ cấp bằng code nữa.
  4. **Giữ trọn 12 quy tắc bắt buộc**: Phase 1A 0 tiền thật (không Xu Vàng / VIP / Ngọc Kể / quảng cáo), 34 tỉnh/thành không cấp huyện, luôn hiển thị **Quần đảo Hoàng Sa (Việt Nam)** & **Quần đảo Trường Sa (Việt Nam)**, 0 sticker ảnh AI dán lên thẻ truyện, `LT_AUDIO_ENABLED = false`.

---

## 1. Kiến Trúc 4 Lớp Bản Đồ 3D (Dùng Chung Mobile WebView + Web `/demo`)

Thay vì 2 bản đồ tách rời (Mobile chạy tấm lưới DEM `80×108` trống trơn còn Web chạy MapLibre), cả Mobile và Web sẽ dùng **1 lõi render 3D thống nhất**: **MapLibre GL + Three.js `CustomLayerInterface` (`GLTFLoader` + `DRACOLoader`)** (đã sửa triệt để lỗi regex `"offline-three"` phá hỏng `document.createElementNS` ở `tools/build-mobile-3d-bundle.mjs`).

| Lớp | Tên lớp | Zoom áp dụng | Nội dung & Hiệu ứng trực quan |
| :---: | :--- | :---: | :--- |
| **L1** | **Bầu trời, Sương đêm & Lớp Chủ Quyền Cứng** | `4 – 18` | Đường chân trời sương mờ đổi theo canh giờ Việt Nam (*Đêm Sơn Mài* / *Giấy Dó*); 2 nhãn chủ quyền `Quần đảo Hoàng Sa (Việt Nam)` và `Quần đảo Trường Sa (Việt Nam)` + hải đăng 3D luôn nổi trên cùng. |
| **L2** | **Sa Bàn Địa Hình 3D Toàn Quốc & Sương Mù Dư Địa Chí** | `4.6 – 9.5` | Khối lục địa hình chữ S nổi độ cao dãy Hoàng Liên Sơn / Trường Sơn; 34 tỉnh/thành sáng ấm dần theo vùng đã mở khóa (*Fog-of-War*); cung đường đèn lồng 3D uốn cong nối các điểm di sản. |
| **L3** | **Đô Thị 3D OSM (`fill-extrusion`) & Mặt Nước Phản Chiếu** | `10.5 – 17.5` | Khối nhà 3D thật từ dữ liệu OSM building footprints (`Phố Cổ Hà Nội`, `Kinh Thành Huế`, `Phố Cổ Hội An`, `Đà Nẵng`, `Đà Lạt`, `Quận 1 TP.HCM`, `Bến Ninh Kiều`) tô màu sơn mài trầm/giấy dó, đường phố sắc nét, mặt hồ & sông ánh Chàm có gợn sóng phản chiếu. *(Minh bạch hiệu năng: nhà phố xung quanh dùng khối extruded tối ưu 60 FPS; công trình di sản dùng model `.glb` điêu khắc chi tiết.)* |
| **L4** | **Hero 3D Landmarks (`.glb` Blender) & Đèn Lồng Truyện** | `10 – 18` | Các mô hình `.glb` kiến trúc Việt Nam dựng bằng Blender đứng đúng tọa độ địa lý thật, hắt ánh sáng ấm xuống mặt hồ/mặt phố; các Đèn Lồng Kể Chuyện 3D bay nhẹ + hạt đốm lửa quanh vị trí câu chuyện. |

---

## 2. Danh Mục 8 Model 3D Dựng Trong Blender (`.glb` + Draco)

Ngôn ngữ tạo hình thống nhất: **Sa bàn thủ công Sơn Mài — Đá Rêu — Đồng Cổ — Ánh Đèn Dầu** (tỷ lệ chuẩn nhìn đẹp ở góc camera bản đồ `55°–60°` lẫn khi xoay gần `360°`).

| STT | Model `.glb` | Địa điểm / Vai trò | Chi tiết tạo hình Blender | Ngân sách lưới | Mục tiêu dung lượng | Đợt dựng |
| :-: | :--- | :--- | :--- | :---: | :---: | :---: |
| 1 | `thap-rua.glb` | Hồ Gươm, Hà Nội | Đảo đá rêu, 3 tầng vòm cuốn, mái ngói cong có đầu đao, ánh đèn vàng bên trong cửa vòm | ~5.500 tris | `< 280 KB` | **Đợt 1 (Mẫu chuẩn)** |
| 2 | `den-long-ke-chuyen.glb` | Điểm truyện 3D trên Map & Tủ Cổ Vật | Khung đồng lục giác, lụa phát sáng đổi sắc theo 3 danh mục (*Văn hóa / Phố phường / Bí ẩn*), tua rua đung đưa | ~2.800 tris | `< 150 KB` | **Đợt 1 (Mẫu chuẩn)** |
| 3 | `cau-the-huc-ngoc-son.glb` | Hồ Gươm, Hà Nội | Cầu cong sơn son 15 nhịp + cổng nhỏ Đền Ngọc Sơn tạo trọn cụm diorama Hồ Gươm | ~4.200 tris | `< 220 KB` | **Đợt 1 (Mẫu chuẩn)** |
| 4 | `ngo-mon-hue.glb` | Kinh Thành Huế | Đế thành 5 cửa vòm đá xám + Lầu Ngũ Phụng 2 tầng mái hoàng lưu ly & cột son | ~7.500 tris | `< 360 KB` | Đợt 2 |
| 5 | `cau-rong-danang.glb` | Sông Hàn, Đà Nẵng | Thân rồng uốn sóng bằng đồng vàng cổ bắc qua mặt cầu đá sẫm | ~6.000 tris | `< 320 KB` | Đợt 2 |
| 6 | `chua-cau-hoian.glb` | Phố Cổ Hội An, Đà Nẵng | Cầu mái ngói âm dương cong bắc qua lạch nước Chàm, hàng đèn lồng nhỏ dưới mái hiên | ~5.800 tris | `< 300 KB` | Đợt 2 |
| 7 | `ben-nha-rong-hcm.glb` | Bến Bạch Đằng, TP.HCM | Nhà kiến trúc vòm cổ + cặp lưỡng long chầu nguyệt trên nóc mái ngói | ~6.500 tris | `< 340 KB` | Đợt 2 |
| 8 | `hai-dang-bien-dong.glb` | Hoàng Sa & Trường Sa | Trụ đá hải đăng khoang đỏ-trắng trên bệ đảo san hô, lồng đèn đỉnh có quầng sáng xoay | ~3.200 tris | `< 180 KB` | Đợt 2 |

---

## 3. Cải Tổ Bố Cục Giao Diện Mobile (Thoát Khỏi Cảm Giác "Google Maps Cũ")

| Hạng mục | Bản cũ (`TD-58/59` bị nhàm chán) | Đề xuất mới (v2.0 — Chờ Founder chốt) |
| :--- | :--- | :--- |
| **Tỷ lệ khung 3D hiển thị** | Thanh tìm kiếm to + hàng chip lọc + bottom sheet che mất gần nửa màn hình | **92% màn hình mở rộng cho cảnh 3D**: trên cùng chỉ 1 thanh nổi gọn (`46px`), góc phải chỉ 1 thanh điều khiển dọc nhỏ (*La bàn 3D · VN 34 tỉnh · GPS*). |
| **Điều hướng dưới cùng** | 5 tab dàn trải (`Bản Đồ · Dòng Chảy · Kể Chuyện · Túi Ký Ức · Hồ Sơ`) | **Đề xuất rút còn 4 tab tập trung** (`Bản Đồ 3D · Dòng Chảy · Kể Chuyện · Hành Trình` — gộp Túi Ký Ức + Hộ Chiếu 34 + Tủ Cổ Vật 3D + Hồ Sơ vào *Hành Trình*). *(Có thể giữ 5 tab nếu Founder thích cấu trúc cũ.)* |
| **Khám phá câu chuyện trên Map** | Ngăn kéo collapsed dày cộp che phần đáy | **Dải Thẻ Nổi Ngang gọn (Floating Story Rail)**: vuốt ngang là camera 3D bay điện ảnh (*cinematic fly-to*) từ Tháp Rùa sang Cầu Thê Húc, Ngõ Phất Lộc... |
| **Chạm vào công trình 3D** | Mở sheet chữ phẳng, cảnh 3D đứng im | **Chế độ Orbit 360°**: camera bay nghiêng xoay dịu quanh model 3D, phía dưới trượt gọn đoạn đọc thử **20%** thuần typography `Lora` (0 sticker ảnh AI) + nút mở khóa GPS 0đ / Đốm Lửa. |
| **Chế độ AR** | Nút AR nổi + modal camera gây loãng | **Gỡ bỏ hoàn toàn** khỏi UI trong đợt này theo chốt của Founder. |

---

## 4. Tệp Phác Thảo Kèm Theo (0% GPU Máy)

- **Bản vẽ Vector kéo-thả trực tiếp vào Figma**: `docs/ui-v2-zero/figma-sketches/nghe-ke-3d-map-blueprint.svg` (kéo thẳng vào khung làm việc Figma để thành layer vector sửa được — không tốn quota Figma MCP Starter).
- **Trạng thái Figma MCP (`21qavLtDZ2yAT34K8EqVUv`)**: Tài khoản `dphung1308` gói Starter đã đạt giới hạn gọi MCP trong tháng (`You've reached the Figma MCP tool call limit on the Starter plan`). Khi hạn mức reset hoặc nâng gói, có thể đồng bộ trực tiếp lại nếu cần.
