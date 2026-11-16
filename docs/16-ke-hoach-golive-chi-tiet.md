# KẾ HOẠCH GO-LIVE & SỔ TAY VẬN HÀNH RA MẮT (MASTER RUNBOOK) — DỰ ÁN "NGHE KỂ"

- **Phiên bản**: 1.0 (17/11/2026)
- **Phạm vi**: Lộ trình đường găng chuẩn bị trước ra mắt, cấu hình hạ tầng thực tế tại Việt Nam, hồ sơ duyệt Apple App Store & Google Play, kịch bản Cutover theo từng giờ ngày Go-Live Phase 1A, quy trình Rollback & Ứng phó sự cố khẩn cấp, và lịch vận hành Hypercare 30 ngày đầu cho **Solo Founder (tự làm 100% thủ tục pháp lý)**.
- **Tài liệu phối hợp**: `docs/08` (checklist QA), `docs/09` & `docs/09a` (pháp lý & tự nộp hồ sơ 0đ phí dịch vụ), `docs/13` (cổng quyết định A–D & chỉ số), `docs/14` (ngân sách & rủi ro), `docs/15` (kế hoạch code chi tiết).

---

## 1. Lộ Trình Đường Găng Tổng Thể & Bảng Co Giãn Theo Quỹ Giờ Của Founder

Bốn mạch công việc (**Lập trình · Pháp lý tự làm · Store · Nội dung mồi & Kênh tăng trưởng**) phải về đích cùng lúc tại **Cổng B**. Chậm mạch pháp lý hoặc Store sẽ làm app viết xong vẫn nằm chờ không được phát hành.

```mermaid
flowchart LR
    subgraph W1["Chặng 1: Nền móng & Kiểm chứng (Sprint 0–1)"]
        C1["Code: Repo C:\\dev\\nghe-ke, DB, Auth, Staging, seed-import"]
        L1["Pháp lý DIY: Tên miền .vn, tra cứu & nộp Nhãn hiệu 3 nhóm"]
        M1["Nội dung: 60 mẫu chuẩn AI, 60 truyện mồi đầu, mở kênh TikTok/FB"]
    end
    subgraph W2["Chặng 2: Lõi Bản đồ & Thực địa (Sprint 2–3)"]
        C2["Code: MapLibre + Hoàng Sa/Trường Sa, Đọc thử 20%, Mở khóa GPS, Đốm Lửa"]
        G_A{"Đạt Cổng A?<br/>(≥2/3 chỉ tiêu quan tâm)"}
        M2["Nội dung: Lũy kế 140 truyện mồi + chiến dịch Hỏi ông bà một chuyện"]
    end
    subgraph W3["Chặng 3: Kiểm duyệt, MXH & Pháp nhân (Sprint 4–5)"]
        C3["Code: OTP SĐT, Soạn thảo, Worker Ollama, Admin, Feed, Bình luận, Báo cáo"]
        L3["Pháp lý DIY: Mở Công ty TNHH MTV (6312/6311), xin D-U-N-S, Zalo OA ZNS"]
        M3["Nội dung: Lũy kế 240 truyện mồi, mời 10 Người Giữ Lửa sáng lập"]
    end
    subgraph W4["Chặng 4: Beta Kín, Giấy xác nhận MXH & Go-Live (Sprint 6)"]
        L4["Pháp lý DIY: Nộp Thông báo MXH (Mẫu 20) + xin Giấy phép MXH + Hồ sơ A05"]
        S4["Store: Mở Apple/Google Tổ chức, Beta kín 50–150 người, nộp duyệt bản chính"]
        G_B{"Đạt Cổng B?<br/>(Đủ pháp lý M2 + 300 truyện + crash-free ≥99%)"}
        LIVE["🚀 GO-LIVE PHASE 1A"]
    end

    W1 --> W2 --> G_A --> W3 --> W4 --> G_B --> LIVE
```

### 1.1. Bảng quy đổi mốc thời gian theo quỹ giờ mỗi tuần của Founder

