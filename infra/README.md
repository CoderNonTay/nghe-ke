# Hạ Tầng Nghe Kể (Dev / Staging / Production trên VPS Việt Nam)

Tham chiếu thiết kế: [docs/15-ke-hoach-code-chi-tiet.md](../docs/15-ke-hoach-code-chi-tiet.md) (mục `S0-02`, `S1-04`) và [docs/16-ke-hoach-golive-chi-tiet.md](../docs/16-ke-hoach-golive-chi-tiet.md) (mục 3, 8, 9).

## 1. Kiến trúc 4 dịch vụ trên 1 VPS đặt tại Việt Nam

| Dịch vụ | Vai trò | Cổng mở ra ngoài | Giới hạn RAM (Staging 2 GB) | Giới hạn RAM (Production 4 GB) |
| :--- | :--- | :---: | :---: | :---: |
| `postgres` | PostgreSQL 16 + PostGIS 3.5 + pgvector (`shm_size: 256mb`) | **Không** | `896m` | `1800m` |
| `api` | NestJS Modular Monolith (`apps/api`, cổng nội bộ `4000`) | **Không** | `448m` | `768m` |
| `web` | Next.js App Router (`apps/web`, cổng nội bộ `3000`) | **Không** | `320m` | `512m` |
| `caddy` | Reverse proxy + TLS tự động (`Caddyfile`) | **`80`, `443`** | `128m` | `128m` |

> **Cảnh báo bảo mật Docker & UFW**: Docker tự chèn luật `iptables` và bỏ qua UFW với mọi cổng được `ports` publish. Do đó trên Staging và Production, **chỉ duy nhất `caddy`** được phép khai báo `ports` (`80:80`, `443:443`). Tuyệt đối không publish cổng trên `postgres`, `api`, `web`.

## 2. Phát triển cục bộ (Dev)

```bash
docker compose -f infra/docker-compose.dev.yml up -d
```

PostgreSQL cục bộ chỉ gắn `127.0.0.1:5432:5432`, dùng chung image `infra/postgres/Dockerfile` (tự bật `postgis`, `vector`, `citext`, `pg_stat_statements` và `timezone = 'UTC'`).

## 3. Thiết lập VPS lần đầu (Staging & Production)

1. Thực hiện bước cứng hóa VPS trong `docs/16` mục 3.1 (tài khoản `deploy` chỉ đăng nhập SSH Ed25519, UFW chỉ mở `22/80/443`, 2 GB swap, `unattended-upgrades`, giới hạn log Docker `10m × 5`).
2. Tạo thư mục vận hành:
   ```bash
   sudo mkdir -p /opt/ngheke/infra /etc/ngheke /var/backups/ngheke /var/lib/ngheke/backup-status /var/lib/ngheke/deploy
   sudo chown -R deploy:deploy /opt/ngheke /var/backups/ngheke /var/lib/ngheke
   ```
3. Tạo tệp biến môi trường trên VPS với quyền **`600`** (KHÔNG đưa vào Git):
   - Staging: `/opt/ngheke/infra/.env.staging`
   - Production: `/opt/ngheke/infra/.env.production`
   - Biến tối thiểu gồm: `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD`, `DATABASE_URL` (tài khoản `ngheke_api` thuộc vai trò `ngheke_app`), `MIGRATION_DATABASE_URL` (tài khoản sở hữu schema chạy migration), `WEB_DOMAIN`, `API_DOMAIN`, `GHCR_OWNER`, và các biến API liệt kê ở `docs/10` mục 7.
4. Dựng image PostgreSQL một lần trên VPS (hoặc mỗi khi cập nhật `infra/postgres/`):
   ```bash
   docker compose -f /opt/ngheke/infra/docker-compose.production.yml build postgres
   ```

## 4. Triển khai & Quay lui

```bash
# Triển khai phiên bản mới (kéo image → sao lưu nhanh ở prod → migration → restart api & web → healthcheck; tự quay lui nếu lỗi)
DEPLOY_ENV=staging /opt/ngheke/infra/scripts/deploy.sh <tag>
DEPLOY_ENV=production /opt/ngheke/infra/scripts/deploy.sh v1.0.0

# Quay lui thủ công (KHÔNG chạy migration ngược)
DEPLOY_ENV=production /opt/ngheke/infra/scripts/deploy.sh --rollback <tag-cu>
```

## 5. Sao lưu mã hóa nội địa & Diễn tập khôi phục

> **Tuân thủ lưu trữ dữ liệu trong nước**: Bản sao lưu toàn bộ DB chỉ đẩy lên kho đối tượng tương thích S3 của nhà cung cấp **tại Việt Nam** (remote `rclone` tên `backup-vn`, khác nhà cung cấp VPS). **Không bao giờ** đẩy bản sao lưu DB lên Cloudflare R2 (R2 chỉ dành cho ảnh công khai đã xóa EXIF và tile bản đồ).

### Khởi tạo khóa `age` (chỉ làm một lần trên máy Founder, KHÔNG tạo khóa bí mật trên VPS)

```bash
# Chạy trên máy cá nhân Founder:
age-keygen -o ngheke-backup-identity.txt
# 1. Lưu nội dung khóa bí mật (AGE-SECRET-KEY-...) vào trình quản lý mật khẩu của Founder rồi xóa tệp trên đĩa.
# 2. Chỉ chép dòng khóa CÔNG KHAI (age1...) lên VPS tại /etc/ngheke/backup-recipient.txt (chmod 644).
```

### Lịch cron hằng đêm (02:30 giờ Việt Nam = 19:30 UTC, trước `PurgeJob` 03:15)

```cron
30 19 * * * DEPLOY_ENV=production /opt/ngheke/infra/scripts/backup.sh >> /var/log/ngheke-backup.log 2>&1
```

- `backup.sh` chạy `pg_dump -Fc | age -r ...` trực tiếp trên đường ống (bản rõ không bao giờ chạm đĩa), kiểm tra kích thước tối thiểu, đẩy sang `backup-vn:ngheke-backups/<DEPLOY_ENV>/daily/`, gọi `rotate-backups.sh` (giữ **7 ngày / 4 tuần / 6 tháng** tách biệt theo môi trường), xóa tệp tạm và ghi Unix timestamp vào `/var/lib/ngheke/backup-status/last_success` (gắn read-only vào container `api` cho `OpsAlertJob`).

### Diễn tập khôi phục hằng tháng trên Staging

```bash
# Tải bản mới nhất từ backup-vn, chép tạm khóa giải mã lên staging rồi chạy:
DEPLOY_ENV=staging /opt/ngheke/infra/scripts/restore.sh /tmp/ngheke_latest.dump.age /tmp/age-identity.txt
# XÓA NGAY khóa tạm sau khi xong:
shred -u /tmp/age-identity.txt /tmp/ngheke_latest.dump.age
```

Script tự tạo DB tạm `ngheke_restore_check`, giải mã trực tiếp vào `pg_restore`, kiểm tra 3 truy vấn toàn vẹn (`34` tỉnh/thành, số truyện `PUBLISHED`, giao dịch `wallet_apply` có `ROLLBACK`) và luôn tự xóa DB tạm trong `trap EXIT`. Ghi kết quả vào `docs/qa/khoi-phuc/<YYYY-MM-DD>.md`.

## 6. Kiểm tra cấu hình tự động

```bash
node tools/check-infra-config.mjs
```
