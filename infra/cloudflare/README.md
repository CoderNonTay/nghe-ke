# Gói Cấu Hình Cloudflare R2 & Pages Miễn Phí (`0đ`) — Nghe Kể

Thư mục này chứa các tệp cấu hình **tĩnh cục bộ (local)** cho Cloudflare R2 và Cloudflare Pages theo đúng định mức miễn phí (`0đ/tháng`) ở Phase 1A và sẵn sàng cho Phase 1.5 Audio sau Cổng D.

> **CẢNH BÁO PHÁP LÝ TUYỆT ĐỐI (`AGENTS.md` #2, #10 & `docs/16` §3.5–3.6)**:
> - **KHÔNG BAO GIỜ** tải bản sao lưu PostgreSQL (`pg_dump`), tọa độ gốc, toàn văn truyện chưa mở khóa hay số điện thoại lên Cloudflare R2.
> - Ảnh đại diện và ảnh bìa **bắt buộc đi qua API** (`POST /api/v1/media/avatar`, `/cover`) để mã hóa lại và xóa 100% EXIF/GPS trước khi ghi lên bucket `ngheke-public`; tuyệt đối không cấp presigned PUT URL cho client tải ảnh trực tiếp lên R2.
> - Sao lưu DB chỉ đẩy về kho S3 nội địa Việt Nam (`backup-vn`, khác nhà cung cấp VPS) thông qua `infra/scripts/backup.sh`.

## 1. Hạn mức miễn phí (Free Tier 2026)

| Dịch vụ | Hạn mức Free | Mục đích sử dụng trong Nghe Kể |
| :--- | :--- | :--- |
| **Cloudflare R2** | `10 GB` lưu trữ · `1M` Class A · `10M` Class B · **`$0` egress** | Bucket `ngheke-public` (`cdn.ngheke.vn`): ảnh WebP đã xóa EXIF, teaser audio 1.5 (và PMTiles đã lọc chủ quyền khi >10k MAU). Bucket `ngheke-audio-private` (Phase 1.5, sau Cổng D): full `.m4a` chỉ đọc qua Presigned GET TTL 15 phút. |
| **Cloudflare Pages** | Băng thông không giới hạn · 500 lượt build/tháng | Trang đích & 3 văn bản pháp lý (`ngheke.vn/phap-ly/*`) giai đoạn Pre-launch (W1–W4) trước khi bật VPS Production. |

## 2. Danh mục tệp cấu hình trong thư mục này

1. **`r2-public-cors.json`** — Chính sách CORS chỉ đọc (`GET`, `HEAD`, hỗ trợ `Range`) cho bucket `ngheke-public` gắn tên miền riêng `cdn.ngheke.vn`.
2. **`r2-private-audio-cors.json`** — Chính sách CORS chỉ đọc theo dải byte (`Range`, `maxAgeSeconds: 900` khớp TTL 15 phút) cho bucket riêng tư `ngheke-audio-private` (chỉ mở sau Cổng D — Phase 1.5). Không bật Public Access.
3. **`r2-lifecycle.json`** — Dọn tải lên nhiều phần bị treo sau 24 giờ (`abortMultipartUploadsTransition: 86400s`) và dọn tiền tố tạm `tmp/` sau 7 ngày để giữ dung lượng gọn trong mức Free 10 GB.
4. **`pages-_headers`** — Tập header bảo mật (`HSTS`, `CSP` có `frame-ancestors 'none'`, `X-Frame-Options: DENY`, `Permissions-Policy`) và `Cache-Control` bất biến cho trang tĩnh trên Cloudflare Pages (chép sang `public/_headers` khi xuất trang tĩnh).

## 3. Lệnh áp dụng thủ công bởi Founder (khi mở tài khoản Cloudflare)

Không chạy tự động trong CI. Khi Founder đã tạo tài khoản Cloudflare và xác thực `wrangler login`:

```bash
# 1. Tạo bucket công khai cho Phase 1A (ảnh đã xóa EXIF)
wrangler r2 bucket create ngheke-public
wrangler r2 bucket cors set ngheke-public --file infra/cloudflare/r2-public-cors.json
wrangler r2 bucket lifecycle set ngheke-public --file infra/cloudflare/r2-lifecycle.json

# 2. Gắn tên miền riêng cdn.ngheke.vn trên Dashboard R2 và cấp API Token
#    CHỈ có quyền Object Read & Write trên duy nhất bucket `ngheke-public`
#    (điền vào `/opt/ngheke/infra/.env.api`, chmod 600).

# 3. (CHỈ KHI ĐẠT CỔNG D — PHASE 1.5 AUDIO) Tạo bucket riêng tư:
# wrangler r2 bucket create ngheke-audio-private
# wrangler r2 bucket cors set ngheke-audio-private --file infra/cloudflare/r2-private-audio-cors.json
# wrangler r2 bucket lifecycle set ngheke-audio-private --file infra/cloudflare/r2-lifecycle.json
```

## 4. Khai báo CTIA (Cục A05 — Luật 91/2025 & NĐ 356/2025)

Khớp bảng `docs/16` mục 4.3:
- **Phase 1A**: chỉ khai báo Cloudflare, Inc. nhận **ảnh công khai đã xóa EXIF** qua `cdn.ngheke.vn`.
- **Mở rộng (>10k MAU PMTiles hoặc Phase 1.5 Audio)**: cập nhật bổ sung hồ sơ CTIA trước khi kích hoạt.