| Kịch bản quỹ giờ/tuần | Lập trình (Sprint 0–6: ~396h) | Nội dung & Kênh + Pháp lý (~200h) | Tổng thời gian tới ngày Go-Live (T−0) | Nhịp độ khuyến nghị |
| :--- | :---: | :---: | :---: | :--- |
| **40 giờ/tuần** *(Toàn thời gian)* | ~26–28 giờ/tuần | ~12–14 giờ/tuần | **15 tuần (~3,5 tháng)** | Mở công ty ở **Tuần 8**; mở Beta kín ở **Tuần 12**; Go-Live ở **Tuần 15**. |
| **25 giờ/tuần** *(Bán thời gian chuẩn — Tham chiếu mặc định)* | ~16–17 giờ/tuần | ~8–9 giờ/tuần | **24 tuần (~5,5 tháng)** | Mở công ty ở **Tuần 13**; mở Beta kín ở **Tuần 20**; Go-Live ở **Tuần 24**. |
| **15 giờ/tuần** *(Buổi tối & cuối tuần)* | ~10 giờ/tuần | ~5 giờ/tuần | **38–40 tuần (~9 tháng)** | Áp dụng danh mục cắt giảm hợp lý ở `docs/08` mục 3 (cắt trang phường/xã web, luồng Thịnh hành, ảnh bìa ở đợt đầu) để kéo về **~30 tuần**. |

### 1.2. Các mốc khóa cứng trên đường găng (Theo đếm ngược T−N tuần trước ngày Go-Live)

| Mốc đếm ngược | Mạch Kỹ thuật | Mạch Pháp lý tự làm (`docs/09a`) | Mạch Store (Apple & Google) | Mạch Nội dung & Tăng trưởng |
| :--- | :--- | :--- | :--- | :--- |
| **T−10 tuần** *(Đầu Sprint 4)* | Xong mở khóa GPS, Bỏ túi, Đốm Lửa (`S3-06`). | **Nộp hồ sơ mở Công ty TNHH MTV** qua `dangkykinhdoanh.gov.vn` (mã ngành `6312`, `6311`). | Chuẩn bị sẵn tên tiếng Anh công ty thống nhất để xin D-U-N-S. | Đã vượt **Cổng A**; đạt ≥ 160 truyện mồi. |
| **T−8 tuần** *(Giữa Sprint 4)* | Xong xác thực SĐT, Worker Ollama local (`S4-04`). | Nhận GPKD → khắc dấu, mua chữ ký số, mở TK ngân hàng, **nộp xin mã D-U-N-S miễn phí** + đăng ký **Zalo OA ZNS OTP**. | — | Đạt 200 truyện mồi; mời 5–10 Người Giữ Lửa sáng lập. |
| **T−6 tuần** *(Cuối Sprint 5)* | Xong Admin duyệt, Bảng tin, Bình luận 2 tầng, Báo cáo/Chặn (`S5-06`). | Nhận mã D-U-N-S; hoàn tất duyệt mẫu tin ZNS OTP; điền thông tin pháp nhân thật vào 3 văn bản `phap-ly/`. | **Mở Apple Developer & Google Play Tổ chức** bằng mã D-U-N-S *(nếu dùng Google cá nhân thì bắt đầu ngay 14 ngày test kín ≥ 12 người)*. | Đạt 250 truyện mồi; Người Giữ Lửa sáng lập viết bài thử. |
| **T−4 tuần** *(Giữa Sprint 6 — Mở Beta kín M1)* | Hoàn tất `S6-03` (Xóa TK 2 pha), `S6-05` (Sentry/cảnh báo), dựng VPS Production tại Việt Nam. | **Nộp Thông báo MXH (Mẫu 20)** + **Hồ sơ xin Giấy phép MXH** lên Cục Thông tin điện tử & Chuyển đổi số (Bộ VHTTDL). **Bắt đầu đếm 60 ngày nộp Hồ sơ DPIA + CTIA về Cục A05**. | Phát hành bản **Beta kín** qua TestFlight & Google Play cho 50–150 người trong danh sách chờ. | Đạt 280 truyện mồi. |
| **T−2 tuần** | Đóng băng tính năng; chạy trọn bộ QA `S6-06`; bật cổng tài khoản thẩm định `S6-07`. | Nhận **Giấy xác nhận thông báo MXH (Mẫu 21)**; hoàn thiện và gửi Hồ sơ DPIA + CTIA về Cục A05. | **Nộp bản chính thức lên App Store & Google Play** (chọn chế độ *Manual Release / Managed Publishing* — duyệt xong chưa tự mở để chủ động giờ G). | Đủ **300 truyện mồi** (120 truyện ở 2 cụm dày Hà Nội & TP.HCM + 180 truyện phủ đủ 34 tỉnh/thành). |
| **T−72 giờ** | Diễn tập khôi phục bản sao lưu lần cuối; nạp đủ 300 truyện mồi lên Production; kiểm tra tải. | Gắn mã biểu tượng xác nhận MXH Mẫu 21 lên footer web & màn hình Giới thiệu. | Bản phát hành đã ở trạng thái **Pending Developer Release / Ready to Publish**. | Lên lịch sẵn chuỗi 5 video ra mắt & thư báo cho danh sách chờ. |

