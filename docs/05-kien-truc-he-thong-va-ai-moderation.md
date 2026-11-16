# KIẾN TRÚC HỆ THỐNG & PIPELINE AI KIỂM DUYỆT — DỰ ÁN "NGHE KỂ"

- **Phiên bản**: 1.1 (16/11/2026) — thay thế bản 1.0
- **Mục tiêu kiến trúc**: Tối ưu cho **1 kỹ sư chính + AI Agents** — ít thành phần phải vận hành, chi phí khởi điểm thấp, bảo vệ chặt tọa độ và số dư, và chuyển được kiểm duyệt từ **máy local** lên **cloud** mà không viết lại code.

> [!NOTE]
> **Thay đổi so với bản 1.0**: chốt một lựa chọn cho mỗi tầng công nghệ (chi tiết và lý do ở `10-quyet-dinh-ky-thuat-va-quy-uoc.md`); bỏ Redis khỏi MVP; worker kiểm duyệt chạy bằng Node trực tiếp trên máy thay cho container Python; database production đặt tại Việt Nam; pipeline kiểm duyệt và ngưỡng quyết định chuyển về một nguồn duy nhất là `11-chinh-sach-noi-dung-va-rubric-kiem-duyet.md`.

---

## 1. Công Nghệ Đã Chốt

> [!TIP]
> Một ngôn ngữ (TypeScript) và một kiến trúc Modular Monolith giúp một người cùng AI Agents đi nhanh hơn nhiều so với nhiều dịch vụ rời rạc bằng nhiều ngôn ngữ.

| Tầng | Công nghệ | Lý do |
| :--- | :--- | :--- |
| **Mobile (iOS & Android)** | **React Native với Expo + TypeScript** | Build iOS từ Windows qua EAS Build, không cần máy Mac; cập nhật OTA cho thay đổi giao diện; AI viết TypeScript ổn định. |
| **Web** | **Next.js (App Router)** | Trang đọc thử 20% chuẩn SEO, trang pháp lý và trang Admin trong cùng một dự án. |
| **Backend API** | **NestJS**, Modular Monolith | Module tách bạch (`auth`, `stories`, `geo`, `unlock`, `wallet`, `quests`, `social`, `moderation`, `admin`, `analytics`); dễ viết test cho phần số dư. |
| **Cơ sở dữ liệu** | **PostgreSQL + PostGIS + pgvector** | PostGIS tính bán kính và gom cụm; pgvector phát hiện truyện trùng lặp — tất cả trong một database. |
| **Hàng đợi & việc định kỳ** | **Bảng PostgreSQL + `FOR UPDATE SKIP LOCKED`**, `@nestjs/schedule` | Không thêm Redis ở MVP: bớt một dịch vụ phải vận hành. Thêm lại khi chạy nhiều instance API. |
| **Lưu trữ ảnh (và audio ở Phase 1.5)** | **Cloudflare R2** | Tương thích S3, không tính phí băng thông tải xuống. |
| **Bản đồ** | **MapLibre** + nguồn tile chọn theo tiêu chí ở tài liệu `10` mục 2 | SDK mã nguồn mở, tùy biến giao diện cổ kính, tự thêm lớp nhãn chủ quyền Hoàng Sa – Trường Sa. |
| **AI kiểm duyệt** | **Ollama** trên máy Founder + worker Node; model dự phòng trên cloud qua endpoint tương thích OpenAI | Tận dụng GPU sẵn có; đổi nơi chạy chỉ bằng biến môi trường. |
| **Thanh toán (Phase 1B)** | **RevenueCat** (Apple IAP & Google Play Billing) | Miễn phí ở mức doanh thu thấp; xử lý sẵn gia hạn, hoàn tiền, xác minh biên lai. |

---

## 2. Sơ Đồ Kiến Trúc Tổng Thể

> [!IMPORTANT]
> **Không mở cổng modem nhà để server gọi ngược về máy cá nhân**: rủi ro bảo mật cho mạng gia đình, nhà mạng hay đổi IP hoặc dùng CGNAT, và khi tắt máy thì người dùng gặp lỗi. Giải pháp là **Pull-Worker chiều đi**: máy local chủ động lên server kéo việc về.

