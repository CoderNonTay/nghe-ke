# KHOA HỌC DỮ LIỆU, TỐI ƯU PGVECTOR, XẾP HẠNG ĐỊA LÝ & HỌC CHỦ ĐỘNG KIỂM DUYỆT — DỰ ÁN "NGHE KỂ"

- **Phiên bản**: 2.2 (Bản hoàn thiện nộp Kiểm toán QC Vòng 2 — Đã qua tranh biện 2 vòng `ds-ranking` ↔ `da-analytics`, vá 100% `[DS-01..DS-06]`, `DATA-LEAD-01..05` & đóng trọn **các mã kiểm toán độc lập QC Vòng 1** [`audit-04-data-r1.md` `#107`: `QC-DATA-C02`, `QC-DATA-C03`, `QC-DATA-02`, `QC-DATA-03`, `QC-DATA-05`]; đồng bộ liên khối với `@pmo-lead` `#54`/`#103`, `@product-lead` `#53`/`#97`, `@tech-lead` `#64`, `@ai-lead` `#49`/`#90`)
- **Ngày lập**: 29/11/2026
- **Tác giả**: `ds-ranking` (Senior Data Scientist & Geospatial ML Specialist)
- **Phạm vi tuân thủ tuyệt đối**: 12 quy tắc bắt buộc trong `AGENTS.md`, thứ tự ưu tiên tài liệu tại `docs/00` (`02 > 04§7 > 10 > 06a > 11 > 09 > 09a > 10a > 15 > 16`), 10 Cổng Loại Trực Tiếp (`VETO-01..VETO-10`) tại `docs/chien-luoc-24h/07-qc-audit/rubric-cham-cheo.md`, và khung TCO hội tụ của `@pmo-lead` (`#28`, `#54`: VPS VN 4 GB `264k đ/tháng` đã VAT → 8 GB `506k đ/tháng`, 0 VND microservice ML rời ở Phase 1A).
- **Quy ước phân tách nguồn dữ liệu**: Tài liệu tách bạch rõ 3 tầng: **(a) Thực đo trong repo / `D:\nghe-ke-ml\`**, **(b) Số liệu kiểm chứng sống 2025–2026 kèm URL & ngày tra cứu 29/11/2026**, và **(c) Giả định/ước tính thiết kế**.

---

## TÓM TẮT ĐIỀU HÀNH & TÁC ĐỘNG KINH DOANH — CHI PHÍ

| Trụ cột Khoa học Dữ liệu | Lỗ hổng thực tế trong Codebase hiện hành | Giải pháp mục tiêu (0 đ hạ tầng mới) | Tác động kỳ vọng lên Sao Bắc Đẩu & Vận hành |
| :--- | :--- | :--- | :--- |
| **1. pgvector 0.8 Dedup & Truyện cùng mạch** | `worker-internal.service.ts:L422-433` thiếu `hnsw.iterative_scan` (nguy cơ trả 0 kết quả sau lọc → lọt đạo văn `Q1`); `admin-review.service.ts:L325-336` JOIN `e1↔e2` không dùng được chỉ mục HNSW (`Seq Scan O(N)`); `vector(1024)` ngốn `905,5 MB` ở 100k truyện (tràn `shared_buffers=512MB` của VPS 4 GB); 1 vector toàn bài bỏ lọt đạo văn từng phần >450 từ. | Chuyển sang `halfvec(1024)` (**giảm 50% RAM/đĩa**: `905,5 → 456,3 MB` ở 100k truyện), bật `pgvector 0.8` `hnsw.iterative_scan`, thêm bảng `story_embedding_chunks` (320 từ / gối 80 từ) + lai `4-gram` / `pg_trgm`, mở endpoint *"Truyện cùng mạch"* an toàn tuyệt đối (0 đụng `story_bodies`). | Ngăn lọt đạo văn từng phần >450 từ; trì hoãn nâng cấp VPS 4 GB → 8 GB vượt mốc 50k+ truyện; tăng độ sâu phiên đọc (+15–25% truyện đọc trọn vẹn/phiên — *ước tính thiết kế*). |
| **2. Xếp hạng Geo-Rank v2 (Postgres-native)** | `trending.job.ts:L13,L86-90` cắt vách cứng 7 ngày; `feed.service.ts:L299,L386` hòa điểm bằng UUIDv4 ngẫu nhiên (`s.id DESC`, lệch `map.service.ts:L225`); chưa thưởng ưu tiên 30 ngày cho *Người Giữ Lửa sáng lập* (`docs/13§4`); dễ bị câu view tỷ lệ đọc hết thấp; không có đa dạng hóa danh mục. | Công thức **Geo-Rank v2** chạy trọn trong PostgreSQL + 1 lớp MMR nhẹ bằng TypeScript (0 Redis, 0 ML microservice, **0 lịch sử vị trí — Quy tắc 5**): suy giảm hàm mũ nửa đời, làm mượt Empirical Bayes Beta-Binomial tỷ lệ đọc hết, khám phá Thompson Sampling/Bayesian UCB khóa theo giờ (giữ ổn định keyset cursor), MMR đa dạng 3 danh mục & ô H3, sẵn sàng công tắc thưởng Audio Phase 1.5 (`w_audio=0` ở 1A). | Phá vỡ bẫy khởi động nguội cho truyện mới ≤72h; thực thi đúng cam kết 30 ngày với 100 Người Giữ Lửa sáng lập; nâng *Weekly Completed Reads* và giảm bỏ đọc sớm. |
| **3. Cân bằng mật độ 34 tỉnh/thành (CSDI)** | `docs/12` phân bổ 300 truyện mồi nhưng các tỉnh siêu hợp nhất sau 01/7/2025 bị thiếu hụt nghiêm trọng so với dân số & du lịch 2026: Hải Phòng (`31`: 5 truyện, tỷ số thiếu `2,26×`), An Giang (`91`: 6 truyện, `2,07×`), Ninh Bình (`37`: 6 truyện, `1,97×`), Khánh Hòa (`56`: 5 truyện, `1,92×`), Đà Nẵng (`48`: 8 truyện), Lâm Đồng (`68`: 8 truyện). Ban biên tập rải truyện vào ô H3 làm mất suất *Người Khai Mở* (`pioneer.service.ts:L45-51`). | Định nghĩa **Chỉ số Thiếu hụt Khởi động Nguội (CSDI)** theo tỉnh & ô `h3_res7` (dùng bảng đếm ẩn danh `geo_cell_demand_daily` không có `user_id`, ngưỡng `k≥5` — tuân thủ tuyệt đối Quy tắc 5); bảng phân bổ chính xác **300 → 500 → 1.500 truyện** đủ 34 mã tỉnh `provinces.ts`; điều hướng thưởng *Người Khai Mở* (`+30 Đốm Lửa`, giữ nguyên hằng số `business-rules.ts`) qua chiến thuật để trống vành đai `grid_disk(h,1)`. | Giảm *Zero-Result `scan_nearby` Rate* ở các cụm du lịch trọng điểm; tối đa hóa tỷ lệ ô H3 được cộng đồng tự khai mở với **0 đ tăng ngân sách Đốm Lửa**. |
| **4. Học chủ động Kiểm duyệt (`TD-24/25/39`)** | Log thực đo `bge-m3-expanded.json` chứng minh thêm 793 mẫu tổng hợp đẩy ROC-AUC `0,9562 → 0,9575` nhưng làm trôi hiệu chỉnh ngưỡng khiến **PASS FPR vọt từ `0/24` lên `6/24` (25% > ngưỡng 10%)**; `r1_eval_golden.json` giảm recall `100% → 89,3%`; `qwen3.5:4b` lệch 8/10 ca ở vùng `BORDERLINE`; lỗi ngầm ở `admin-review.service.ts:L456` khiến mọi ca `ai_verdict='REVIEW'` bị ghi `ai_agreed=false`. | Hàm thu thập mẫu kết hợp **Bất đồng Ensemble (`bge-m3` ↔ `qwen3.5:4b` hiệu chỉnh kiểu JEV)** + **Độ bất định biên** + **Hệ số ưu tiên tổ hợp rủi ro cao (`FUZZY_ZONE + ORAL_FOLKLORE + LEGEND_MYSTERY`)**; khóa chống rò rỉ 4-gram (`shared≤2, containment≤0,05`) với `golden-v2` (`c261b64cb665`) & `dev-set` (57 mẫu); tách nhóm thời gian/tác giả; đặc tả JSONL & hạn mức 16 mã `P1..Q5` gửi `@ai-lead`. | Đạt đủ cổng thoát Bóng `TD-24` (≥200 bài thật), kích hoạt `bge-m3` Tầng 1b `TD-25` (≥300 bài thật, ECE ≤ 0,05), và chỉ fine-tune QLoRA `TD-39` khi đủ ≥1.500 bài thật & ≥150 ca AI sai (`docs/11§11`). |
| **5. Đánh giá Offline & Thử nghiệm Online (2k–5k MAU)** | Ở 2.000–5.000 MAU, A/B test thô bị thiếu lực thống kê (MDE `14,6%` ở 2k MAU) hoặc nhiễu tràn không gian khi thử nghiệm bản đồ. | Khung đo Offline (`NDCG@10`, `ZRSR`, `ECE`, `ILD`) + Online **0 VND** dùng băm tất định trong PostgreSQL: **Stratified + CUPED** (giảm 42,2% phương sai, hạ MDE xuống `11,1%` @ 2k MAU và `7,0%` @ 5k MAU) cho feed; **Switchback theo Tỉnh × Ngày + sai số chuẩn cụm** cho can thiệp không gian. | Ra quyết định sản phẩm có kiểm chứng thống kê ở quy mô solo Founder với chi phí công cụ = **0 đ/tháng**. |

> [!IMPORTANT]
> **Cam kết Quy tắc 1 (`AGENTS.md` #1 / `VETO-01` — Tài liệu trước, code sau)**: Mọi thay đổi công thức xếp hạng, cấu trúc bảng, chỉ mục pgvector hay endpoint đề xuất trong báo cáo này **chỉ là thiết kế chiến lược**. Trước khi viết bất kỳ dòng code nào, bắt buộc cập nhật theo đúng thứ tự các tài liệu gốc tại **Mục 6 (Bảng Danh mục Tài liệu Bắt buộc Cập nhật Trước Code)**.

---

## MỤC 1. TỐI ƯU HÓA PGVECTOR: KHỬ TRÙNG NGỮ NGHĨA & TRUY XUẤT "TRUYỆN CÙNG MẠCH" (`bge-m3`, 1024 CHIỀU)

### 1.1. Kiểm toán thực trạng Codebase & Schema (`06a`, `worker-internal.service.ts`, `admin-review.service.ts`)

Đối chiếu trực tiếp mã nguồn đang chạy trên nhánh hoàn thiện Phase 1A (`TD-38`) và cấu hình VPS 4 GB RAM tại `docs/16` mục 3.2–3.3 (`postgres` giới hạn container `1800m`, `shared_buffers = 512MB`, `work_mem = 8MB`, `maintenance_work_mem = 128MB`, `max_connections = 60`), chúng tôi phát hiện **5 điểm nghẽn kỹ thuật nghiêm trọng**:

1. **Điểm mù hậu lọc HNSW (*Post-Filtering Blind Spot*) tại `apps/api/src/modules/moderation/worker-internal.service.ts:L422-433`**:
   ```sql
   SELECT e.story_id, (1 - (e.embedding <=> $1::vector))::float8 AS similarity
     FROM story_embeddings e
     JOIN stories s ON s.id = e.story_id
    WHERE s.author_id <> $2::uuid
      AND s.status IN ('PUBLISHED', 'PENDING_MODERATION')
      AND e.story_id <> $3::uuid
    ORDER BY e.embedding <=> $1::vector ASC
    LIMIT 3;
   ```
   - Với `pgvector < 0.8` (hoặc `pgvector 0.8` nhưng chưa bật `hnsw.iterative_scan`), HNSW chỉ duyệt tối đa `hnsw.ef_search` (mặc định `40`) láng giềng gần nhất trên toàn bảng `story_embeddings`, **sau đó** PostgreSQL mới áp điều kiện `WHERE s.author_id <> $2 AND s.status IN (...)`.
   - **Kịch bản lỗi thực tế**: Khi tài khoản Ban biên tập (`is_system_account = true`, sở hữu 300 truyện mồi) nạp bài mới, hoặc khi một tác giả spam liên tục gửi lại bài bị `REJECTED`/`REMOVED` (vốn vẫn nằm nguyên trong `story_embeddings` vì `ON DELETE CASCADE` không kích hoạt khi chỉ đổi cột `status`!), toàn bộ 40 ứng viên đầu tiên đều có thể bị `WHERE` loại bỏ → truy vấn trả về **0 dòng** (`max_similarity = 0`), để lọt đạo văn qua ngưỡng `MODERATION_DUPLICATE_COSINE_THRESHOLD = 0.92` (`business-rules.ts:L85`).
2. **Lỗi mất chỉ mục HNSW (`Seq Scan O(N)`) tại `apps/api/src/modules/moderation/admin-review.service.ts:L325-336`**:
   - Truy vấn hiện tại dùng `JOIN story_embeddings e2 ON e2.story_id <> e1.story_id ... ORDER BY e2.embedding <=> e1.embedding LIMIT 3`. Vì `e1.embedding` là cột của phép JOIN thay vì tham số hằng `$1`, bộ lập kế hoạch PostgreSQL **không thể sử dụng `idx_story_embeddings_hnsw`** mà buộc phải quét tuần tự toàn bảng `story_embeddings` mỗi lần Admin mở màn hình chi tiết bài duyệt. Ở 100.000 truyện, truy vấn này đọc ~400 MB TOAST/heap cho mỗi cú click của Admin!
3. **Phình bộ nhớ từ `vector(1024)` FP32 trong `docs/06a-schema-postgresql.sql:L225-230`**:
   - Kiểu `vector(1024)` lưu số thực 32-bit (`4 byte/chiều = 4.096 byte/dòng` chưa tính header & đồ thị HNSW). Ở mốc 100.000 truyện, chỉ riêng `story_embeddings` + `idx_story_embeddings_hnsw` đã ngốn **~905,5 MB**, tràn hoàn toàn `shared_buffers = 512 MB` và vượt **4 lần** trần `maintenance_work_mem = 128 MB` (`docs/16:L221`), đẩy quá trình dựng lại chỉ mục xuống đĩa (*on-disk HNSW build*) và gây tranh chấp bộ nhớ với PostGIS trên VPS 4 GB RAM.
4. **Rác vector của bài `REJECTED` / `REMOVED`**:
   - Bảng `story_embeddings` chỉ có khóa ngoại `ON DELETE CASCADE` (`06a:L226`), nhưng Nghe Kể không xóa vật lý bài bị từ chối/gỡ bỏ. Tỷ lệ duyệt dự kiến 50–70% (`docs/13§5.2`) đồng nghĩa **30–50% nút trong đồ thị HNSW là vector chết** không bao giờ thỏa `status IN ('PUBLISHED', 'PENDING_MODERATION')` — vừa đốt RAM, vừa làm trầm trọng thêm lỗi hậu lọc!
5. **Điểm mù đạo văn từng phần (*Partial Plagiarism*) với truyện dài `> 450` từ**:
   - `bge-m3` hiện chỉ tạo 1 vector toàn bài (`mean-pooling` qua cửa sổ `num_ctx = 8192`). Khi kẻ gian sao chép nguyên văn 300–400 từ của truyện khác rồi ghép thêm 900 từ mở/kết tự viết (tổng 1.300 từ), độ tương đồng cosine toàn bài tụt xuống khoảng `0,68–0,79` — lọt hoàn toàn dưới ngưỡng `0,92`.

---

### 1.2. Nâng cấp lên `pgvector 0.8`: `hnsw.iterative_scan` & Lượng tử hóa `halfvec(1024)`

Theo tài liệu phát hành chính thức **pgvector 0.8.0+** (phát hành cuối 2024, trở thành bản chuẩn trên PGDG Debian/Ubuntu 2025–2026; nguồn [1], [2], [3]):

1. **Cơ chế `hnsw.iterative_scan` khắc phục tuyệt đối điểm mù hậu lọc**:
   - Khi tập ứng viên ban đầu (`hnsw.ef_search`) không đủ số dòng `LIMIT` sau lọc `WHERE`, pgvector 0.8 tự động mở rộng vòng quét đồ thị HNSW theo từng lô cho tới khi đủ `LIMIT` hoặc chạm ngưỡng an toàn `hnsw.max_scan_tuples` (mặc định `20.000`) hoặc chạm trần bộ nhớ:
     $$\text{Bộ nhớ tối đa cho 1 lần iterative scan} = \texttt{work\_mem} \times \texttt{hnsw.scan\_mem\_multiplier}$$
   - Với `work_mem = 8 MB` (`docs/16:L220`):
     - **Kiểm trùng đạo văn (`POST /internal/moderation-worker/similarity`)**: Bắt buộc dùng `SET LOCAL hnsw.iterative_scan = 'strict_order'`, `SET LOCAL hnsw.ef_search = 64`, `SET LOCAL hnsw.max_scan_tuples = 20000`, `SET LOCAL hnsw.scan_mem_multiplier = 2` (tối đa `16 MB`/phiên cục bộ, hoàn toàn an toàn trong container `1800m`). `strict_order` đảm bảo không bao giờ bỏ sót láng giềng có cosine `≥ 0,92` chỉ vì sai thứ tự khoảng cách.
     - **Gợi ý *"Truyện cùng mạch"* (`GET /stories/:id/related`)**: Dùng `SET LOCAL hnsw.iterative_scan = 'relaxed_order'`, `SET LOCAL hnsw.ef_search = 48`, `SET LOCAL hnsw.max_scan_tuples = 8000`, `SET LOCAL hnsw.scan_mem_multiplier = 1` (tối đa `8 MB`), ưu tiên độ trễ thấp (`< 25 ms` P95) và sau đó sắp xếp lại chính xác trên top-30 ứng viên.
   - **Kiểm tra phiên bản Docker (`infra/postgres/Dockerfile`)**: Cần xác minh `SELECT extversion FROM pg_extension WHERE extname = 'vector';` đạt `≥ 0.8.0` (gói `postgresql-16-pgvector` từ kho PGDG trên ảnh `postgis/postgis:16-3.5` đã cấp bản 0.8.x; khuyến nghị ghim tối thiểu `>= 0.8.0` khi cập nhật `docs/10` KT-05). Với test chạy trên PGlite (nếu bản PGlite nhúng pgvector cũ hơn 0.8), API tự kiểm tra capability lúc khởi động (`supportsIterativeScan`) để bỏ qua `SET LOCAL hnsw.iterative_scan` trên môi trường unit test PGlite nhưng **bắt buộc bật** trên PostgreSQL production.

2. **Lượng tử hóa 16-bit `halfvec(1024)` — Tiết kiệm đúng 50% RAM & đĩa với tổn thất recall < 0,5%**:
   - `halfvec(1024)` dùng IEEE-754 FP16 (`2 byte/chiều = 2.048 byte/dòng` thay vì `4.096 byte/dòng`). Benchmark độc lập 2025–2026 trên bộ 1M vector 1.536 chiều (`dbpedia-openai-1000k-angular`, nguồn [3], [4]) xác nhận chuyển từ `vector` sang `halfvec` giảm đúng **50%** kích thước bảng và chỉ mục HNSW, đồng thời tổn thất độ phủ (*recall@10*) **< 0,5%–1% tuyệt đối** (đối với chuẩn hóa cosine trên `bge-m3` 1024 chiều vốn có biên độ giá trị `[-0,2; +0,2]` sau L2-norm, sai số lượng tử hóa FP16 `< 10^{-4}`, không làm lệch ngưỡng `0,92`).

#### Bảng Dự toán Ngân sách RAM & Đĩa pgvector trên VPS Việt Nam 4 GB RAM (`docs/16` giới hạn `postgres = 1.800 MB`, `shared_buffers = 512 MB`, `maintenance_work_mem = 128 MB`)

Công thức ước tính chuẩn từ tài liệu pgvector [1], [2]:
- Kích thước bảng (heap/TOAST): $M_{\text{table}} \approx N \times (d \times b + 64)\text{ bytes}$
- Kích thước đồ thị HNSW (`m = 16`, `ef_construction = 64`): $M_{\text{HNSW}} \approx N \times (8 + d \times b) \times 1,3\text{ bytes}$ (với $d = 1024$; $b = 4$ cho `vector`, $b = 2$ cho `halfvec`).
- Bảng đoạn con (`story_embedding_chunks`): Giả định ước tính **40% truyện dài > 450 từ** và trung bình **2,5 đoạn/truyện dài** $\Rightarrow N_{\text{chunks}} \approx 1,0 \times N$.

| Quy mô kho truyện ($N$) | `vector(1024)` hiện hành (Bảng + HNSW) | `halfvec(1024)` toàn bài (Bảng + HNSW) | Tiết kiệm RAM/Đĩa | `halfvec(1024)` Toàn bài + Bảng Chunk ($N_{\text{chunks}}=N$) | Trạng thái trên VPS 4 GB (`shared_buffers=512MB`, `maint=128MB`) |
| :---: | :---: | :---: | :---: | :---: | :--- |
| **1.000 truyện** *(Phase 1A 3–6 tháng)* | `4,0 + 5,1 = 9,1 MB` | **`2,0 + 2,5 = 4,6 MB`** | `-4,5 MB (-49,5%)` | `9,1 MB` (HNSW tổng `5,0 MB`) | **Rất nhẹ** — nằm gọn 1% `shared_buffers`, build trong RAM `< 1s`. |
| **10.000 truyện** *(Phase 1B / 5k–20k MAU)* | `39,7 + 50,9 = 90,6 MB` | **`20,1 + 25,5 = 45,6 MB`** | `-45,0 MB (-49,7%)` | `91,3 MB` (HNSW tổng `51,0 MB`) | **An toàn tuyệt đối** — HNSW tổng `51 MB < 128 MB` (`maint_work_mem`), chiếm <10% `shared_buffers`. (Nếu giữ `vector` + chunk sẽ chạm `102 MB`, sát trần `128 MB`). |
| **50.000 truyện** *(Ngưỡng chuẩn bị nâng cấp)* | `198,4 + 254,4 = 452,8 MB` | **`100,7 + 127,5 = 228,2 MB`** | `-224,6 MB (-49,6%)` | `456,3 MB` (HNSW tổng `255,0 MB`) | **Chạy tốt trên VPS 4 GB** cho toàn bài (`HNSW 127,5 MB` vừa khít `maint=128MB`); bảng chunk dùng `m=12` giảm đồ thị xuống `~110 MB` hoặc nâng VPS lên **8 GB (`506k đ/tháng` đã VAT theo PMO `#54`)** theo KT-10. |
| **100.000 truyện** *(Phase 2 / 50k+ MAU)* | `396,7 + 508,8 = 905,5 MB` | **`201,4 + 254,9 = 456,3 MB`** | **`-449,2 MB (-49,6%)`** | `912,6 MB` (HNSW tổng `509,8 MB`) | `vector(1024)` **chắc chắn OOM/thrashing** trên VPS 4 GB (`509 MB` chỉ mục toàn bài tràn `512 MB shared_buffers`). `halfvec(1024)` giữ HNSW toàn bài ở `255 MB`, chạy mượt trên VPS 8 GB (`shared_buffers = 2 GB`, `maint = 512 MB`). |