---

## 2. Hạ Tầng Production Chuẩn Trên VPS Việt Nam (KT-10)

### 2.1. Cấu hình máy chủ & Mạng bảo mật tối thiểu
- **Cấu hình khởi điểm Phase 1A**: 1 VPS đặt tại trung tâm dữ liệu trong nước (2 vCPU, 4 GB RAM, 60 GB NVMe SSD, Ubuntu 24.04 LTS, địa chỉ IPv4 Việt Nam cố định).
- **Cứng hóa bảo mật ngay khi nhận VPS (15 phút)**:
  ```bash
  # 1. Tạo tài khoản vận hành không dùng root, chỉ cho đăng nhập bằng SSH Ed25519 key
  adduser deploy && usermod -aG sudo,docker deploy
  sed -i 's/^#*PermitRootLogin.*/PermitRootLogin no/' /etc/ssh/sshd_config
  sed -i 's/^#*PasswordAuthentication.*/PasswordAuthentication no/' /etc/ssh/sshd_config
  systemctl restart ssh

  # 2. Tường lửa mặc định chặn mọi cổng vào, chỉ mở 22 (SSH), 80, 443 (Caddy)
  ufw default deny incoming
  ufw default allow outgoing
  ufw allow 22/tcp
  ufw allow 80/tcp
  ufw allow 443/tcp
  ufw enable

  # 3. Tạo 2 GB swap để phòng đột biến bộ nhớ trên máy 4 GB RAM
  fallocate -l 2G /swapfile && chmod 600 /swapfile && mkswap /swapfile && swapon /swapfile
  echo '/swapfile none swap sw 0 0' >> /etc/fstab
  ```

### 2.2. Tinh chỉnh PostgreSQL 16 + PostGIS + pgvector cho VPS 4 GB RAM (`infra/postgres/postgresql.conf`)
Không chạy cấu hình mặc định của PostgreSQL (vốn chỉ cấp `128MB` `shared_buffers`), nhưng cũng không cấp quá tay làm thiếu RAM cho NestJS và Next.js chạy cùng máy:

```ini
listen_addresses = '*'            # Chỉ lắng nghe trong mạng nội bộ Docker (KHÔNG publish ports ra host)
max_connections = 60
shared_buffers = 1GB              # 25% của 4 GB RAM
effective_cache_size = 2560MB
work_mem = 8MB
maintenance_work_mem = 256MB      # Tăng tốc tạo chỉ mục HNSW pgvector và REFRESH MATERIALIZED VIEW
wal_compression = on
random_page_cost = 1.1            # Ổ NVMe SSD
timezone = 'UTC'                  # Lưu timestamptz chuẩn UTC (KT-15)
log_min_duration_statement = 500  # Ghi lại truy vấn chậm > 500 ms để tối ưu
```

### 2.3. Cấu hình Caddy tự cấp TLS & định tuyến (`infra/caddy/Caddyfile`)
```caddyfile
ngheke.vn {
    encode zstd gzip
    header {
        Strict-Transport-Security "max-age=31536000; includeSubDomains"
        X-Content-Type-Options "nosniff"
        X-Frame-Options "DENY"
        Referrer-Policy "strict-origin-when-cross-origin"
        -Server
    }
    reverse_proxy web:3000
}

www.ngheke.vn {
    redir https://ngheke.vn{uri} permanent
}

api.ngheke.vn {
    encode zstd gzip
    request_body {
        max_size 512KB
    }
    header {
        Strict-Transport-Security "max-age=31536000; includeSubDomains"
        X-Content-Type-Options "nosniff"
        -Server
    }
    reverse_proxy api:4000
}
```

### 2.4. Sao lưu mã hóa hằng đêm & Diễn tập khôi phục
- Cron lúc `02:30` sáng giờ Việt Nam chạy `infra/scripts/backup.sh`:
  1. `docker exec ngheke-postgres pg_dump -U postgres -Fc ngheke > /tmp/ngheke_$(date +%F).dump`
  2. Mã hóa bất đối xứng bằng `age` với **khóa công khai** (`age -r age1... -o ngheke_$(date +%F).dump.age /tmp/ngheke_...`) — khóa giải mã bí mật chỉ cất trong trình quản lý mật khẩu của Founder, không bao giờ nằm trên VPS.
  3. Đẩy tệp `.dump.age` lên kho lưu trữ đối tượng tách biệt khỏi VPS chính; giữ 7 bản ngày + 4 bản tuần + 6 bản tháng; ghi dấu thời gian thành công để `OpsAlertJob` kiểm tra.
