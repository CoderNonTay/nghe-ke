# ĐÁNH GIÁ NGUỒN TILE BẢN ĐỒ & THIẾT KẾ LỚP NHÃN CHỦ QUYỀN (S0-03) — DỰ ÁN "NGHE KỂ"

- **Phiên bản**: 1.1 (21/11/2026) — cập nhật thứ tự ưu tiên Phase 1A
- **Mục đích**: Đánh giá kỹ thuật, pháp lý chủ quyền và chi phí giữa các phương án bản đồ cho `@maplibre/maplibre-react-native` và MapLibre GL JS (Web Admin), chốt kiến trúc **Ưu tiên Vector Tile nhà cung cấp Việt Nam ở Phase 1A** để an toàn chủ quyền và ra mắt nhanh, kết hợp phương án mở rộng **PMTiles trên Cloudflare R2** khi vượt >10.000 MAU.

---

## 1. Bảng Đối Chiếu 4 Phương Án Theo Tiêu Chí Của Tài Liệu `10` Mục 2

| Tiêu chí | Phương án A *(Ưu tiên số 1 cho Phase 1A)*: **TrackAsia / Goong / Vietmap Vector Tiles** | Phương án B *(Mở rộng > 10.000 MAU)*: **Tự dựng PMTiles Việt Nam & Biển Đông đặt trên Cloudflare R2** | Phương án C: **Mapbox / Google Maps SDK** |
| :--- | :--- | :--- | :--- |
| **1. Chủ quyền Hoàng Sa, Trường Sa (zoom 4–16)** | ✅ **Đạt chuẩn pháp luật trong nước sẵn từ đầu** + vẫn phủ cứng lớp `sovereignty-labels.geojson` của riêng Nghe Kể ở trên cùng. | ⚠️ Chủ động hoàn toàn **chỉ khi** có pipeline lọc xóa nhãn/đường ranh giới ngoại lai ngay từ bước build `.pmtiles` (không chỉ dựa vào filter phía client). | ❌ **Loại bỏ**: có nguy cơ hiển thị nhãn/đường ranh giới quốc tế sai quy định pháp luật Việt Nam theo ngôn ngữ máy. |
| **2. Không có đường ranh giới biển trái phép** | ✅ Nhà cung cấp Việt Nam tuân thủ pháp luật đo đạc bản đồ trong nước. | ✅ Kiểm soát 100% lúc xuất tệp `.pmtiles` (loại bỏ mọi relation ranh giới biển sai quy định ở Biển Đông). | ❌ Rủi ro pháp lý rất cao. |
| **3. Chi phí ở 5.000 MAU** *(~200.000 phiên bản đồ/tháng)* | ~0 – 500.000 đ/tháng ở gói đầu; theo dõi lượng tải trước khi lên 20.000+ MAU. | **0 đồng/tháng** *(Cloudflare R2 miễn phí 10 GB lưu trữ + 10 triệu yêu cầu đọc Class B/tháng + `egress = 0 đ`)*. | Đắt khi vượt ngưỡng miễn phí; khóa thẻ tín dụng quốc tế. |
| **4. Tùy biến tông màu *"Hoài Cổ Đương Đại"*** | ✅ Hỗ trợ custom style JSON với gói vector tile. | ✅ Toàn quyền chỉnh từng lớp đường, sông, công viên theo tông *Giấy Dó* (`#F7F3E8`) và *Đêm Phố Cổ* (`#121417`). | Hạn chế / phụ thuộc SDK độc quyền. |

### Kết luận kiến trúc bản đồ (`KT-03` chi tiết hóa)
1. **Hiển thị bản đồ nền (`MapLibre`) ở Phase 1A**:
   - **Bản thử nghiệm/Preview toàn quốc (`TD-62`)**: Dùng **Vector Tile chuẩn OpenMapTiles từ OpenFreeMap (`https://tiles.openfreemap.org/planet`)** miễn phí không cần API key, kết hợp **Custom Antique 3-Style JSON của riêng Nghe Kể** (7 tầng đường sá từ quốc lộ tới từng con ngõ, hẻm nhỏ, cầu, sông suối, công viên, tòa nhà & tên đường tiếng Việt từ zoom `4` tới `19`), **tắt hoàn toàn lớp biên giới biển/tranh chấp và nhãn hành chính ngoại lai của OSM**, và **phủ cứng GeoJSON 34 tỉnh/thành mới + lớp chủ quyền Hoàng Sa & Trường Sa của Nghe Kể ở trên cùng** (kèm lớp dự phòng ngoại tuyến `VietnamGeoMap2D`).
   - **Khi phát hành thương mại chính thức Phase 1A (`TD-04`)**: Chuyển linh hoạt sang **Vector Tile của nhà cung cấp bản đồ trong nước** (TrackAsia / Goong / Vietmap) qua cùng lớp Custom Style JSON + phủ cứng `sovereignty-labels.geojson`. Nếu vượt 10.000 MAU hoặc chi phí vượt ngân sách `14` mục 2.2, chuyển sang **PMTiles tự chủ đặt trên Cloudflare R2** kèm script lọc chủ quyền ngay từ bước build `.pmtiles`.
   - **Lý do thực tế cho Solo Founder**: Có ngay bản đồ chi tiết 100% từng con đường, con ngõ toàn Việt Nam ở `0 đ`, kiểm soát 100% chủ quyền Hoàng Sa/Trường Sa & 34 tỉnh/thành mới mà không phải tự vận hành hạ tầng Planetiler/tile server ở MVP.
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