```mermaid
flowchart TB
    subgraph Client["Thiết bị người dùng"]
        MA["Mobile App (Expo)"]
        WB["Web đọc thử & Admin (Next.js)"]
    end

    subgraph Cloud["VPS tại Việt Nam (chạy 24/7)"]
        API["Backend API (NestJS, Modular Monolith)"]
        DB[("PostgreSQL + PostGIS + pgvector<br/>gồm cả hàng đợi kiểm duyệt")]
    end

    R2["Cloudflare R2 (ảnh)"]

    subgraph LocalAI["Máy Founder (giai đoạn đầu) → Cloud GPU (khi cần)"]
        WK["Worker kiểm duyệt (Node)"]
        LLM["Ollama: LLM chấm rubric + bge-m3 embedding"]
    end

    FB["Model dự phòng trên cloud<br/>(chỉ dùng khi worker vắng quá 30 phút)"]

    MA <-->|"HTTPS / REST"| API
    WB <-->|"HTTPS / REST"| API
    API <--> DB
    API --> R2
    MA --> R2

    WK -->|"1. Kéo lô bài chờ duyệt (HTTPS chiều đi)"| API
    WK <-->|"2. Embedding + chấm 4 trục"| LLM
    WK -->|"3. Gửi kết quả JSON"| API
    API -.->|"Dự phòng"| FB
```

### Vì sao mô hình Pull-Worker phù hợp
1. **App không phụ thuộc máy local**: máy bật lúc nào worker kéo việc lúc đó. Tắt máy hay mất điện, app vẫn chạy; truyện mới nằm chờ trong hàng đợi.
2. **Có đường dự phòng**: bài chờ quá `30 phút` thì API gọi model trên cloud để có điểm AI. Chỉ gửi tiêu đề, nội dung, tên phường/tỉnh, nhãn; **không gửi** định danh tác giả, tọa độ gốc, số điện thoại. Dùng gói trả phí có cam kết không dùng dữ liệu để huấn luyện.
3. **Chuyển lên cloud bằng cấu hình**: worker chỉ biết `LLM_BASE_URL`. Khi lượng bài vượt sức máy local, thuê một máy GPU chạy cùng model và đổi địa chỉ.

### Thực tế phần cứng
Máy hiện tại của Founder là laptop RTX 2080 Super Max-Q **8 GB VRAM**, RAM 16 GB: chạy được model cỡ 4B–8B lượng tử hóa 4-bit, chấm một truyện 800 từ trong khoảng 10–30 giây. Vì là laptop không trực 24/7, cam kết với tác giả là **kết quả trong 24 giờ**, không phải vài giây. Chi tiết ở tài liệu `10` mục 3.

---

## 3. Pipeline Kiểm Duyệt & Phát Hiện Nội Dung AI Bịa Đặt

### 3.1. Hiểu đúng bài toán
- Công cụ đo xác suất từ vựng kiểu "máy phát hiện văn AI" hoạt động **kém ổn định với tiếng Việt** và phạt oan người chỉ nhờ AI sửa chính tả. Không dùng làm căn cứ.
- Nghe Kể chấp nhận truyền thuyết và lời đồn, vốn không phải văn bản khoa học. Thứ cần loại là **rác văn mẫu tạo hàng loạt**: dùng AI sinh ra hàng chục truyện sáo rỗng, bịa địa điểm không tồn tại để trục lợi.
- Vì vậy pipeline kết hợp ba loại tín hiệu: **hành vi** (cách bài được tạo ra), **địa lý** (nội dung có khớp nơi gắn truyện), **ngôn ngữ** (rỗng và rập khuôn).

### 3.2. Các tầng

```mermaid
flowchart LR
    S["Tác giả bấm Gửi"] --> T0["Tầng 0: Điều kiện tài khoản"]
    T0 --> T1["Tầng 1: Luật cứng<br/>(SĐT, số nhà, từ cấm)"]
    T1 -->|"Vi phạm"| FIX["Báo ngay để tác giả sửa"]
    T1 --> Q["Hàng đợi kiểm duyệt"]
    Q --> T2["Tầng 2: Hành vi & trùng lặp vector"]
    T2 --> T3["Tầng 3: LLM chấm 4 trục"]
    T3 --> D{"Bảng quyết định<br/>(tính ở server)"}
    D -->|"APPROVE"| PUB["Xuất bản"]
    D -->|"REVIEW"| ADM["Tầng 4: Người duyệt"]
    D -->|"REVISE"| FIX
    D -->|"REJECT"| REJ["Từ chối kèm lý do"]
    ADM --> PUB
    ADM --> FIX
    ADM --> REJ
```

