# KẾ HOẠCH GO-LIVE & SỔ TAY VẬN HÀNH RA MẮT (MASTER RUNBOOK) — DỰ ÁN "NGHE KỂ"

- **Phiên bản**: 1.1 (17/11/2026) — viết lại trên nền bản 1.0: lịch tuần `T−12 → T−1` cho 4 mạch song song; khung giờ ngày G từ `T−4h` tới `T+6h`; thêm ba kịch bản ứng phó (lỗi migration, quá tải, Store từ chối); App Review Notes song ngữ; lịch tuần khớp số giờ của tài liệu `14` và `15`; bản sao lưu đặt trong nước.
- **Phạm vi**: chuẩn bị và ra mắt **Phase 1A** cho Solo Founder tự làm 100% thủ tục pháp lý; đường tới Cổng C và Phase 1B.
- **Tài liệu phối hợp**: `08` (checklist QA), `09` & `09a` (pháp lý, tự nộp hồ sơ), `10` (công nghệ, biến môi trường), `12` (nội dung mồi), `13` (cổng A–D, chỉ số), `14` (ngân sách, rủi ro, sự cố), `15` (kế hoạch code chi tiết).

**Quy ước trong tài liệu này**

| Ký hiệu | Nghĩa |
| :--- | :--- |
| **G** | Giờ mở công khai Phase 1A. Mặc định **10:00 sáng thứ Ba**, giờ Việt Nam |
| **T−N tuần** | Tuần thứ N trước tuần có ngày G |
| **T±Nh** | Số giờ trước/sau G trong ngày ra mắt |
| `ngheke.vn` | Tên miền giả định theo `09a`; thay bằng tên miền thật khi đã đăng ký |
| **P0 / P1** | Sự cố chặn dùng app hoặc rủi ro pháp lý / sự cố ảnh hưởng một phần người dùng |

---

## 0. Ba Nguyên Tắc

1. **G là một quyết định, không phải một ngày trên lịch.** Chỉ mở khi bảng Go/No-Go ở mục 7 đạt đủ. Chưa có Giấy xác nhận thông báo MXH (Mẫu 21) thì lùi G, không có ngoại lệ.
2. **Đóng băng 72 giờ.** Từ `T−72h` chỉ được triển khai bản vá P0; mọi thay đổi khác chờ sau G.
3. **Ngày G không có thao tác ứng biến.** Mọi lệnh đã viết sẵn ở mục 8, có cách kiểm chứng và đường lui ở mục 9.

---

## 1. Lịch Tổng Thể & Bảng Co Giãn Theo Quỹ Giờ

### 1.1. Ngân sách giờ làm việc trước G

| Mạch | Giờ | Nguồn |
| :--- | :---: | :--- |
| Lập trình Sprint 0–6 | 396 | `15` mục 2.11 |
| Nội dung mồi 300 truyện | 100 | `12` mục 1 |
| Kênh nội dung (video, trang đích) | 3–5 giờ/tuần | `13` mục 2 |
| Pháp lý tự làm + hồ sơ Store | 30–40 | `09a`, `14` mục 1.1 |
| Vận hành beta (duyệt bài, hỗ trợ người thử) | 2–3 giờ/tuần trong 4 tuần beta | `13` mục 3 |

**Quy tắc phân bổ lại**: khi đủ 300 truyện mồi, giờ dành cho nội dung mồi chuyển sang lập trình. Đây là lý do Sprint 6 đi nhanh hơn các Sprint trước.

### 1.2. Ba kịch bản quỹ giờ

| Quỹ giờ/tuần | Phân bổ mỗi tuần (code · mồi · kênh · pháp lý) | Đủ 300 truyện mồi | Code xong | Beta kín mở | **Tuần G** |
| :--- | :--- | :---: | :---: | :---: | :---: |
| **40 giờ** (toàn thời gian) | 26 · 7 · 4 · 3 | Tuần 15 | Tuần 15 | Tuần 14 | **Tuần 18** |
| **25 giờ** (tham chiếu mặc định) | 16 · 5 · 3 · 1 | Tuần 20 | Tuần 24 | Tuần 23 | **Tuần 27** |
| **15 giờ** (tối và cuối tuần) | 9,5 · 3 · 2 · 0,5 | Tuần 33 | Tuần 40 (37 nếu áp danh sách cắt giảm của `08` mục 3) | Tuần 37–39 | **Tuần 41–43** |

- Con số trên **đã gồm thời gian chờ** (duyệt Store, Giấy xác nhận thông báo, 4 tuần beta theo `13` mục 3). Tài liệu `14` mục 1.1 tính 22–26 tuần cho kịch bản 25 giờ là **chỉ tính giờ làm việc**; chênh khoảng 1 tuần là thời gian chờ. Nên cộng thêm **2–3 tuần đệm pháp lý** cho vòng giải trình/bổ sung hồ sơ MXH hoặc nội dung mồi nếu làm một mình (175–200 giờ thay vì 100 giờ khi thiếu CTV).
- Kịch bản 15 giờ: danh sách cắt giảm ở `08` mục 3 chỉ tiết kiệm khoảng 28 giờ lập trình (khoảng 3 tuần). Muốn ra mắt trước tuần 35 ở quỹ giờ này thì phải cắt phạm vi lớn hơn — **không khuyến nghị**, vì phần còn lại đều là điều kiện pháp lý hoặc trải nghiệm cốt lõi.

### 1.3. Sprint theo tuần — kịch bản 25 giờ (G = tuần 27)

| Tuần | T | Lập trình | Mốc |
| :--- | :--- | :--- | :--- |
| 1–3 | T−26 … T−24 | Sprint 0 | Kênh nội dung, trang đích, 30 truyện mồi, bake-off model |
| 4–7 | T−23 … T−20 | Sprint 1 | Staging chạy; **Cổng A** xét ở tuần 6–7 |
| 7–10 | T−20 … T−17 | Sprint 2 | Bản đồ, đọc thử |
| 11–14 | T−16 … T−13 | Sprint 3 | Mở khóa GPS, Đốm Lửa |
| 14–18 | T−13 … T−9 | Sprint 4 | **Mở công ty** (T−12) |
| 18–21 | T−9 … T−6 | Sprint 5 | **Đủ 300 truyện mồi** (tuần 20) |
| 21–24 | T−6 … T−3 | Sprint 6 | **Nộp Thông báo MXH** (T−6); **Beta kín** (T−4); **Nộp duyệt Store** (T−3) |
| 25–26 | T−2 … T−1 | Sửa lỗi beta, chờ duyệt | Đóng băng `T−72h`; Go/No-Go `T−24h` |
| 27 | T−0 | — | **G** |

```mermaid
gantt
    title Kịch bản 25 giờ/tuần — G ở tuần 27
    dateFormat  X
    axisFormat  %s
    section Lập trình
    Sprint 0–3            :0, 14
    Sprint 4              :14, 18
    Sprint 5              :18, 21
    Sprint 6              :21, 24
    Sửa lỗi beta          :24, 26
    section Pháp lý
    Công ty, D-U-N-S, ZNS :15, 19
    Thông báo + Giấy phép :21, 26
    DPIA + CTIA           :22, 25
    section Store
    Tài khoản tổ chức     :17, 20
    Beta kín              :23, 27
    Nộp duyệt             :24, 26
    section Nội dung
    300 truyện mồi        :0, 20
    Chuẩn bị ra mắt       :22, 27
```

---

## 2. Đường Găng `T−12` → `T−1` Theo Tuần (Kịch Bản 25 Giờ)

### 2.1. Bảng tuần