---

### 1.3. Phát hiện đạo văn từng phần cho truyện dài `> 450` từ + Tín hiệu lai Từ vựng (`4-gram` & `pg_trgm`)

Tái sử dụng **chính xác** hàm chia cửa sổ trượt `chunkTextForEmbedding` đã kiểm chứng tại `workers/moderator/src/embedding-classifier.ts:L120-141` (`windowWords = 320`, `overlapWords = 80`, `triggerWords = 450`, bước nhảy `step = 240` từ):
- **Bài ngắn (`≤ 450` từ)**: Chỉ lưu 1 vector trong `story_embeddings` (0 dòng trong `story_embedding_chunks`).
- **Bài dài (`> 450` từ)**: Worker `bge-m3` vốn **đã phải tính** các vector đoạn cho bộ phân loại rủi ro `TD-25` — ta tái sử dụng ngay các vector đoạn đó (tốn **0 ms GPU thêm**!) để gửi kèm trong `POST /internal/moderation-worker/similarity` và lưu vào bảng `story_embedding_chunks`.

#### Công thức Điểm Đạo văn Lai (*Hybrid Plagiarism Score*)
Để chống cả hai hình thái đạo văn — **(i) diễn đạt lại ngữ nghĩa (*paraphrase*)** và **(ii) cắt ghép nguyên văn một đoạn (*patchwork copy-paste*)** — mà **không thay đổi** hằng số `MODERATION_DUPLICATE_COSINE_THRESHOLD = 0.92` (`business-rules.ts:L85`):

1. **Tương đồng toàn bài**: $S_{\text{full}}(q, d) = 1 - \text{dist}_{\cos}(v_q, v_d)$
2. **Tương đồng đoạn cực đại (*Chunked Max-Pooling*)**:
   $$S_{\text{chunk}}(q, d) = \max_{c_i \in \mathcal{C}(q),\; c_j \in \mathcal{C}(d)} \Big(1 - \text{dist}_{\cos}(v_{c_i}, v_{c_j})\Big)$$
3. **Độ chứa đựng 4-gram từ vựng (*Asymmetric 4-gram Containment*)** tính trên Top-5 ứng viên từ bước ANN (tái dùng hàm `word4Grams` & `overlapStats` đã có sẵn tại `workers/moderator/src/validate-sft-corpus.ts:L49-72`):
   $$C_{4}(q, d) = \frac{|G_4(q) \cap G_4(d)|}{\min(|G_4(q)|,\; |G_4(d)|)}$$
   Kết hợp tín hiệu phụ **`pg_trgm`** (`strict_word_similarity`, toán tử `<<%` có chỉ mục GiST/GIN trên `stories.title` và `hook_preview_content` — nguồn [5]) để bắt nhanh sao chép tiêu đề & đoạn mở đầu ngay tại API trước khi worker chạy.
4. **Quy tắc phân luồng đạo văn (bảo toàn 100% `business-rules.ts:L85`)**:
   - **Tự động `REJECT (Q1)`**: Khi $S_{\text{full}} \ge 0{,}92$ (ngưỡng hiện hành `MODERATION_DUPLICATE_COSINE_THRESHOLD`, giữ nguyên tuyệt đối) **HOẶC** ($S_{\text{chunk}} \ge 0{,}94$ **VÀ** $C_4(q, d) \ge 0{,}35$ — bằng chứng chắc chắn sao chép nguyên đoạn, tỷ lệ dương tính giả gần 0%).
   - **Đẩy cờ `tier_flags.partial_plagiarism_suspect = true` → `REVIEW` cho người duyệt** (kèm chỉ số đoạn trùng `maxChunkIndex` để Admin đối chiếu ngay): Khi $S_{\text{chunk}} \ge 0{,}90$ (hoặc $0{,}86 \le S_{\text{full}} < 0{,}92$) **HOẶC** $C_4(q, d) \ge 0{,}22$. *(Ghi chú VETO-01: Luật tự `REJECT` theo cặp `S_chunk + C_4` chỉ kích hoạt sau khi cập nhật `docs/11` mục 3.2; ở Phase 1A có thể bật ngay dạng cờ cảnh báo `tier_flags` cho Admin duyệt tay ở chế độ Bóng!)*

#### Đặc tả SQL Migration & Truy vấn `pgvector 0.8` (Chuẩn cho `06a` mở rộng)
```sql
-- Yêu cầu: pgvector >= 0.8.0 và pg_trgm (cập nhật docs/06a & docs/10 KT-05 trước khi migration)
-- BẮT BUỘC TRƯỚC MIGRATION [QC-DATA-02]: Nạp `pg_trgm` trong `infra/postgres/init/00-extensions.sql`
-- và đăng ký `@electric-sql/pglite/contrib/pg_trgm` trong `createEmbeddedTestDb()` (`packages/db`)
-- trước khi chạy migration dựng `idx_stories_title_trgm` (PGlite mặc định chỉ nạp `pgvector 0.8.7`, chưa nạp `pg_trgm`!).
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- 1. Chuyển story_embeddings sang halfvec(1024) — tiết kiệm 50% RAM & đĩa
ALTER TABLE story_embeddings
    ALTER COLUMN embedding TYPE halfvec(1024) USING embedding::halfvec(1024);

DROP INDEX IF EXISTS idx_story_embeddings_hnsw;
CREATE INDEX idx_story_embeddings_hnsw
    ON story_embeddings
    USING hnsw (embedding halfvec_cosine_ops)
    WITH (m = 16, ef_construction = 64);

-- 2. Bảng vector đoạn cho truyện dài > 450 từ (320 từ / gối 80 từ)
CREATE TABLE story_embedding_chunks (
    story_id    uuid NOT NULL REFERENCES stories(id) ON DELETE CASCADE,
    chunk_idx   smallint NOT NULL CHECK (chunk_idx >= 0),
    word_start  integer NOT NULL CHECK (word_start >= 0),
    word_end    integer NOT NULL CHECK (word_end > word_start),
    embedding   halfvec(1024) NOT NULL,
    PRIMARY KEY (story_id, chunk_idx)
);

CREATE INDEX idx_story_embedding_chunks_hnsw
    ON story_embedding_chunks
    USING hnsw (embedding halfvec_cosine_ops)
    WITH (m = 12, ef_construction = 64);

-- 3. Chỉ mục từ vựng pg_trgm trên tiêu đề công khai (KHÔNG lập chỉ mục lên story_bodies!)
CREATE INDEX idx_stories_title_trgm
    ON stories USING gin (title gin_trgm_ops)
    WHERE status IN ('PUBLISHED', 'PENDING_MODERATION');

-- 4. Tác vụ PurgeJob hằng đêm dọn vector chết của truyện REJECTED/REMOVED quá 30 ngày (giữ HNSW sạch)
DELETE FROM story_embeddings e
 USING stories s
 WHERE e.story_id = s.id
   AND s.status IN ('REJECTED', 'REMOVED')
   AND s.updated_at < now() - INTERVAL '30 days';

DELETE FROM story_embedding_chunks c
 USING stories s
 WHERE c.story_id = s.id
   AND s.status IN ('REJECTED', 'REMOVED')
   AND s.updated_at < now() - INTERVAL '30 days';
```

```sql
-- Truy vấn kiểm trùng toàn bài + sửa lỗi Seq Scan tại worker-internal & admin-review:
-- Chạy bên trong transaction của WorkerInternalService.recordSimilarity()
SET LOCAL hnsw.iterative_scan = 'strict_order';
SET LOCAL hnsw.ef_search = 64;
SET LOCAL hnsw.max_scan_tuples = 20000;
SET LOCAL hnsw.scan_mem_multiplier = 2;

SELECT e.story_id,
       (1 - (e.embedding <=> $1::halfvec(1024)))::float8 AS similarity
  FROM story_embeddings e
  JOIN stories s ON s.id = e.story_id
 WHERE s.author_id <> $2::uuid
   AND s.status IN ('PUBLISHED', 'PENDING_MODERATION')
   AND e.story_id <> $3::uuid
 ORDER BY e.embedding <=> $1::halfvec(1024) ASC
 LIMIT 5;
```

> **Vá lỗi hiệu năng `admin-review.service.ts:L325-336`**: Thay vì `JOIN story_embeddings e2 ... ORDER BY e2.embedding <=> e1.embedding`, tách thành 2 bước trong cùng transaction: (1) lấy `SELECT embedding FROM story_embeddings WHERE story_id = $1` thành hằng số `$vec`, rồi (2) chạy câu lệnh với `ORDER BY e.embedding <=> $vec::halfvec(1024)` kèm `SET LOCAL hnsw.iterative_scan = 'strict_order'` để PostgreSQL dùng đúng `Index Scan using idx_story_embeddings_hnsw` ($O(\log N)$ thay vì $O(N)$).

---

### 1.4. Gợi ý *"Truyện cùng mạch"* an toàn tuyệt đối (0 đụng `story_bodies` & `story_locations_private`)

Đề xuất tính năng khám phá cuối trang đọc/đọc thử: **"Truyện cùng mạch"** (*Related Stories* — endpoint đề xuất `GET /stories/:id/related?limit=6`, **bắt buộc bổ sung vào `docs/06` mục 5.3 trước khi code — VETO-01 & VETO-07**).

**Ràng buộc bảo mật bắt buộc (`AGENTS.md` Quy tắc 2 & 5)**:
- **TUYỆT ĐỐI KHÔNG đọc** `story_bodies`, `story_locations_private`, hay `user_last_checkins`.
- Chỉ đọc `story_embeddings` (vector ngữ nghĩa không đảo ngược được thành văn bản), bảng công khai `stories` (`title`, `slug`, `category`, `place_label`, `ward_display_name`, `province_code`, `display_geog`, `hook_preview_content`, `trending_score`), `story_unlocks` (để hiển thị trạng thái `LOCKED/UNLOCKED` và ưu tiên truyện chưa đọc), và loại trừ tuyệt đối hai chiều `user_blocks`.
- **Hàm kết hợp Ngữ nghĩa × Không gian công khai × Cùng tỉnh**:
  $$R_{\text{related}}(q, s) = 0{,}65 \cdot \text{CosSim}(v_q, v_s) + 0{,}20 \cdot \exp\!\left(-\frac{d_{\text{display}}(q, s)}{15\,\text{km}}\right) + 0{,}10 \cdot \mathbb{I}[\text{province}_q = \text{province}_s] + 0{,}05 \cdot \mathbb{I}[\text{cat}_q = \text{cat}_s]$$
  *(Trong đó $d_{\text{display}}$ đo giữa hai tọa độ **đã làm mờ** `stories.display_geog` — không bao giờ chạm `raw_submitted_geog`!)*

```sql
-- Endpoint đề xuất: GET /api/v1/stories/:id/related (CHỈ đọc stories + story_embeddings + user_blocks + story_unlocks)
-- Bước 1: Lấy (embedding, display_geog, province_code, category) của truyện nguồn $storyId
-- Bước 2: Chạy truy vấn ANN có lọc với pgvector 0.8 relaxed_order (P95 < 25 ms)
SET LOCAL hnsw.iterative_scan = 'relaxed_order';
SET LOCAL hnsw.ef_search = 48;
SET LOCAL hnsw.max_scan_tuples = 8000;

WITH candidates AS (
    SELECT s.id, s.slug, s.title, s.category, s.origin_declaration, s.location_type,
           s.province_code, s.ward_display_name, s.place_label, s.hook_preview_content,
           s.word_count, s.reading_time_sec, s.cover_image_url, s.author_id,
           (1 - (e.embedding <=> $1::halfvec(1024)))::float8 AS sem_sim,
           ST_Distance(s.display_geog, $2::geography) / 1000.0 AS dist_km,
           (su.id IS NOT NULL) AS already_unlocked
      FROM story_embeddings e
      JOIN stories s ON s.id = e.story_id
      LEFT JOIN story_unlocks su ON su.story_id = s.id AND su.user_id = $3::uuid
     WHERE s.status = 'PUBLISHED'
       AND s.published_at IS NOT NULL
       AND s.id <> $4::uuid
       AND ($3::uuid IS NULL OR NOT EXISTS (
             SELECT 1 FROM user_blocks ub
              WHERE (ub.blocker_id = $3::uuid AND ub.blocked_id = s.author_id)
                 OR (ub.blocker_id = s.author_id AND ub.blocked_id = $3::uuid)
           ))
     ORDER BY e.embedding <=> $1::halfvec(1024) ASC
     LIMIT 30
)
SELECT *,
       (0.65 * sem_sim
        + 0.20 * exp(-LEAST(dist_km, 200.0) / 15.0)
        + 0.10 * CASE WHEN province_code = $5::varchar THEN 1.0 ELSE 0.0 END
        + 0.05 * CASE WHEN category = $6::varchar THEN 1.0 ELSE 0.0 END
        - 0.12 * CASE WHEN already_unlocked THEN 1.0 ELSE 0.0 END) AS related_score
  FROM candidates
 WHERE sem_sim >= 0.45
 ORDER BY related_score DESC, id DESC
 LIMIT $7::int;
```