- **Quy tắc bắt buộc trước Go-Live**: phải chạy `restore.sh` khôi phục thử bản sao lưu thật sang một cơ sở dữ liệu tạm, kiểm tra đếm đủ 34 tỉnh, 300 truyện mồi và hàm `wallet_apply` hoạt động rồi mới được đánh dấu đạt Cổng B.

---

## 3. Chuẩn Bị Hồ Sơ Store & Kịch Bản Cho Người Thẩm Định (Apple & Google)

### 3.1. Bảng ánh xạ Khai báo Dữ liệu (*App Privacy* & *Google Play Data Safety* — Phase 1A)

Mọi câu trả lời trên App Store Connect và Google Play Console **phải khớp từng mục** dưới đây (nếu khai lệch với hành vi thực tế trong app sẽ bị từ chối ngay):

| Loại dữ liệu | Có thu thập? | Bắt buộc hay tùy chọn? | Gắn với danh tính? | Dùng để theo dõi quảng cáo (*Tracking*)? | Mục đích khai báo |
| :--- | :---: | :---: | :---: | :---: | :--- |
| Tên hiển thị, Email (từ Google/Apple) | Có | Tùy chọn *(đọc thử không cần TK)* | Có | **Không** | Chức năng ứng dụng, Quản lý tài khoản |
| Số điện thoại | Có | Tùy chọn *(chỉ khi đăng bài/bình luận)* | Có | **Không** | Tuân thủ pháp luật mạng xã hội, Chống gian lận |
| Vị trí chính xác & tương đối (*Khi đang dùng*) | Có | Tùy chọn *(vẫn mở được bằng Đốm Lửa)* | Có *(chỉ 1 dòng lần quét gần nhất, không lưu lịch sử)* | **Không** | Chức năng ứng dụng (mở khóa thực địa), Chống giả mạo |
| Nội dung người dùng tạo (truyện, bình luận, ảnh, báo cáo) | Có | Tùy chọn | Có | **Không** | Chức năng ứng dụng |
| Tương tác sản phẩm (mở truyện, đọc xong) | Có *(nội bộ)* | Có | Có | **Không** | Phân tích sản phẩm nội bộ |
| Nhật ký lỗi (Sentry đã gỡ PII) | Có | Có | **Không** | **Không** | Chẩn đoán kỹ thuật |

- **Câu hỏi *Does your app use ATT / Tracking?* trên iOS**: Chọn **Không** (Phase 1A không có AdMob, không chia sẻ dữ liệu với nhà môi giới quảng cáo).
- **Câu hỏi mã hóa xuất khẩu iOS (`ITSAppUsesNonExemptEncryption`)**: Đặt `false` trong `app.config.ts` (chỉ dùng HTTPS/TLS chuẩn của hệ điều hành) để không bị kẹt giấy tờ mã hóa mỗi lần đẩy TestFlight.
- **Phân loại độ tuổi (*Age Rating*)**: Chọn **16+ / Teen (có nội dung người dùng tạo & chủ đề truyền thuyết kỳ bí nhẹ)**, khớp với điều kiện tối thiểu 16 tuổi của Nghị định 147/2024.

### 3.2. Nguyên văn *App Review Notes* dán vào App Store Connect & Google Play

```text
[DEMO ACCOUNT FOR APP REVIEWERS OUTSIDE VIETNAM]
Nghe Ke is a location-based storytelling social network in Vietnam. Stories can be unlocked for free by physically visiting the landmark in Vietnam (GPS) OR unlocked remotely from anywhere using free in-app reward points ("Dom Lua" — earned via daily quests, never purchased with real money in this version).

Because App Review takes place outside Vietnam, we have pre-configured a verified reviewer account pre-loaded with 200 Dom Lua so you can test full story unlocking, commenting, story submission, reporting, blocking, and account deletion without needing to be in Vietnam:

How to access the Reviewer Demo Account:
1. Open any locked story or go to the "Ho So" (Profile) tab to open the Sign-In sheet.
2. Long-press (hold for 3 seconds) on the version text at the bottom of the Sign-In sheet to open Reviewer Access.
3. Enter Reviewer Code: <MÃ_THẨM_ĐỊNH_CẤU_HÌNH_TRONG_ENV>

Key UGC & Privacy Compliance Paths to Test:
- Location Permission: Requested ONLY when tapping "Quet quanh day" (Scan nearby) with "When In Use" scope. Declining location still allows browsing the map, reading 20% previews, and unlocking full stories with Dom Lua.
- UGC Safety (Guideline 1.2): Every story, comment, and user profile has a "..." menu with "Bao cao" (Report — reviewed within 24 hours; personal/residence reports auto-hide immediately) and "Chan" (Block user — hides their content instantly). Pre-publication moderation is active on all submitted stories.
- Account Deletion (Guideline 5.1.1(v)): Profile tab -> Settings (gear icon) -> "Xoa tai khoan" (Delete Account).
```

