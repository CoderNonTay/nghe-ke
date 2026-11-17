# Quy Trình Phát Triển Ứng Dụng Chuyên Nghiệp & Danh Mục Tài Liệu Dự Án "Nghe Kể"

Chào mừng bạn đến với trung tâm tài liệu chuẩn hóa của dự án **Nghe Kể**.

Vì bạn đóng vai trò **Product Owner kiêm Kỹ sư phát triển chính (cùng sự hỗ trợ của đội ngũ AI Agents)**, việc nắm vững quy trình làm sản phẩm chuyên nghiệp (SDLC — *Software Development Life Cycle*) sẽ giúp bạn **không bị lạc hướng, không phải đập đi xây lại code, và giúp các AI Agent hiểu đúng ngữ cảnh khi viết code cho bạn**.

> **Cập nhật 16/11/2026**: bộ tài liệu đã qua một đợt rà soát nguồn lực và pháp lý. Tóm tắt thay đổi nằm ở `02-khai-thac-yeu-cau-discovery.md` Phần 4. Bảy tài liệu mới (`06a`, `09`–`14`) và thư mục `phap-ly/` được bổ sung.
>
> **Cập nhật 17/11/2026**: Founder chốt tự làm 100% thủ tục pháp lý và áp dụng `ĐC-03` → `ĐC-10`. Bổ sung `09a` (sổ tay tự làm thủ tục), `10a` (đánh giá nguồn tile bản đồ), `15` (kế hoạch code chi tiết) và `16` (kế hoạch Go-Live). Bản 1.1 của `15` và `16` đã rà soát chéo với `04`, `06`, `06a`, `09`, `10`; 11 quyết định thiết kế phát sinh khi bóc tách được liệt kê ở `15` mục 0 và đã ghi ngược vào các tài liệu gốc.

---

## 1. Một Dự Án Làm App Chuyên Nghiệp Gồm Những Giai Đoạn & Tài Liệu Gì?

Trong các công ty công nghệ bài bản, không ai bắt tay vào viết code ngay khi vừa có ý tưởng. Quy trình chuẩn đi qua **6 bước tuần tự**, cộng với hai mạch chạy xuyên suốt là **pháp lý** và **vận hành**:

```mermaid
flowchart LR
    S1["1. Ý tưởng & Khả thi"] --> S2["2. Đặc tả Sản phẩm (PRD)"]
    S2 --> S3["3. Thiết kế Giao diện (UI/UX)"]
    S3 --> S4["4. Kiến trúc & Dữ liệu"]
    S4 --> S5["5. Lập trình theo Sprint"]
    S5 --> S6["6. Kiểm thử, Phát hành & Vận hành"]
    L["Pháp lý & Tuân thủ"] -.-> S2
    L -.-> S4
    L -.-> S6
```

| Giai đoạn | Mục đích cốt lõi | Loại tài liệu chuẩn trong ngành | File tương ứng |
| :--- | :--- | :--- | :--- |
| **Bước 1: Thẩm định & Định hình Ý tưởng** | Làm rõ mình xây cái gì, cho ai, có khả thi không, tốn bao nhiêu, trình bày sao cho người khác hiểu ngay. | *Feasibility Study*, *Concept Pitch*, *Decision Log* | `01`, `02`, `03` |
| **Bước 2: Đặc tả Yêu cầu Sản phẩm** | Định nghĩa chi tiết **mọi tính năng**, luật chơi, công thức, ngoại lệ và tiêu chí nghiệm thu. Thiếu PRD, lúc code sẽ liên tục tự hỏi *"Ủa chỗ này xử lý sao?"*. | *PRD*, *Acceptance Criteria*, *Content Policy* | `04`, `11` |
| **Bước 3: Thiết kế Trải nghiệm & Giao diện** | Vẽ luồng đi của người dùng qua từng màn hình, bố cục, màu sắc, phông chữ trước khi code giao diện. | *User Flow*, *Wireframe Spec*, *Design System* | `07` |
| **Bước 4: Thiết kế Kiến trúc Kỹ thuật & CSDL** | Chốt công nghệ, thiết kế bảng dữ liệu, API, bảo mật tọa độ và pipeline kiểm duyệt. | *SAD*, *ADR*, *ERD & Schema*, *API Spec* | `05`, `06`, `06a`, `10`, `10a` |
| **Bước 5: Lập trình theo Sprint** | Chia khối lượng lớn thành từng chặng ngắn và bóc tách chi tiết từng mã việc tới mức cầm vào code ngay. | *Sprint Roadmap*, *Detailed Engineering Plan* | `08`, `15` |
| **Bước 6: Kiểm thử, Phát hành & Vận hành** | Chống lỗi và gian lận, kịch bản Cutover ngày Go-Live, đưa lên Store, giữ hệ thống chạy ổn và biết mình tốn bao nhiêu. | *QA Plan*, *Go-to-Market*, *Go-Live Runbook*, *Budget*, *Risk Register* | `08`, `12`, `13`, `14`, `16` |
| **Xuyên suốt: Pháp lý & Tuân thủ** | Bảo đảm sản phẩm hợp pháp trước khi có người dùng thật. | *Compliance Roadmap*, *Privacy Policy*, *Terms* | `09`, `09a`, `phap-ly/` |