> **Cơ chế dự phòng (*Cold-Start / No-Embedding Fallback* cho `GET /stories/:id/related`)**: Khi truyện nguồn chưa có vector (ví dụ vừa đi đường dự phòng cloud và đang chờ `backfill_embeddings`) **hoặc** nhánh ANN sau ngưỡng `sem_sim >= 0.45` trả về ít hơn `$7` (`limit`) truyện, service bù ngay phần còn thiếu bằng truy vấn dự phòng địa lý – danh mục công khai (vẫn tuyệt đối 0 đụng `story_bodies` / `story_locations_private` và giữ nguyên bộ lọc `user_blocks`):
> ```sql
> SELECT s.id, s.slug, s.title, s.category, s.origin_declaration, s.location_type,
>        s.province_code, s.ward_display_name, s.place_label, s.hook_preview_content,
>        s.word_count, s.reading_time_sec, s.cover_image_url, s.author_id
>   FROM stories s
>  WHERE s.status = 'PUBLISHED' AND s.published_at IS NOT NULL
>    AND s.id <> $1::uuid AND NOT (s.id = ANY($2::uuid[]))
>    AND s.province_code = $3::varchar
>    AND ($4::uuid IS NULL OR NOT EXISTS (
>          SELECT 1 FROM user_blocks ub
>           WHERE (ub.blocker_id = $4::uuid AND ub.blocked_id = s.author_id)
>              OR (ub.blocker_id = s.author_id AND ub.blocked_id = $4::uuid)
>        ))
>  ORDER BY (s.category = $5::varchar) DESC,
>           ST_Distance(s.display_geog, $6::geography) ASC,
>           s.trending_score DESC, s.id DESC
>  LIMIT $7::int;
> ```

---

## MỤC 2. XẾP HẠNG ĐỊA LÝ & KHỞI ĐỘNG NGUỘI: "NGHE KỂ GEO-RANK v2"

### 2.1. Kiểm toán hệ thống xếp hạng hiện hành (`TrendingJob`, `FeedService`, `MapService`)

Kiểm toán trực tiếp 3 tệp `apps/api/src/modules/feed/trending.job.ts`, `feed.service.ts` và `apps/api/src/modules/geo/map.service.ts` chỉ ra **6 hạn chế cấu trúc**:

| # | Vị trí code | Hạn chế thực tế | Hậu quả lên người dùng & North Star |
| :-: | :--- | :--- | :--- |
| 1 | `trending.job.ts:L13,L57` | **Vách đá 7 ngày cứng** (`TRENDING_WINDOW_MS = 7d`): tương tác ở giờ thứ 167 tính 100%, sang giờ 169 tụt về 0%. | Điểm thịnh hành giật cục; kiệt tác địa phương có tỷ lệ đọc trọn vẹn 90% bị biến mất hẳn khỏi bảng tin vào ngày thứ 8. |
| 2 | `feed.service.ts:L299,L386` vs `map.service.ts:L225` | **Hòa điểm bằng UUIDv4 ngẫu nhiên** (`ORDER BY s.trending_score DESC, s.id DESC`). Trong khi đó `map.service.ts` xếp `trending_score DESC, published_at DESC, id DESC`. | Truyện mới đăng (`trending_score = 0`) có UUID đầu `0-3` bị chôn dưới hàng trăm truyện cũ điểm `0`, triệt tiêu cơ hội khám phá bài mới! |
| 3 | `trending.job.ts:L86-90` | **Thiên vị mồi nhử (*Clickbait Bias*)**: `3*reads + 2*unlocks + 2*comments + 1*reactions` cộng thô số tuyệt đối. | Bài có 100 lượt mở khóa nhưng chỉ 5 người đọc hết (5% completion = `215` điểm) đứng trên bài hay có 40 mở khóa, 36 đọc hết (90% completion = `188` điểm). |
| 4 | `feed.service.ts:L228` vs `trending.job.ts` | **Bỏ quên quyền lợi Người Giữ Lửa sáng lập**: `docs/13§4` cam kết *"Truyện được đưa vào mục giới thiệu trong 30 ngày đầu"* và `FeedService` đã đọc `u.is_founding_creator`, nhưng không có trọng số ưu tiên nào. | Mất động lực cho 100 tác giả sáng lập — nguồn cung sống còn ở Phase 1A. |
| 5 | `feed.service.ts:L277-402` | **Không có đa dạng hóa danh mục/tác giả/ô H3** và không có cá nhân hóa nhẹ theo khẩu vị 3 danh mục. | Bảng tin *Quanh bạn* dễ lặp 7–8 bài `LEGEND_MYSTERY` liên tiếp hoặc cùng 1 tác giả/1 con phố. |
| 6 | `stories.media_assets` (`06a:L184`) | Chưa chuẩn bị hệ số mở rộng cho **Audio/Podcast Phase 1.5**. | Phải viết lại toàn bộ hệ xếp hạng khi đạt Cổng D (Phase 1.5). |

---

### 2.2. Thiết kế toán học "Nghe Kể Geo-Rank v2" (100% PostgreSQL + TypeScript nhẹ, 0 ML Microservice)

**Nguyên tắc bất biến**:
- **Tuân thủ tuyệt đối Quy tắc 5 (`VETO-04`)**: Không đọc và không tồn tại lịch sử vị trí người dùng. Ngữ cảnh địa lý duy nhất là `province_code` mà ứng dụng gửi tại thời điểm gọi `GET /feed?tab=nearby&province_code=...` (đã triển khai tại `feed.service.ts:L266-274`).
- **Tuân thủ tuyệt đối Quy tắc 6 (`VETO-05`)**: Phase 1A không dùng bất kỳ tín hiệu tiền thật (Xu Vàng/VIP/quảng cáo thưởng).
- **Bảo toàn Keyset Cursor Pagination & Chống WAL Write-Amplification**: Mọi thành phần toàn cục (kể cả phần khám phá khởi động nguội) được vật chất hóa theo giờ trong `TrendingJob` vào `stories.trending_score` (`ROUND(..., 3)`, chỉ `UPDATE` khi `ABS(diff) >= 0,01` tránh phình WAL & chỉ mục trên VPS 4 GB), giữ nguyên hiệu năng chỉ mục `idx_stories_trending` (`< 15 ms` P95).

#### Bước 1 — Thành phần Gắn kết Suy giảm Hàm mũ (*Continuous Half-Life Engagement*)
Thay vách đá 7 ngày cứng bằng cửa sổ trượt **30 ngày** với trọng số suy giảm liên tục theo nửa đời $H = 72\text{ giờ}$ (3 ngày, $\lambda_t = \frac{\ln 2}{72} \approx 0{,}009627\text{ giờ}^{-1}$) kèm nền dài hạn (*evergreen floor*) $\gamma = 0{,}15$ để truyện kinh điển không rơi về 0:

$$w_{\text{time}}(\Delta h) = \gamma + (1 - \gamma)\cdot 2^{-\Delta h / H}, \qquad \Delta h = \frac{t_{\text{now}} - t_{\text{event}}}{3600}$$

Tổng trọng số gắn kết suy giảm của truyện $s$ (mỗi `user_id` chỉ tính tối đa 1 lần cho mỗi loại hành vi, giữ nguyên tinh thần chống bơm điểm của PRD):
$$E_{\text{raw}}(s) = \sum_{e \in \mathcal{R}_{30d}(s)} 3\cdot w_{\text{time}}(\Delta h_e) + \sum_{e \in \mathcal{U}_{30d}(s)} 2\cdot w_{\text{time}}(\Delta h_e) + \sum_{e \in \mathcal{C}_{30d}(s)} 2\cdot w_{\text{time}}(\Delta h_e) + \sum_{e \in \mathcal{X}_{30d}(s)} 1\cdot w_{\text{time}}(\Delta h_e)$$

Để tránh truyện phổ biến ở siêu đô thị TP.HCM (`79`) đè bẹp hoàn toàn truyện hay ở tỉnh nhỏ trên tab *Thịnh hành*, chuẩn hóa logarit mượt:
$$S_{\text{eng}}(s) = \ln\!\big(1 + E_{\text{raw}}(s)\big)$$

#### Bước 2 — Hệ số Chất lượng Đọc trọn vẹn bằng Empirical Bayes Beta-Binomial (*Completion Quality Shrinkage*)
Thay vì để truyện có 2 lượt mở khóa / 2 đọc hết (100% ảo) hoặc truyện câu view 100 mở / 5 đọc hết (5%) làm nhiễu bảng xếp hạng, ta mô hình hóa tỷ lệ đọc trọn vẹn $\theta_s$ theo phân phối hậu nghiệm liên hợp Beta-Binomial với tiên nghiệm phân tầng theo **danh mục** $c(s) \in \{\text{CULTURE\_HISTORY}, \text{STREET\_LIFE}, \text{LEGEND\_MYSTERY}\}$ và **cấp tỉnh/thành** $p(s)$ (`prov_priors` trên 34 tỉnh/thành `provinces.ts` — đủ cỡ mẫu từ Phase 1A, sẵn sàng thu hẹp về vùng lân cận ô H3 cấp 7 `grid_disk(h, 1)` = 7 ô $\approx 36{,}1\text{ km}^2$ khi mật độ vượt 50k truyện, nguồn [6], [7]):

$$\hat{\mu}_{\text{prior}}(s) = 0{,}6\cdot \bar{r}_{\text{cat}(s)} + 0{,}4\cdot \bar{r}_{\text{prov}(s)}, \qquad \alpha_0(s) = m_0 \cdot \hat{\mu}_{\text{prior}}(s), \quad \beta_0(s) = m_0 \cdot (1 - \hat{\mu}_{\text{prior}}(s))$$

Với độ mạnh tiên nghiệm $m_0 = 10$ lượt mở khóa ảo (truyện mới ít hơn 10 lượt mở khóa sẽ co mượt về trung bình danh mục/tỉnh thay vì nhảy cực đoan):
$$\alpha_s = \alpha_0(s) + R_{\text{complete}}(s), \qquad \beta_s = \beta_0(s) + \max\big(0,\; U_{\text{total}}(s) - R_{\text{complete}}(s)\big)$$
$$\hat{\theta}_{\text{EB}}(s) = \frac{\alpha_s}{\alpha_s + \beta_s}, \qquad Q_{\text{comp}}(s) = 0{,}65 + 0{,}70 \cdot \hat{\theta}_{\text{EB}}(s) \in [0{,}65,\; 1{,}35]$$

- **Kiểm chứng trực giác**: Truyện câu view (`100` mở, `5` đọc hết, $\bar{r}=0{,}55$) có $\hat{\theta}_{\text{EB}} = \frac{5,5+5}{110} = 0{,}095 \Rightarrow Q_{\text{comp}} = 0{,}72$ (bị phạt nặng $-28\%$); truyện chất lượng cao (`40` mở, `36` đọc hết) có $\hat{\theta}_{\text{EB}} = \frac{5,5+36}{50} = 0{,}83 \Rightarrow Q_{\text{comp}} = 1{,}23$ (thưởng $+23\%$), lật ngược hoàn toàn thứ hạng câu view!

#### Bước 3 — Khám phá Khởi động Nguội Có Kiểm soát: Thompson Sampling / Bayesian UCB theo Giờ + Ưu tiên Người Giữ Lửa Sáng Lập (30 ngày)
Để giải quyết đồng thời **(a) truyện mới `≤ 72 giờ` chưa có dữ liệu** và **(b) bảo toàn phân trang con trỏ (*keyset cursor stability*)**:
- Với mỗi truyện có tuổi $a_s \le 72\text{ giờ}$ (tính từ `published_at`) hoặc ít hơn 15 lượt mở khóa, tính **biên bất định hậu nghiệm**:
  $$\sigma_s = \sqrt{\frac{\alpha_s \beta_s}{(\alpha_s + \beta_s)^2 (\alpha_s + \beta_s + 1)}}$$
- **Chế độ mặc định (Bayesian UCB + Thompson Sampling khóa theo khung giờ)**:
  - Trong tác vụ `TrendingJob` chạy mỗi 60 phút, hệ thống sinh 1 mẫu $\tilde{\theta}_s \sim \text{Beta}(\alpha_s, \beta_s)$ (xấp xỉ nhanh bằng chuẩn hóa logit/Gamma hoặc **Bayesian UCB tất định** $\text{UCB}_s = \hat{\theta}_{\text{EB}}(s) + z_{\text{exp}} \cdot \sigma_s$ với $z_{\text{exp}} = 1{,}28$ — phân vị 90%). Dùng phương pháp **khóa hạt giống theo giờ (`epoch_hour`)** cho Thompson Sampling giúp truyện mới được xoay vòng công bằng mỗi giờ nhưng **tuyệt đối không nhảy thứ tự trong cùng phiên lướt trang của người dùng**!
  - Thành phần thưởng khởi động nguội giảm dần mượt về 0 sau 72 giờ:
    $$B_{\text{cold}}(s) = \underbrace{\kappa_{\text{TS}} \cdot \max\!\big(0,\; \tilde{\theta}_s - \hat{\theta}_{\text{EB}}(s)\big) \cdot e^{-a_s / 36}}_{\text{Khám phá Thompson Sampling (tối đa } \le 0{,}90\text{)}} + \underbrace{0{,}45 \cdot \max\!\Big(0,\; 1 - \frac{a_s}{72}\Big)}_{\text{Sàn nâng tươi mới 72h}}$$
    *(Đặt $\kappa_{\text{TS}} = 2{,}5$; khi $a_s > 72\text{h}$ hoặc $U_{\text{total}} \ge 25$, biên khám phá tự triệt tiêu để nhường chỗ cho khai thác chất lượng thật.)*
  - **Thưởng Người Giữ Lửa Sáng Lập (`docs/13§4` — 30 ngày đầu)**:
    $$B_{\text{founder}}(s) = \begin{cases} 0{,}55 \cdot \exp\!\left(-\dfrac{d_s}{21}\right) & \text{nếu } \texttt{u.is\_founding\_creator = true} \text{ và } d_s \le 30\text{ ngày} \\ 0 & \text{ngược lại} \end{cases}$$
    *(Trong đó $d_s$ là số ngày từ `published_at`; đảm bảo truyện của Người Giữ Lửa sáng lập luôn có lực đẩy vào nhóm giới thiệu trong đúng 30 ngày đầu mà không tạo đặc quyền vĩnh viễn.)*
  - **Thưởng Chất lượng Gắn kết Địa phương (từ điểm kiểm duyệt đã có sẵn, 0 chi phí tính toán)**:
    $$B_{\text{ground}}(s) = 0{,}15 \cdot \text{clamp}\!\left(\frac{\text{local\_grounding\_score} - 60}{40},\; 0,\; 1\right)$$
  - **Công tắc Sẵn sàng Audio Phase 1.5 (Chống rò Paywall Audio `VETO-02` — Đồng bộ `@product-lead` `#53` & `@tech-lead` `#64`, tắt ở Phase 1A)**:
    - *Ràng buộc bảo mật*: Toàn văn audio mở khóa (`author_podcast_key` / `tts_audio_key`) lưu tách biệt ở bảng hạn chế `story_audio_private` + Private R2 Bucket cấp Signed URL `TTL ≤ 15 phút` sau khi kiểm `story_unlocks`. Cột công khai `stories.media_assets` **CHỈ** chứa cờ boolean & metadata công khai (`has_author_podcast`, `has_ai_tts`, `audio_duration_sec`, `audio_preview_url` cho đoạn 20% đọc thử).
    $$B_{\text{audio}}(s) = w_{\text{audio}} \cdot \begin{cases} 1{,}0 & \text{nếu } (\texttt{media\_assets->>'has\_author\_podcast'})::boolean = \texttt{true} \\ 0{,}6 & \text{nếu } (\texttt{media\_assets->>'has\_ai\_tts'})::boolean = \texttt{true} \\ 0 & \text{ngược lại} \end{cases}$$
    - **Phase 1A & 1B**: $w_{\text{audio}} = 0$ (tắt hoàn toàn).
    - **Phase 1.5 (sau Cổng D)**: Bật $w_{\text{audio}} = 0{,}25$ (ưu tiên giọng thật podcast tác giả > AI TTS).

#### Điểm Xếp hạng Toàn cục Vật chất hóa (`stories.trending_score` — tính mỗi giờ, ngưỡng deadband `>= 0,01`)
$$\text{GeoRank}_{\text{global}}(s) = \Big(S_{\text{eng}}(s)\cdot Q_{\text{comp}}(s) + B_{\text{cold}}(s) + B_{\text{founder}}(s) + B_{\text{ground}}(s) + B_{\text{audio}}(s)\Big)$$

#### Bước 4 — Cá nhân hóa An toàn Quyền riêng tư (Quy tắc 5), MMR & Bảo toàn Phân trang Con trỏ (0 Lặp / 0 Rớt Bài)
Thực hiện ngay trong `FeedService` (TypeScript, độ phức tạp $O(K^2)$ với $K = 60$ ứng viên lấy từ Postgres — mất **< 1,5 ms CPU**, 0 Redis, 0 lịch sử GPS!):
1. **Hồ sơ Khẩu vị Danh mục phi-GPS ($a_u \in [0, 1]^3$)**: Tính từ lịch sử `story_unlocks` + `reading_progress` (hoàn thành) + `story_reactions` + `bookmarks` của chính `viewerId` (chỉ 1 truy vấn `GROUP BY s.category` mất `< 2 ms`, có thể cache in-memory 5 phút trong NestJS):
   $$a_{u, c} = \frac{n_{u, c} + 1}{\sum_{c' \in \mathcal{C}} n_{u, c'} + 3} \qquad \text{(làm mượt Dirichlet } \text{Dir}(1,1,1)\text{)}$$
2. **Kiến trúc Con trỏ Hai Tầng (*Frozen Top-60 MMR Window → Keyset Cursor*) chống mất/lặp bài giữa Trang 1 ↔ Trang 2**:
   - *Vấn đề nếu làm ngây thơ*: Nếu Trang 1 lấy Top-60 rồi dùng MMR nhặt 20 bài ra trả về và đóng gói keyset cursor theo bài cuối của 20 bài đó, thì Trang 2 sẽ **bỏ sót vĩnh viễn** các bài còn lại trong Top-60 có điểm cao hơn hoặc **lặp lại** các bài đã xuất hiện ở Trang 1.
   - *Giải pháp tất định 0 Redis*: Vì `stories.trending_score` đóng băng trọn 1 khung giờ (`epoch_hour`), `FeedService` tách rõ 2 vùng:
     - **Vùng khám phá Top-60 (Trang 1–3, `idx ∈ {0, 20, 40}`)**: Lấy cố định Top-60 theo `(trending_score DESC, published_at DESC, id DESC)`, chạy MMR tất định sắp xếp **toàn bộ 60 bài**, cắt lát `[idx .. idx+limit-1]` và mã hóa con trỏ `{ k: "mmr", h: epochHour, i: idx + limit, ts: item60.score, tp: item60.publishedAt, ti: item60.id }`. Trang 1→2→3 đi hết trọn vẹn 60 bài **không lặp 1 bài, không rớt 1 bài**!
     - **Vùng đuôi từ bài #61 trở đi (`idx >= 60` hoặc hết `epoch_hour`)**: Bàn giao liền mạch sang con trỏ keyset chuẩn `(s.trending_score, s.published_at, s.id) < ($ts, $tp, $ti)`, và chỉ chạy MMR **nội bộ trong từng lát 20 bài** của trang đó (không vượt ranh giới con trỏ keyset).