---

## 4. Cổng Kiểm Tra Go / No-Go (Họp Tự Rà Soát Lúc `T−24 Giờ`)

**Chỉ được bấm nút phát hành công khai khi 100% các dòng dưới đây mang dấu `[x]`. Thiếu dù chỉ 1 dòng thuộc nhóm Pháp lý, Bảo mật hoặc Chủ quyền → hoãn ngày Go-Live (No-Go) để xử lý dứt điểm.**

### 4.1. Cổng Chủ quyền & Pháp lý (Không thương lượng)
- [ ] Đã kiểm tra trực tiếp trên bản build chính thức cả iOS và Android: **Quần đảo Hoàng Sa (Việt Nam)** và **Quần đảo Trường Sa (Việt Nam)** hiển thị rõ, đúng tiếng Việt ở mọi mức zoom từ 4 đến 16; vùng Biển Đông không có bất kỳ đường đứt khúc hay tên gọi sai trái nào.
- [ ] Đã có **Giấy chứng nhận ĐKDN Công ty TNHH MTV** (có mã ngành `6312`, `6311`) và **Giấy xác nhận thông báo cung cấp dịch vụ mạng xã hội (Mẫu 21)**; biểu tượng xác nhận đã gắn lên web/app.
- [ ] Đã đăng công khai 3 văn bản [Chính sách quyền riêng tư](./phap-ly/chinh-sach-quyen-rieng-tu.md), [Điều khoản sử dụng](./phap-ly/dieu-khoan-su-dung.md), [Quy tắc cộng đồng](./phap-ly/quy-tac-cong-dong.md) và trang `/xoa-tai-khoan` với đầy đủ tên công ty, MST, địa chỉ, người chịu trách nhiệm nội dung, email và điện thoại liên hệ thật (không còn bất kỳ dấu `[…]` nào).
- [ ] Đã nộp (hoặc đang trong hạn 60 ngày và đã soạn xong bản ký đóng dấu) **Hồ sơ DPIA + CTIA** gửi Cục A05 — Bộ Công an.
- [ ] Xác nhận 100% **không có** SDK thanh toán, SDK quảng cáo hay giao diện nạp tiền/VIP nào xuất hiện trong bản Phase 1A.

### 4.2. Cổng Kỹ thuật, Bảo mật & Vận hành
- [ ] Toàn bộ bộ kiểm thử tự động (`pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm test:pg`, `check:restricted`, `launch-readiness.e2e`) chạy xanh 100% trên commit phát hành.
- [ ] Đã diễn tập thành công `backup.sh` → `restore.sh` từ VPS Production sang DB kiểm tra tạm.
- [ ] Đã bật cảnh báo sống `/api/v1/health` mỗi phút và nhận thử thành công tin nhắn cảnh báo về điện thoại của Founder.
- [ ] Worker kiểm duyệt trên laptop của Founder kết nối thông suốt với Production (`MODERATION_MODE=SHADOW`), và đường dự phòng cloud sau 30 phút đã thử nghiệm chạy đúng, không lộ PII.
- [ ] Bản Beta kín đã chạy qua tối thiểu **50 người dùng thử**, tỷ lệ phiên không sập (**crash-free sessions**) đạt **≥ 99,0%**, tỷ lệ người mới mở khóa được ít nhất 1 truyện trong phiên đầu đạt **≥ 60%** (Cổng B — tài liệu `13` mục 1).