| Tuần | Lập trình (`15`) | (a) Hạ tầng Production | (b) Pháp lý tự làm (`09a`) | (c) Store | (d) Nội dung & kênh | Kiểm cuối tuần |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **T−12** (tuần 15) | `S4-01`, `S4-02` | Diễn tập khôi phục hằng tháng trên staging | **Đối chiếu mã ngành** `6312`, `6311` với Hệ thống ngành kinh tế mới ngay trên cổng đăng ký (xem 4.2); **nộp hồ sơ thành lập Công ty TNHH MTV** | Chốt tên tiếng Anh của công ty, viết giống hệt ở mọi hồ sơ (D-U-N-S, ngân hàng, Store) | ≥ 195 truyện mồi; 3 video/tuần | Đã có số hồ sơ ĐKDN |
| **T−11** (16) | `S4-03`, `S4-04` | Chọn nhà cung cấp VPS trong nước và **một nhà cung cấp lưu trữ đối tượng trong nước khác** cho sao lưu; ký hợp đồng đứng tên công ty khi có GPKD | Nhận GPKD → khắc dấu, chữ ký số, tài khoản ngân hàng, thuế điện tử, quyết định bổ nhiệm giám đốc không hưởng lương; **xin D-U-N-S ngay trong ngày**; bắt đầu đổi chủ thể tên miền `.vn` sang công ty; đăng ký Zalo OA | — | ≥ 210 | GPKD trong tay; đã nộp D-U-N-S |
| **T−10** (17) | `S4-05` → `S4-07` | Dựng VPS production: cứng hóa (3.1), Docker, Caddy, DNS (chưa mở công khai) | Xác thực Zalo OA; nộp duyệt mẫu tin ZNS OTP; điền mọi ô `[…]` của 3 văn bản `phap-ly/` bằng thông tin công ty | — | ≥ 225 | VPS vào được bằng khóa SSH; mẫu ZNS đã nộp |
| **T−9** (18) | `S5-01`, `S5-02` | Tinh chỉnh PostgreSQL (3.3), bật sao lưu đêm (3.6), **lần khôi phục thử đầu tiên** bản production lên staging | Soạn hồ sơ Thông báo MXH (Mẫu 20) và hồ sơ Giấy phép (đề án lấy từ `04`, `05`, `11`; thỏa thuận dịch vụ = Điều khoản sử dụng) | Nhận D-U-N-S → **mở Apple Developer và Google Play loại tổ chức** (hoặc chuyển tài khoản cá nhân sang tổ chức) | ≥ 240 | Khôi phục thử đạt |
| **T−8** (19) | `S5-03`, `S5-04` | R2: bucket công khai cho ảnh, PMTiles, phông (3.5); Sentry 3 dự án, tắt PII; dịch vụ kiểm tra sống bên ngoài (3.8) | **Đăng 3 văn bản pháp lý** lên `ngheke.vn/phap-ly/*` (trang tĩnh trên trang đích, chưa cần app) | Tạo bản ghi app trên App Store Connect và Play Console; bật Sign in with Apple; tải khóa APNs lên Expo; đăng ký SHA-1/SHA-256 cho Google Sign-In và App Links | ≥ 255 | Mẫu ZNS đã được duyệt |
| **T−7** (20) | `S5-05`, `S5-06` | Worker trên laptop trỏ vào **staging**; thử đường dự phòng cloud (3.7) | Hoàn thiện hồ sơ MXH; bắt đầu soạn hồ sơ DPIA + CTIA (danh sách bên nhận ở 4.3) | Bản build nội bộ đầu tiên lên TestFlight (nội bộ) và Play Internal Testing | **= 300 truyện** (giờ mồi chuyển sang lập trình); mời 5–10 Người Giữ Lửa sáng lập | 300 truyện đã qua checklist `12` mục 7 |
| **T−6** (21) | `S6-03` (và hoàn tất trang đọc thử web cơ bản `S6-01` + xác thực SĐT `S4-01` để chuyên viên MXH kiểm tra được trên `.vn`) | Đưa bí mật lên VPS (3.9); triển khai production lần đầu (chưa công khai); chạy migration `0001`, `0002`; nạp 300 truyện mồi lên production | **Nộp Thông báo MXH (Mẫu 20) + hồ sơ xin Giấy phép MXH** tại Cục Thông tin điện tử và Chuyển đổi số — Bộ VHTTDL | Người Giữ Lửa sáng lập dùng bản nội bộ | Mở danh sách đăng ký beta trên kênh | Đã có biên nhận hồ sơ MXH |
| **T−5** (22) | `S6-05`, `S6-04` | Cảnh báo chạy đủ 4 ngưỡng; giảm TTL DNS xuống 300 giây; diễn tập khôi phục lần 2 | Soạn xong DPIA + CTIA | **Nộp bản beta cho TestFlight External Testing** (Apple duyệt beta 1–2 ngày); tạo track Closed Testing trên Play | Chọn 50–150 người beta; soạn hướng dẫn và biểu mẫu góp ý | Bản beta đã qua duyệt beta của Apple |
| **T−4** (23) | `S6-01`, `S6-02` | Beta chạy **trên production**; worker chuyển sang trỏ production, `MODERATION_MODE=SHADOW` | **Mốc M1**: bắt đầu xử lý dữ liệu thật → đồng hồ 60 ngày nộp DPIA + CTIA bắt đầu đếm | **Mở beta kín** cho 50–150 người | Thu góp ý hằng ngày | Tỷ lệ phiên không lỗi beta ≥ 99% |
| **T−3** (24) | `S6-06`, `S6-07` | Thử tải với 10.000 truyện giả lập trên staging; diễn tập quay lui bản triển khai | Ký, đóng dấu DPIA + CTIA | Chốt ảnh chụp, mô tả, phân loại độ tuổi; **nộp bản chính thức** (Apple: *Manually release*; Google: *Managed publishing*) | Dựng video giới thiệu 20 giây; soạn 5 video ra mắt | Đã nộp duyệt cả hai Store |
| **T−2** (25) | Sửa lỗi beta (chỉ P0/P1) | Kiểm hạn TLS, dung lượng đĩa, chi phí OTP tuần beta | **Nộp DPIA + CTIA về Cục A05** (trước hạn 60 ngày rất xa — không để sát G) | Xử lý nếu bị từ chối (9.3); khi được duyệt: tắt cửa đăng nhập thẩm định | Lên lịch đăng; soạn thư cho danh sách chờ | Cả hai Store đã duyệt |
| **T−1** (26) | **Đóng băng** từ `T−72h` | Mục 8.1 | Nhận **Mẫu 21**; chuẩn bị gắn biểu tượng xác nhận | Hai bản ở trạng thái chờ nhà phát triển phát hành | Mục 6.3 | **Go/No-Go** ở `T−24h` |

### 2.2. Chuỗi phụ thuộc cứng

```mermaid
flowchart LR
    GPKD["GPKD (T−11)"] --> DUNS["D-U-N-S (T−11 → T−9)"]
    DUNS --> ORG["Apple & Google tổ chức (T−9)"]
    ORG --> EXT["Duyệt beta TestFlight (T−5)"]
    EXT --> BETA["Beta kín ≥ 4 tuần (T−4)"]
    GPKD --> DOM["Tên miền .vn + hợp đồng VPS đứng tên công ty"]
    DOM --> MXH["Nộp Thông báo + Giấy phép MXH (T−6)"]
    WEBLEGAL["3 văn bản pháp lý công khai (T−8)"] --> MXH
    S54["Báo cáo / Chặn chạy được (S5-04, T−8)"] --> MXH
    MXH --> M21["Mẫu 21 (≤ T−1)"]
    BETA --> DPIA["DPIA + CTIA (hạn: beta + 60 ngày)"]
    M21 --> G["G"]
    BETA --> G
    REVIEW["Store đã duyệt (T−2)"] --> G
```

### 2.3. Khi một mốc trễ

| Mốc trễ | Phương án |
| :--- | :--- |
| D-U-N-S về chậm (quá T−8) | Dùng tài khoản Apple cá nhân (nếu đã mở ở Sprint 0, `15` mục 2.10) và Google cá nhân. Với Google cá nhân, beta kín 4 tuần đã thỏa điều kiện thử nghiệm kín ≥ 12 người trong 14 ngày. Chuyển sang tài khoản tổ chức sau G |
| Mẫu ZNS chưa được duyệt ở T−5 | Beta dùng kênh SMS dự phòng (đắt hơn, khối lượng beta nhỏ). Không mở công khai khi chưa có ZNS nếu chi phí SMS vượt ngân sách `14` mục 2.2 |
| Chưa có Mẫu 21 ở T−1 | **No-Go.** Tiếp tục beta kín, lùi G từng tuần |
| Store từ chối ở T−2 | Mục 9.3. Lùi G nếu bản sửa cần build mới và chưa được duyệt lại trước T−24h |
| Beta có tỷ lệ phiên không lỗi < 99% | Kéo dài beta, không mở công khai (Cổng B, `13` mục 1) |

---

## 3. Mạch (a): Hạ Tầng Production Trên VPS Việt Nam

### 3.1. Máy chủ & cứng hóa (15 phút ngay khi nhận VPS)

- **Cấu hình Phase 1A**: 1 VPS tại trung tâm dữ liệu trong nước, 2 vCPU, 4 GB RAM, 60 GB NVMe, Ubuntu 24.04 LTS, IPv4 Việt Nam cố định, hợp đồng đứng tên công ty (dùng cho hồ sơ MXH).

```bash
# 1. Tài khoản vận hành, chỉ đăng nhập bằng khóa SSH Ed25519
adduser deploy && usermod -aG sudo,docker deploy
sed -i 's/^#*PermitRootLogin.*/PermitRootLogin no/' /etc/ssh/sshd_config
sed -i 's/^#*PasswordAuthentication.*/PasswordAuthentication no/' /etc/ssh/sshd_config
systemctl restart ssh

# 2. Tường lửa: chỉ mở 22, 80, 443
ufw default deny incoming && ufw default allow outgoing
ufw allow 22/tcp && ufw allow 80/tcp && ufw allow 443/tcp
ufw enable

# 3. 2 GB swap cho máy 4 GB RAM
fallocate -l 2G /swapfile && chmod 600 /swapfile && mkswap /swapfile && swapon /swapfile
echo '/swapfile none swap sw 0 0' >> /etc/fstab

# 4. Tự cập nhật bản vá bảo mật của hệ điều hành
apt-get install -y unattended-upgrades && dpkg-reconfigure -plow unattended-upgrades

# 5. Giới hạn nhật ký Docker để không đầy đĩa 60 GB
cat > /etc/docker/daemon.json <<'EOF'
{ "log-driver": "json-file", "log-opts": { "max-size": "10m", "max-file": "5" } }
EOF
systemctl restart docker
```

> [!WARNING]
> **Docker bỏ qua UFW với mọi cổng được publish** (nó tự ghi luật iptables). Vì vậy trong `docker-compose.production.yml` chỉ `caddy` được có mục `ports`; `postgres`, `api`, `web` tuyệt đối không publish cổng. Kiểm bằng cách quét cổng từ một máy bên ngoài (mục 7.3).

### 3.2. `infra/docker-compose.production.yml` (khung & tách tệp bí mật)

Mỗi container nhận **tệp `.env.*` riêng (quyền `600`)** theo nguyên tắc đặc quyền tối thiểu (`TECH-P0-06`) — không dùng chung một tệp `.env.production`:
- `.env.postgres`: `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`.
- `.env.api`: `DATABASE_URL` dùng vai trò ứng dụng `ngheke_api` (thuộc `ngheke_app`, không giữ `POSTGRES_PASSWORD` hay `MIGRATION_DATABASE_URL`), `JWT_*`, `PHONE_*`, `ADMIN_TOTP_SECRET`, `WORKER_SHARED_SECRET`, `WEB_INTERNAL_REVALIDATE_URL`, `WEB_REVALIDATE_SECRET`, khóa R2/OTP/Sentry. Runtime container `api` khóa heap `NODE_OPTIONS="--max-old-space-size=448"`.
- `.env.web`: chỉ chứa `API_INTERNAL_BASE_URL`, `WEB_REVALIDATE_SECRET`, `NEXT_PUBLIC_*`, `SENTRY_DSN` — không chứa bí mật DB/JWT/SĐT.
- `.env.caddy`: `WEB_DOMAIN`, `API_DOMAIN`, `CSP_TILE_ORIGINS`, `CSP_SENTRY_ORIGIN`.
- `.env.migrate` (chỉ đọc nhất thời tại bước 3/5 trong `deploy.sh`): chứa `MIGRATION_DATABASE_URL` có quyền chạy migration.