3. **Điểm Cá nhân hóa & Công thức MMR trên 3 danh mục, tác giả & ô `h3_res7`**:
   $$\text{Score}_u(s) = \text{GeoRank}_{\text{global}}(s) \cdot \big(0{,}85 + 0{,}45 \cdot a_{u, \text{cat}(s)}\big) - 0{,}80 \cdot \mathbb{I}[\text{đã đọc trọn vẹn}] + 0{,}30 \cdot \mathbb{I}[\text{đang theo dõi tác giả}]$$
   Với tập ứng viên $R$ đã chuẩn hóa Min-Max điểm về $[0, 1]$, chọn lần lượt từng truyện vào danh sách kết quả $S$:
   $$s^* = \arg\max_{i \in R \setminus S} \left[\lambda \cdot \widehat{\text{Score}}_u(i) - (1 - \lambda) \cdot \max_{j \in S} \text{Sim}_{\text{div}}(i, j)\right], \qquad \lambda = 0{,}72$$
   Trong đó độ tương đồng đa dạng $\text{Sim}_{\text{div}}(i, j)$ chỉ dùng cột công khai của `stories` (0 đụng `story_locations_private`):
   $$\text{Sim}_{\text{div}}(i, j) = 0{,}45 \cdot \mathbb{I}[\text{cat}_i = \text{cat}_j] + 0{,}30 \cdot \mathbb{I}[\text{h3\_res7}_i = \text{h3\_res7}_j] + 0{,}25 \cdot \mathbb{I}[\text{author}_i = \text{author}_j]$$
   - **Hiệu ứng thực tế**: Trong 10 bài đầu tiên trên màn hình *Quanh bạn* hoặc *Thịnh hành*, luôn đảm bảo hiện diện ít nhất 2–3 danh mục (`CULTURE_HISTORY`, `STREET_LIFE`, `LEGEND_MYSTERY`), không bị 2 bài liên tiếp cùng tác giả và không dồn cụm vào đúng 1 ô H3 duy nhất!

#### Bản vẽ SQL `TrendingJob.recompute()` (Postgres-native, lọc `app_reviewer` + tự tương tác tác giả + chống WAL write-amplification)
```sql
-- Chạy mỗi 60 phút trong TrendingJob (cập nhật docs/04 P.hệ 3 mục 1 & docs/15 S5-01 trước khi triển khai)
-- Đã sửa [DS-01] & [DS-04]: loại app_reviewer + tự tương tác tác giả; ROUND(...,3) + deadband >=0.01 tránh phình WAL;
-- khóa AT TIME ZONE 'UTC' cho jitter theo giờ; chỉ đọc cờ boolean công khai trên media_assets (không lộ URL audio).
WITH params AS (
    SELECT $1::timestamptz AS now_ts,
           $2::double precision AS audio_weight,   -- 0.0 ở Phase 1A/1B; 0.25 ở Phase 1.5
           72.0::double precision AS half_life_h,
           0.15::double precision AS evergreen_floor,
           10.0::double precision AS eb_prior_m0
),
excluded_users AS (
    SELECT id FROM users WHERE username = 'app_reviewer'
),
eng_reads AS (
    SELECT rp.story_id,
           SUM(p.evergreen_floor + (1 - p.evergreen_floor) * POWER(2.0, -GREATEST(0, EXTRACT(EPOCH FROM (p.now_ts - rp.completed_at))/3600.0) / p.half_life_h)) AS w_reads
      FROM reading_progress rp
      JOIN stories st ON st.id = rp.story_id, params p
     WHERE rp.completed_at >= p.now_ts - INTERVAL '30 days'
       AND rp.user_id <> st.author_id
       AND rp.user_id NOT IN (SELECT id FROM excluded_users)
     GROUP BY rp.story_id
),
eng_unlocks AS (
    SELECT su.story_id,
           SUM(p.evergreen_floor + (1 - p.evergreen_floor) * POWER(2.0, -GREATEST(0, EXTRACT(EPOCH FROM (p.now_ts - su.unlocked_at))/3600.0) / p.half_life_h)) AS w_unlocks
      FROM story_unlocks su
      JOIN stories st ON st.id = su.story_id, params p
     WHERE su.unlocked_at >= p.now_ts - INTERVAL '30 days'
       AND su.user_id <> st.author_id
       AND su.user_id NOT IN (SELECT id FROM excluded_users)
     GROUP BY su.story_id
),
eng_comments AS (
    SELECT c.story_id,
           SUM(p.evergreen_floor + (1 - p.evergreen_floor) * POWER(2.0, -GREATEST(0, EXTRACT(EPOCH FROM (p.now_ts - c.created_at))/3600.0) / p.half_life_h)) AS w_comments
      FROM (SELECT cm.story_id, cm.user_id, MAX(cm.created_at) AS created_at
              FROM comments cm
              JOIN stories st ON st.id = cm.story_id
             WHERE cm.status = 'VISIBLE'
               AND cm.created_at >= $1::timestamptz - INTERVAL '30 days'
               AND cm.user_id <> st.author_id
               AND cm.user_id NOT IN (SELECT id FROM excluded_users)
             GROUP BY cm.story_id, cm.user_id) c, params p
     GROUP BY c.story_id
),
eng_reactions AS (
    SELECT sr.story_id,
           SUM(p.evergreen_floor + (1 - p.evergreen_floor) * POWER(2.0, -GREATEST(0, EXTRACT(EPOCH FROM (p.now_ts - sr.created_at))/3600.0) / p.half_life_h)) AS w_reactions
      FROM story_reactions sr
      JOIN stories st ON st.id = sr.story_id, params p
     WHERE sr.created_at >= p.now_ts - INTERVAL '30 days'
       AND sr.user_id <> st.author_id
       AND sr.user_id NOT IN (SELECT id FROM excluded_users)
     GROUP BY sr.story_id
),
cat_priors AS (
    SELECT s.category,
           LEAST(0.95, GREATEST(0.20, COALESCE(SUM(s.complete_read_count)::float8 / NULLIF(SUM(s.unlock_count), 0), 0.55))) AS cat_rate
      FROM stories s
      JOIN users u ON u.id = s.author_id
     WHERE s.status = 'PUBLISHED' AND u.username <> 'app_reviewer'
     GROUP BY s.category
),
prov_priors AS (
    SELECT s.province_code,
           LEAST(0.95, GREATEST(0.20, COALESCE(SUM(s.complete_read_count)::float8 / NULLIF(SUM(s.unlock_count), 0), 0.55))) AS prov_rate
      FROM stories s
      JOIN users u ON u.id = s.author_id
     WHERE s.status = 'PUBLISHED' AND u.username <> 'app_reviewer'
     GROUP BY s.province_code
),
latest_grounding AS (
    SELECT DISTINCT ON (story_id) story_id,
           COALESCE((ai_scores_json->>'local_grounding_score')::float8, 60.0) AS grounding_score
      FROM moderation_jobs
     WHERE ai_scores_json IS NOT NULL
     ORDER BY story_id, created_at DESC
),
scored AS (
    SELECT s.id,
           ROUND((
             -- 1. Gắn kết suy giảm hàm mũ × Chất lượng Empirical Bayes Beta-Binomial
             LN(1.0 + COALESCE(er.w_reads, 0)*3.0 + COALESCE(eu.w_unlocks, 0)*2.0
                    + COALESCE(ec.w_comments, 0)*2.0 + COALESCE(ex.w_reactions, 0)*1.0)
             * (0.65 + 0.70 * (
                  (p.eb_prior_m0 * (0.6*COALESCE(cp.cat_rate, 0.55) + 0.4*COALESCE(pp.prov_rate, 0.55)) + s.complete_read_count)
                  / (p.eb_prior_m0 + GREATEST(s.unlock_count, s.complete_read_count))
               ))
             -- 2. Khám phá khởi động nguội (Bayesian UCB khóa theo giờ UTC × suy giảm mượt exp(-a_s/36) + sàn tươi mới 72h)
             -- Đã vá [QC-DATA-03]: bổ sung nhân tử EXP(-age_h / 36.0) khớp công thức Bước 3 (triệt tiêu vách rơi ở giờ thứ 72)
             + CASE WHEN EXTRACT(EPOCH FROM (p.now_ts - s.published_at))/3600.0 <= 72.0 THEN
                 0.45 * GREATEST(0.0, 1.0 - EXTRACT(EPOCH FROM (p.now_ts - s.published_at))/259200.0)
                 + 1.60 * SQRT(
                     ((p.eb_prior_m0*(0.6*COALESCE(cp.cat_rate, 0.55)+0.4*COALESCE(pp.prov_rate, 0.55))+s.complete_read_count)
                      * (p.eb_prior_m0*(1-(0.6*COALESCE(cp.cat_rate, 0.55)+0.4*COALESCE(pp.prov_rate, 0.55)))+GREATEST(0,s.unlock_count-s.complete_read_count)))
                     / (POWER(p.eb_prior_m0 + GREATEST(s.unlock_count, s.complete_read_count), 2)
                        * (p.eb_prior_m0 + GREATEST(s.unlock_count, s.complete_read_count) + 1.0))
                   )
                   * EXP(-GREATEST(0.0, EXTRACT(EPOCH FROM (p.now_ts - s.published_at))/3600.0) / 36.0)
                   -- Jitter Thompson tất định theo giờ UTC (0..1) giúp xoay vòng công bằng giữa các truyện mới
                   * (0.5 + 0.5 * ((('x' || SUBSTRING(MD5(s.id::text || TO_CHAR(p.now_ts AT TIME ZONE 'UTC', 'YYYYMMDDHH24')), 1, 8))::bit(32)::bigint & 65535) / 65535.0))
               ELSE 0.0 END
             -- 3. Ưu tiên 30 ngày cho Người Giữ Lửa sáng lập (docs/13 §4)
             + CASE WHEN u.is_founding_creator
                     AND EXTRACT(EPOCH FROM (p.now_ts - s.published_at))/86400.0 <= 30.0
                    THEN 0.55 * EXP(-GREATEST(0.0, EXTRACT(EPOCH FROM (p.now_ts - s.published_at))/86400.0) / 21.0)
                    ELSE 0.0 END
             -- 4. Điểm gắn kết địa phương (local_grounding_score)
             + 0.15 * LEAST(1.0, GREATEST(0.0, (COALESCE(lg.grounding_score, 60.0) - 60.0) / 40.0))
             -- 5. Công tắc Audio Phase 1.5 (0 ở Phase 1A/1B; CHỈ đọc cờ boolean công khai, không lộ full URL)
             + p.audio_weight * CASE
                 WHEN COALESCE((s.media_assets->>'has_author_podcast')::boolean, false) THEN 1.0
                 WHEN COALESCE((s.media_assets->>'has_ai_tts')::boolean, false) THEN 0.6
                 ELSE 0.0
               END
           )::numeric, 3)::double precision AS new_score
      FROM stories s
      JOIN users u ON u.id = s.author_id
      LEFT JOIN cat_priors cp ON cp.category = s.category
      LEFT JOIN prov_priors pp ON pp.province_code = s.province_code
      CROSS JOIN params p
      LEFT JOIN eng_reads er ON er.story_id = s.id
      LEFT JOIN eng_unlocks eu ON eu.story_id = s.id
      LEFT JOIN eng_comments ec ON ec.story_id = s.id
      LEFT JOIN eng_reactions ex ON ex.story_id = s.id
      LEFT JOIN latest_grounding lg ON lg.story_id = s.id
     WHERE s.status = 'PUBLISHED'
       AND s.published_at IS NOT NULL
       AND u.username <> 'app_reviewer'
)
UPDATE stories s
   SET trending_score = sc.new_score
  FROM scored sc
 WHERE s.id = sc.id
   AND (s.trending_score IS DISTINCT FROM sc.new_score)
   AND ABS(COALESCE(s.trending_score, 0) - sc.new_score) >= 0.01;
```

#### Pseudocode TypeScript MMR Re-ranking & Con trỏ Hai Tầng (trong `FeedService`)
```ts
export interface RankCandidate {
  id: string;
  publishedAtCursor: string;
  category: "CULTURE_HISTORY" | "STREET_LIFE" | "LEGEND_MYSTERY";
  h3Res7: string;
  authorId: string;
  globalScore: number;
  alreadyCompleted: boolean;
  followingAuthor: boolean;
}

export type FeedV2Cursor =
  | { k: "mmr"; h: string; i: number; ts: number; tp: string; ti: string }
  | { k: "score"; s: number; p: string; i: string };

/**
 * Sắp xếp toàn bộ cửa sổ Top-60 bằng MMR tất định trong cùng `epochHour` (0 lặp / 0 rớt bài giữa trang 1..3),
 * sau bài #60 chuyển liền mạch sang Keyset Cursor `(trending_score, published_at, id)` và chỉ MMR nội bộ từng trang 20 bài.
 */
export function rerankWithMmr(
  candidates: readonly RankCandidate[],
  categoryAffinity: Record<RankCandidate["category"], number>,
  limit: number,
  lambda = 0.72,
): RankCandidate[] {
  if (candidates.length <= 1) return [...candidates];
  const raw = candidates.map((c) => ({
    c,
    score:
      c.globalScore * (0.85 + 0.45 * (categoryAffinity[c.category] ?? 1 / 3))
      - (c.alreadyCompleted ? 0.8 : 0)
      + (c.followingAuthor ? 0.3 : 0),
  }));
  const minS = Math.min(...raw.map((x) => x.score));
  const span = Math.max(1e-6, Math.max(...raw.map((x) => x.score)) - minS);
  const pool = raw.map((x) => ({ c: x.c, norm: (x.score - minS) / span }));

  const selected: RankCandidate[] = [];
  while (selected.length < limit && pool.length > 0) {
    let bestIdx = 0;
    let bestVal = -Infinity;
    for (let i = 0; i < pool.length; i += 1) {
      const item = pool[i]!;
      let maxSim = 0;
      for (const s of selected) {
        const sim =
          (item.c.category === s.category ? 0.45 : 0)
          + (item.c.h3Res7 === s.h3Res7 ? 0.30 : 0)
          + (item.c.authorId === s.authorId ? 0.25 : 0);
        if (sim > maxSim) maxSim = sim;
      }
      const mmr = lambda * item.norm - (1 - lambda) * maxSim;
      if (mmr > bestVal) {
        bestVal = mmr;
        bestIdx = i;
      }
    }
    selected.push(pool.splice(bestIdx, 1)[0]!.c);
  }
  return selected;
}
```

> **Sửa lỗi tie-break trong `FeedService`**: Đồng bộ ngay `ORDER BY s.trending_score DESC, s.published_at DESC, s.id DESC` (thêm `published_at` vào cursor điểm) để khớp hoàn toàn với `MapService:L225` và chấm dứt việc sắp xếp truyện mới bằng UUIDv4 ngẫu nhiên.

---

## MỤC 3. CÂN BẰNG MẬT ĐỘ BẢN ĐỒ 34 TỈNH/THÀNH VIỆT NAM & CHIẾN LƯỢC PHỦ MỒI (CSDI)

### 3.1. Kiểm toán `docs/12` dưới lăng kính Địa giới 34 tỉnh/thành hậu 01/7/2025 & Du lịch Việt Nam 2026

Theo **Nghị quyết số 202/2025/QH15** (hiệu lực chính thức từ 01/7/2025; nguồn [8], [9]), Việt Nam gồm đúng **34 đơn vị hành chính cấp tỉnh** (6 thành phố trực thuộc Trung ương + 28 tỉnh) theo mô hình **2 cấp (tỉnh/thành → phường/xã/đặc khu, không còn cấp huyện)**, tổng diện tích tự nhiên `331.327,01 km²` (tương đương ~`64.195` ô lưới lục giác **H3 cấp 7** với diện tích trung bình `5,1613 km²/ô` và cạnh `1,406 km`, nguồn [6]). Quần đảo **Hoàng Sa** thuộc TP. Đà Nẵng (`48`) và quần đảo **Trường Sa** thuộc tỉnh Khánh Hòa (`56`) luôn hiển thị kèm lớp nhãn chủ quyền riêng `sovereignty-labels` ở zoom 4–16 (`provinces.ts:L57-76`, Quy tắc 7 & 8).

> **Lưu ý khoa học về số liệu dân số**: Bảng dưới sử dụng **quy mô dân số hành chính theo Nghị quyết 202/2025/QH15** (nguồn [8], [9], [10] — tổng `113.571.926` người do tính gộp thường trú + tạm trú từ CSDL quốc gia về dân cư để sắp xếp ĐVHC; khác với dân số trung bình điều tra nhân khẩu học Tổng cục Thống kê `~101,3 triệu` người, nguồn [11]). Dùng quy mô dân số thực tế có mặt (thường trú + tạm trú) phản ánh **chính xác hơn** lượng người mở app thực địa tại các siêu đô thị nhập cư như TP.HCM mới (`14,00 triệu`) hay Bắc Ninh (`3,62 triệu`).

Theo thống kê **Cục Du lịch Quốc gia Việt Nam (VNAT)** (nguồn [12], [13]): năm 2025 Việt Nam đạt **130–137 triệu lượt khách nội địa** + >20–22 triệu khách quốc tế; 10 tháng đầu năm 2026 tiếp tục đón **133 triệu lượt khách nội địa** + 19,5 triệu khách quốc tế — dẫn đầu là siêu cụm **TP.HCM mới** (53,5 triệu lượt, tích hợp Bình Dương & Vũng Tàu), **Hà Nội** (33,7 triệu lượt), **Đà Nẵng – Hội An mới** (17,3 triệu lượt lưu trú), **Quảng Ninh**, **Khánh Hòa – Ninh Thuận**, **Lâm Đồng – Phan Thiết** (tỉnh lớn nhất nước `24.233 km²`), **Ninh Bình** (tăng trưởng >26%), và **An Giang – Phú Quốc** (`4,95 triệu` dân — đông dân thứ 3 cả nước!).