### 4.3. Cổng Nội dung & Store
- [ ] Đã nạp đủ **≥ 300 truyện mồi** lên Production, kiểm tra ngẫu nhiên 15 truyện không lỗi cắt câu đọc thử, đủ 34 tỉnh/thành có ít nhất 3–5 truyện (Hà Nội và TP.HCM mỗi nơi ≥ 60 truyện).
- [ ] Cả **Apple App Store** và **Google Play** đều đã duyệt xong bản chính thức và đang chờ ở trạng thái *Pending Developer Release / Managed Publishing*.

---

## 5. Kịch Bản Cutover Chi Tiết Ngày Go-Live (`T−72h` → `T+24h`)

> **Nguyên tắc chọn ngày phát hành** (`docs/14` mục 3.2): Chọn **sáng Thứ Ba hoặc Thứ Tư (08:00–10:00 giờ Việt Nam)**. Tuyệt đối không Go-Live vào Thứ Sáu, cuối tuần hoặc sát kỳ nghỉ lễ.

### 5.1. Mốc `T−72 Giờ` (3 ngày trước giờ G)
1. Triển khai bản Release Candidate cuối cùng lên VPS Production (`deploy.sh`).
2. Chạy `seed-import load seed-300-v1.csv --commit` nạp đủ 300 truyện mồi và kiểm tra `SELECT count(*) FROM stories WHERE status = 'PUBLISHED'` trả đúng `>= 300`, `SELECT count(*) FROM map_province_clusters` trả đúng `34`.
3. Tạo sẵn tài khoản quản trị viên của Founder (bật TOTP 2 lớp) và kiểm tra tắt/mở cờ `APP_REVIEW_LOGIN_ENABLED=false` ngay khi cả 2 Store đã duyệt xong.
4. Chạy một bản sao lưu chuẩn trước giờ mở cửa (`pre_golive_baseline.dump.age`).

### 5.2. Mốc `T−24 Giờ` (1 ngày trước giờ G)
1. Họp tự rà soát bảng **Go / No-Go** ở Mục 4.
2. Kiểm tra hạn chứng chỉ TLS của `ngheke.vn` và `api.ngheke.vn`, số dư tài khoản Zalo ZNS / SMS OTP dự phòng (đủ cho ít nhất 2.000 lượt xác thực đầu tiên), và hạn mức khóa API của model kiểm duyệt dự phòng.
3. Khởi động sẵn laptop của Founder, mở `ollama serve` và tiến trình `workers/moderator` để hàng duyệt phản hồi tức thì trong ngày đầu.

### 5.3. Lịch Bấm Nút Theo Từng Giờ Trong Ngày `D-Day`

| Khung giờ (GMT+7) | Hành động cụ thể | Cách kiểm chứng thành công |
| :---: | :--- | :--- |
| **`07:00 – 07:30`** | Kiểm tra sức khỏe hệ thống: `docker compose ps`, dung lượng ổ đĩa (`df -h`), RAM (`free -m`), `/api/v1/health`, trạng thái worker kiểm duyệt local. | Mọi container `healthy`, ổ đĩa `< 30%`, `worker_last_seen_minutes = 0`. |
| **`07:30 – 08:00`** | Bấm **Release This Version** trên App Store Connect và **Publish Changes** trên Google Play Console (vì sự truyền bá CDN của Apple/Google mất 30–90 phút). | Trạng thái trên cả hai Store chuyển sang *Ready for Sale / Live*. |
| **`08:30 – 09:00`** | **Smoke Test thực địa trên điện thoại thật** (tải thẳng từ App Store / Google Play công khai, không dùng bản nội bộ):<br/>1. Mở app với tư cách khách → xem bản đồ 34 tỉnh + Hoàng Sa/Trường Sa → đọc thử 20% một truyện.<br/>2. Đăng nhập Google (Android) & Sign in with Apple (iOS) → nhận điểm danh `+5` Đốm Lửa.<br/>3. Bấm *Quét quanh đây* ngoài đường → bỏ túi 1 truyện thực địa → bật chế độ máy bay đọc lại.<br/>4. Xác thực SĐT thật → gửi 1 bình luận và 1 truyện thử nghiệm → vào Web Admin duyệt bài. | Cả 4 bước trơn tru 100%, Sentry `0` lỗi mới, thông báo đẩy về máy. Xóa/ẩn bài thử nghiệm sau khi kiểm tra xong. |
| **`09:00 – 09:30`** | Cập nhật trang chủ `ngheke.vn` từ chế độ *"Đăng ký chờ ra mắt"* sang nút tải chính thức App Store & Google Play + mã QR. | Bấm nút tải trên web nhảy đúng trang cửa hàng ứng dụng. |
| **`09:30 – 10:30`** | Gửi thông báo ra mắt tới **danh sách chờ (Waitlist)** và nhóm **Người Giữ Lửa sáng lập** (chia làm 2–3 đợt cách nhau 20 phút để tránh dồn cục OTP). | Tải CPU VPS ổn định `< 60%`, tỷ lệ gửi OTP thành công `> 98%`. |
| **`11:30` & `19:30`** | Đăng video mở màn lên kênh TikTok / Reels / Shorts và bài giới thiệu trên trang Facebook vào đúng hai khung giờ vàng đọc truyện. | Liên kết trong phần mô tả/bình luận mở đúng `/truyen/[slug]` có ảnh Open Graph đẹp. |
| **`22:00 – 22:30`** | Chốt ca ngày đầu: duyệt hết hàng chờ kiểm duyệt và báo cáo (nếu có), rà bảng `/admin/metrics` và log lỗi Sentry, kiểm tra tiền cước OTP trong ngày. | Hàng chờ tồn quá 12h = `0`, lỗi 5xx `< 0,5%`. |