```yaml
services:
  postgres:
    image: ngheke/postgres:16-postgis-pgvector      # dựng từ infra/postgres/Dockerfile (S0-02)
    restart: unless-stopped
    shm_size: 256mb                                  # mặc định 64 MB gây lỗi bộ nhớ chia sẻ với truy vấn song song
    volumes: [ "pgdata:/var/lib/postgresql/data", "./postgres/postgresql.conf:/etc/postgresql/postgresql.conf:ro" ]
    command: [ "postgres", "-c", "config_file=/etc/postgresql/postgresql.conf" ]
    env_file: .env.postgres
    healthcheck: { test: ["CMD-SHELL", "pg_isready -U $${POSTGRES_USER:-postgres} -d $${POSTGRES_DB:-ngheke}"], interval: 10s, retries: 6 }
    deploy: { resources: { limits: { memory: 1800m } } }
  api:
    image: ghcr.io/<tổ-chức>/ngheke-api:${RELEASE}
    restart: unless-stopped
    env_file: .env.api
    depends_on: { postgres: { condition: service_healthy } }
    volumes: [ "/var/lib/ngheke/backup-status:/backup-status:ro" ]   # dấu thời gian sao lưu cho OpsAlertJob
    healthcheck: { test: ["CMD", "wget", "-qO-", "http://localhost:4000/api/v1/health"], interval: 15s, retries: 4 }
    deploy: { resources: { limits: { memory: 768m } } }
  web:
    image: ghcr.io/<tổ-chức>/ngheke-web:${RELEASE}
    restart: unless-stopped
    env_file: .env.web
    deploy: { resources: { limits: { memory: 512m } } }
  caddy:
    image: caddy:2
    restart: unless-stopped
    env_file: .env.caddy
    ports: [ "80:80", "443:443" ]
    volumes: [ "./caddy/Caddyfile:/etc/caddy/Caddyfile:ro", "caddy_data:/data", "caddy_config:/config" ]
    deploy: { resources: { limits: { memory: 128m } } }
volumes: { pgdata: {}, caddy_data: {}, caddy_config: {} }
```

Ngân sách RAM (4 GB): hệ điều hành ~0,3 GB · PostgreSQL ≤ 1,8 GB (trong đó `shared_buffers` 512 MB) · API ≤ 0,75 GB · web ≤ 0,5 GB · Caddy ~0,05 GB · còn ~0,6 GB cho bộ đệm tệp; swap 2 GB là lưới an toàn, không phải chỗ chạy thường xuyên.

### 3.3. PostgreSQL 16 + PostGIS + pgvector cho VPS 4 GB (`infra/postgres/postgresql.conf`)

```ini
listen_addresses = '*'                 # chỉ trong mạng Docker nội bộ; cổng KHÔNG được publish ra máy chủ
max_connections = 60                   # pool của API tối đa 20; phần còn lại cho sao lưu, migration, quản trị
shared_buffers = 512MB                 # giữ an toàn trong giới hạn container 1800m (tránh OOM khi pg_dump + HNSW)
effective_cache_size = 1536MB
work_mem = 8MB
maintenance_work_mem = 128MB           # dựng chỉ mục HNSW, REFRESH MATERIALIZED VIEW
wal_compression = on
max_wal_size = 2GB
checkpoint_completion_target = 0.9
random_page_cost = 1.1                 # NVMe
effective_io_concurrency = 200
timezone = 'UTC'                       # KT-15; "ngày" theo giờ Việt Nam tính ở ứng dụng
shared_preload_libraries = 'pg_stat_statements'
log_min_duration_statement = 500       # ghi truy vấn chậm hơn 500 ms
```

Sau khi bật `pg_stat_statements`: `CREATE EXTENSION IF NOT EXISTS pg_stat_statements;` một lần, dùng để tìm truy vấn chậm trong tuần đầu.

### 3.4. Caddy: TLS tự động & định tuyến (`infra/caddy/Caddyfile`)

```caddyfile
{$WEB_DOMAIN:ngheke.vn} {
    encode zstd gzip
    header {
        Strict-Transport-Security "max-age=31536000; includeSubDomains"
        X-Content-Type-Options "nosniff"
        X-Frame-Options "DENY"
        Referrer-Policy "strict-origin-when-cross-origin"
        Content-Security-Policy "default-src 'self'; img-src 'self' https://cdn.ngheke.vn {$CSP_TILE_ORIGINS:https://maps.vietmap.vn https://maps.track-asia.com} data: blob:; media-src 'self' https://cdn.ngheke.vn; worker-src 'self' blob:; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'; connect-src 'self' https://api.ngheke.vn {$CSP_TILE_ORIGINS:https://maps.vietmap.vn https://maps.track-asia.com} {$CSP_SENTRY_ORIGIN:https://*.ingest.sentry.io}; frame-ancestors 'none'; base-uri 'self'"
        -Server
    }
    # Chặn webhook ISR từ Internet; chỉ API gọi nội bộ tới http://web:3000/api/revalidate
    @internal_revalidate path /api/revalidate /api/revalidate/*
    respond @internal_revalidate 403
    request_body { max_size 512KB }
    reverse_proxy web:3000
}

www.{$WEB_DOMAIN:ngheke.vn} {
    redir https://{$WEB_DOMAIN:ngheke.vn}{uri} permanent
}

{$API_DOMAIN:api.ngheke.vn} {
    encode zstd gzip
    header {
        Strict-Transport-Security "max-age=31536000; includeSubDomains"
        X-Content-Type-Options "nosniff"
        X-Frame-Options "DENY"
        -Server
    }
    # Ảnh đại diện / ảnh bìa đi qua API để xóa EXIF (15 S5-05) nên cần giới hạn lớn hơn
    handle /api/v1/media/* {
        request_body { max_size 3MB }
        reverse_proxy api:4000
    }
    handle {
        request_body { max_size 512KB }
        reverse_proxy api:4000
    }
}
```

Hai khối `handle` loại trừ nhau ở `api.ngheke.vn` nên mỗi yêu cầu chỉ nhận một giới hạn; `ngheke.vn` chặn công khai `/api/revalidate` (`403`), kẹp `request_body 512KB` và áp `Content-Security-Policy` giữ `worker-src 'self' blob:` & `frame-ancestors 'none'`.

### 3.5. Cloudflare R2 & Gói cấu hình cục bộ miễn phí (`infra/cloudflare/`)

| Bucket / Tệp mẫu | Nội dung | Truy cập |
| :--- | :--- | :--- |
| `ngheke-public` | Ảnh đại diện, ảnh bìa (đã xóa EXIF); khi >10.000 MAU có thể thêm PMTiles bản đồ và phông PBF | Công khai qua tên miền riêng `cdn.ngheke.vn`; CORS chỉ cho phép `GET`/`HEAD` (`infra/cloudflare/r2-public-cors.json`) |
| `ngheke-audio-private` *(Phase 1.5, sau Cổng D)* | Tệp âm thanh bản đầy đủ `.m4a` | Riêng tư hoàn toàn, chỉ cấp qua Presigned GET TTL 15 phút (`infra/cloudflare/r2-private-audio-cors.json`) |
| `infra/cloudflare/` | Gói cấu hình local 0đ (`r2-public-cors.json`, `r2-private-audio-cors.json`, `r2-lifecycle.json`, `pages-_headers`, `README.md`) | Founder tự áp thủ công bằng Wrangler/Dashboard khi mở bucket & trang tĩnh Pages |

- **Không bao giờ** đặt bản sao lưu, dữ liệu riêng tư hay nhật ký lên R2. R2 trong hồ sơ CTIA chỉ được khai cho ảnh công khai và tile bản đồ (`09a` mục 5).
- Khóa truy cập R2 trên VPS chỉ có quyền ghi vào `ngheke-public`; không dùng khóa cấp tài khoản.
- Đặt `Cache-Control: public, max-age=31536000, immutable` cho ảnh (tên tệp ngẫu nhiên nên không bao giờ ghi đè) và cho PMTiles theo phiên bản (`vn-2026-11.pmtiles`).

### 3.6. Sao lưu mã hóa hằng đêm & diễn tập khôi phục

**Nơi lưu**: một dịch vụ lưu trữ đối tượng tương thích S3 **của nhà cung cấp trong nước, khác nhà cung cấp VPS**. Đẩy bản sao lưu toàn bộ DB ra kho ở nước ngoài là chuyển dữ liệu cá nhân xuyên biên giới (quyết định thiết kế số 11 ở `15` mục 0).

`infra/scripts/backup.sh` (cron 02:30 giờ Việt Nam, trước `PurgeJob` 03:15):
- Đọc an toàn `POSTGRES_USER` / `POSTGRES_DB` từ `.env.postgres` (fallback `.env.${DEPLOY_ENV}` ở staging, không dùng `source`).
- Đặt ngưỡng tối thiểu mặc định **`MIN_BACKUP_BYTES=50000`** (50 KB, phù hợp DB nén `-Fc` giai đoạn đầu ~300 truyện vốn chỉ ~80–400 KB, tránh lỗi giả của ngưỡng 1 MB cũ).
- `infra/scripts/rotate-backups.sh` tính thứ trong tuần và ngày đầu tháng bằng **`TZ=Asia/Ho_Chi_Minh`** để khớp đúng giờ cron 02:30 Việt Nam.
- `infra/scripts/deploy.sh` nạp `POSTGRES_USER` từ `.env.postgres` và **fail-closed ở production** nếu thiếu tệp khóa công khai `/etc/ngheke/backup-recipient.txt` trước bước chạy migration.

```bash
#!/usr/bin/env bash
set -euo pipefail
STAMP=$(date -u +%Y-%m-%dT%H%MZ)
OUT="/var/backups/ngheke/ngheke_${STAMP}.dump.age"
# Mã hóa ngay trên đường ống: bản rõ không bao giờ nằm trên đĩa
docker compose -f /opt/ngheke/infra/docker-compose.production.yml exec -T postgres \
  pg_dump -U "$PG_USER" -Fc "$PG_DB" \
  | age -r "$(cat /etc/ngheke/backup-recipient.txt)" > "$OUT"
test "$(stat -c %s "$OUT")" -ge "${MIN_BACKUP_BYTES:-50000}"  # ngưỡng 50 KB cho DB nén giai đoạn đầu
rclone copy "$OUT" "backup-vn:ngheke-backups/production/daily/"  # remote S3 trong nước, cấu hình sẵn
# Giữ 7 bản ngày, 4 bản tuần (Chủ nhật giờ VN), 6 bản tháng (ngày 1 giờ VN) — TZ=Asia/Ho_Chi_Minh
/opt/ngheke/infra/scripts/rotate-backups.sh
rm -f "$OUT"
date -u +%s > /var/lib/ngheke/backup-status/last_success   # OpsAlertJob đọc tệp này
```