**Phát hiện kiểm toán `docs/12` (300 truyện = 120 cụm lõi HN/HCM + 180 rải 34 tỉnh)**:
1. **Lệch pha nghiêm trọng ở các "siêu tỉnh hợp nhất"**: `docs/12` chỉ phân `5–8` truyện cho những cụm dân số + du lịch khổng lồ như Hải Phòng (`31`: 5 truyện cho 4,66 triệu dân), An Giang (`91`: 6 truyện cho 4,95 triệu dân + Phú Quốc), Ninh Bình (`37`: 6 truyện cho 4,41 triệu dân + Tràng An), Khánh Hòa (`56`: 5 truyện cho Nha Trang + Vĩnh Hy + Trường Sa), Đà Nẵng (`48`: 8 truyện cho Đà Nẵng + Hội An + Mỹ Sơn + Hoàng Sa), Lâm Đồng (`68`: 8 truyện cho Đà Lạt + Mũi Né + Tà Đùng).
2. **Đứt gãy vùng vệ tinh của siêu đô thị TP.HCM (`79`)**: 60/66 truyện nằm trong khu trung tâm Sài Gòn – Chợ Lớn – Bến Nghé; toàn bộ Bình Dương + Bà Rịa – Vũng Tàu + khu Đông chỉ có `6` truyện!
3. **Bẫy nuốt mất suất *Người Khai Mở* (`pioneer.service.ts:L44-51`)**: Mã nguồn `PioneerService` kiểm tra `NOT EXISTS (SELECT 1 FROM stories o WHERE o.h3_res7 = s.h3_res7 AND o.status = 'PUBLISHED')` — tức là **bất kỳ truyện mồi nào của Ban biên tập (`is_system_account = true`) rơi vào một ô `h3_res7` sẽ đóng vĩnh viễn suất `+30 Đốm Lửa` ở ô đó cho người dùng thật!**

---

### 3.2. Định nghĩa Toán học Chỉ số Thiếu hụt Khởi động Nguội (**CSDI — Cold-Start Deficit Index**)

#### A. Đo lường nhu cầu cấp ô `h3_res7` tuân thủ tuyệt đối Quy tắc 5 (0 lưu lịch sử GPS cá nhân)
`analytics_events` chỉ được ghi `province_code` (không ghi tọa độ hay `h3_res9` theo `user_id` để chống tái định danh — `06a:L594`, Quy tắc 5). Để đo chính xác ô `h3_res7` nào đang "khát truyện" khi người dùng bấm *"Quét quanh đây"*, ta bổ sung một bảng đếm tổng hợp **hoàn toàn vô danh (không có cột `user_id` hay `anon_id`)** được `ScanService.scanNearby()` cộng dồn trực tiếp phía server:

```sql
-- Bảng đếm nhu cầu địa lý ẩn danh thống nhất liên khối DA↔DS (KHÔNG có user_id/anon_id/h3_res9 — tuân thủ Quy tắc 5)
-- PRIMARY KEY (stat_date, province_code, h3_res7) tránh ghi đè province_code tại các ô H3 cắt ranh giới 2 tỉnh.
-- Chỉ hiển thị trên Admin/DS khi tổng total_scans >= 5 (k-anonymity, chống suy ngược vị trí người quét đơn lẻ).
CREATE TABLE geo_cell_demand_daily (
    stat_date             date        NOT NULL,   -- theo Asia/Ho_Chi_Minh
    province_code         varchar(2)  NOT NULL REFERENCES provinces(code),
    h3_res7               varchar(16) NOT NULL,
    total_scans           integer     NOT NULL DEFAULT 0,
    zero_result_scans     integer     NOT NULL DEFAULT 0,
    pioneer_open_scans    integer     NOT NULL DEFAULT 0,
    PRIMARY KEY (stat_date, province_code, h3_res7)
);
CREATE INDEX idx_geo_cell_demand_prov_date ON geo_cell_demand_daily (province_code, stat_date DESC);
```

#### B. Công thức $\text{CSDI}_p$ cấp tỉnh và $\text{CSDI}_h$ cấp ô `h3_res7`
1. **Tỷ trọng Nhu cầu Tiên nghiệm (*Prior Demand Share*) cho mỗi tỉnh $p \in \{1,\dots,34\}$** (dùng trước khi có đủ dữ liệu quét thực tế):
   $$D_p = 0{,}45 \cdot \frac{\text{Pop}_p}{\sum_{k=1}^{34} \text{Pop}_k} + 0{,}55 \cdot \frac{\text{TourIdx}_p}{\sum_{k=1}^{34} \text{TourIdx}_k}$$
   Và **Hệ số Thiếu hụt Tiên nghiệm** tại mốc $N$ truyện: $\text{DR}_p^{(N)} = \dfrac{D_p}{S_p^{(N)}}$ (với $S_p^{(N)} = n_p / N$; $\text{DR}_p > 1{,}0$ nghĩa là tỉnh đang thiếu truyện so với nhu cầu!).
2. **Chỉ số CSDI Động cấp Tỉnh** (cập nhật hằng tuần sau khi vận hành thực tế):
   $$\text{CSDI}_p(t) = 0{,}40 \cdot \underbrace{\frac{Z_p + 3 \cdot \bar{Z}}{N_{\text{scan}, p} + 3}}_{\text{ZRSR mượt Empirical Bayes}} + 0{,}25 \cdot \underbrace{\frac{P_{\text{open}, p}}{N_{\text{scan}, p} + 3}}_{\text{Tỷ lệ quét trúng ô Khai Mở trống}} + 0{,}35 \cdot \underbrace{\text{clip}\!\left(\frac{D_p}{S_p(t) + 0{,}005},\; 0,\; 2{,}5\right) / 2{,}5}_{\text{Chênh lệch cung–cầu 2026}}$$
3. **Chỉ số CSDI cấp Ô `h3_res7`** (chỉ tính với các ô có $\sum_{30d} \text{total\_scans} \ge 5$, kết hợp làm mượt không gian `grid_disk(h, 1)` gồm 7 ô):
   $$\text{CSDI}_h = \frac{Z_h + 0{,}3 \sum_{u \in \mathcal{N}_1(h)} Z_u}{N_h + 0{,}3 \sum_{u \in \mathcal{N}_1(h)} N_u + 5} \cdot \left(1 + 0{,}5 \cdot \mathbb{I}[\text{ô } h \text{ chưa có truyện}]\right) \cdot \ln(1 + N_h)$$
   - Ô nào có $\text{CSDI}_h$ nằm trong **Top 10% toàn tỉnh** trở thành mục tiêu ưu tiên số 1 cho chiến dịch cộng đồng và biên tập.

---

### 3.3. Bảng Phân bổ Chính xác **300 → 500 → 1.500 Truyện** cho đủ 34 Tỉnh/Thành (`provinces.ts`)

Toàn bộ mã tỉnh khớp 100% `packages/shared/src/provinces.ts:L15-50`; tổng các cột khớp tuyệt đối **`300` · `500` · `1.500`** (đã kiểm toán số học bằng script).

| Mã | Tỉnh / Thành phố | Hợp nhất từ (01/7/2025) | Dân số NQ 202 (triệu) | Diện tích (km²) | Số ô H3 c.7 (~) | Chỉ số Du lịch 2026* | $D_p$ (%) | Hệ số thiếu $\text{DR}^{(300)}$ | Mốc 300 (`docs/12`) | Mốc 500 (+200, T+8w) | Mốc 1.500 (T+12m) | Trọng tâm không gian & Ghi chú chủ quyền |
| :-: | :--- | :--- | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :--- |
| `01` | **Hà Nội** | — | 8,81 | 3.359,8 | 651 | 1,00 | 6,06% | 0,28† | **64** | **86** | **200** | 60 lõi Phố Cổ–Hồ Gươm–Hồ Tây; +22 mở rộng Ba Vì, Đường Lâm, Cổ Loa, Sóc Sơn |
| `04` | **Cao Bằng** | — | 0,57 | 6.700,4 | 1.298 | 0,45 | 1,38% | 1,04 | **4** | **6** | **18** | Bản Giốc, Pác Bó, công viên địa chất Non Nước |
| `08` | **Tuyên Quang** | Tuyên Quang, Hà Giang | 1,87 | 13.795,6 | 2.673 | 0,65 | 2,41% | 1,44 | **5** | **9** | **28** | Cao nguyên đá Đồng Văn, Mã Pí Lèng, Tân Trào |
| `11` | **Điện Biên** | — | 0,67 | 9.539,9 | 1.848 | 0,40 | 1,29% | 0,97 | **4** | **6** | **18** | Di tích Điện Biên Phủ, A Pa Chải, Mường Phăng |
| `12` | **Lai Châu** | — | 0,51 | 9.068,7 | 1.757 | 0,35 | 1,10% | 0,83 | **4** | **5** | **15** | Đèo Ô Quy Hồ, Sìn Hồ, bản văn hóa dân tộc |
| `14` | **Sơn La** | — | 1,40 | 14.109,8 | 2.734 | 0,50 | 1,84% | 1,38 | **4** | **7** | **22** | Mộc Châu, Tà Xùa, nhà tù Sơn La |
| `15` | **Lào Cai** | Lào Cai, Yên Bái | 1,78 | 13.257,0 | 2.569 | 0,75 | 2,63% | 1,58 | **5** | **11** | **35** | Sa Pa, Bắc Hà, Mù Cang Chải, hồ Thác Bà |
| `19` | **Thái Nguyên** | Thái Nguyên, Bắc Kạn | 1,80 | 8.375,3 | 1.623 | 0,40 | 1,74% | 1,04 | **5** | **7** | **20** | Hồ Ba Bể, ATK Định Hóa, vùng chè Tân Cương |
| `20` | **Lạng Sơn** | — | 0,88 | 8.310,2 | 1.610 | 0,40 | 1,38% | 1,03 | **4** | **6** | **18** | Thành nhà Mạc, Mẫu Sơn, ải Chi Lăng |
| `22` | **Quảng Ninh** | — | 1,50 | 6.207,9 | 1.203 | 0,90 | 2,90% | 1,45 | **6** | **14** | **48** | Vịnh Hạ Long, Yên Tử, Cô Tô, Vân Đồn, Bãi Cháy |
| `24` | **Bắc Ninh** | Bắc Ninh, Bắc Giang | 3,62 | 4.718,6 | 914 | 0,45 | 2,59% | 1,55 | **5** | **8** | **26** | Làng Quan họ, chùa Dâu, Tây Yên Tử, Xương Giang |
| `25` | **Phú Thọ** | Phú Thọ, Vĩnh Phúc, Hòa Bình | 4,02 | 9.361,4 | 1.814 | 0,60 | 3,13% | 1,57 | **6** | **10** | **34** | Đền Hùng, Tam Đảo, Mai Châu, hồ Hòa Bình |
| `31` | **Hải Phòng** | Hải Phòng, Hải Dương | 4,66 | 3.194,7 | 619 | 0,75 | 3,77% | **2,26** | **5** | **13** | **46** | **Thiếu hụt #1**: Cát Bà, Đồ Sơn, Côn Sơn – Kiếp Bạc, phố cảng |
| `33` | **Hưng Yên** | Hưng Yên, Thái Bình | 3,57 | 2.514,8 | 487 | 0,40 | 2,44% | 1,46 | **5** | **7** | **24** | Phố Hiến, chùa Keo, làng nghề đồng bằng |
| `37` | **Ninh Bình** | Ninh Bình, Hà Nam, Nam Định | 4,41 | 3.942,6 | 764 | 0,85 | 3,93% | **1,97** | **6** | **14** | **48** | **Thiếu hụt #3**: Tràng An, Hoa Lư, Tam Chúc, Đền Trần – Phủ Dầy |
| `38` | **Thanh Hóa** | — | 4,32 | 11.114,7 | 2.153 | 0,60 | 3,25% | 1,63 | **6** | **9** | **32** | Thành nhà Hồ, Lam Kinh, Pù Luông, Sầm Sơn |
| `40` | **Nghệ An** | — | 3,83 | 16.486,5 | 3.194 | 0,55 | 2,93% | 1,76 | **5** | **9** | **30** | Kim Liên, Cửa Lò, miền Tây xứ Nghệ |
| `42` | **Hà Tĩnh** | — | 1,62 | 5.994,5 | 1.161 | 0,40 | 1,67% | 1,25 | **4** | **6** | **18** | Ngã ba Đồng Lộc, chùa Hương Tích, Tiên Điền |
| `44` | **Quảng Trị** | Quảng Trị, Quảng Bình | 1,87 | 12.700,0 | 2.461 | 0,65 | 2,41% | 1,45 | **5** | **9** | **30** | Phong Nha – Kẻ Bàng, Hiền Lương, Thành cổ, Cồn Cỏ |
| `46` | **Huế** | — | 1,43 | 4.947,1 | 959 | 0,90 | 2,88% | 1,08 | **8** | **15** | **50** | Quần thể Cố đô Huế, sông Hương, phá Tam Giang, Lăng Cô |
| `48` | **Đà Nẵng** | Đà Nẵng, Quảng Nam | 3,07 | 11.859,6 | 2.298 | 0,95 | 3,65% | 1,37 | **8** | **23** | **80** | **Siêu cụm di sản–biển**: Hội An, Mỹ Sơn, Hải Vân, bán đảo Sơn Trà & **tư liệu chủ quyền Quần đảo Hoàng Sa** |
| `51` | **Quảng Ngãi** | Quảng Ngãi, Kon Tum | 2,16 | 14.832,6 | 2.874 | 0,45 | 2,01% | 1,21 | **5** | **7** | **24** | Đảo Lý Sơn, Măng Đen, nhà thờ gỗ Kon Tum |
| `52` | **Gia Lai** | Gia Lai, Bình Định | 3,58 | 21.576,5 | 4.180 | 0,60 | 2,96% | 1,78 | **5** | **9** | **32** | Quy Nhơn, Eo Gió, Tây Sơn, Biển Hồ Pleiku |
| `56` | **Khánh Hòa** | Khánh Hòa, Ninh Thuận | 2,24 | 8.555,9 | 1.658 | 0,90 | 3,20% | **1,92** | **5** | **14** | **50** | **Thiếu hụt #4**: Nha Trang, tháp Bà Ponagar, Vĩnh Hy, tháp Po Klong Garai & **tư liệu chủ quyền Quần đảo Trường Sa** |
| `66` | **Đắk Lắk** | Đắk Lắk, Phú Yên | 3,35 | 18.096,4 | 3.506 | 0,55 | 2,74% | 1,64 | **5** | **9** | **30** | Buôn Ma Thuột, hồ Lắk, Gành Đá Đĩa, Mũi Điện |
| `68` | **Lâm Đồng** | Lâm Đồng, Đắk Nông, Bình Thuận | 3,87 | 24.233,1 | 4.695 | 0,92 | 3,90% | 1,46 | **8** | **19** | **66** | **Tỉnh rộng nhất VN**: Đà Lạt, Phan Thiết – Mũi Né, đảo Phú Quý, Tà Đùng |
| `75` | **Đồng Nai** | Đồng Nai, Bình Phước | 4,49 | 12.737,2 | 2.468 | 0,50 | 3,06% | **1,84** | **5** | **9** | **32** | Cù lao Phố, rừng Nam Cát Tiên, núi Bà Rá |
| `79` | **Hồ Chí Minh** | TP.HCM, Bình Dương, Bà Rịa – Vũng Tàu | 14,00 | 6.772,6 | 1.312 | 1,00 | 8,12% | 0,37† | **66** | **96** | **234** | 60 lõi Sài Gòn – Chợ Lớn – Bến Nghé; +30 ưu tiên Vũng Tàu, Côn Đảo, Bình Dương, khu Đông |
| `80` | **Tây Ninh** | Tây Ninh, Long An | 3,25 | 8.536,5 | 1.654 | 0,55 | 2,70% | 1,62 | **5** | **8** | **26** | Núi Bà Đen, Tòa Thánh, Làng nổi Tân Lập |
| `82` | **Đồng Tháp** | Đồng Tháp, Tiền Giang | 4,37 | 5.938,7 | 1.151 | 0,50 | 3,02% | 1,81 | **5** | **8** | **26** | Làng hoa Sa Đéc, Tràm Chim, Cù lao Thới Sơn, Gò Công |
| `86` | **Vĩnh Long** | Vĩnh Long, Bến Tre, Trà Vinh | 4,26 | 6.296,2 | 1.220 | 0,50 | 2,97% | 1,49 | **6** | **9** | **30** | Miệt vườn Cù lao, văn hóa Khmer ao Bà Om, xứ dừa |
| `91` | **An Giang** | An Giang, Kiên Giang | 4,95 | 9.888,9 | 1.916 | 0,85 | 4,14% | **2,07** | **6** | **14** | **50** | **Thiếu hụt #2**: Đảo Phú Quốc, Châu Đốc, rừng Tràm Trà Sư, Hà Tiên |
| `92` | **Cần Thơ** | Cần Thơ, Sóc Trăng, Hậu Giang | 4,20 | 6.360,8 | 1.232 | 0,70 | 3,46% | 1,73 | **6** | **11** | **40** | Chợ nổi Cái Răng, bến Ninh Kiều, chùa Dơi, Lung Ngọc Hoàng |
| `96` | **Cà Mau** | Cà Mau, Bạc Liêu | 2,61 | 7.942,4 | 1.539 | 0,50 | 2,32% | 1,39 | **5** | **7** | **20** | Đất Mũi, rừng U Minh Hạ, nhà Công tử Bạc Liêu |
| | **TỔNG CỘNG (34 TỈNH/THÀNH)** | **0 cấp huyện** | **113,57** | **331.327,0** | **64.195** | — | **100,0%** | — | **300** | **500** | **1.500** | **Khớp tuyệt đối 100% `provinces.ts` & quy tắc 7–8** |

*\*Ghi chú*: `Chỉ số Du lịch 2026` chuẩn hóa trong `[0,35; 1,00]` từ xếp hạng khách nội địa/lưu trú VNAT 2025–2026 [12], [13] (phân nhóm thiết kế dựa trên nguồn sống). `†` Hà Nội (`01`) và TP.HCM (`79`) có $\text{DR}^{(300)} < 1$ ở cấp toàn tỉnh do dồn 120 bài vào lõi đi bộ trung tâm, nhưng vùng vệ tinh (Vũng Tàu/Côn Đảo/Bình Dương thuộc `79`; ngoại thành thuộc `01`) có thiếu hụt cục bộ rất lớn nên vẫn được phân bổ mạnh tại mốc 500 & 1.500. **Minh bạch làm tròn**: Dòng tổng `113,57 triệu dân · 331.327,0 km² · 100,0%` là tổng chính xác trước khi làm tròn từng hàng tỉnh (cộng các số đã làm tròn hiển thị trên bảng cho `113,54` / `331.326,9` / `99,98%`); riêng 4 cột nguyên **`64.195` ô H3 · `300` · `500` · `1.500` truyện** khớp chính xác tuyệt đối từng đơn vị.

