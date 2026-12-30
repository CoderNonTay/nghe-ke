# Nghe Kể `TD-60` — Đặc Tả Bản Đồ 2D Cổ / Bích Họa / Phác Họa Âm U (3 Phong Cách Trong Cài Đặt)

- **Ngày lập**: 2026-12-27 (`AGENTS.md` Quy tắc #1 — Tài liệu trước, code sau)
- **Phạm vi**: `@nghe-ke/shared` · `apps/mobile` (trọng tâm chính, chạy thuần native `react-native-svg` 60fps không crash WebView) · `apps/web` (`/demo` Chronicle MapLibre 2D)
- **Quyết định sản phẩm đã chốt với Founder**:
  1. **Tạm bỏ AR** khỏi giao diện người dùng (không hiện nút AR trên Bản Đồ, Túi Ký Ức hay Hộp Hiện Vật).
  2. **Chuyển Bản đồ chính sang 2D Cổ / Bích Họa / Phác Họa Âm U** để xóa cảm giác trống trải đơn điệu mà vẫn mở tức thì, nhẹ pin, dễ phủ đều 34 tỉnh/thành, không bị nhà 3D che ghim.
  3. **Cho phép đổi cả 3 phong cách bản đồ ngay trong Cài đặt (`Hồ Sơ`)**, mặc định **Bích Họa Pha Hợp (`hybrid`)**; chế độ Sáng (*Giấy Dó*) / Tối (*Đêm Mực Tàu*) tự theo hệ thống (`overrideMode = null`) và đổi tay được trong Cài đặt.
  4. **Giữ trọn 12 quy tắc bắt buộc**: Phase 1A 0 tiền thật, 34 tỉnh/thành không cấp huyện, luôn hiển thị `Quần đảo Hoàng Sa (Việt Nam)` và `Quần đảo Trường Sa (Việt Nam)`, 0 ảnh AI `.webp` trên thẻ/đọc truyện, `LT_AUDIO_ENABLED = false`.

---

## 1. Hợp Đồng 3 Phong Cách Bản Đồ (`AntiqueMapArtStyle`)

Định nghĩa duy nhất tại `packages/shared/src/retention/types.ts`:

| Mã (`AntiqueMapArtStyle`) | Tên hiển thị | Mô tả ngắn trong Cài đặt | Chữ ký trực quan |
| :--- | :--- | :--- | :--- |
| `woodblock` | **Khắc Gỗ Cổ** | Hải đồ khắc đồng sắc nét, ấn triện Son Ta, rõ từng con phố | Khung viền 2 nét, nhà phố gạch chéo 45°, hồ/biển khắc vân sóng, vùng chưa mở phủ màng giấy gạch chéo nhẹ, ghim là Ấn Triện vuông Son Ta. |
| `inkwash` | **Thủy Mặc Âm U** | Sương mực cuộn dày liêu trai, bóng phố mực than & ánh đèn dầu | Bóng phố mực chì loang mềm, làn sương mực nhiều lớp cuộn kín vùng chưa mở khóa, ánh đèn dầu ấm hắt nhẹ tại cửa vòm di tích & ghim đèn lồng. |
| `hybrid` *(Mặc định)* | **Bích Họa Pha Hợp** | Phố khắc nét chuẩn GPS, di tích tô màu sơn mài & sương mực ngoài rìa | Phố khắc nét mảnh rõ GPS, tiểu họa công trình tô màu bích họa (*đỏ son · đá vàng · rêu Chàm*), đã mở đóng Ấn Triện vuông Son Ta, chưa mở là đèn lồng đỏ nổi trong làn sương mực âm u. |

---

## 2. Bộ 12 Tiểu Họa 2D Kiến Trúc Việt Nam (Thuần Vector SVG)

Định nghĩa tại `packages/shared/src/retention/antique-vignettes.ts`, tái sử dụng trên cả Mobile (`react-native-svg`) lẫn Web (`/demo`):
1. **Hà Nội (4 địa danh lõi Phố Cổ & Bờ Hồ):** *Tháp Rùa*, *Cầu Thê Húc & Đền Ngọc Sơn*, *Nhà Thờ Lớn Hà Nội*, *Ô Quan Chưởng*
2. **Miền Trung & Tây Nguyên (4 địa danh):** *Ngọ Môn Huế (chuẩn 5 cửa vòm)*, *Cầu Rồng Đà Nẵng*, *Chùa Cầu Hội An*, *Ga Đà Lạt (3 chóp Langbiang)*
3. **Miền Nam (2 địa danh):** *Bến Nhà Rồng TP.HCM*, *Chợ Nổi Cái Răng Cần Thơ*
4. **Biển Đông — Chủ quyền bắt buộc (2 hải đăng):** *Quần đảo Hoàng Sa (Việt Nam)* & *Quần đảo Trường Sa (Việt Nam)*
5. **Phụ kiện Dư Địa Chí:** *Hoa Gió La Bàn Cổ* (`Compass Rose`), *Ấn Triện Vuông Son Ta*, *Đèn Lồng Ánh Dầu*.

---

## 3. Dữ Liệu Đô Thị Ngoại Tuyến Cho Mobile & Web

- **Mobile (`apps/mobile/src/features/map/cartography/antique-urban-cores.json`)**: sinh bằng `tools/build-mobile-antique-urban.mjs` từ các tệp OSM đã có sẵn trong repo (`apps/web/public/maps/urban/{hanoi,hue,danang-hoian,dalat,hcm,cantho}.geojson` + `hanoi-buildings-core.geojson`), chiếu sẵn sang hệ tọa độ `[0..1000]` khớp 1:1 với `vietnam-cartography.json` (lọc gọn giữ dung lượng `< 350 KB`, gồm mặt hồ đã làm mượt Chaikin, công viên, đường chính/phố cổ và các khối nhà kiến trúc đại diện để phủ vân gạch chéo/mực chì ngay khi zoom vào thành phố).
- **Web (`/demo` `ChronicleMapStage.tsx`)**: chạy trực tiếp MapLibre 2D (`pitch = 0°` mặc định) trên đầy đủ `hanoi-buildings-core.geojson` (13.199 nhà phố thật) + 6 gói đô thị + `pat-building` / `pat-water` / `pat-park` procedural Canvas patterns + lớp Canvas khí quyển sương mực 2D + 12 tiểu họa SVG chiếu theo tọa độ thật.

---

## 4. Vá Lỗi Gốc `bundle-html.ts` (`tools/build-mobile-3d-bundle.mjs`)

- Sửa dòng regex xóa URL trong `tools/build-mobile-3d-bundle.mjs` để **bảo toàn nguyên vẹn** chuẩn W3C XML namespace (`http://www.w3.org/1999/xhtml`, `http://www.w3.org/2000/svg`), đồng thời thêm test tự động khẳng định không tồn tại `createElementNS("offline-three"` trong `apps/mobile/src/three/bundle-html.ts`.

---

## 5. Cập Nhật Thực Tế Sau Test Thiết Bị (`TD-61`, 27/12/2026)

1. **Vá lỗi văng app khi mở tab Hồ Sơ trên APK LAN Preview**:
   - Nguyên nhân gốc: `parseEnv()` từ chối `http://` trong môi trường `preview`, khiến `getEffectiveApiBaseUrl()` ở `app/(tabs)/profile.tsx` ném lỗi đồng bộ trong lúc render khi APK trỏ vào máy chủ LAN `http://192.168.x.x:4000/api/v1`.
   - Khắc phục: cho phép `http://` chỉ đối với dải địa chỉ nội bộ (`localhost`, `127.0.0.1`, `10.x`, `172.16–31.x`, `192.168.x`) khi `APP_ENV === "preview"`; mọi host công cộng ở `preview` và **mọi** URL ở `production` vẫn bắt buộc `https://`. Đồng thời thêm fallback an toàn cho MMKV (`storage.ts`), giữ quy tắc R8 cho `com.margelo.nitro.**`, sửa `autoComplete="off"` ở ô nhập LAN và bọc ErrorBoundary phòng thủ cho màn hình Hồ Sơ.
2. **Gỡ bỏ hoàn toàn nút chuyển Bản đồ `2D / 3D`**:
   - Loại bỏ nút FAB `2D / 3D` khỏi `MapScreen.tsx` (Mobile) và `ChronicleMapStage.tsx` (Web `/demo`); khóa mặc định góc nhìn phẳng 2D (`0°`) và đổi nhãn lớp bản đồ sang `Phù điêu & Nhà`, `Danh thắng 2D`.
3. **Phủ kín nhà phố, đường xá & địa hình cho toàn bộ 34/34 tỉnh/thành Việt Nam**:
   - Nâng cấp `tools/build-mobile-antique-urban.mjs` đọc đầy đủ 6 lõi di sản + `provincial-cores.geojson` (28 tỉnh lỵ) + dãy núi/đường thiên lý Bắc–Nam + khối nhà kiến trúc căn theo lưới đường thật & cụm thị trấn phủ đều 34 tỉnh (kiểm tra điểm nằm trong ranh giới đất liền từng tỉnh, tổ chức theo ô tỉnh kèm `bbox` để cắt khung nhìn mượt 60fps trên Android).
   - Ở mức zoom toàn cảnh, vẽ lớp khối đô thị toàn quốc gộp theo từng tỉnh (34 `<Path>`) + dãy núi phác họa cổ để bản đồ Việt Nam không bao giờ trống trải; khi phóng to vào bất kỳ tỉnh nào đều hiện đường phố và từng khối nhà gạch chéo/mực chì rõ nét.
4. **Điểm vị trí hiện tại (GPS) mang bản sắc Nghe Kể**:
   - Thay dấu tròn cơ bản bằng **La Bàn Dẫn Lối & Ngọn Đèn Lữ Khách (`AntiqueUserBeaconGlyph`)**: vòng la bàn đồng cổ 8 hướng có mũi Bắc son ta + lõi đèn vàng quỳ–đỏ son + quầng hào quang ấm nhịp thở (tương phản cao trên cả *Giấy Dó* lẫn *Đêm Mực Tàu*).
5. **Mở rộng bộ tiểu họa 2D lên 43 địa danh đặc trưng phủ đủ 34/34 tỉnh/thành + Hoàng Sa & Trường Sa**:
   - Định nghĩa tập trung theo cấu trúc vector khai báo (`AntiqueVignetteDrawable`) trong `packages/shared/src/retention/antique-vignettes.ts` để Mobile (`react-native-svg`) và Web (`/demo`) dùng chung một nguồn duy nhất gồm 43 công trình/thắng cảnh nổi tiếng trải dọc từ Cột Cờ Lũng Cú, Fansipan, Thác Bản Giốc, Vịnh Hạ Long, Hà Nội, Hải Phòng, Ninh Bình, Thanh Hóa, Nghệ An, Phong Nha, Huế, Đà Nẵng – Hội An, Lý Sơn, Gia Lai, Đắk Lắk, Nha Trang, Đà Lạt, Tây Ninh, TP.HCM, Đồng Tháp, Vĩnh Long, Cần Thơ, Phú Quốc tới Mũi Cà Mau cùng Quần đảo Hoàng Sa & Quần đảo Trường Sa.