- **Khóa giải mã bí mật** (`age` identity) chỉ nằm trong trình quản lý mật khẩu của Founder; VPS chỉ có khóa công khai (`backup-recipient.txt`).
- **Diễn tập khôi phục** (mỗi tháng và bắt buộc ở T−9, T−5, T−72h): tải bản mới nhất về **staging** → `age -d -i <tệp khóa tạm>` → `pg_restore -d ngheke_restore_check` → chạy kiểm:
  ```sql
  SELECT count(*) FROM provinces;                                   -- 34
  SELECT count(*) FROM stories WHERE status = 'PUBLISHED';          -- khớp production
  BEGIN; SELECT wallet_apply((SELECT user_id FROM wallets LIMIT 1), 'DOM_LUA', 1, 'ADMIN_ADJUST', 'TEST', 'x', 'restore-check'); ROLLBACK;
  ```
  → xóa DB tạm và tệp khóa tạm → ghi biên bản vào `docs/qa/khoi-phuc/<ngày>.md` (thời gian khôi phục, kích thước, kết quả kiểm).
- Bản sao lưu vẫn giữ dữ liệu của tài khoản đã xóa tới khi bản đó hết vòng giữ (tối đa 6 tháng). Khi phải khôi phục toàn hệ thống, chạy lại quy trình xóa cho những tài khoản đã xóa sau thời điểm của bản sao lưu (`15` `S6-03`).

### 3.7. Worker kiểm duyệt trên laptop RTX 2080 Super Max-Q (8 GB VRAM) & đường dự phòng

Cài đặt một lần:
```powershell
ollama pull bge-m3
ollama create ngheke-moderator -f C:\dev\nghe-ke\workers\moderator\Modelfile   # model đã chọn ở S0-04, num_ctx 8192, temperature 0
```

Biến môi trường của worker (tệp `.env` cạnh worker, không đồng bộ lên OneDrive): `API_BASE_URL=https://api.ngheke.vn`, `WORKER_SHARED_SECRET`, `LLM_BASE_URL=http://localhost:11434`, `LLM_MODEL=ngheke-moderator`, `EMBEDDING_MODEL=bge-m3`.

Vận hành:
- Chạy worker bằng Task Scheduler của Windows ("At log on", khởi động lại khi lỗi), hoặc mở tay trong hai ca duyệt sáng/tối.
- Trong ca duyệt: cắm sạc, tắt chế độ ngủ, không chạy ứng dụng nặng GPU khác (8 GB VRAM chỉ đủ cho một model 7–8B lượng tử hóa 4-bit).
- `/api/v1/health` trả `worker_last_seen_minutes` để biết worker còn sống.

Đường dự phòng (`MODERATION_FALLBACK_BASE_URL`, `MODERATION_FALLBACK_API_KEY`):
- Dùng gói trả phí có cam kết không dùng dữ liệu để huấn luyện; đặt **hạn mức chi tiêu tháng** trên trang của nhà cung cấp.
- Thử ở T−7 trên staging: tắt worker, đặt `MODERATION_FALLBACK_AFTER_MINUTES=1`, gửi một truyện → có điểm AI trong vài phút, payload không có trường định danh (`15` `S4-04`).
- Production luôn `MODERATION_MODE=SHADOW` cho tới khi đạt điều kiện ở `11` mục 3.3.

### 3.8. Giám sát & cảnh báo

| Lớp | Công cụ | Cấu hình |
| :--- | :--- | :--- |
| Kiểm tra sống từ bên ngoài | Một dịch vụ kiểm tra sống miễn phí | Gọi `https://api.ngheke.vn/api/v1/health` và `https://ngheke.vn` mỗi phút; báo qua ứng dụng điện thoại khi 2 lần liên tiếp lỗi |
| Lỗi ứng dụng | Sentry (3 dự án: api, web, mobile) | `sendDefaultPii: false`; `beforeSend` xóa header xác thực, thân yêu cầu, tọa độ, số điện thoại (`15` `S6-05`); gắn `release` theo thẻ phiên bản; tải source map qua EAS |
| Ngưỡng nghiệp vụ | `OpsAlertJob` trong API, 15 phút/lần | Hàng duyệt chờ > 12 giờ; báo cáo "liên quan đến tôi" chưa xử lý > 30 phút; 5xx > 2% trong 5 phút; sao lưu cũ hơn 26 giờ; đĩa > 80% |
| Chi phí | Kiểm tay mỗi sáng tuần đầu | Cước OTP, chi phí model dự phòng, hóa đơn R2 |

Kiểm đầu-cuối ở T−5: tắt container `api` trên staging → nhận cảnh báo trên điện thoại trong 3 phút.

### 3.9. Bí mật (Tách riêng theo container, quyền `600`)

| Bí mật | Nơi lưu | Ghi chú |
| :--- | :--- | :--- |
| `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB` | `.env.postgres` trên VPS (quyền `600`) + trình quản lý mật khẩu | Chỉ container `postgres` và script `backup.sh`/`deploy.sh` đọc |
| `MIGRATION_DATABASE_URL` | `.env.migrate` trên VPS (quyền `600`) | Chỉ truyền nhất thời cho bước 3/5 trong `deploy.sh`; không đưa vào `.env.api` |
| `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `ADMIN_TOTP_SECRET` | `.env.api` trên VPS (quyền `600`) + trình quản lý mật khẩu | Lộ thì xoay ngay và thu hồi mọi refresh token (9.2 mục 8) |
| `PHONE_ENCRYPTION_KEY`, `PHONE_HASH_PEPPER` | `.env.api` trên VPS (quyền `600`) + trình quản lý mật khẩu | **Không xoay tùy tiện**: mất hoặc đổi khóa là không giải mã được số điện thoại đã lưu, kể cả bản trong kho lưu trữ tuân thủ |
| `WEB_REVALIDATE_SECRET` | `.env.api` & `.env.web` trên VPS (quyền `600`) | Dùng riêng cho webhook nội bộ `http://web:3000/api/revalidate` (đã chặn `403` ngoài Caddy) |
| `WORKER_SHARED_SECRET` | `.env.api` + máy Founder | Xoay mỗi quý |
| `APP_REVIEW_CODE_HASH` | `.env.api` trên VPS | Chỉ lưu bản băm; mã gốc ghi trong App Review Notes |
| Khóa R2, khóa kho sao lưu, khóa model dự phòng, khóa ZNS/OTP | `.env.api` / cấu hình `rclone` | Quyền tối thiểu; bật/tắt dự phòng SMS qua `OTP_FALLBACK_SMS_ENABLED` |
| `WEB_DOMAIN`, `API_DOMAIN`, `CSP_TILE_ORIGINS` | `.env.caddy` trên VPS (quyền `600`) | Không chứa bất kỳ bí mật DB/JWT/SĐT nào |
| Khóa SSH triển khai | GitHub Actions secrets | Chỉ quyền chạy `deploy.sh` |
| Khóa giải mã sao lưu (`age` identity) | **Chỉ** trình quản lý mật khẩu | Không bao giờ lên VPS production |

---

## 4. Mạch (b): Pháp Lý Tự Làm 100%

### 4.1. Lịch nộp và bằng chứng cần lưu

| Hạng mục | Tuần | Đầu vào lấy từ | Bằng chứng lưu | Nếu trễ |
| :--- | :--- | :--- | :--- | :--- |
| Nhãn hiệu 3 nhóm | Đã nộp ở Sprint 0–1 | `09a` mục 2 | Số đơn, ngày ưu tiên | Không chặn G |
| Thành lập Công ty TNHH MTV | T−12 | `09a` mục 3 | GPKD điện tử | Lùi toàn bộ mạch (b) và (c) |
| Hậu thành lập (dấu, chữ ký số, ngân hàng, thuế điện tử, quyết định giám đốc không lương) | T−11 | `09a` mục 3 bước 3 | Ảnh chụp, hợp đồng | — |
| D-U-N-S | T−11 → T−9 | GPKD, tên tiếng Anh thống nhất | Email cấp mã | Mục 2.3 |
| Tên miền `.vn` đứng tên công ty | T−11 → T−10 | GPKD | Giấy chứng nhận tên miền | Chặn hồ sơ MXH |
| Hợp đồng VPS + kho sao lưu đứng tên công ty | T−11 | GPKD | Hợp đồng, hóa đơn | Chặn hồ sơ MXH |
| Zalo OA + mẫu ZNS OTP | T−11 → T−8 | GPKD | Mã mẫu đã duyệt | Mục 2.3 |
| 3 văn bản `phap-ly/` đã điền và công khai | T−8 | `phap-ly/*` | Đường dẫn công khai, phiên bản `1.0` | Chặn hồ sơ MXH và Store |
| Thông báo MXH (Mẫu 20) + hồ sơ Giấy phép | T−6 | `09a` mục 4 | Biên nhận, mã hồ sơ | Lùi G |
| Mẫu 21 + mã biểu tượng | ≤ T−1 | — | Tệp Mẫu 21, đoạn mã nhúng | **No-Go** |
| DPIA + CTIA | Soạn T−5 → T−3, nộp T−2 | `09` mục 4.2, `09a` mục 5, 4.3 dưới đây | Biên nhận bưu điện/cổng, bản chụp hồ sơ | Hạn cứng: ngày mở beta + 60 ngày |
| Tờ khai GTGT quý (0 đồng) | Theo quý | `09a` mục 3 bước 3 | Biên nhận điện tử | Phạt chậm nộp |

**Hồ sơ cá nhân** (CCCD, bằng đại học, GPKD có địa chỉ nhà riêng) **không** đưa vào repo Git. Lưu trong thư mục mã hóa hoặc trình quản lý mật khẩu.

### 4.2. Kiểm tra mã ngành trước khi nộp hồ sơ công ty

Hệ thống ngành kinh tế Việt Nam đã được thay bằng Quyết định 36/2025/QĐ-TTg (hiệu lực 15/11/2025, thay Quyết định 27/2018). Cổng đăng ký kinh doanh đánh dấu các mã đã đổi hoặc bị xóa và **chặn hồ sơ dùng mã cũ**. Tài liệu `09` và `09a` ghi mã `6312`, `6311` cùng các mã phụ. Trước khi nộp ở T−12: mở bước chọn ngành trên `dangkykinhdoanh.gov.vn`, xác nhận từng mã còn hiệu lực và nội dung "Thiết lập mạng xã hội; cung cấp dịch vụ mạng xã hội" vẫn thuộc mã được chọn. Nếu mã đã đổi, sửa `09`, `09a` trước rồi mới nộp.