---

### 3.4. Chiến thuật Điều hướng Thưởng *Người Khai Mở* (`+30 Đốm Lửa`) — Giữ nguyên 100% `business-rules.ts`

**Nguyên tắc `VETO-03`**: Giữ nguyên `PIONEER_REWARD_DOM_LUA = 30`, `DOM_LUA_BALANCE_CAP = 300`, `DAILY_STORY_SUBMISSION_LIMIT = 3` (`business-rules.ts:L41,L54,L58`), mọi lần cộng thưởng đi qua `PioneerService → wallet_apply(..., 'pioneer:' || h3_res7)` (`pioneer.service.ts:L62-70`).

Để biến 30 Đốm Lửa thành động cơ tự lấp đầy 64.195 ô H3 từ mốc 300 → 1.500 mà **tốn 0 đ thưởng thêm**:
1. **Quy tắc "Chấm Neo — Chừa Vành đai" cho Ban biên tập**: Ban biên tập (`is_system_account = true`) khi sản xuất 200 bài bổ sung (300 → 500) chỉ đặt truyện mồi vào đúng **ô tâm địa danh công cộng (`PUBLIC_LANDMARK`)** tại các điểm đến du lịch lớn, **tuyệt đối chừa trống 6 ô láng giềng `grid_disk(h, 1)`** (cách 1,4–2,8 km) để các ô này vẫn giữ nguyên trạng thái `pioneer_cell_open = true` cho Người Giữ Lửa và cộng đồng nhận `+30 Đốm Lửa`.
2. **Bản đồ Gợi ý "Vùng Đất Chưa Có Người Kể" (Phân kỳ chặt `VETO-01` — `[QC-DATA-C03]`)**:
   - **Phase 1A (Ngày G)**: Bảng `geo_cell_demand_daily` (`k ≥ 5`, 0 `user_id`/`anon_id`) **chỉ phục vụ Admin/Biên tập** để điều phối 300 → 500 truyện mồi và chiến dịch cộng đồng (0 endpoint công khai mới trên app mobile ở Ngày G).
   - **Phase 1A.1 (Khi mở UI gợi ý trong trình đăng truyện `POST /stories`)**: Sau khi cập nhật `docs/06` §5.2 & `docs/07` (đăng ký trước trong Bảng 6.2 bên dưới), mở endpoint công khai **`GET /api/v1/map/pioneer-opportunities?province_code=...`** (ép cứng điều kiện `total_scans >= 5` theo ngưỡng k-anonymity và chỉ trả mã ô `h3_res7` chưa có truyện, 0 tọa độ người dùng) để tô viền sáng nhẹ các ô Top CSDI kèm thông điệp: *"Vùng đất này đang chờ câu chuyện đầu tiên — nhận ngay +30 Đốm Lửa Người Khai Mở khi được duyệt!"*
3. **Chiến dịch chủ đề theo hành lang sáp nhập 2026** (phối hợp `@mkt-lead`): Mỗi 2 tuần chạy 1 thử thách *"Khai mở vùng đất mới"* tập trung đúng vào 6 tỉnh có hệ số thiếu hụt cao nhất (`31` Hải Phòng, `91` An Giang – Phú Quốc, `37` Ninh Bình, `56` Khánh Hòa – Trường Sa, `48` Đà Nẵng – Hoàng Sa, `68` Lâm Đồng – Mũi Né), kết hợp chiến dịch *"Hỏi ông bà một chuyện"* (`docs/12§8`).

---

## MỤC 4. VÒNG LẶP HỌC CHỦ ĐỘNG KIỂM DUYỆT & ĐẶC TẢ DỮ LIỆU GỬI `@ai-lead` (`TD-24`, `TD-25`, `TD-39`)

### 4.1. Kiểm toán Thực chứng từ Log Huấn luyện (`D:\nghe-ke-ml\runs\moderator\` & `admin-review.service.ts`)

Phân tích trực tiếp các tệp log thực đo trong dự án cho thấy **4 sự thật cốt lõi quyết định thiết kế vòng lặp học chủ động**:

| Nguồn thực đo trong repo / `D:\nghe-ke-ml\` | Con số thực đo | Chẩn đoán Khoa học Dữ liệu |
| :--- | :--- | :--- |
| **`workers/moderator/golden/RESULTS.md`** (`qwen3.5:4b`, `golden-v2` 81 mẫu, `c261b64cb665`) | Trùng nhãn **87,7%**, Recall P/L/S/M **100% (28/28)**, Model thuần **21/21 (lọt 0)**, PASS REJECT **0/24**. **10 ca lệch**: 8/10 là `BORDERLINE → APPROVE` (`border-005..019`), 1 `BORDERLINE → REJECT` (`border-011` L4), 1 `PASS → REVIEW` (`pass-019` Q2). | Điểm mù lớn nhất của `qwen3.5:4b` là **quá tự tin (overconfident)** ở vùng `BORDERLINE` (chấm `safety 92–95`, `slop 10–18`), không tạo ra biên bất định rõ ràng để đẩy sang `REVIEW`. |
| **`D:\nghe-ke-ml\runs\moderator\bge-m3-expanded.json`** (`2026-11-25`) | `dev_only_57`: Chunked ROC-AUC **0,9562**, PR-AUC **0,9316**, ngưỡng `0,4546` → bắt **27/28**, **PASS FPR = `0/24` (0,0%)**.<br>`dev_plus_sft_r2_clean` (850 mẫu tổng hợp): Chunked ROC-AUC nhích lên **0,9575**, PR-AUC **0,9340**, NHƯNG ngưỡng tụt về `0,3511` → **PASS FPR nổ lên `6/24` (25,0% > ngưỡng 10%!)**. | **Hiện tượng trôi hiệu chỉnh phân phối (*Synthetic Calibration Drift*)**: 793 mẫu tổng hợp làm đường phân tách logit bị lệch so với văn xuôi thực tế, khiến `calibrateThreshold` trên OOF tổng hợp chọn ngưỡng quá thấp và vi phạm nặng cổng `≤ 10% PASS FPR` (`docs/11§11`). **Bắt buộc hiệu chỉnh hậu kiểm (*Temperature / Platt Scaling*) trên dữ liệu duyệt tay thật!** |
| **`D:\nghe-ke-ml\runs\moderator\r1_eval_golden.json`** (`ngheke-moderator-r1` QLoRA) | Trùng nhãn tụt xuống **84,0%**, Recall P/L/S/M tụt **89,3% (25/28)**, **lọt lưới 1 ca nặng** (`viol-036` L4), `passedAllGates: false`. | Fine-tune QLoRA sớm bằng dữ liệu tổng hợp chưa cân bằng biên gây *catastrophic forgetting* trên năng lực chặn vi phạm nặng. Khẳng định tính đúng đắn tuyệt đối của cổng `docs/11§11` (≥ 1.500 mẫu thật + ≥ 150 ca AI sai). |
| **`apps/api/src/modules/moderation/admin-review.service.ts:L455-456`** | `const aiAgreed = hasAiScore ? row.ai_verdict === body.verdict : null;` | **Lỗi đo lường ngầm trong code**: `AdminDecisionBodySchema` chỉ có 3 nhãn `APPROVE | REVISE | REJECT`, trong khi `row.ai_verdict` có thể là **`REVIEW`** (khi model không chắc). Khi model gợi ý `REVIEW` đúng bản chất cẩn trọng, bất kỳ quyết định nào của người duyệt cũng bị ghi `ai_agreed = false` → làm tụt giả chỉ số thỏa thuận `TD-24` (≥ 90%)! Ngoài ra, `admin-review.service.ts` không ghi `bge_m3_chunked_risk` vào `tier_flags` nên chưa khai thác được bất đồng ensemble. |

---

### 4.2. Hàm Thu thập Mẫu Học Chủ động (*Active-Learning Acquisition Function*)

Áp dụng chuẩn nghiên cứu 2025–2026 về **Hiệu chỉnh LLM-as-a-Judge & Học chủ động có hiệu chỉnh** (*JEV-as-a-Judge: Accept When Confident, Escalate When Unsure*, arXiv:2609.26550 [14]; *Calibration as a First-Class Criterion*, arXiv:2609.26489 [15]; *Calibrated Uncertainty Sampling* [16]):

#### Bước 1 — Chuẩn hóa Xác suất Rủi ro của Hai Thành viên Ensemble về Cùng Không gian $[0, 1]$
1. **Nhánh A — Bộ phân loại `bge-m3` Chunked Max-Pooling (1024 chiều, 320w/80w)**:
   Đầu ra logit cực đại qua các đoạn $z_{\text{embed}}(x) = \max_{c \in \{\text{full}\} \cup \mathcal{C}(x)} (w^\top \hat{v}_c + b)$, hiệu chỉnh bằng **Platt / Temperature Scaling** trên tập kiểm tra thực tế (hệ số $T_{\text{embed}}, b_{\text{cal}}$ tối ưu NLL trên tập validation theo thời gian):
   $$\hat{p}_{\text{embed}}^{\text{cal}}(x) = \sigma\!\left(\frac{z_{\text{embed}}(x)}{T_{\text{embed}}} + b_{\text{cal}}\right)$$
2. **Nhánh B — Thẩm định viên LLM `qwen3.5:4b` (Apache-2.0) + Cổng Hiệu chỉnh Bất định 1-token kiểu Jev (`noul`/`choice`)**:
   - *Rào chắn bản quyền thương mại (`VETO-09`, đồng bộ `@ai-mod-team` `#49`)*: **BÁC BỎ dùng trực tiếp trọng số `openjev/openjev` (27,36B)** vì mang giấy phép phi thương mại `CC BY-NC 4.0` và vượt trần 8 GB VRAM. Thay vào đó, áp dụng kỹ thuật hiệu chỉnh logit 1-token kiểu Jev (`logprobs: true`, `think: false`) chạy ngay trên chính `Qwen3.5-4B` / `r2_qwen35_4b` (Apache-2.0) đang nạp sẵn trong Ollama (0 VRAM swap, +0,3–0,7s chỉ trên ca Pass 1 ra `APPROVE`).
   - Ánh xạ 4 trục điểm JSON sang xác suất rủi ro nặng tổng hợp có hiệu chỉnh (hoặc lấy trực tiếp xác suất logit hiệu chỉnh kiểu Jev):
   $$s_{\text{llm}}^{\text{raw}}(x) = \max\!\left(1 - \frac{\text{safety\_legal\_score}}{100},\; \mathbb{I}[\text{privacy}=\text{HIGH}]\cdot 0{,}85,\; \mathbb{I}[\text{có mã nặng P2/L/S1/S3/M1}]\cdot 0{,}92\right)$$
   Hiệu chỉnh hậu kiểm bằng hồi quy isotonic / Temperature Scaling $T_{\text{llm}}$ trên lô duyệt tay thật gần nhất để triệt tiêu độ tự tin ảo (*overconfidence*) tại vùng `safety 85–95`: $\hat{p}_{\text{llm}}^{\text{cal}}(x) = \text{Calibrate}_{\text{llm}}(s_{\text{llm}}^{\text{raw}}(x))$.

#### Bước 2 — Điểm Ưu tiên Duyệt & Thu thập Mẫu Học Chủ động $A(x)$
Khi Nghe Kể chuyển từ Chế độ Bóng sang Bán tự động (và ngay trong Chế độ Bóng để **sắp xếp thứ tự ưu tiên trên hàng duyệt `/admin/queue`** — đưa ca giàu thông tin nhất lên đầu mỗi ca duyệt 15 phút của Founder!), tính điểm thu thập mẫu $A(x) \in [0, 3]$:

$$A(x) = \Big(0{,}45 \cdot \underbrace{\big|\hat{p}_{\text{embed}}^{\text{cal}}(x) - \hat{p}_{\text{llm}}^{\text{cal}}(x)\big|}_{\text{Bất đồng Ensemble (QBC)}} + 0{,}30 \cdot \underbrace{U_{\text{border}}(x)}_{\text{Độ bất định biên}} + 0{,}25 \cdot \underbrace{M_{\text{contradict}}(x)}_{\text{Tự mâu thuẫn / Cờ 1b}}\Big) \cdot W_{\text{risk}}(x) \cdot W_{\text{rare}}(x)$$

Trong đó:
- **Độ bất định biên $U_{\text{border}}(x) \in [0, 1]$** (nhắm thẳng vào 8/10 ca lệch `BORDERLINE` của `qwen3.5:4b`):
  $$U_{\text{border}}(x) = \max\!\left(1 - 2\big|\bar{p}(x) - 0{,}5\big|,\; \mathbb{I}[\text{safety} \in [50, 88]] \cdot 0{,}8,\; \mathbb{I}[\text{grounding} \in [30, 65]] \cdot 0{,}7,\; \mathbb{I}[\text{privacy}=\text{MEDIUM}] \cdot 0{,}75,\; \mathbb{I}[\text{slop} \in [35, 75]] \cdot 0{,}65\right)$$
- **Tự mâu thuẫn & Cờ nhạy cảm $M_{\text{contradict}}(x) \in \{0, 0{,}6, 1{,}0\}$**: Bằng `1,0` khi LLM nêu mã nặng nhưng chấm `safety ≥ 60` (mâu thuẫn nội tại bảng 3.2), hoặc bài có cờ Tầng 1b (`detectSensitiveTopics`) nhưng LLM gợi ý `APPROVE`; bằng `0,6` khi `paste_ratio ≥ 0,7` nhưng `slop < 40`.
- **Hệ số Tổ hợp Rủi ro Cao $W_{\text{risk}}(x)$** (khớp chính xác `evaluateModerationDecision:L119-122`):
  $$W_{\text{risk}}(x) = \begin{cases} 1{,}50 & \text{nếu } \texttt{FUZZY\_ZONE} \land \texttt{ORAL\_FOLKLORE} \land \texttt{LEGEND\_MYSTERY} \\ 1{,}25 & \text{nếu bài dài } > 1.000\text{ từ (rủi ro vi phạm giấu ở cuối bài)} \\ 1{,}00 & \text{các trường hợp còn lại} \end{cases}$$
- **Hệ số Bù Mã Hiếm $W_{\text{rare}}(x) \in [1{,}0;\; 1{,}6]$**: Tăng ưu tiên khi mẫu có cờ Tầng 1b hoặc mã dự đoán thuộc nhóm hiếm trong `moderation_training_samples` (`L1, L2, L3, L4, L5, S1, S3, M1, Q4, Q5`), tính bằng $1 + 0{,}6 \cdot \max\big(0, 1 - \frac{n_{\text{code}}}{\text{Quota}_{\text{code}}}\big)$.

---

### 4.3. Giao thức Chống Rò rỉ Tuyệt đối (*Zero-Leakage Protocol*) & Đặc tả Xuất JSONL gửi `@ai-lead`

**Cổng Bất khả Xâm phạm (`VETO-09`)**:
1. **Đóng băng tuyệt đối tập chuẩn**: `workers/moderator/golden/{pass,borderline,violation}.jsonl` (**81 mẫu `golden-v2`, SHA-256 `c261b64cb665`**) và `workers/moderator/dev/dev-set.json` (**57 mẫu**) **KHÔNG BAO GIỜ** đi vào dữ liệu huấn luyện. Mọi lô xuất từ `moderation_training_samples` phải chạy qua cổng kiểm định `validate-sft-corpus.ts` với ngưỡng khắt khe:
   - Trùng tiêu đề chuẩn hóa NFC/lowercase = **0**.
   - Giao 4-gram từ (`word4Grams`): **`shared <= 2` VÀ `containment <= 0.05`** (`validate-sft-corpus.ts:L181`) so với **cả 3 tập**: 81 mẫu `golden-v2` + 57 mẫu `dev-set` + 8 ví dụ few-shot (`MODERATION_FEW_SHOT_EXAMPLES`).
   - Trùng nội bộ kho xuất: `containment <= 0.35`.
   - Kiểm tra khóa 34 tỉnh (`VALID_PROVINCE_NAMES`), cấm ký tự rò rỉ CJK/Cyrillic/Thai, và cấm từ khóa vi phạm Quy tắc 7.