---

## 2. Bản Đồ Toàn Bộ Tài Liệu Trong Thư Mục `docs/`

### Nhóm định hướng
1. **[00-quy-trinh-phat-trien-app-chuyen-nghiep.md](./00-quy-trinh-phat-trien-app-chuyen-nghiep.md)** *(File hiện tại)* — Quy trình và cách dùng bộ tài liệu.
2. **[01-phan-tich-kha-thi-pmo.md](./01-phan-tich-kha-thi-pmo.md)** — Báo cáo phân tích ban đầu của PMO về giới hạn kỹ thuật (GPS, QR, Offline, Bản đồ), rủi ro và chi phí. *Tài liệu lịch sử: nơi nào khác với các tài liệu sau thì tài liệu sau thắng.*
3. **[02-khai-thac-yeu-cau-discovery.md](./02-khai-thac-yeu-cau-discovery.md)** — Nhật ký quyết định chiến lược của Founder và các điều chỉnh bản 1.1.
4. **[03-ho-so-y-tuong-nghe-ke-pitch.md](./03-ho-so-y-tuong-nghe-ke-pitch.md)** ⭐ *(Dùng để gửi người khác xem / duyệt / góp ý)* — Trình bày ý tưởng trọn vẹn, không dùng thuật ngữ lập trình.

### Nhóm đặc tả sản phẩm
5. **[04-prd-dac-ta-san-pham.md](./04-prd-dac-ta-san-pham.md)** — Đặc tả từng tính năng của Phase 1A và 1B, tiêu chí nghiệm thu, **bảng hằng số nghiệp vụ**; định hướng Phase 1.5 và 2.
6. **[07-thiet-ke-ui-ux-va-luong-man-hinh.md](./07-thiet-ke-ui-ux-va-luong-man-hinh.md)** — Ngôn ngữ thiết kế *"Hoài Cổ Đương Đại"*, 5 tab, luồng màn hình.
7. **[11-chinh-sach-noi-dung-va-rubric-kiem-duyet.md](./11-chinh-sach-noi-dung-va-rubric-kiem-duyet.md)** — Ma trận vi phạm, ngưỡng quyết định, System Prompt cho model kiểm duyệt, quy trình duyệt tay.

### Nhóm kỹ thuật
8. **[05-kien-truc-he-thong-va-ai-moderation.md](./05-kien-truc-he-thong-va-ai-moderation.md)** — Kiến trúc tổng thể, mô hình Pull-Worker cho AI kiểm duyệt local, vòng lặp dữ liệu và fine-tune.
9. **[06-thiet-ke-co-so-du-lieu-va-api.md](./06-thiet-ke-co-so-du-lieu-va-api.md)** — Nguyên tắc thiết kế dữ liệu, ERD, truy vấn PostGIS mẫu, danh sách API và mã lỗi.
10. **[06a-schema-postgresql.sql](./06a-schema-postgresql.sql)** — Schema đầy đủ 37 bảng (Phần A 32 bảng cho Phase 1A, gồm 2 bảng lưu trữ tuân thủ; Phần B 5 bảng cho Phase 1B), đã chạy thử; Phần A dùng làm migration đầu tiên.
11. **[10-quyet-dinh-ky-thuat-va-quy-uoc.md](./10-quyet-dinh-ky-thuat-va-quy-uoc.md)** — Công nghệ đã chốt, thực tế phần cứng, cấu trúc monorepo, quy ước code, chiến lược test, cách giao việc cho AI Agent.
12. **[10a-danh-gia-nguon-tile-ban-do.md](./10a-danh-gia-nguon-tile-ban-do.md)** — Đánh giá nguồn tile bản đồ (PMTiles trên Cloudflare R2 chi phí 0đ) và đặc tả lớp nhãn chủ quyền Hoàng Sa, Trường Sa.
13. **[15-ke-hoach-code-chi-tiet.md](./15-ke-hoach-code-chi-tiet.md)** ⭐ *(Bản thiết kế chi tiết để code)* — Bóc tách toàn bộ 43 mã việc `S0-01` → `S6-07`, điểm nối Phase 1B và bộ thẻ giao việc chuẩn cho AI Agent.