| Tầng | Chạy ở đâu | Nội dung |
| :--- | :--- | :--- |
| **0 — Điều kiện tài khoản** | API | Đã xác thực SĐT, chưa quá 3 truyện/ngày, không bị khóa quyền đăng. |
| **1 — Luật cứng** | API, tức thì | Biểu thức chính quy cho SĐT, số định danh, biển số; số nhà đi kèm từ tiêu cực trong truyện vùng mờ; danh sách từ cấm. Vi phạm thì báo ngay trên màn hình soạn thảo, chưa nhận bài. |
| **2 — Hành vi & trùng lặp** | Worker | `paste_ratio` (tỷ lệ ký tự được dán), thời gian soạn, số bài và số tỉnh khác nhau trong 24 giờ; độ tương đồng cosine với kho truyện bằng embedding `bge-m3`. |
| **3 — LLM chấm rubric** | Worker | Bốn trục: an toàn pháp lý, rủi ro riêng tư/bôi nhọ, độ neo địa phương, xác suất rác AI. Trả JSON theo schema cố định. |
| **4 — Người duyệt** | Web Admin | Bài `REVIEW`, và **mọi bài** khi đang ở chế độ Bóng. |

**Ngưỡng quyết định, rubric, System Prompt, ví dụ mẫu và ba chế độ vận hành (Bóng → Bán tự động → Tự động rủi ro thấp) nằm ở tài liệu `11`.** Tài liệu này không lặp lại để tránh hai nơi lệch nhau.

### 3.3. Hai cách LLM bắt nội dung bịa đặt
1. **Độ neo địa phương**: truyện gắn ở một phường trung tâm đồng bằng và khai là "có thật" nhưng lại tả rừng thông, sương mù phủ sườn đèo → điểm neo địa phương thấp → trả về hoặc từ chối.
2. **Dấu hiệu văn mẫu**: mật độ dày các cụm sáo ngữ, bố cục công thức, kết bài rao giảng đạo đức, kết hợp với nhãn tự khai sai (hư cấu gắn nhãn tư liệu) và tín hiệu hành vi (dán nguyên khối, đăng dồn dập nhiều tỉnh).

### 3.4. Chọn model bằng số liệu
Bản 1.0 đề xuất `Qwen2.5-7B-Instruct` lượng tử hóa `Q4_K_M`. Đây vẫn là ứng viên, nhưng model được chọn bằng **bake-off trên bộ đề chuẩn 60 mẫu** ở Sprint 0 (tài liệu `11` mục 9), so với các model cùng cỡ ra sau. Hai lưu ý kỹ thuật bắt buộc:
- Gọi Ollama với tham số `format` là JSON Schema để chắc chắn đầu ra hợp lệ; `temperature = 0`.
- Đặt `num_ctx ≥ 8192`. Mặc định của Ollama nhỏ hơn và sẽ âm thầm cắt bớt truyện dài.

---

## 4. Vòng Lặp Dữ Liệu & Fine-tune

1. **Tích lũy**: mỗi quyết định duyệt tay ghi vào `moderation_training_samples` gồm ảnh chụp bài (đã bỏ định danh tác giả), đầu ra AI, quyết định của người và lý do. Những ca AI chấm sai là dữ liệu quý nhất.
2. **Cải tiến prompt trước**: sửa System Prompt và thay ví dụ mẫu bằng ca thật, chạy lại bộ đề chuẩn. Rẻ và thường đủ.
3. **Chỉ fine-tune (QLoRA) khi đủ cả ba điều kiện**: có ≥ 1.500 mẫu đã gán nhãn; tỷ lệ AI trùng với người đã chững lại sau 2 lần cải tiến prompt; có ≥ 150 mẫu AI chấm sai. Huấn luyện trên máy cá nhân hoặc thuê GPU theo giờ.
4. **Điều kiện đưa vào chạy thật**: model mới phải vượt model hiện hành trên bộ đề chuẩn và trên tập kiểm tra tách riêng.

---

## 5. Thiết Kế Chờ Sẵn Cho Tương Lai

- `stories.media_assets` (JSONB) và trường thời lượng audio có từ đầu để gắn tệp âm thanh ở Phase 1.5.
- Vị trí lưu song song kiểu `GEOGRAPHY(Point, 4326)` và mã ô lưới **H3** (`h3_res7`, `h3_res9`) để làm gom cụm bản đồ ngay ở Phase 1A, và Bản đồ Sương Mù, Dân bản địa xác nhận ở Phase 2.
- Bảng ví có sẵn cột Xu Vàng, Ngọc Kể; hàm `wallet_apply` nhận mọi loại đơn vị — Phase 1B chỉ thêm bảng, không sửa lõi.
- Toàn văn truyện nằm ở bảng riêng `story_bodies`, tọa độ gốc ở `story_locations_private`: thêm tính năng mới trên bảng `stories` không có nguy cơ làm lộ hai thứ này.