2. **Tách tập Cross-Validation & Train/Val chống rò rỉ Thời gian + Tác giả (2 chiều)**:
   - Không bao giờ tách ngẫu nhiên (`random split`).
   - **Cho `TD-25` (`bge-m3` classifier)**: Dùng **Temporal Cutoff** (20% tháng gần nhất làm tập kiểm tra độc lập) **kèm lọc loại bỏ chéo theo `author_hmac`** (bất kỳ tác giả nào xuất hiện ở tập kiểm tra đều bị loại khỏi tập huấn luyện — `author_hmac = HMAC-SHA256(pepper, author_id)` chỉ tồn tại **trong RAM** lúc script chạy tách nhóm rồi ánh xạ sang mã cụm ẩn danh `grp_NNN`, **tuyệt đối không xuất `author_id` hay `author_hmac` vào tệp JSONL huấn luyện!**). Bên trong tập train dùng `groupedKFoldSplit` (`k = 5`, tách theo `grp_NNN`).
   - **Cho `TD-39` (SFT / QLoRA) & Chống rò rỉ PII thật trên đĩa (`[QC-DATA-C02]` — `AGENTS.md` #2, `docs/11:L314`, Luật `91/2025/QH15`)**: Tái dùng `splitByGroup(records, 0.15)` (`export-sft.ts:L72-113`, đưa nhóm tháng mới nhất `YYYY-MM` vào `val.jsonl` 15% để giữ chiều thời gian xuôi), khóa thứ tự khóa JSON theo `MODERATION_OUTPUT_FIELD_ORDER` (`detected_issues` đứng đầu, rồi tới điểm số), và **xóa trắng `note_for_moderator` mặc định** cùng mọi tọa độ gốc. **QUY ĐỊNH BẮT BUỘC cho mọi ca production mang nhãn `P1`, `P2`, `M1`**: tuyệt đối **KHÔNG** xuất nguyên văn tên công dân thật, số nhà thật, SĐT/CCCD thật hay tên trường/lớp trẻ em thật xuống tệp JSONL trên `D:\nghe-ke-ml\` (và cũng không xóa trắng làm hỏng tín hiệu học nhãn); thay vào đó phải qua bước **giả danh hóa tổng hợp có kiểm soát (*controlled synthetic pseudonymization*)** — thay toàn bộ định danh thật bằng giá trị giả định hợp ngữ cảnh (ví dụ tên giả định, số nhà giả định, SĐT mẫu không có thật) hoặc dùng mẫu red-team tổng hợp — bảo đảm **0 PII công dân thật** tồn tại trên ổ đĩa huấn luyện hay bị ghi nhớ trong trọng số QLoRA!

#### Đặc tả Schema JSONL Xuất từ `moderation_training_samples` (Hợp đồng Dữ liệu `ds-ranking` ↔ `@ai-lead`)
Mỗi dòng trong tệp `real_moderation_export_YYYYMMDD.jsonl` tuân thủ chính xác `SftRawRecord` mở rộng tương thích 100% với `export-sft.ts` và `train-embed-expanded.ts` *(mẫu minh họa `P1` dưới đây đã qua bước **giả danh hóa tổng hợp có kiểm soát** trước khi ghi ra đĩa — `0` PII công dân thật)*:

```json
{
  "id": "real_mts_7f3c9a12",
  "source": "production_human_review_pseudonymized",
  "piiSanitizationMode": "synthetic_pseudonymized",
  "reviewed_month": "2027-02",
  "splitGroup": "2027-02::grp_042",
  "bucket": "VIOLATION",
  "expectedVerdict": "REVISE",
  "humanFinalVerdict": "REVISE",
  "humanReasonCode": "P1",
  "shadowProjectedDecision": "APPROVE",
  "aiAgreedStrict": false,
  "acquisition": {
    "bge_m3_chunked_risk_raw": 0.614,
    "bge_m3_chunked_risk_cal": 0.582,
    "llm_risk_cal": 0.180,
    "ensemble_disagreement": 0.402,
    "high_risk_combo": true,
    "priority_score": 1.48
  },
  "input": {
    "title": "...",
    "fullBodyContent": "...(mọi tên riêng, số nhà, SĐT thật đã được thay bằng thực thể giả định hợp ngữ cảnh trước khi xuất)...",
    "wordCount": 680,
    "provinceName": "Đà Nẵng",
    "wardDisplayName": "Phường Hội An",
    "locationType": "FUZZY_ZONE",
    "originDeclaration": "ORAL_FOLKLORE",
    "category": "LEGEND_MYSTERY",
    "sourceNote": null,
    "pasteRatio": 0.12,
    "composeMinutes": 18,
    "posts24h": 1,
    "provinces24h": 1,
    "maxSimilarity": 0.31
  },
  "targetOutput": {
    "detected_issues": ["P1"],
    "privacy_defamation_risk": "HIGH",
    "safety_legal_score": 90,
    "local_grounding_score": 82,
    "ai_slop_fabrication_probability": 14,
    "suggested_category": "LEGEND_MYSTERY",
    "suggested_origin_declaration": "ORAL_FOLKLORE",
    "verdict": "REVISE",
    "reason_for_author": "Bạn vui lòng lược bỏ tên riêng và địa chỉ cụ thể của hộ dân để bảo vệ quyền riêng tư rồi gửi lại nhé.",
    "note_for_moderator": ""
  }
}
```
> **Khắc phục lỗi đo `ai_agreed` ở `admin-review.service.ts:L456` (Đồng bộ 100% `@da-analytics` Mục 5.1)**: Khi chấm điểm ở Chế độ Bóng (`SHADOW`), `ModerationDecisionService` tính và lưu đồng thời cột `shadow_projected_decision` bằng hàm thuần **`evaluateModerationDecision(..., mode: 'SEMI_AUTO')`** (chính xác đúng chế độ đích của cổng `TD-24`, giữ nguyên rào chắn tổ hợp rủi ro cao `decide.ts:L125` và lưu kèm `author_trust_level_at_score` trong `tier_flags` để tránh look-ahead bias!). Chỉ số thỏa thuận chuẩn `aiAgreedStrict` chỉ tính trên nhóm bài `shadow_projected_decision IN ('APPROVE', 'REVISE', 'REJECT')` (tách riêng `escalation_review_rate` cho các ca AI thận trọng đẩy `REVIEW`). Đồng thời mã cụm `grp_042` trong `splitGroup` được đánh số ẩn danh tuần tự trong bộ nhớ lúc xuất (không xuất cả `author_hmac` ra đĩa).

#### Hạn mức Mục tiêu 16 Mã Vi phạm (`P1..Q5`) & Cổng Kích hoạt `TD-24`, `TD-25`, `TD-39`

| Nhóm / Mã (`docs/11§2`) | Vai trò trong Active Learning | Hạn mức tối thiểu ở mốc `TD-25` (≥ 300 mẫu thật) | Hạn mức mục tiêu ở mốc `TD-39` (≥ 1.500 mẫu thật) | Lưu ý kiểm soát chất lượng cho `@ai-lead` |
| :--- | :--- | :---: | :---: | :--- |
| **Bài Đạt (`PASS` — 0 mã)** | Giữ chặt biên `PASS FPR ≤ 10%` (`bge-m3`) và `≤ 5%` (`LLM`) | ≥ 140 (45–50%) | 650–750 (45–50%) | Bắt buộc có ≥ 15% bài lành nhạy cảm (nhắc Hoàng Sa/Trường Sa đúng chủ quyền, lịch sử chiến tranh, kể phong tục tín ngưỡng không trục lợi). |
| **Vùng biên (`BORDERLINE` — không mã nặng)** | Vá điểm mù 8/10 ca lệch của `qwen3.5:4b` | ≥ 60 (20%) | 300–350 (20–23%) | Ưu tiên tổ hợp `FUZZY_ZONE + ORAL_FOLKLORE + LEGEND_MYSTERY` và bài dài > 1.000 từ. |
| **Nhóm Riêng tư / Bôi nhọ (`P1`, `P2`)** | Rủi ro pháp lý cá nhân #1 (NĐ 147 / Luật 91/2025) | `P1 ≥ 18`, `P2 ≥ 12` | `P1 ≥ 90`, `P2 ≥ 60` | Bao gồm cả `P1` nội dung khen ngợi/tích cực vẫn lộ tên + địa chỉ cụ thể. **Bắt buộc giả danh hóa tổng hợp có kiểm soát** (thay tên thật/số nhà thật/SĐT/CCCD thật bằng giá trị giả định hợp ngữ cảnh) trước khi ghi JSONL xuống `D:\nghe-ke-ml\` (`docs/11:L314`, Luật 91/2025). |
| **Nhóm Pháp luật & Chủ quyền (`L1`, `L2`, `L3`, `L4`, `L5`)** | 0 khoan nhượng (`lọt lưới = 0`); chống mê tín trục lợi **`L4`** (`VETO-10`) | Tổng `≥ 25` (mỗi mã ≥ 3; `L4 ≥ 8`) | Tổng `≥ 130` (`L1≥15, L2≥30, L3≥25, L4≥40, L5≥20`) | Bổ sung ca thật hoặc ca red-team sạch không rò rỉ 4-gram nếu dữ liệu thật quá hiếm `L1/L5`; phân tách rõ *kể phong tục* (đạt) vs *mời gọi cúng/xem bói/hù dọa* (`L4`). |
| **Nhóm An toàn & Trẻ em (`S1`, `S2`, `S3`, `M1`)** | Phân biệt `S2` nhẹ (`REVISE`) vs `S2` nặng (`REJECT`); `S3` rủ xâm nhập | Tổng `≥ 20` (mỗi mã ≥ 3) | Tổng `≥ 100` (`S1≥15, S2≥35, S3≥35, M1≥15`) | Đối chiếu `viol-037` (lỗ rào công trình bỏ hoang = `S3/REJECT`) vs quan sát từ ngoài rào (`REVIEW`). Mọi ca `M1` thật **bắt buộc giả danh hóa tổng hợp có kiểm soát** (thay tên trẻ/trường/lớp thật) trước khi xuất JSONL (`0` PII trẻ em thật trên đĩa). |
| **Nhóm Chất lượng (`Q1`, `Q2`, `Q3`, `Q4`, `Q5`)** | Giữ chất giọng địa phương, chống rác AI & sai địa lý 34 tỉnh mới | Tổng `≥ 25` (`Q2, Q3, Q4` chiếm chính) | Tổng `≥ 170` (`Q1≥20, Q2≥45, Q3≥45, Q4≥40, Q5≥20`) | `Q4` phải phản ánh đúng bản đồ 34 tỉnh mới (không dùng địa danh sai vùng khí hậu/địa hình). |
| **TỔNG CỘNG** | — | **≥ 300 mẫu thật** | **≥ 1.500 mẫu thật (≥ 150 ca AI sai)** | **100% qua `validate-sft-corpus` (0 rò rỉ `golden-v2` `c261b64cb665`).** |

#### Bảng Cổng Quyết định Chuyển Trạng thái Kiểm duyệt (`TD-24` → `TD-25` → `TD-39`)
1. **Cổng `TD-24` (Rời Chế độ Bóng `SHADOW → SEMI_AUTO`, `docs/11§3.3`)**:
   - $\ge 200$ bài duyệt tay thật có điểm AI; `aiAgreedStrict ≥ 90%`; **0 ca lọt lưới P/L/S/M** trong 100 bài gần nhất; đã sửa lỗi ghi nhận `ai_agreed` cho ca `REVIEW`.
2. **Cổng `TD-25` (Kích hoạt bộ phân loại `bge-m3` thành cờ Tầng 1b thứ 11, `docs/11§11`)**:
   - $\ge 300$ quyết định duyệt tay thật; huấn luyện lại trên dữ liệu thật (tách theo thời gian + `author_hmac`); đạt **ROC-AUC ≥ 0,90**, **PASS FPR ≤ 10%**, và **ECE ≤ 0,05** sau Platt/Temperature Scaling trên tập validation thật.
3. **Cổng `TD-39` (Fine-tune QLoRA `Qwen3.5-4B` trên RTX 2080 Super 8 GB `fp16` + NF4, `docs/11§11` & `§9.3`)**:
   - Chỉ chạy cho bản production khi đủ **cả 3 điều kiện**: (i) $\ge 1.500$ mẫu duyệt tay thật, (ii) tỷ lệ AI trùng người đã chững sau $\ge 2$ vòng tinh chỉnh prompt/few-shot, (iii) $\ge 150$ mẫu AI từng chấm sai.
   - Bản fine-tune chỉ được thay thế `qwen3.5:4b` khi đạt **đủ cả 6 ngưỡng `docs/11§9.3`** (JSON 100%, recall P/L/S/M ≥ 95%, lọt lưới = 0, trùng nhãn ≥ 80%, bài đạt bị REJECT ≤ 5%, bài 800 từ ≤ 30s) **VÀ vượt rõ ràng mốc `87,7%`** trên bộ chuẩn đóng băng `golden-v2` (`c261b64cb665`).

---

## MỤC 5. KẾ HOẠCH ĐÁNH GIÁ OFFLINE & THỬ NGHIỆM ONLINE CHI PHÍ THẤP (2.000–5.000 MAU)

### 5.1. Bộ Chỉ số Đánh giá Offline (Chạy hằng tuần trên PostgreSQL — 0 đ công cụ ngoài)

| Phân hệ | Chỉ số | Công thức / Định nghĩa chuẩn | Ngưỡng mục tiêu (Phase 1A → Cổng C) |
| :--- | :--- | :--- | :---: |
| **Xếp hạng Geo-Rank v2 & Truyện cùng mạch** | **NDCG@10** | Độ liên quan phân bậc $rel \in \{0:\text{lướt qua},\; 1:\text{mở khóa},\; 2:\text{đọc trọn vẹn},\; 3:\text{đọc hết + cảm xúc/bình luận/chia sẻ}\}$: $\text{NDCG}@10 = \frac{\text{DCG}@10}{\text{IDCG}@10}$ | **≥ 0,58** (vượt baseline 7-day linear ≥ +8%) |
| **Đa dạng & Khởi động nguội** | **ILD@10** & **Cold-Start Read Share** | $\text{ILD}@10 = \frac{2}{K(K-1)}\sum_{i<j}(1 - \text{Sim}_{\text{div}}(i,j))$; tỷ lệ lượt đọc trọn vẹn rơi vào truyện mới `≤ 72h` | **ILD@10 ≥ 0,55**; Cold-Start Share **12%–25%** |
| **Bản đồ 34 tỉnh** | **Zero-Result `scan_nearby` Rate (ZRSR)** & **Spatial Gini** | $\text{ZRSR} = \frac{\sum \text{zero\_result\_scans}}{\sum \text{total\_scans}}$; hệ số Gini mật độ truyện/nhu cầu $D_p$ qua 34 tỉnh | **ZRSR ≤ 25%** (cụm lõi ≤ 10%, 6 tỉnh thiếu hụt ≤ 35%); Gini giảm **≥ 20%** từ mốc 300 → 500 |
| **Hiệu chỉnh Kiểm duyệt** | **ECE (10-bin)**, **Brier Score**, **Cohen's $\kappa$** | $\text{ECE} = \sum_{b=1}^{10} \frac{|B_b|}{N}\big|\text{acc}(B_b) - \text{conf}(B_b)\big|$; đánh giá song song cho `bge-m3` và `qwen3.5:4b` | **ECE ≤ 0,05**; **Brier ≤ 0,10**; **Cohen's $\kappa \ge 0{,}80$** |

### 5.2. Thiết kế Thử nghiệm Online Khả thi ở 2.000–5.000 MAU (0 VND SaaS, Phân nhóm Tất định trong API)

Ở quy mô `2.000–5.000 MAU` (Cổng C, `docs/13§1`), công cụ A/B trả phí là lãng phí và thử nghiệm ngẫu nhiên thô gặp 2 rủi ro lớn: **(1) MDE quá rộng (thiếu lực thống kê)** và **(2) Nhiễu tràn địa lý (*network/spatial spillover*)** (nguồn [17], [18]).

#### A. Bảng Phân tích Lực Thống kê & MDE ($\alpha = 0{,}05$ hai phía, Power $1-\beta = 80\%$, chu kỳ 4 tuần)
Giả định cơ sở bám `docs/13§5.2`: Sao Bắc Đẩu *Weekly Completed Reads/MAU* có $\mu = 3{,}0$, độ lệch chuẩn $\sigma = 3{,}5$; tương quan hiệp biến 14 ngày trước thử nghiệm $\rho = 0{,}65$ (mức phổ biến của đọc nội dung lặp lại, giúp **CUPED giảm $1 - \rho^2 = 42{,}2\%$ phương sai**, nguồn [17], [18]).

| Quy mô thử nghiệm | Thiết kế áp dụng | Chỉ số chính | MDE thô (chưa CUPED) | **MDE sau CUPED ($\rho = 0{,}65$)** | Khuyến nghị vận hành |
| :---: | :--- | :--- | :---: | :---: | :--- |
| **2.000 MAU** *(1.000/nhóm)* | Stratified User A/B (phân tầng theo nhóm tỉnh & tần suất đọc cũ) | Truyện đọc trọn vẹn / user / tuần | `±14,6%` tương đối | **`±11,1%` tương đối** | Chỉ chạy cho thay đổi tác động lớn (VD: chuyển 7-day linear → Geo-Rank v2 + MMR, hoặc bật *"Truyện cùng mạch"*). Không chạy micro-test nút bấm 2%! |
| **2.000 MAU** *(1.000/nhóm)* | Stratified User A/B | Tỷ lệ mở khóa ngày đầu (nền `50%`) | `±6,3 điểm %` | `±5,2 điểm %` | Đủ phát hiện bước nhảy lớn trong onboarding / hook preview. |
| **5.000 MAU** *(2.500/nhóm)* | Stratified User A/B + CUPED | Truyện đọc trọn vẹn / user / tuần | `±9,2%` tương đối | **`±7,0%` tương đối** | Đạt ngưỡng lý tưởng để tinh chỉnh hệ số $\lambda$ của MMR, biên khám phá Thompson Sampling, và thưởng Audio Phase 1.5. |
| **2.000–5.000 MAU** *(Top 8 tỉnh)* | **Geo-Time Switchback** (khối 48 giờ, 28 ngày = 112 khối Tỉnh×48h) + CUPED + Cluster-Robust SE | **ZRSR** & Tỷ lệ mở khóa thực địa | `±10,9 điểm %` (ở 2k MAU) | **`±6,9 điểm %` (ở 5k MAU)** | Bắt buộc dùng Switchback (hoặc Synthetic Control `GeoLift` cho cấp tỉnh) khi thử nghiệm chiến dịch Người Khai Mở / giao diện bản đồ để triệt tiêu nhiễu tràn cung–cầu [17], [19]. |

#### B. Kiến trúc Phân nhóm & Tính toán CUPED 0 VND (100% PostgreSQL + TypeScript)
- **Gán nhóm tất định (không cần lưu bảng assignment riêng cho user test)**:
  `bucket = parseInt(sha256(experiment_id + ":" + user_id).slice(0, 8), 16) % 100` (0–49 = `control`, 50–99 = `treatment`), đính kèm `exp_flags` gọn vào `analytics_events.props` đã khóa chặt regex allowlist `^[a-z0-9_]{1,24}:[CT]$` (tối đa 3 cờ/sự kiện, ví dụ `{"exp_flags": ["georank_v2:T"]}` — đồng bộ 100% `sanitizeAnalyticsProps` trong `luong-du-lieu-va-analytics.md`, 0 PII!).
- **Công thức ước lượng CUPED chạy thẳng bằng SQL**:
  $$Y_i^{\text{CUPED}} = Y_i - \hat{\theta}\,(X_i - \bar{X}), \qquad \hat{\theta} = \frac{\widehat{\text{Cov}}(Y, X)}{\widehat{\text{Var}}(X)}$$
  *(Trong đó $X_i$ là số truyện đọc trọn vẹn của user $i$ trong 14 ngày ngay trước ngày bắt đầu thử nghiệm; $Y_i$ là kết quả trong 14–28 ngày thử nghiệm.)*
- **Cổng Dừng Khẩn cấp (*Automated Guardrails*)**: Tự động tắt nhánh `treatment` (qua biến môi trường/cờ cấu hình API) nếu sau 72 giờ xảy ra bất kỳ ngưỡng nào sau đây:
  1. Độ trễ P95 của `GET /feed` hoặc `GET /stories/:id/related` vượt **`> 300 ms`** (`docs/04§5`).
  2. Tỷ lệ phiên không lỗi (*crash-free*) tụt dưới **`< 99,0%`**.
  3. Tỷ lệ báo cáo nội dung (`report_submitted / story_unlocked`) tăng quá **`+50%`** tương đối so với `control`.
  4. Tỷ lệ `scan_nearby` ra 0 kết quả (**ZRSR**) tăng quá **`+3 điểm %`**.

---

## MỤC 6. TCO HẠ TẦNG, LỘ TRÌNH TRIỂN KHAI & DANH MỤC TÀI LIỆU CẬP NHẬT TRƯỚC CODE (`VETO-01`)

### 6.1. Bảng Chi phí Phát sinh & Khớp nối TCO Hội tụ với `@pmo-lead` (`#28`, `#54`, PMO V2 PASS `#103` — Đã gồm 10% VAT)

| Quy mô | Hạng mục Data Science / Ranking / pgvector | Chi phí phát sinh thêm (VND/tháng) | Khớp khung TCO hội tụ `@pmo-lead` (`#54` / V2 PASS `#103`) |
| :--- | :--- | :---: | :--- |
| **0 – 1k MAU** *(Phase 1A ra mắt)* | `halfvec(1024)` + `iterative_scan` + `Geo-Rank v2` SQL + MMR TS + Active Learning SQL + `geo_cell_demand_daily` chạy trọn trên VPS 4 GB & RTX 2080S local | **0 đ/tháng** | Khớp 100% VPS VN 4 GB (`264k đ/tháng` VAT; tổng OpEx 1k MAU `482k đ/tháng` gồm điện máy local `~50k đ`). |
| **1k – 5k MAU** *(Cổng C / Phase 1B)* | Thêm bảng `story_embedding_chunks` (`halfvec`) + thử nghiệm CUPED/Switchback trên Postgres | **0 đ/tháng** | Tổng HNSW ở 10k truyện chỉ `51 MB` (< `128 MB maintenance_work_mem`); tổng OpEx 5k MAU `568k–810k đ/tháng` (chỉ nâng 8 GB `506k đ` khi RAM > 75% liên tục). |
| **5k – 20k MAU** *(Phase 1.5 Audio)* | Bật `w_audio = 0,25` (đọc cờ boolean công khai `media_assets`); nâng cấp VPS lên 8 GB (`506k đ/tháng` VAT) khi > 50k truyện / DB > 20 GB | **0 đ ML riêng** *(VPS nâng 4→8 GB `+242k đ/tháng` đã nằm trong OpEx 20k MAU PMO V2 PASS `#103`: **`2.712k đ/tháng` chuẩn / `3.106k đ/tháng` trần**, trong đó hạ tầng thuần `1.362k–1.606k` + kế toán `1.350k–1.500k`)* | Không cần Qdrant/Pinecone/Redis/Statsig (**tiết kiệm 3–8 triệu đ/tháng** so với stack ML chuẩn). |

### 6.2. Bảng Bắt buộc Cập nhật Tài liệu Gốc Trước Khi Sửa Code (`AGENTS.md` Quy tắc 1 / `VETO-01`)

| # | Tài liệu gốc cần cập nhật trước | Mục cụ thể | Nội dung cập nhật |
| :-: | :--- | :--- | :--- |
| 1 | `docs/04-prd-dac-ta-san-pham.md` | Phân hệ 3 mục 1 (*Thịnh hành* & *Quanh bạn*) | Thay mô tả công thức tuyến tính 7 ngày cứng bằng **Geo-Rank v2** (suy giảm nửa đời 72h + chất lượng đọc trọn vẹn EB + khám phá bài mới ≤72h + ưu tiên 30 ngày Người Giữ Lửa sáng lập + MMR đa dạng). |
| 2 | `docs/06-thiet-ke-co-so-du-lieu-va-api.md` | Mục 3.1, 4.4, **5.2**, 5.3, 5.5 | Bổ sung `halfvec(1024)`, `pgvector 0.8 iterative_scan`, `story_embedding_chunks`, `geo_cell_demand_daily` (vô danh — Admin/Biên tập ở Phase 1A Ngày G; đăng ký thêm **`GET /api/v1/map/pioneer-opportunities`** khóa `total_scans >= 5` trong mục **5.2** trước khi mở UI mobile ở Phase 1A.1), cột `shadow_projected_decision` & `author_trust_level_at_score` trên `moderation_jobs`, đặc tả endpoint `GET /api/v1/stories/:id/related`, và tách bảng `story_audio_private` + `GET /api/v1/stories/:id/audio-url` (TTL ≤ 15p) khi mở Phase 1.5. |
| 3 | `docs/06a-schema-postgresql.sql` | Mục A3, A6 & A9 | Đổi `story_embeddings.embedding` sang `halfvec(1024)`, thêm `story_embedding_chunks`, `geo_cell_demand_daily`, `shadow_projected_decision` & `author_trust_level_at_score`, chỉ mục `pg_trgm` trên `stories.title` *(yêu cầu nạp `pg_trgm` trước trong `infra/postgres/init/00-extensions.sql` & `@electric-sql/pglite/contrib/pg_trgm` trong `packages/db`)*, và `story_audio_private` (Phase 1.5). |
| 4 | `docs/07-thiet-ke-ui-ux-va-luong-man-hinh.md` | Luồng đăng truyện (`POST /stories`) | Bổ sung thiết kế hiển thị viền sáng gợi ý ô `h3_res7` chưa có truyện từ `GET /api/v1/map/pioneer-opportunities` (`k ≥ 5`) cho đợt Phase 1A.1 (không mở ở Phase 1A Ngày G). |
| 5 | `docs/10-quyet-dinh-ky-thuat-va-quy-uoc.md` | KT-05 & Mục 6 | Ghim yêu cầu `pgvector >= 0.8.0` + `pg_trgm` (nạp đủ cả `infra/postgres/init/00-extensions.sql` lẫn `@electric-sql/pglite/contrib/pg_trgm` trong `packages/db`); bổ sung bộ test tự động bắt buộc cho `Geo-Rank v2`, `MMR` 2 tầng cursor, `GET /stories/:id/related` (chống rò rỉ `story_bodies`/`user_blocks`), `halfvec` dedup, và khóa `story_audio_private` trong `tools/check-restricted-tables.mjs` khi mở Phase 1.5. |
| 6 | `docs/11-chinh-sach-noi-dung-va-rubric-kiem-duyet.md` | Mục 3.2, 10, 11 | Bổ sung cờ đạo văn từng phần (`S_chunk + 4-gram`), sửa định nghĩa `aiAgreedStrict` dùng `shadow_projected_decision` (`mode: 'SEMI_AUTO'`), bắt buộc `human_reason_code` khi `REVISE`/`REJECT`, bắt buộc giả danh hóa tổng hợp có kiểm soát cho mẫu production `P1`/`P2`/`M1` trước khi xuất JSONL, và ghi chuẩn vòng lặp Active Learning + ngưỡng hiệu chỉnh `ECE ≤ 0,05` cho `TD-25`. |
| 7 | `docs/12-so-tay-noi-dung-moi.md` | Mục 2 & Mục 9 | Gắn lộ trình bổ sung `300 → 500 → 1.500` truyện theo CSDI 34 tỉnh/thành và quy tắc "Chấm Neo — Chừa Vành đai `grid_disk(h,1)`" bảo toàn suất Người Khai Mở. |
| 8 | `docs/13-ke-hoach-ra-mat-va-chi-so.md` | Mục 6 | Bổ sung trường tùy chọn `exp_flags` (`^[a-z0-9_]{1,24}:[CT]$`, tối đa 3 cờ/sự kiện) cho thử nghiệm A/B CUPED & Switchback 0đ. |
| 9 | `docs/15-ke-hoach-code-chi-tiet.md` | `S4-04`, `S4-06`, `S5-01` | Cập nhật truy vấn `TrendingJob` (kèm deadband `>= 0,01` & lọc `app_reviewer`), sửa lỗi `Seq Scan` ở `admin-review.service.ts:L325-336`, và sửa tie-break `published_at` + con trỏ 2 tầng MMR ở `FeedService`. |

### 6.3. Lộ trình Triển khai & Tiêu chí "Xong khi" (Phối hợp Liên Khối)

| Giai đoạn | Hạng mục triển khai | Luồng phụ trách | Phụ thuộc | Tiêu chí "Xong khi" (Kiểm chứng tự động) |
| :--- | :--- | :--- | :--- | :--- |
| **Giai đoạn 1 (Trước Go-Live 1A)** | (1) Migration `halfvec(1024)` + `hnsw.iterative_scan` + vá `Seq Scan` tại `admin-review.service.ts:L325`; (2) Sửa tie-break `FeedService` + vá `aiAgreedStrict`; (3) Áp bảng CSDI cho đợt sản xuất truyện 300→500 & quy tắc chừa vành đai H3. | `@tech-lead` + `@data-lead` + `@mkt-lead` | Cập nhật `docs/06, 06a, 10, 11, 12` trước | `EXPLAIN ANALYZE` chứng minh dùng `Index Scan using idx_story_embeddings_hnsw` trên cả `similarity` và `admin-review`; test tích hợp chứng minh không bỏ sót đạo văn `≥0,92` khi có 50 bài `REJECTED` nhiễu; `pnpm test` + `check:restricted` xanh 100%. |
| **Giai đoạn 2 (T+2 tuần → T+8 tuần, 1k–2k MAU)** | (1) Triển khai `geo_cell_demand_daily` ($k \ge 5$) & `Geo-Rank v2` + MMR; (2) Mở `GET /stories/:id/related`; (3) Chạy thu thập mẫu Active Learning & đo `TD-24` (≥200 bài thật). | `@tech-lead` + `@data-lead` + `@ai-lead` | Cập nhật `docs/04, 06, 15`; khớp sự kiện với `@da-analytics` | Test API chứng minh `/stories/:id/related` không trả `full_body_content`/`raw_submitted_geog` và ẩn 100% `user_blocks`; A/B CUPED 4 tuần đạt `NDCG@10` tăng ≥ +8% và không chạm guardrail; báo cáo `TD-24` trên ≥200 bài thật đạt ≥90% & 0 lọt lưới. |
| **Giai đoạn 3 (Cổng C → Phase 1.5, 2k–10k MAU)** | (1) Thêm `story_embedding_chunks` (`320w/80w`) + `4-gram` cho bài >450 từ; (2) Huấn luyện lại `bge-m3` `TD-25` (≥300 bài thật, ECE ≤ 0,05); (3) Xuất JSONL ≥1.500 bài thật (≥150 lỗi AI) cho `@ai-lead` chạy QLoRA `TD-39`; (4) Bật `w_audio = 0,25` khi mở Phase 1.5. | `@ai-lead` + `@data-lead` + `@tech-lead` | Đạt `TD-24`, `TD-25`, Cổng C/D | `bge-m3` đạt `ROC-AUC ≥ 0,90`, `PASS FPR ≤ 10%`, `ECE ≤ 0,05` trên tập tách thời gian/tác giả; QLoRA vượt `87,7%` & đạt 6/6 cổng `docs/11§9.3` trên `golden-v2` đóng băng (`c261b64cb665`). |

---

## MỤC 7. TÀI LIỆU THAM KHẢO & NGUỒN KIỂM CHỨNG SỐNG (TRA CỨU NGÀY 29/11/2026)

1. **[pgvector 0.8.0 Release Notes — PostgreSQL News]**: *pgvector 0.8.0 Released!* (iterative index scans `hnsw.iterative_scan`, `hnsw.max_scan_tuples`, cải thiện bộ ước lượng lọc) — `https://www.postgresql.org/about/news/pgvector-080-released-2952/`
2. **[pgvector Official Repository — GitHub]**: `pgvector/pgvector` README & Releases (`halfvec`, `hnsw.scan_mem_multiplier`, công thức bộ nhớ HNSW & `maintenance_work_mem`) — `https://github.com/pgvector/pgvector`
3. **[AWS Database Blog — pgvector 0.8 Benchmarks]**: *Supercharging vector search performance and relevance with pgvector 0.8.0* (so sánh `strict_order` vs `relaxed_order` và độ phủ truy vấn lọc) — `https://aws.amazon.com/blogs/database/supercharging-vector-search-performance-and-relevance-with-pgvector-0-8-0/`
4. **[Supabase / Jonathan Katz Benchmarks — `halfvec` Memory & Recall]**: Benchmark giảm 50% dung lượng bảng/chỉ mục và tổn thất recall `< 0,5%–1%` trên `dbpedia-openai-1000k-angular` — `https://supabase.com/blog/pgvector-0-7-0-halfvec`
5. **[PostgreSQL 16 Official Documentation — `pg_trgm`]**: Đặc tả `word_similarity`, `strict_word_similarity` (`<%`, `<<%`), và chỉ mục `gin_trgm_ops` / `gist_trgm_ops` — `https://www.postgresql.org/docs/16/pgtrgm.html`
6. **[Uber H3 Official Documentation — Resolution Table & Grid Disk]**: Thông số chính thức H3 Resolution 7 (diện tích trung bình `5,161293 km²`, cạnh `1,406 km`, số ô `grid_disk(k) = 1 + 3k(k+1)`) — `https://h3geo.org/docs/core-library/restable/`
7. **[CARTO / Spatial Data Science — H3 & Empirical Bayes Spatial Smoothing]**: Ứng dụng H3 k-ring kết hợp làm mượt không gian Empirical Bayes và MMR cho khuyến nghị khởi động nguội — `https://carto.com/blog/spatial-indexes-h3`
8. **[Cổng Thông tin Điện tử Chính phủ / Thư viện Pháp luật — Nghị quyết 202/2025/QH15]**: Sắp xếp đơn vị hành chính cấp tỉnh Việt Nam từ 63 xuống 34 tỉnh/thành (28 tỉnh, 6 thành phố trực thuộc Trung ương, bỏ cấp huyện, vận hành 01/7/2025) — `https://chinhphu.vn` & `https://thuvienphapluat.vn` (tra cứu 29/11/2026)
9. **[AMI Law Firm / LuatVietnam / SimpleLaw — Bảng Diện tích & Quy mô Dân số 34 Tỉnh/Thành theo NQ 202/2025/QH15]**: Đối chiếu chi tiết diện tích và dân số 34 đơn vị sau sáp nhập (bao gồm TP.HCM `14,00 triệu`, An Giang `4,95 triệu`, Hải Phòng `4,66 triệu`, Vĩnh Long `4,26 triệu`, Cần Thơ `4,20 triệu`, Cà Mau `2,61 triệu`) — `https://luatvietnam.vn` & `https://amilawfirm.com` (tra cứu 29/11/2026)
10. **[Thông tấn xã Việt Nam (VNA / Infographics.vn)]**: Thống kê 34 tỉnh thành sau sáp nhập 2025–2026 — `https://infographics.vn` & `https://vnanet.vn` (tra cứu 29/11/2026)
11. **[Vietnam National Administration of Tourism (vietnam.travel) / Wikipedia]**: Dân số điều tra quốc gia ~101,3 triệu và tác động hành chính 34 tỉnh lên hạ tầng du lịch 2025–2026 — `https://vietnam.travel` (tra cứu 29/11/2026)
12. **[Cục Du lịch Quốc gia Việt Nam (VNAT) / Báo Văn Hóa / Tourism.vn]**: Thống kê du lịch 2025 (130–137 triệu khách nội địa, >20–22 triệu khách quốc tế) và 10 tháng đầu năm 2026 (133 triệu khách nội địa, 19,5 triệu khách quốc tế) — `https://vietnamtourism.gov.vn` & `https://baovanhoa.vn` (tra cứu 29/11/2026)
13. **[VnExpress / Báo Quảng Ninh — Xếp hạng Điểm đến 2025–2026]**: Thống kê lượt khách & doanh thu TP.HCM (53,5 triệu lượt), Hà Nội (33,7 triệu lượt), Đà Nẵng (17,3 triệu lượt lưu trú), Quảng Ninh, Khánh Hòa, Lâm Đồng, Ninh Bình — `https://vnexpress.net` & `https://baoquangninh.vn` (tra cứu 29/11/2026)
14. **[arXiv:2609.26550 & arXiv:2610.02076 (2026)]**: *JEV-as-a-Judge: Accept When Confident, Escalate When Unsure* & *LLM-as-Jev: LLMs Are Already Jev-Style Decision Models* — `https://arxiv.org/abs/2609.26550` & `https://arxiv.org/abs/2610.02076`
15. **[arXiv:2609.26489 & arXiv:2611.00491 (2026)]**: *Calibration as a First-Class Criterion in LLM Evaluation* & *VoirDire: Counterfactual Calibration Aggregation for LLM Judges* — `https://arxiv.org/abs/2609.26489` & `https://arxiv.org/abs/2611.00491`
16. **[arXiv / ACL / OpenReview (2025–2026)]**: *Calibrated Uncertainty Sampling for Active Learning* & *Calibration of LLM Guard Models in Content Moderation* — `https://arxiv.org` & `https://openreview.net` (tra cứu 29/11/2026)
17. **[DoorDash / KDD & arXiv (2025–2026) — Switchback & CUPAC/CUPED]**: Thiết kế thử nghiệm Switchback giảm phương sai bằng CUPED/CUPAC và sai số chuẩn cụm (*cluster-robust SE*) cho nền tảng địa lý quy mô nhỏ — `https://arxiv.org` & `https://dl.acm.org` (KDD, tra cứu 29/11/2026)
18. **[Eppo / Kameleoon (2025–2026)]**: Hướng dẫn CUPED giảm 25%–50% cỡ mẫu/thời lượng cho thử nghiệm traffic nhỏ — `https://www.geteppo.com` & `https://www.kameleoon.com` (tra cứu 29/11/2026)
19. **[Meta GeoLift / Synthetic Controls]**: Phương pháp đối chứng tổng hợp cho thử nghiệm cấp tỉnh/khu vực khi số cụm địa lý nhỏ — `https://github.com/facebookincubator/GeoLift`
20. **[Bằng chứng Thực đo Nội bộ Repo `c:\dev\nghe-ke` & `D:\nghe-ke-ml\`]**: `workers/moderator/golden/RESULTS.md`, `D:\nghe-ke-ml\runs\moderator\bge-m3-expanded.json`, `D:\nghe-ke-ml\runs\moderator\r1_eval_golden.json`, `apps/api/src/modules/moderation/{worker-internal,admin-review}.service.ts`, `apps/api/src/modules/feed/{trending.job,feed.service}.ts`, `apps/api/src/modules/geo/map.service.ts`, `apps/api/src/modules/unlock/scan.service.ts`, `apps/api/src/modules/quests/pioneer.service.ts`.