### 4.3. Danh sách bên nhận dữ liệu ở nước ngoài cho hồ sơ CTIA (Phase 1A)

| Bên nhận | Dữ liệu | Mục đích |
| :--- | :--- | :--- |
| Google LLC, Apple Inc. | Định danh đăng nhập | Xác thực OAuth |
| Functional Software, Inc. (Sentry) | Thông tin lỗi đã bỏ định danh | Sửa lỗi |
| Cloudflare, Inc. | Ảnh công khai (đã xóa EXIF); và nếu dùng PMTiles R2 (>10k MAU) thì thêm địa chỉ IP và ô bản đồ | Phân phối ảnh (và bản đồ khi mở rộng) |
| 650 Industries, Inc. (Expo) | Mã thông báo đẩy của thiết bị, nội dung thông báo | Gửi thông báo đẩy |
| Nhà cung cấp model dự phòng | Văn bản truyện ẩn danh (không định danh, không tọa độ gốc) | Kiểm duyệt khi máy local vắng |

Hai dòng in đậm/Expo là bổ sung của bản 1.1 so với `09a` mục 5 ban đầu (đã cập nhật vào `09a` và Chính sách quyền riêng tư).

---

## 5. Mạch (c): Store Readiness

### 5.1. Tài khoản

| Tài khoản | Phương án chính | Phương án dự phòng |
| :--- | :--- | :--- |
| Apple Developer | Loại **tổ chức** sau khi có D-U-N-S (T−9) | Tài khoản cá nhân mở từ Sprint 0, chuyển loại sau G |
| Google Play Console | Loại **tổ chức** (miễn thử nghiệm kín 12 người × 14 ngày) | Tài khoản cá nhân; beta kín 4 tuần với 50–150 người đã đủ điều kiện |
| Expo (EAS) | Tổ chức trên Expo | — |

### 5.2. Cấu hình app phải kiểm trước khi nộp

**iOS**
- `ITSAppUsesNonExemptEncryption = false` trong `app.config.ts` (chỉ dùng HTTPS/TLS của hệ điều hành).
- Chỉ `NSLocationWhenInUseUsageDescription`, có bản tiếng Việt và tiếng Anh: *"Nghe Kể dùng vị trí khi bạn bấm Quét quanh đây để mở khóa miễn phí các câu chuyện quanh bạn. Vị trí của bạn không hiển thị với ai."*
- Bật Sign in with Apple, Push Notifications, Associated Domains (`applinks:ngheke.vn`).
- Không có `UIBackgroundModes` liên quan tới vị trí.

**Android**
- Quyền: `ACCESS_FINE_LOCATION`, `ACCESS_COARSE_LOCATION`, `POST_NOTIFICATIONS`, `INTERNET`. Không có `ACCESS_BACKGROUND_LOCATION` → không phải nộp tờ khai quyền vị trí nền.
- App Links: `assetlinks.json` khớp SHA-256 của khóa ký Play App Signing (không phải khóa tải lên).
- `targetSdkVersion` đạt mức Google yêu cầu tại thời điểm nộp; xem cảnh báo tương thích trang bộ nhớ 16 KB trên Play Console trước khi nộp.

### 5.3. Khai báo dữ liệu (*App Privacy* & *Data Safety*) — Phase 1A

Mọi câu trả lời phải khớp từng mục với Chính sách quyền riêng tư; khai lệch với hành vi thật là lý do từ chối phổ biến.

| Loại dữ liệu | Thu thập | Bắt buộc? | Gắn danh tính | Dùng để theo dõi | Mục đích |
| :--- | :---: | :---: | :---: | :---: | :--- |
| Tên, email (từ Google/Apple) | Có | Tùy chọn (đọc thử không cần tài khoản) | Có | Không | Chức năng app, quản lý tài khoản |
| Số điện thoại | Có | Tùy chọn (chỉ khi đăng bài, bình luận) | Có | Không | Tuân thủ pháp luật, chống gian lận |
| Vị trí chính xác (khi đang dùng) | Có | Tùy chọn (vẫn mở được bằng Đốm Lửa) | Có (chỉ 1 dòng lần quét gần nhất) | Không | Chức năng app, chống giả mạo |
| Ảnh (đại diện, bìa — đã xóa EXIF) | Có | Tùy chọn | Có | Không | Chức năng app |
| Nội dung người dùng tạo (truyện, bình luận, báo cáo) | Có | Tùy chọn | Có | Không | Chức năng app |
| Mã thiết bị (mã thông báo đẩy) | Có | Tùy chọn | Có | Không | Chức năng app |
| Tương tác sản phẩm (mở truyện, đọc xong) | Có (nội bộ) | Có | Có | Không | Phân tích nội bộ |
| Nhật ký lỗi (đã bỏ định danh) | Có | Có | Không | Không | Chẩn đoán |

- Câu hỏi theo dõi (ATT) trên iOS: **Không**. Phase 1A không có SDK quảng cáo.
- Phân loại độ tuổi: trả lời bảng câu hỏi của Apple và IARC (Google) trung thực về nội dung do người dùng tạo và chủ đề kỳ bí nhẹ; kết quả mong đợi 16+ trên Apple, Teen trên Google. Điều khoản yêu cầu đủ 16 tuổi.
- URL bắt buộc: Chính sách quyền riêng tư `https://ngheke.vn/phap-ly/chinh-sach-quyen-rieng-tu`; xóa tài khoản `https://ngheke.vn/xoa-tai-khoan`; hỗ trợ (email liên hệ).

### 5.4. *App Review Notes* (dán nguyên văn)

**Tiếng Anh** (bản nộp cho người thẩm định):

```text
Nghe Ke is a location-based storytelling social network for Vietnam. Every story shows a free 20% preview.
The rest can be unlocked for free by physically visiting the place in Vietnam (GPS, "When In Use" only),
or remotely from anywhere using free in-app points called "Dom Lua" (earned from daily quests).
This version has NO purchases, NO subscriptions and NO ads.

DEMO ACCOUNT (reviewers are outside Vietnam, so GPS unlocking is not possible for you):
1. Open the "Ho So" (Profile) tab. The sign-in sheet appears.
2. Tap the link "Dang nhap tai khoan tham dinh (App Review)" at the bottom of the sheet.
3. Email: reviewer@ngheke.vn
   Review code: <MÃ THẨM ĐỊNH>
The account is phone-verified and has 200 Dom Lua (enough for 10 unlocks).

WHAT TO TRY
- Map tab: browse stories across Vietnam; tap a pin to read the 20% preview.
- Tap "Dung 20 Dom Lua" (Use 20 Dom Lua) to unlock the full story.
- Location: requested only when you tap "Quet quanh day" (Scan nearby). Declining still allows
  browsing, previews and unlocking with Dom Lua.

USER-GENERATED CONTENT (Guideline 1.2)
- Every story, comment and profile has a "..." menu with "Bao cao" (Report) and "Chan" (Block).
- Reports are reviewed within 24 hours; reports about a person's home or business hide the story immediately.
- All submitted stories are reviewed by a human before they appear publicly.
- Users must accept the Terms of Use (which prohibit objectionable content) before creating an account.
- Contact: <EMAIL HỖ TRỢ>

ACCOUNT DELETION (Guideline 5.1.1(v))
Profile tab -> gear icon (Settings) -> "Xoa tai khoan" (Delete account).
```

**Tiếng Việt** (bản lưu nội bộ, dùng khi trao đổi với người thẩm định hoặc khi nộp cho đối tác trong nước):

```text
Nghe Kể là mạng xã hội kể chuyện gắn với địa điểm ở Việt Nam. Mỗi truyện cho đọc thử miễn phí 20%.
Phần còn lại mở miễn phí khi người dùng đến tận nơi (GPS, chỉ khi đang dùng ứng dụng), hoặc mở từ xa
bằng điểm thưởng miễn phí "Đốm Lửa" kiếm từ nhiệm vụ hằng ngày.
Phiên bản này KHÔNG có mua hàng, KHÔNG có gói thuê bao, KHÔNG có quảng cáo.

TÀI KHOẢN THẨM ĐỊNH (người thẩm định ở ngoài Việt Nam nên không mở khóa bằng GPS được):
1. Mở tab "Hồ Sơ" — tấm đăng nhập hiện ra.
2. Chạm liên kết "Đăng nhập tài khoản thẩm định (App Review)" ở cuối tấm.
3. Email: reviewer@ngheke.vn — Mã thẩm định: <MÃ THẨM ĐỊNH>
Tài khoản đã xác thực số điện thoại và có sẵn 200 Đốm Lửa (đủ mở 10 truyện).

NỘI DUNG DO NGƯỜI DÙNG TẠO: mọi truyện, bình luận, hồ sơ có menu "⋯" với "Báo cáo" và "Chặn";
báo cáo được xử lý trong 24 giờ; báo cáo liên quan nhà ở hoặc cơ sở kinh doanh làm truyện tạm ẩn ngay;
mọi truyện được người kiểm duyệt trước khi hiển thị; người dùng phải đồng ý Điều khoản trước khi tạo tài khoản.

XÓA TÀI KHOẢN: tab Hồ Sơ → biểu tượng bánh răng → "Xóa tài khoản".
```

### 5.5. Quy trình tài khoản thẩm định (mỗi lần nộp bản mới)

1. Chạy `pnpm tsx tools/seed-reviewer-account.ts --reset` → tài khoản `app_reviewer` (`reviewer@ngheke.vn`) có lại đúng 200 Đốm Lửa, đã xác thực số điện thoại.
2. Đặt `APP_REVIEW_LOGIN_ENABLED=true` trên production, khởi động lại `api`.
3. Tự đăng nhập thử trên một máy sạch theo đúng các bước trong App Review Notes.
4. Nộp bản. Khi cả hai Store duyệt xong: `APP_REVIEW_LOGIN_ENABLED=false`, gỡ mọi truyện/bình luận tài khoản thẩm định đã gửi.

### 5.6. Tài sản trang cửa hàng

- Ảnh chụp: đúng nhóm kích thước màn hình App Store Connect đang bắt buộc lúc nộp; Google tối thiểu 2 ảnh điện thoại, ảnh đồ họa nổi bật 1024×500, biểu tượng 512×512.
- Ảnh chụp **không** được hiện điểm truyện gần nhà riêng của Founder hay bất kỳ ai; dùng khu vực Hồ Gươm, Hội An.
- Mô tả tiếng Việt (và bản tiếng Anh); danh mục chính *Sách*, danh mục phụ *Du lịch*.
- Không nhắc tới Xu Vàng, VIP, nhuận bút ở bất kỳ đâu trong trang cửa hàng của bản 1A.