### Nhóm triển khai, ra mắt, vận hành
14. **[08-ke-hoach-trien-khai-sprint-va-kiem-thu.md](./08-ke-hoach-trien-khai-sprint-va-kiem-thu.md)** — Sprint 0–8 tổng quan, thứ tự cắt giảm khi trễ, checklist kiểm thử và nộp Store.
15. **[12-so-tay-noi-dung-moi.md](./12-so-tay-noi-dung-moi.md)** — Mục tiêu 300 truyện, phân bổ 34 tỉnh/thành, quy trình và chuẩn biên tập.
16. **[13-ke-hoach-ra-mat-va-chi-so.md](./13-ke-hoach-ra-mat-va-chi-so.md)** — Các cổng quyết định, kênh nội dung, kế hoạch ra mắt, chỉ số và sự kiện đo lường.
17. **[14-van-hanh-ngan-sach-va-rui-ro.md](./14-van-hanh-ngan-sach-va-rui-ro.md)** — Ngân sách thời gian và tiền (theo phương án DIY 100%), vận hành hệ thống, kinh tế đơn vị, sổ rủi ro, quy trình sự cố.
18. **[16-ke-hoach-golive-chi-tiet.md](./16-ke-hoach-golive-chi-tiet.md)** ⭐ *(Sổ tay bấm nút phát hành)* — Đường găng chuẩn bị Go-Live, cấu hình VPS Việt Nam, hồ sơ duyệt Store, lịch Cutover theo từng giờ ngày D-Day, Rollback và Hypercare.

### Nhóm pháp lý
19. **[09-phap-ly-va-tuan-thu.md](./09-phap-ly-va-tuan-thu.md)** — Các quy định chi phối thiết kế (bản 1.1 đã đối chiếu đầy đủ quy định 2025–2026), quy tắc đóng băng dữ liệu 24 tháng khi xóa tài khoản, lộ trình pháp nhân và giấy phép.
20. **[09a-so-tay-tu-lam-thu-tuc-phap-ly.md](./09a-so-tay-tu-lam-thu-tuc-phap-ly.md)** — Sổ tay hướng dẫn Founder tự thực hiện 100% thủ tục qua mạng (công ty, nhãn hiệu, thông báo/giấy phép MXH, hồ sơ A05, D-U-N-S, khai thuế 0đ).
21. **[phap-ly/](./phap-ly/)** — Bộ văn bản chuẩn hóa [Chính sách quyền riêng tư](./phap-ly/chinh-sach-quyen-rieng-tu.md), [Điều khoản sử dụng](./phap-ly/dieu-khoan-su-dung.md), [Quy tắc cộng đồng](./phap-ly/quy-tac-cong-dong.md).

### Khi hai tài liệu nói khác nhau
| Chủ đề | Tài liệu quyết định |
| :--- | :--- |
| Quyết định chiến lược, phạm vi từng giai đoạn | `02` |
| Con số, luật nghiệp vụ, tiêu chí nghiệm thu | `04` (mục 7 là bảng hằng số) |
| Lựa chọn công nghệ, quy ước code | `10` |
| Tên bảng, cột, ràng buộc | `06a` |
| Ngưỡng và quy tắc kiểm duyệt | `11` |
| Nghĩa vụ pháp lý | `09` |
| Các bước tự nộp hồ sơ | `09a` (đi sau `09`) |
| Nguồn tile bản đồ | `10a`, chốt bằng thử nghiệm `S0-03` |
| Tệp, endpoint, câu SQL, test của từng mã việc | `15` — đi sau `04`, `06`, `06a`, `10`, `11`; thấy lệch thì sửa `15` |
| Lịch ra mắt, cấu hình production, quy trình ngày G, ứng phó sự cố lúc ra mắt | `16` (quy trình sự cố thường ngày vẫn ở `14` mục 6) |

---

## 3. Bí Quyết Làm Việc Hiệu Quả Với AI Agents Khi Bạn Tự Phát Triển

- **Nguyên tắc 1 — Tài liệu đi trước, Code đi sau**: Mỗi khi muốn thay đổi luật chơi (ví dụ: đổi tỷ lệ chia doanh thu), hãy cập nhật `04-prd-dac-ta-san-pham.md` trước, sau đó mới yêu cầu sửa code.
- **Nguyên tắc 2 — Giao việc theo từng việc nhỏ có mã**: Đừng yêu cầu AI *"Hãy code toàn bộ cái app Nghe Kể cho tôi"*. Giao từng việc theo mã trong `08` (VD: `S2-03`) bằng khuôn giao việc ở `10` mục 8; thiết kế chi tiết của từng mã nằm ở `15`, và Sprint 0–1 đã có thẻ giao việc soạn sẵn ở `15` mục 11.
- **Nguyên tắc 3 — Kiểm chứng từng bước**: Mỗi phân hệ trong PRD có mục **Tiêu chí nghiệm thu** — chạy đúng các dòng đó, và các test bắt buộc ở `10` mục 6, trước khi sang việc mới.
- **Nguyên tắc 4 — Một con số chỉ ở một nơi**: hằng số nghiệp vụ nằm ở PRD mục 7 và một tệp duy nhất trong code. Thấy cùng một con số ở hai nơi là dấu hiệu sắp có lỗi.
