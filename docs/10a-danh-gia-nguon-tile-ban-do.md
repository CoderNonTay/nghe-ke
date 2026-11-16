# ĐÁNH GIÁ NGUỒN TILE BẢN ĐỒ & THIẾT KẾ LỚP NHÃN CHỦ QUYỀN (S0-03) — DỰ ÁN "NGHE KỂ"

- **Phiên bản**: 1.0 (17/11/2026)
- **Mục đích**: Đánh giá kỹ thuật, pháp lý chủ quyền và chi phí giữa các phương án bản đồ cho `@maplibre/maplibre-react-native` và MapLibre GL JS (Web Admin), chốt kiến trúc **Tự chủ PMTiles trên Cloudflare R2 kết hợp Nhà cung cấp trong nước** để chi phí ở 5.000–50.000 MAU gần bằng **0 đồng** và chủ quyền biển đảo kiểm soát **100% nội bộ**.

---

## 1. Bảng Đối Chiếu 4 Phương Án Theo Tiêu Chí Của Tài Liệu `10` Mục 2

| Tiêu chí | Phương án A: **Tự dựng PMTiles Việt Nam & Biển Đông đặt trên Cloudflare R2** *(Khuyến nghị số 1)* | Phương án B: **TrackAsia / Goong / Vietmap Vector Tiles** *(Dự phòng / Địa chỉ tìm kiếm)* | Phương án C: **Mapbox / Google Maps SDK** |
| :--- | :--- | :--- | :--- |
| **1. Chủ quyền Hoàng Sa, Trường Sa (zoom 4–16)** | ✅ **Tuyệt đối chủ động**: xuất trực tiếp từ dữ liệu OSM đã lọc kiểm duyệt + phủ cứng lớp `sovereignty-labels.geojson` của riêng Nghe Kể; không bên thứ ba nào tự ý đổi dữ liệu nền được. | ✅ Đạt chuẩn bản đồ trong nước (nhưng vẫn phải phủ thêm lớp nhãn riêng của Nghe Kể theo `docs/10` mục 2). | ❌ **Loại bỏ**: có nguy cơ hiển thị nhãn/đường ranh giới quốc tế sai quy định pháp luật Việt Nam theo ngôn ngữ máy. |
| **2. Không có đường ranh giới biển trái phép** | ✅ Kiểm soát 100% lúc xuất tệp `.pmtiles` (loại bỏ mọi relation ranh giới biển sai quy định ở Biển Đông). | ✅ Nhà cung cấp Việt Nam tuân thủ pháp luật trong nước. | ❌ Rủi ro pháp lý rất cao. |
| **3. Chi phí ở 5.000 MAU** *(~200.000 phiên bản đồ/tháng)* | **0 đồng/tháng** *(Cloudflare R2 miễn phí 10 GB lưu trữ + 10 triệu yêu cầu đọc Class B/tháng + miễn phí băng thông ra `egress = 0 đ`; tệp PMTiles toàn Việt Nam & Biển Đông chỉ nặng ~650–900 MB)*. | ~0 – 500.000 đ/tháng ở gói đầu; tăng mạnh khi lên 20.000–50.000 MAU. | Đắt khi vượt ngưỡng miễn phí; khóa thẻ tín dụng quốc tế. |
| **4. Tùy biến tông màu *"Hoài Cổ Đương Đại"*** | ✅ Toàn quyền chỉnh từng lớp đường, sông, công viên theo tông *Giấy Dó* (`#F7F3E8`) và *Đêm Phố Cổ* (`#121417`). | ✅ Hỗ trợ custom style JSON với gói vector tile. | Hạn chế / phụ thuộc SDK độc quyền. |

### Kết luận kiến trúc bản đồ (`KT-03` chi tiết hóa)
1. **Hiển thị bản đồ nền (`MapLibre`)**: Dùng **PMTiles tự chủ đặt trên Cloudflare R2** (phục vụ qua HTTP Range Requests hoặc Cloudflare Worker mỏng 20 dòng giải nén tile `/{z}/{x}/{y}.mvt`), kết hợp bộ phông PBF `Be Vietnam Pro` đặt cùng bucket R2.
   - **Ưu điểm sống còn cho Solo Founder**: Không bao giờ lo hóa đơn bản đồ tăng đột biến khi có một video TikTok lên xu hướng kéo 100.000 lượt mở bản đồ trong 1 ngày (`egress R2 = 0 đ`), và dữ liệu nền không bao giờ tự thay đổi ngoài ý muốn.
2. **Tìm kiếm địa danh lúc đăng truyện**: Gộp tìm kiếm nội bộ `34 tỉnh/thành + 3.321 phường/xã/đặc khu` (`wards.json`, tốn 0 đ) cho 90% thao tác; chỉ khi tác giả gõ tìm tên di tích cụ thể mới gọi API Geocoding của nhà cung cấp bản đồ trong nước (giới hạn tần suất chặt).

---

## 2. Đặc Tả Lớp Nhãn Chủ Quyền Bắt Buộc (`sovereignty-labels.geojson`)

Dù dùng bất kỳ nguồn tile nền nào, ứng dụng di động và Web Admin **luôn nạp cứng tệp `sovereignty-labels.geojson` đóng gói sẵn trong mã nguồn** và đặt làm lớp trên cùng (`SymbolLayer` cuối cùng, `minzoom: 4`, `maxzoom: 18`, `text-allow-overlap: true`, `text-ignore-placement: true`):

```json
{
  "type": "FeatureCollection",
  "features": [
    {
      "type": "Feature",
      "properties": {
        "id": "hoang-sa",
        "name_vi": "Quần đảo Hoàng Sa (Việt Nam)",
        "admin_unit": "Thành phố Đà Nẵng",
        "rank": 1
      },
      "geometry": {
        "type": "Point",
        "coordinates": [111.6167, 16.5333]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "truong-sa",
        "name_vi": "Quần đảo Trường Sa (Việt Nam)",
        "admin_unit": "Tỉnh Khánh Hòa",
        "rank": 1
      },
      "geometry": {
        "type": "Point",
        "coordinates": [114.25, 9.65]
      }
    }
  ]
}
```

### Quy trình nghiệm thu hình ảnh trước khi phát hành (`S0-03` & `S6-06`)
Trước mỗi lần đổi tệp style bản đồ hoặc nâng cấp thư viện MapLibre, bắt buộc chụp và lưu đủ **7 ảnh màn hình** ở các mức zoom `4, 6, 8, 10, 12, 14, 16` tại khu vực Biển Đông trên cả chế độ *Giấy Dó* và *Đêm Phố Cổ* vào `docs/qa/s0-03-chon-tile/`, kiểm tra:
1. Đủ cả hai nhãn **"Quần đảo Hoàng Sa (Việt Nam)"** và **"Quần đảo Trường Sa (Việt Nam)"** rõ nét, không bị cắt chữ hay ẩn do va chạm nhãn.
2. Tuyệt đối không xuất hiện bất kỳ đường ranh giới đứt khúc hay tên gọi ngoại lai nào xâm phạm chủ quyền Việt Nam.