### 5.7. Rủi ro từ chối thường gặp & đã phòng sẵn

| Điều khoản | Rủi ro | Đã phòng bằng |
| :--- | :--- | :--- |
| Apple 1.2 — UGC | Thiếu báo cáo/chặn/lọc/liên hệ | `S5-04`, kiểm duyệt trước, email hỗ trợ |
| Apple 2.1 — Hoàn chỉnh | Người thẩm định không dùng được tính năng chính | Tài khoản thẩm định 200 Đốm Lửa |
| Apple 2.3.1 — Tính năng ẩn | Lối đăng nhập ẩn | Liên kết nhìn thấy được, mô tả trong ghi chú (`15` `S6-07`) |
| Apple 4.8 — Đăng nhập | Có Google mà không có Apple | Sign in with Apple |
| Apple 5.1.1 — Dữ liệu | Đòi số điện thoại khi chưa cần | Chỉ hỏi khi đăng bài/bình luận, có giải thích lý do pháp lý |
| Apple 5.1.1(v) — Xóa tài khoản | Thiếu trong app | Cài đặt → Xóa tài khoản |
| Google — Data safety | Khai lệch hành vi | Bảng 5.3 khớp Chính sách quyền riêng tư |
| Google — Xóa tài khoản | Thiếu URL web | `/xoa-tai-khoan` |

---

## 6. Mạch (d): Nội Dung Mồi & Kênh Tăng Trưởng

### 6.1. Nhịp nội dung mồi (kịch bản 25 giờ, 5 giờ/tuần ≈ 15 truyện/tuần)

| Mốc | Lũy kế | Ghi chú |
| :--- | :---: | :--- |
| Hết Sprint 0 (tuần 3) | 45 | Gồm 20 mẫu "đạt" cho bộ đề chuẩn kiểm duyệt |
| Hết Sprint 2 (tuần 10) | 150 | Xong cụm dày thứ nhất (nơi Founder ở) |
| T−12 (tuần 15) | 195 | Cụm dày thứ hai đang làm |
| **T−7 (tuần 20)** | **300** | Đủ 34 tỉnh/thành theo `12` mục 2.2; giờ mồi chuyển sang lập trình |
| G + 8 tuần | 500 | Ưu tiên tỉnh có nhiều lượt quét trả về 0 truyện |

### 6.2. Cổng A và Cổng B

- **Cổng A** (`13` mục 1) xét ở tuần 6–7, trước khi đầu tư sâu vào Sprint 2–3. Không đạt → đổi cách kể chuyện trên kênh, chưa mở rộng code.
- **Cổng B** xét ở `T−24h`, là một phần của mục 7.

### 6.3. Gói nội dung ra mắt (soạn xong ở T−2, lên lịch ở T−1)

- 5 video ngắn: 1 video giới thiệu 20 giây + 4 truyện ở 4 vùng (Hà Nội, Huế, Hội An – Đà Nẵng, TP.HCM), mỗi video dẫn về `/truyen/[slug]`.
- Thư cho danh sách chờ, chia 3 đợt cách nhau 20 phút (tránh dồn OTP).
- Tin nhắn riêng cho nhóm Người Giữ Lửa sáng lập.
- Chuỗi "truyện đầu tiên ở tỉnh của bạn" cho tuần đầu.

---

## 7. Bảng Go / No-Go (Họp Tự Rà Soát Lúc `T−24h`)

Ghi kết quả từng dòng vào `docs/qa/golive-quyet-dinh.md` kèm bằng chứng (ảnh chụp, đầu ra lệnh).

### 7.1. Chủ quyền & pháp lý — không thương lượng
- [ ] Trên bản build chính thức của cả iOS và Android: **"Quần đảo Hoàng Sa (Việt Nam)"** và **"Quần đảo Trường Sa (Việt Nam)"** hiển thị rõ ở zoom 4, 6, 8, 10, 12, 14, 16, với cả nền *Đêm Phố Cổ* và *Giấy Dó*; vùng Biển Đông không có đường ranh giới hay tên gọi trái quy định. Ảnh chụp lưu ở `docs/qa/`.
- [ ] Có GPKD Công ty TNHH MTV và **Giấy xác nhận thông báo cung cấp dịch vụ MXH (Mẫu 21)**; biểu tượng xác nhận hiện trên footer web và trang Giới thiệu trong app.
- [ ] Ba văn bản `phap-ly/` và trang `/xoa-tai-khoan` công khai, đủ tên công ty, mã số thuế, địa chỉ, người chịu trách nhiệm nội dung, email, điện thoại; không còn ô `[…]` nào.
- [ ] Hồ sơ DPIA + CTIA đã nộp (hoặc đã ký đóng dấu và còn trong hạn 60 ngày tính từ ngày mở beta), danh sách bên nhận khớp mục 4.3.
- [ ] Bản 1A **không có** SDK thanh toán, SDK quảng cáo, giao diện Xu Vàng/VIP/Ngọc Kể (soát `package.json` và tìm chuỗi trong mã).
- [ ] Xác thực số điện thoại chạy bằng ZNS thật; ô xác nhận đủ 16 tuổi hoạt động.

### 7.2. Kỹ thuật & chất lượng
- [ ] Trên commit phát hành: `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm test:pg`, `pnpm check:restricted`, `pnpm check:deps`, `launch-readiness.e2e` đều xanh.
- [ ] Beta ≥ 50 người, tỷ lệ phiên không lỗi ≥ 99,0%, ≥ 60% người mới mở khóa được ít nhất 1 truyện trong phiên đầu (Cổng B).
- [ ] Thử tải 10.000 truyện: bản đồ và cụm ghim < 1,2 giây trên 4G, đọc thử < 300 ms (PRD mục 5).
- [ ] Checklist `08` mục 5.1–5.4 đã ký trong `docs/qa/s6-06-bien-ban-nghiem-thu.md`.
- [ ] Bộ đề chuẩn kiểm duyệt đạt ngưỡng `11` mục 9.3 với prompt và model đang chạy.

### 7.3. Bảo mật & dữ liệu
- [ ] Quét cổng từ máy bên ngoài: chỉ 22, 80, 443 mở; 5432 đóng.
- [ ] API kết nối DB bằng vai trò `ngheke_app` (không phải superuser); thử `UPDATE wallet_ledger_entries` bằng vai trò này bị từ chối.
- [ ] Quét bí mật trong lịch sử Git (gitleaks hoặc tương đương): không có khóa thật.
- [ ] Khôi phục thử bản sao lưu production trong 7 ngày gần nhất đạt (3.6).
- [ ] Xóa một tài khoản thử trên production: dữ liệu cá nhân sạch, có đúng một bản lưu trữ tuân thủ (`15` `S6-03`).
- [ ] `APP_REVIEW_LOGIN_ENABLED=false` sau khi Store duyệt xong.

### 7.4. Vận hành
- [ ] Worker kết nối production, `MODERATION_MODE=SHADOW`; đường dự phòng đã thử; hạn mức chi tiêu model dự phòng đã đặt.
- [ ] Cảnh báo đầu-cuối đã thử (3.8); dịch vụ kiểm tra sống đang chạy.
- [ ] TTL DNS = 300 giây; đã diễn tập quay lui bản triển khai (`deploy.sh --rollback`).
- [ ] Số dư ZNS đủ ≥ 2.000 lượt xác thực; kênh SMS dự phòng có giới hạn chi.
- [ ] Founder rảnh trọn ngày G và có mặt ít nhất 3 ca/ngày trong 7 ngày sau.

### 7.5. Nội dung & Store
- [ ] ≥ 300 truyện mồi trên production; mỗi tỉnh/thành ≥ 4 truyện; vùng lõi Hà Nội và TP.HCM mỗi nơi ≥ 60 truyện (`12` mục 2); kiểm ngẫu nhiên 15 truyện không lỗi cắt đọc thử.
- [ ] Cả App Store và Google Play đã duyệt, đang chờ nhà phát triển phát hành.
- [ ] Gói nội dung ra mắt (6.3) đã lên lịch.

### 7.6. Quy tắc quyết định
- Bất kỳ dòng nào ở **7.1 hoặc 7.3** chưa đạt → **No-Go**.
- Dòng ở 7.2, 7.4, 7.5 chưa đạt → No-Go, trừ khi ghi rõ ngoại lệ, lý do và biện pháp bù trong `golive-quyet-dinh.md` (ví dụ: 290 thay vì 300 truyện mồi, có lịch bù trong tuần đầu).

---

## 8. Kịch Bản Cutover

### 8.1. `T−72h` (thứ Bảy trước G)

1. **Đóng băng**: gắn thẻ `v1.0.0-rc.N` trên commit đã qua mục 7.2. Từ đây chỉ nhận bản vá P0.
2. **Triển khai RC lên production**:
   ```bash
   ssh deploy@<vps> 'cd /opt/ngheke && ./infra/scripts/deploy.sh v1.0.0-rc.N'
   # deploy.sh: kéo image → sao lưu nhanh trước migration → chạy migration → khởi động api → kiểm /health → khởi động web
   docker compose exec postgres psql -U postgres -d ngheke -c "SELECT version, applied_at FROM schema_migrations ORDER BY applied_at;"
   ```
3. **Kiểm dữ liệu mồi**:
   ```sql
   SELECT count(*) FROM stories WHERE status = 'PUBLISHED';                         -- >= 300
   SELECT count(*) FROM map_province_clusters;                                       -- 34
   SELECT p.code, p.name, count(s.id) AS n
     FROM provinces p LEFT JOIN stories s ON s.province_code = p.code AND s.status = 'PUBLISHED'
    GROUP BY p.code, p.name HAVING count(s.id) < 4;                                  -- 0 dòng
   ```
4. **Sao lưu mốc** `pre-golive-baseline` và **khôi phục thử** lên staging (3.6).
5. **Trang Giới thiệu trong app** tải nội dung từ `https://ngheke.vn/gioi-thieu`, nên biểu tượng Mẫu 21 gắn trên web là hiện trong app mà không cần bản build mới. Chuẩn bị sẵn đoạn mã nhúng.
6. Kiểm TTL DNS đã là 300 giây (đặt từ T−5).