---

## 6. Kế Hoạch Rollback & Kịch Bản Ứng Phó Khẩn Cấp

### 6.1. Ma trận Rollback kỹ thuật

| Tình huống sự cố | Dấu hiệu phát hiện | Thao tác Rollback tức thì (dưới 5 phút) | Lưu ý an toàn dữ liệu |
| :--- | :--- | :--- | :--- |
| **1. Bản cập nhật API / Web mới phát sinh lỗi 5xx diện rộng** | Cảnh báo `5xx > 2%` hoặc `/health` trả `503` | Chạy `infra/scripts/deploy.sh --rollback <tag-image-trước>`: khởi động lại container `api` và `web` bằng image ổn định liền trước. | Mọi migration DB bắt buộc viết **tương thích ngược ít nhất 1 phiên bản** (chỉ thêm cột cho phép `NULL` hoặc bảng mới ở bước 1; không xóa/đổi tên cột đang được bản cũ đọc). |
| **2. Lỗi giao diện/logic JS nghiêm trọng trên ứng dụng di động** | Sentry báo crash trên màn hình đọc hoặc bản đồ sau một bản cập nhật | Đẩy bản vá qua **EAS Update (OTA)** (`eas update --branch production --message "hotfix"`) hoặc rollback nhánh OTA về bản trước — có hiệu lực ngay ở lần mở app kế tiếp không cần chờ Apple duyệt 24–48h. | Không dùng OTA để thêm module gốc mới hay đổi hành vi trái với chính sách Store. |
| **3. Quá tải cước OTP do bị tấn công bơm tin nhắn (SMS Pumping)** | Cảnh báo số lượt gọi `request-otp` tăng vọt bất thường từ dải IP lạ | Đổi biến môi trường `OTP_FALLBACK_SMS_ENABLED=false` (chỉ giữ kênh Zalo ZNS 300đ/tin chỉ tính tiền khi gửi trúng tài khoản Zalo thật), siết giới hạn IP trên Caddy, khởi động lại `api` (mất 10 giây). | Người đọc truyện và mở khóa GPS/Đốm Lửa hoàn toàn **không bị ảnh hưởng** vì không dùng OTP. |
| **4. Laptop của Founder mất mạng/tắt dài ngày** | Worker local ngừng kéo việc quá 30 phút | **Không cần thao tác khẩn**: `FallbackModerationJob` trên VPS tự động chấm điểm qua model dự phòng; Founder mở `/admin/queue` ngay trên trình duyệt 4G của điện thoại để duyệt tay bình thường. | — |
| **5. Hỏng ổ cứng / sập hoàn toàn nhà cung cấp VPS** | Mất kết nối SSH và `/health` quá 15 phút, nhà cung cấp xác nhận sự cố phần cứng | Khởi tạo VPS mới (4 GB RAM tại Việt Nam) → chạy script dựng Docker Compose → kéo bản `.dump.age` đêm gần nhất về giải mã và `pg_restore` → đổi bản ghi DNS `A` của `ngheke.vn` và `api.ngheke.vn` (đặt sẵn `TTL = 300` giây trước tuần Go-Live). | Mục tiêu khôi phục dịch vụ (**RTO**): `< 2 giờ`; dữ liệu mất tối đa (**RPO**): `< 24 giờ`. |