### 8.2. `T−24h` (thứ Hai)

1. **Họp Go/No-Go** theo mục 7; ghi quyết định.
2. Kiểm hạn chứng chỉ TLS: `echo | openssl s_client -connect api.ngheke.vn:443 2>/dev/null | openssl x509 -noout -enddate`.
3. Kiểm số dư ZNS, hạn mức SMS dự phòng, hạn mức model dự phòng.
4. Chuẩn bị thiết bị: một iPhone và một Android đã **gỡ bản beta**, sạc đầy; laptop cắm sạc, Ollama sẵn sàng.
5. Đặt sẵn tin nhắn cho danh sách chờ (3 đợt) và bài đăng mạng xã hội.

### 8.3. Ngày G (thứ Ba) — `T−4h` → `T+6h`

| Giờ | Mốc | Hành động | Kiểm chứng đạt |
| :---: | :---: | :--- | :--- |
| **06:00** | `T−4h` | Kiểm sức khỏe: `docker compose ps`, `df -h`, `free -m`, `curl -s https://api.ngheke.vn/api/v1/health`; Sentry 24 giờ qua; tệp `backup-status/last_success` của đêm qua | Mọi container `healthy`; đĩa < 50%; sao lưu đêm qua thành công; không có lỗi mới |
| **06:15** | `T−3h45` | Sao lưu thủ công: `./infra/scripts/backup.sh --label pre-golive-dday` | Tệp đã lên kho trong nước, kích thước xấp xỉ bản mốc |
| **06:30** | `T−3h30` | **Migration + triển khai bản chính thức**: `./infra/scripts/deploy.sh v1.0.0` (cùng commit với RC; chỉ khác nếu có bản vá P0 sau `T−72h`). Thứ tự trong script: kéo image → migration (`node dist/migrate.js`, mỗi tệp một giao dịch, từ chối nếu checksum đổi) → khởi động `api` → chờ `/health` → khởi động `web` | `/health.version = v1.0.0`; `schema_migrations` không đổi so với RC (hoặc chỉ thêm migration tương thích ngược); trang chủ trả 200 |
| **07:00** | `T−3h` | **Gắn biểu tượng xác nhận Mẫu 21** lên footer web và trang `/gioi-thieu`; dựng sẵn trang `/tai-ung-dung` nhưng chưa liên kết | Bấm biểu tượng mở đúng trang xác nhận; trang Giới thiệu trong app hiện biểu tượng |
| **07:15** | `T−2h45` | **Bật worker chế độ Bóng**: trên laptop chạy Ollama và `pnpm --filter moderator start`; kiểm `MODERATION_MODE=SHADOW` trên server; gửi 1 truyện thử bằng tài khoản Admin | `worker_last_seen_minutes = 0`; truyện thử có điểm AI trong ≤ 60 giây và nằm trong hàng duyệt tay |
| **07:30** | `T−2h30` | **Phát hành trên Store**: App Store Connect → *Release This Version*; Play Console → *Publish changes* (managed publishing) | Trạng thái *Ready for Distribution* / đã phát hành; chờ 30–90 phút để lan khắp hệ thống |
| **08:30** | `T−1h30` | **Smoke test đầu-cuối trên iPhone và Android thật, cài từ Store công khai**:<br/>1. Khách: mở app → bản đồ → kiểm hai quần đảo ở zoom 4, 8, 12, 16 → đọc thử một truyện.<br/>2. Đăng nhập Apple (iOS) và Google (Android) → điểm danh +5.<br/>3. Mở một truyện bằng 20 Đốm Lửa.<br/>4. Ra một **địa danh công cộng** gần nhất có truyện mồi → Quét quanh đây → Bỏ túi → bật chế độ máy bay → đọc lại.<br/>5. Xác thực số điện thoại thật bằng ZNS → gửi 1 bình luận ở tầng Cảm nhận chung.<br/>6. Gửi 1 truyện thử → duyệt trên `/admin/queue` bằng trình duyệt điện thoại → nhận thông báo đẩy.<br/>7. Báo cáo và chặn một tài khoản thử.<br/>8. Xóa tài khoản thử trong Cài đặt | Cả 8 bước đạt trên cả hai nền tảng; Sentry 0 lỗi mới. Gỡ truyện và bình luận thử ngay sau đó |
| **09:30** | `T−0h30` | **Quyết định Go cuối**: smoke test có lỗi P0 → **không công bố**. App đã có trên Store nhưng chưa ai được thông báo; xử lý theo mục 9 rồi chọn giờ G mới | Ghi quyết định vào `golive-nhat-ky.md` |
| **10:00** | **G** | Trang chủ chuyển sang nút tải App Store / Google Play + mã QR; gửi đợt 1 danh sách chờ; nhắn nhóm Người Giữ Lửa sáng lập | Nút tải mở đúng trang cửa hàng |
| **10:20** | `T+0h20` | Gửi đợt 2 danh sách chờ | Tỷ lệ gửi OTP thành công ≥ 98% |
| **10:40** | `T+0h40` | Gửi đợt 3 | CPU < 60%, RAM < 85% |
| **11:00** | `T+1h` | Đọc số lần 1: lượt đăng ký, OTP gửi/thành công, 5xx, độ trễ p95, RAM, hàng duyệt, Sentry | Không chạm ngưỡng ở 9.1 |
| **11:30** | `T+1h30` | Đăng video ra mắt 1 | Liên kết mở đúng `/truyen/[slug]` với ảnh xem trước đẹp |
| **12:00** | `T+2h` | **Ca duyệt 1**: hàng truyện, hàng báo cáo (ưu tiên "liên quan đến tôi"); trả lời đánh giá trên Store | Hàng báo cáo khẩn = 0 |
| **14:00** | `T+4h` | Đọc số lần 2; so với ngưỡng quay lui ở 9.1; kiểm chi phí OTP từ sáng | Không chạm ngưỡng |
| **16:00** | `T+6h` | **Chốt cửa sổ trọng điểm**: giữ hay quay lui; ghi `docs/qa/golive-nhat-ky.md` (số liệu, sự cố, quyết định, việc cho ngày mai) | Quyết định đã ghi |

Sau cửa sổ trọng điểm: 19:30 đăng video 2; 22:00 ca duyệt tối, xem Sentry và chỉ số `/admin/metrics`, bảo đảm hàng chờ quá 12 giờ = 0.

### 8.4. Lệnh dùng trong ngày

```bash
./infra/scripts/deploy.sh <tag>              # triển khai (có sao lưu nhanh trước migration)
./infra/scripts/deploy.sh --rollback <tag>   # quay về image cũ, KHÔNG chạy migration ngược
./infra/scripts/backup.sh --label <nhãn>     # sao lưu thủ công
docker compose logs --since 15m api | grep -E '"level":(50|60)'   # lỗi 15 phút gần nhất
docker stats --no-stream
docker compose exec postgres psql -U postgres -d ngheke -c \
  "SELECT pid, now()-query_start AS dur, state, left(query,80) FROM pg_stat_activity WHERE state <> 'idle' ORDER BY dur DESC LIMIT 10;"
```

---

## 9. Quay Lui & Ứng Phó Khẩn Cấp

### 9.1. Ngưỡng kích hoạt

| Tín hiệu | Ngưỡng | Hành động |
| :--- | :--- | :--- |
| HTTP 5xx | > 2% trong 5 phút | 9.2 mục 2 |
| Độ trễ p95 của API | > 2 giây trong 15 phút | 9.2 mục 3 |
| Tỷ lệ phiên không lỗi trên app | < 98% trong 2 giờ | 9.2 mục 4 |
| RAM | > 90% hoặc swap dùng liên tục | 9.2 mục 3 |
| OTP thất bại | > 10% trong 30 phút | 9.2 mục 5 |
| Hàng duyệt | Có bài chờ > 12 giờ | 9.2 mục 6 |
| Nghi lộ dữ liệu | Bất kỳ dấu hiệu nào | 9.4 mục c — ngay lập tức |

### 9.2. Kịch bản kỹ thuật

| # | Tình huống | Dấu hiệu | Xử lý ngay | Lưu ý |
| :-- | :--- | :--- | :--- | :--- |
| 1 | **Migration lỗi** | `deploy.sh` dừng ở bước migration | Mỗi tệp migration chạy trong một giao dịch nên lỗi là tự rollback; `deploy.sh` dừng **trước** khi khởi động lại `api`, bản cũ vẫn chạy. Sửa migration, chạy lại | Trong 2 tuần quanh G không viết migration xóa/đổi tên cột (chỉ "mở rộng": thêm cột cho phép `NULL`, thêm bảng). Migration chạy được nhưng làm hỏng dữ liệu: ưu tiên migration sửa tiến; chỉ khôi phục từ bản sao lưu nhanh trước migration khi không sửa tiến được (mất dữ liệu ghi sau thời điểm đó) |
| 2 | **5xx diện rộng sau triển khai** | Ngưỡng 9.1 hoặc `/health` trả 503 | `deploy.sh --rollback <tag trước>` (dưới 5 phút) | Chỉ quay được vì migration tương thích ngược ít nhất một phiên bản |
| 3 | **Quá tải VPS** | CPU/RAM cao, p95 > 2 giây | Theo thứ tự: (a) tìm truy vấn chậm bằng `pg_stat_activity`, `pg_stat_statements`; (b) tăng đệm `map-cache` từ 30 lên 120 giây, hạ số ghim tối đa xuống 150; (c) tạm dừng `TrendingJob`; (d) siết giới hạn tần suất nhóm `read`; (e) nâng VPS lên 4 vCPU / 8 GB (thường 10–20 phút gián đoạn — báo trên trang Facebook trước) | Ghi lại để quyết định nâng cấp lâu dài (`14` mục 2.2) |
| 4 | **App lỗi giao diện/logic sau cập nhật OTA** | Sentry báo crash ở màn hình đọc hoặc bản đồ | Phát hành lại nhóm cập nhật OTA trước đó (`eas update:republish` hoặc lệnh quay lui tương đương của phiên bản EAS CLI đang dùng) | Lỗi trong mã gốc không sửa được bằng OTA: build bản vá, xin Apple xét duyệt nhanh (*expedited review*) |
| 5 | **Bị bơm OTP** | Lượt `request-otp` tăng vọt từ dải IP lạ | `OTP_FALLBACK_SMS_ENABLED=false` (chỉ còn ZNS), siết giới hạn theo IP, khởi động lại `api` | Người đọc, mở khóa GPS và Đốm Lửa không bị ảnh hưởng vì không dùng OTP |
| 6 | **Laptop vắng / worker ngừng** | `worker_last_seen_minutes` > 30 | Không cần thao tác: đường dự phòng chấm điểm; Founder duyệt trên `/admin/queue` bằng điện thoại | Khi worker bật lại, nó tự bù embedding (`15` `S4-04`) |
| 7 | **Mất VPS** | Không SSH, `/health` lỗi > 15 phút, nhà cung cấp xác nhận sự cố | VPS mới (cùng cấu hình, trong nước) → cứng hóa 3.1 → `docker compose up` → tải bản sao lưu gần nhất, giải mã, `pg_restore` → chạy lại quy trình xóa cho tài khoản đã xóa sau thời điểm bản sao lưu → đổi bản ghi DNS `A` | RTO < 2 giờ, RPO < 24 giờ (`14` mục 6.4) |
| 8 | **Lộ khóa bí mật** (JWT, worker) | Phát hiện khóa trong nhật ký, repo, ảnh chụp | Xoay khóa; với JWT: thu hồi toàn bộ refresh token (mọi người đăng nhập lại); triển khai lại | Nếu khóa lộ kèm dữ liệu cá nhân: chuyển sang 9.4 mục c |

### 9.3. Apple hoặc Google từ chối bản duyệt

1. Đọc kỹ lý do trong Resolution Center (Apple) hoặc email chính sách (Google); trả lời trong 24 giờ.
2. Phân loại:

   | Loại | Ví dụ | Cách xử lý |
   | :--- | :--- | :--- |
   | Chỉ cần giải thích | Người thẩm định không thấy nút xóa tài khoản | Trả lời kèm ảnh chụp từng bước; không nộp bản mới |
   | Sửa thông tin trang cửa hàng | Khai báo dữ liệu chưa khớp, ảnh chụp có nội dung chưa có trong app | Sửa và gửi lại, không cần build |
   | Sửa trên server | Tài khoản thẩm định không đăng nhập được, hết Đốm Lửa | Chạy lại 5.5, trả lời "đã khắc phục, vui lòng thử lại" |
   | Cần build mới | Thiếu chuỗi giải thích quyền, lỗi trên một dòng máy | Build bản vá, nộp lại; xin xét duyệt nhanh nếu G đang bị chặn |

3. **G chỉ được đặt sau khi cả hai Store đã duyệt** — đó là lý do nộp ở T−3. Bị từ chối mà bản sửa chưa được duyệt trước `T−24h` thì lùi G.

### 9.4. Ba quy trình pháp lý khẩn cấp

**a. Báo cáo "Liên quan đến tôi/nơi ở của tôi"**
1. Hệ thống tự tạm ẩn truyện ngay khi nhận báo cáo (`15` `S5-04`); Founder nhận cảnh báo.
2. Trong 24 giờ: xem truyện trên `/admin`, mặc định bảo vệ người phản ánh — gỡ bài, hoặc yêu cầu tác giả bỏ chi tiết nhận diện và nới vùng mờ.
3. Trả lời người phản ánh và tác giả bằng mẫu soạn sẵn; ghi `admin_audit_logs`.

**b. Yêu cầu gỡ thông tin từ cơ quan có thẩm quyền**
1. Xác minh yêu cầu (văn bản hoặc thư từ địa chỉ chính thức của cơ quan).
2. **Ẩn ngay** nội dung; gỡ hẳn chậm nhất **24 giờ**, hoặc **3 giờ** nếu là trường hợp khẩn cấp về an ninh quốc gia (`09` mục 3).
3. Kiểm truyện đã biến mất khỏi web (đệm đã làm mới) và khỏi Túi Ký Ức của người đọc ở lần đồng bộ kế tiếp.
4. Nếu yêu cầu cung cấp thông tin người dùng: chỉ cung cấp khi có văn bản hợp lệ; trích xuất từ `compliance_security_logs`, `compliance_account_archives` bằng vai trò chỉ đọc `ngheke_audit`; giải mã số điện thoại trên máy quản trị, không gửi qua kênh không mã hóa.
5. Trả lời bằng văn bản, lưu toàn bộ hồ sơ và `admin_audit_logs`.

**c. Nghi lộ dữ liệu cá nhân, đặc biệt dữ liệu vị trí**

| Mốc | Việc |
| :--- | :--- |
| **0–1 giờ** | Cô lập: xoay khóa liên quan, tắt endpoint có lỗi (cờ hoặc triển khai bản chặn), **không xóa** nhật ký; chụp lại trạng thái |
| **1–24 giờ** | Xác định phạm vi: bảng/cột nào (`user_last_checkins`, `story_locations_private`, số điện thoại…), bao nhiêu người, từ thời điểm nào; vá lỗ hổng |
| **24–72 giờ** | **Thông báo Cục A05 — Bộ Công an** theo mẫu của Nghị định 356/2025; **thông báo người dùng bị ảnh hưởng** (trong app và email) gồm: chuyện gì đã xảy ra, dữ liệu nào, đã làm gì, người dùng nên làm gì, đầu mối liên hệ |
| **≤ 7 ngày** | Báo cáo nguyên nhân gốc; thêm test chặn tái diễn vào bộ `expectNoLeak` hoặc `check:restricted` |

Đồng hồ 72 giờ tính **từ lúc phát hiện**, không phải từ lúc xác định xong phạm vi.

---

## 10. Hypercare Sau G & Đường Tới Phase 1B

### 10.1. Rà soát `T+24h`

| Chỉ số | Mục tiêu tham chiếu (`13` mục 5.2) | Nếu lệch |
| :--- | :--- | :--- |
| Người mới mở khóa ≥ 1 truyện trong ngày đầu | ≥ 50% | Xem phễu `preview_viewed → unlock_gate_shown → story_unlocked`; đã có `+40 Đốm Lửa` chào mừng mặc định (đủ mở 2 truyện), chỉ chỉnh thêm khi đã sửa PRD |
| Tỷ lệ cấp quyền vị trí | ≥ 70% | Sửa lời giải thích trước khi hỏi quyền |
| Tỷ lệ phiên không lỗi | ≥ 99,5% | Sửa lỗi Sentry đứng đầu |
| Thời gian chờ duyệt trung vị | ≤ 12 giờ | Thêm một ca duyệt trưa |
| Lượt quét trả 0 truyện, theo tỉnh | — | Ưu tiên nạp mồi cho 3 tỉnh đứng đầu |
| Chi phí OTP/ngày | Trong ngân sách `14` mục 2.2 | Siết giới hạn, kiểm dấu hiệu bơm |

Ghi kết quả và 3 việc ưu tiên cho tuần đầu vào `golive-nhat-ky.md`.

### 10.2. Tuần 1 (`T+1` → `T+7`)

**Không làm tính năng mới.** Chỉ sửa lỗi, giữ ổn định, lắng nghe người dùng đầu tiên.

| Giờ | Thời lượng | Việc |
| :--- | :---: | :--- |
| 08:00 | 15 phút | Sentry, sao lưu đêm, hàng duyệt, biểu đồ `scan_nearby` trả 0 theo tỉnh |
| 12:30 | 10 phút | Trả lời đánh giá Store và tin nhắn góp ý; hàng báo cáo khẩn |
| 21:00 | 20 phút | Ca duyệt tối; thời gian chờ duyệt trung vị; tỷ lệ mở khóa ngày đầu |

Bản vá trong tuần 1: lỗi JS → OTA ngay; lỗi mã gốc → gom vào một bản build cuối tuần.

**Thoát chế độ hypercare** khi đủ cả ba: 7 ngày liền không có sự cố P0/P1; tỷ lệ phiên không lỗi ≥ 99,5%; hàng duyệt không có bài chờ quá 12 giờ.

### 10.3. Tháng 1 (`T+8` → `T+30`)

- Quay về nhịp vận hành 30 phút/ngày (`14` mục 3.5) và 12–15 giờ vận hành mỗi tuần (`14` mục 1.2); phần giờ còn lại cho tính năng.
- **Cuối tuần 2**: họp tự rà soát — điều gì làm người dùng quay lại, điều gì làm họ bỏ đi; chọn 1 việc cải thiện.
- **Kiểm hạn DPIA + CTIA**: nếu chưa nộp ở T−2 thì phải nộp trước ngày mở beta + 60 ngày (rơi vào khoảng tuần thứ 5 sau G ở kịch bản 25 giờ).
- **Đầu tháng**: khôi phục thử bản sao lưu; rà hóa đơn VPS, OTP, R2, model dự phòng; cập nhật bản vá bảo mật phụ thuộc.
- **Tờ khai GTGT quý** nếu đến hạn (`09a` mục 3).
- **Rà soát `T+30`**: so chỉ số với bảng `13` mục 5.2; điều chỉnh mục tiêu theo dữ liệu thật như `13` đã dặn; quyết định có nâng chế độ kiểm duyệt từ *Bóng* lên *Bán tự động* hay chưa (chỉ khi đã duyệt tay ≥ 200 bài, AI trùng quyết định ≥ 90%, không bỏ sót vi phạm nhóm P, L, S, M trong 100 bài gần nhất — `11` mục 3.3).

### 10.4. Đường tới Cổng C và mở Phase 1B

Chỉ bắt đầu Sprint 7 khi đạt **đủ bốn** điều kiện của Cổng C (`13` mục 1):
1. ≥ 2.000 người dùng hoạt động tháng.
2. Giữ chân ngày 30 ≥ 8%.
3. ≥ 30 tác giả cộng đồng có truyện được duyệt.
4. **Đã có Giấy phép cung cấp dịch vụ mạng xã hội** do Bộ Văn hóa, Thể thao và Du lịch cấp.

Việc phải xong trước khi phát hành bản 1B (chi tiết ở `15` mục 10): nộp CTIA bổ sung RevenueCat và Google AdMob; cập nhật Chính sách quyền riêng tư và nhãn dữ liệu trên Store; ký thỏa thuận Paid Apps (Apple) và hồ sơ thanh toán (Google), khai thông tin thuế; thuê kế toán dịch vụ cho phần khấu trừ thuế nhuận bút (`14` mục 2.2); chạy Phần B của schema trên staging trước.