### 6.2. Ba quy trình pháp lý khẩn cấp (Phải thuộc lòng)
1. **Báo cáo *"Liên quan đến tôi/nơi ở của tôi"***: hệ thống đã tự tạm ẩn truyện ngay giây nhận báo cáo (`S5-04`). Trong vòng **24 giờ**, Founder kiểm tra và mặc định bảo vệ người dân (gỡ bài hoặc yêu cầu xóa chi tiết nhận diện + nới rộng vùng mờ).
2. **Yêu cầu gỡ thông tin vi phạm từ cơ quan nhà nước có thẩm quyền** (Cục Thông tin điện tử và Chuyển đổi số — Bộ VHTTDL, Sở VHTTDL, Bộ Công an): thực hiện gỡ/ẩn ngay lập tức và **chậm nhất không quá 24 giờ** (hoặc **dưới 3 giờ** với trường hợp khẩn cấp về an ninh quốc gia), lưu toàn bộ biên bản và `admin_audit_logs`.
3. **Sự cố lộ lọt dữ liệu cá nhân / dữ liệu vị trí**: cô lập điểm rò rỉ trong **1 giờ đầu** (thu hồi khóa, tắt endpoint lỗi, giữ nguyên log); lập hồ sơ thông báo gửi **Cục A05 — Bộ Công an** và **thông báo trực tiếp cho người dùng bị ảnh hưởng trong vòng 72 giờ** theo Nghị định 356/2025/NĐ-CP (`docs/09` mục 4.3 & `docs/14` mục 6.1).

---

## 7. Vận Hành Hypercare Sau Go-Live & Lộ Trình Tiến Tới Phase 1B

### 7.1. Chế độ Hypercare 7 ngày đầu (`T+1` đến `T+7`)
Trong tuần đầu tiên sau khi mở cửa công khai, **không viết thêm tính năng mới** — toàn bộ thời gian dành cho giữ ổn định và lắng nghe người dùng đầu tiên:
- **08:00 sáng (15 phút)**: kiểm tra Sentry, sao lưu đêm, duyệt hàng chờ truyện mới, xem biểu đồ `scan_nearby` trả về `0` ở tỉnh nào nhiều nhất để ưu tiên tung thêm truyện mồi cho tỉnh đó.
- **12:30 trưa (10 phút)**: phản hồi mọi đánh giá trên App Store / Google Play và tin nhắn góp ý của người dùng.
- **21:00 tối (20 phút)**: duyệt hàng chờ kiểm duyệt ca tối, kiểm tra thời gian chờ duyệt trung vị (`<= 12 giờ`), xem tỷ lệ mở khóa ngày đầu của người mới (`mục tiêu >= 50%`).

### 7.2. Nhịp ổn định Tuần 2 – Tuần 12 & Kiểm tra Cổng chuyển giai đoạn
Từ tuần thứ 2 trở đi, quay về nhịp vận hành bền vững **30 phút/ngày** (`docs/14` mục 3.5) để Founder không kiệt sức:
- **Đầu mỗi tháng**: diễn tập khôi phục thử 1 bản sao lưu đêm; rà soát hóa đơn VPS, OTP, R2; cập nhật bản vá bảo mật.
- **Nộp tờ khai thuế GTGT quý 0đ** trên `thuedientu.gdt.gov.vn` trước ngày cuối tháng đầu quý tiếp theo (5 phút/quý — hướng dẫn tại `docs/09a` mục 3).
- **Điều kiện nâng cấp chế độ Kiểm duyệt AI từ *Bóng* lên *Bán tự động*** (`docs/11` mục 3.3): chỉ bật khi đã duyệt tay **≥ 200 bài thật**, tỷ lệ AI trùng quyết định với Founder đạt **≥ 90%**, và **0 ca bỏ sót** vi phạm nhóm `P, L, S, M` trong 100 bài gần nhất.
- **Điều kiện mở khóa Sprint 7–8 (Phase 1B — Kinh tế Sáng tạo)** (`docs/13` mục 1 — **Cổng C**):
  1. Đạt **≥ 2.000 người dùng hoạt động tháng (MAU)**.
  2. Tỷ lệ giữ chân ngày 30 (**D30 Retention**) đạt **≥ 8%**.
  3. Có **≥ 30 tác giả cộng đồng** có truyện được duyệt.
  4. **Đã được Bộ Văn hóa, Thể thao và Du lịch cấp Giấy phép cung cấp dịch vụ mạng xã hội chính thức** (đủ điều kiện pháp lý tổ chức hoạt động phát sinh doanh thu theo Nghị định 147/2024/NĐ-CP).
