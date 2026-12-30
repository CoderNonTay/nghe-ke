# LỘ TRÌNH PHÁP LÝ & TUÂN THỦ — DỰ ÁN "NGHE KỂ"

- **Phiên bản**: 1.1 (cập nhật ngày 17/11/2026 — đã đối chiếu đầy đủ các mốc pháp lý 2025–2026 và chốt phương án **Founder tự làm 100% thủ tục**)
- **Mục đích**: Liệt kê các nghĩa vụ pháp lý chi phối thiết kế sản phẩm và kiến trúc kỹ thuật, xếp theo thứ tự phải làm, để không bị gỡ app hoặc phải đập đi làm lại sau khi ra mắt.
- **Hướng dẫn thao tác tự nộp hồ sơ 0đ phí dịch vụ**: Xem chi tiết tại [09a-so-tay-tu-lam-thu-tuc-phap-ly.md](./09a-so-tay-tu-lam-thu-tuc-phap-ly.md).

> [!NOTE]
> **Bản 1.1 (17/11/2026)**: Toàn bộ các mục từng đánh dấu ⚠️ ở bản 1.0 đã được đối chiếu với hệ thống văn bản pháp luật hiệu lực đến cuối năm 2026 (Nghị định 147/2024/NĐ-CP, Luật Bảo vệ dữ liệu cá nhân 91/2025/QH15, Nghị định 356/2025/NĐ-CP, Nghị quyết 198/2025/QH15, Nghị định 362/2025/NĐ-CP, Luật Thuế TNCN 109/2025/QH15 và cơ cấu mới của Bộ VHTTDL từ 10/2026). Bổ sung **Quy tắc kỹ thuật lưu trữ đóng băng 24 tháng khi xóa tài khoản** (mục 4.4) để đội kỹ thuật/AI Agent triển khai đúng luật.
>
> **Rà soát chéo với `15` (17/11/2026)**: thống nhất tên bảng với `06a` (`user_last_checkins`, `wallet_ledger_entries`); mục 4.4 bỏ cách "chuyển `author_id = NULL`" vì cột này bắt buộc. Không đổi nghĩa vụ pháp lý nào.

---

## 1. Bảy Nhóm Quy Định Quyết Định Thiết Kế Sản Phẩm

| # | Quy định | Yêu cầu cốt lõi đã xác minh | Ảnh hưởng trực tiếp tới Nghe Kể | Phải xong trước |
| :-- | :--- | :--- | :--- | :--- |
| 1 | **Nghị định 147/2024/NĐ-CP** (hiệu lực 25/12/2024, Chương III Điều 23–35) | Mạng xã hội trong nước do cơ quan, tổ chức, doanh nghiệp Việt Nam cung cấp; tên miền `.vn`; chỉ tài khoản xác thực SĐT mới được đăng bài, bình luận, chia sẻ; **chỉ MXH đã có Giấy phép mới được livestream hoặc tổ chức hoạt động phát sinh doanh thu dưới mọi hình thức**. | Lập Công ty TNHH MTV (mã ngành `6312`, `6311`); mua tên miền `.vn`; xác thực SĐT; tách **Phase 1A (0đ doanh thu, chạy với Giấy xác nhận thông báo)** và **Phase 1B (sau khi có Giấy phép MXH)**. | Ra mắt công khai 1A |
| 2 | **Luật Bảo vệ dữ liệu cá nhân 91/2025/QH15 + Nghị định 356/2025/NĐ-CP** (hiệu lực 01/01/2026) | **Dữ liệu vị trí cá nhân là dữ liệu nhạy cảm**; bắt buộc nộp Hồ sơ ĐGTĐ xử lý DLCN (DPIA) & chuyển DLCN xuyên biên giới (CTIA) cho Cục A05 trong **60 ngày** từ ngày bắt đầu xử lý; lộ dữ liệu vị trí phải báo cả A05 và người dùng trong **72 giờ**. | Thiết kế "không lưu lịch sử di chuyển"; xin đồng ý rõ theo mục đích; tự lập & nộp hồ sơ DPIA + CTIA miễn phí cho A05 trong giai đoạn Beta kín. | Trong 60 ngày từ khi mở Beta kín |
| 3 | **Luật An ninh mạng + Nghị định 53/2022/NĐ-CP (Điều 26)** & **Điều 27 NĐ 147/2024** | Hệ thống máy chủ đặt tại Việt Nam (IP Việt Nam); lưu trữ tối thiểu **24 tháng (02 năm)** thông tin tài khoản, thời gian đăng nhập/đăng xuất, địa chỉ IP và nhật ký xử lý thông tin đăng tải. | Database chính đặt tại VPS Việt Nam; khi người dùng xóa tài khoản phải tách riêng bản ghi tối thiểu vào phân vùng lưu trữ đóng băng 24 tháng rồi mới xóa cứng (xem mục 4.4). | Beta kín |
| 4 | **Luật Sở hữu trí tuệ** (tác phẩm dân gian; quyền tác giả UGC; nhãn hiệu) | Dùng chất liệu dân gian phải dẫn chiếu xuất xứ, giữ đúng giá trị; không chép nguyên văn bài viết có bản quyền; bảo hộ nhãn hiệu theo nguyên tắc nộp đơn đầu tiên. | Quy trình biên tập lại seed content; điều khoản cấp phép không độc quyền khi đăng truyện; tự nộp nhãn hiệu online 3 nhóm (`09, 41, 42` — lệ phí nhà nước ~2,46 triệu đ). | Trước khi nạp seed & truyền thông |
| 5 | **Thuế & Phí doanh nghiệp** (NQ 198/2025/QH15, NĐ 362/2025/NĐ-CP, Luật Thuế TNCN 109/2025/QH15 hiệu lực 01/7/2026) | **Bãi bỏ hoàn toàn lệ phí môn bài từ 01/01/2026**; ngưỡng khấu trừ 10% thuế TNCN với thù lao/nhuận bút vãng lai nâng từ 2 triệu lên **từ 5.000.000 đ/lần chi trả trở lên**; chứng từ kế toán lưu tối thiểu **10 năm**. | Phase 1A Giám đốc không hưởng lương → tự khai thuế GTGT trắng 0đ theo quý (0đ phí kế toán). Phase 1B code sẵn logic khấu trừ 10% khi lệnh rút ≥ 5 triệu đ/lần. | Phase 1A (khai quý) / Phase 1B (khấu trừ) |
| 6 | **Luật Đo đạc và bản đồ + quy định xử phạt** | Bản đồ phải thể hiện đúng chủ quyền quốc gia, hiển thị đầy đủ quần đảo Hoàng Sa và quần đảo Trường Sa, không có đường ranh giới trái phép. | Chọn nguồn tile đạt 4 tiêu chí, luôn phủ lớp nhãn chủ quyền riêng của app, chụp màn hình nghiệm thu ở mọi mức zoom 4–16. | Sprint 2 |
| 7 | **Quy định của Apple & Google** | UGC phải có Báo cáo, Chặn, lọc nội dung, xử lý trong 24h; nội dung số bán qua IAP; có Google Sign-In phải có Sign in with Apple; xóa tài khoản ngay trong app. | Đã phản ánh đầy đủ vào PRD mục 4, 5, 6 và checklist tài liệu `08`. | Nộp Store |

---

## 2. Pháp Nhân: Cần Loại Nào, Khi Nào (Phương Án Tự Làm 100%)

| Hình thức | Làm được gì | Giới hạn pháp lý đã xác minh | Khi nào dùng |
| :--- | :--- | :--- | :--- |
| **Cá nhân** | Phát triển phần mềm, thử nghiệm nội bộ, tự nộp trước đơn nhãn hiệu (sau chuyển nhượng sang công ty) hoặc mua tên miền. | Không được đứng tên Thông báo hay Xin giấy phép mạng xã hội theo Điều 25 Nghị định 147/2024/NĐ-CP. | Giai đoạn 0 và Sprint 0–3. |
| **Hộ kinh doanh** | Kinh doanh thương mại nhỏ. | **Loại bỏ**: Hộ kinh doanh không có tư cách pháp nhân doanh nghiệp/tổ chức theo Điều 25 NĐ 147 nên không xin được Giấy phép/Thông báo MXH. | Không dùng. |
| **Công ty TNHH một thành viên** | Đứng tên tên miền `.vn`, Thông báo & Giấy phép MXH, mã D-U-N-S, Apple/Google Organization, Zalo OA ZNS, nhận tiền IAP/AdMob, chi trả nhuận bút. | Phát sinh nghĩa vụ nộp tờ khai thuế định kỳ (nhưng ở Phase 1A chưa doanh thu, tự nộp tờ khai trắng 0đ mất 5 phút/quý). | **Tự thành lập online trong Sprint 4** trên `dangkykinhdoanh.gov.vn` (lệ phí ĐKDN = 0đ). |

**Các thông số pháp nhân bắt buộc chốt sẵn:**
- **Mã ngành kinh doanh bắt buộc**: Ngành chính **`6312`** (*Cổng thông tin — Chi tiết: Thiết lập mạng xã hội, cung cấp dịch vụ mạng xã hội, trừ hoạt động báo chí*) và **`6311`** (*Xử lý dữ liệu, cho thuê và các hoạt động liên quan*), kèm `6201`, `5820`, `7310`, `5920` (xem chi tiết tại `09a` mục 3).
- **Lệ phí môn bài**: **0 đồng vĩnh viễn** từ 01/01/2026 (Khoản 7 Điều 10 Nghị quyết 198/2025/QH15 & Nghị định 362/2025/NĐ-CP) — không nộp tiền và không nộp tờ khai.
- **Mã D-U-N-S**: Xin miễn phí ngay ngày có GPKD qua cổng D-U-N-S Lookup của Apple Developer (mất 1–3 tuần). Có mã D-U-N-S mở được cả Apple Developer Organization lẫn **Google Play Organization (được miễn yêu cầu 12 người test kín trong 14 ngày)**.

---

## 3. Mạng Xã Hội Theo Nghị Định 147/2024/NĐ-CP: Lộ Trình 3 Mốc

Nghị định 147/2024/NĐ-CP phân loại mạng xã hội trong nước theo quy mô:
- **Lượng truy cập thường xuyên lớn**: tổng số lượt truy cập từ **10.000 lượt/tháng trở lên** (trung bình 6 tháng liên tục) **hoặc** có **trên 1.000 người sử dụng thường xuyên/tháng** → bắt buộc có **Giấy phép cung cấp dịch vụ mạng xã hội** (thời hạn tối đa 5 năm, thời gian cấp phép 22 ngày làm việc, lệ phí nhà nước 0 đồng).
- **Lượng truy cập thấp (dưới ngưỡng trên)** → thực hiện thủ tục **Thông báo** (**Mẫu số 20**) và nhận **Giấy xác nhận thông báo cung cấp dịch vụ mạng xã hội** (**Mẫu số 21** kèm mã nhúng biểu tượng xác nhận). **Tuy nhiên, mạng xã hội chỉ mới Thông báo thì KHÔNG được phép livestream hoặc tổ chức hoạt động phát sinh doanh thu dưới mọi hình thức.**

| Mốc | Thời điểm | Việc phải làm |
| :--- | :--- | :--- |
| **M1 — Beta kín** | Sprint 6 (TestFlight / Internal Testing giới hạn người thử được mời) | Đã có Công ty TNHH MTV + tên miền `.vn` + VPS Việt Nam. Xác thực SĐT và xác nhận ≥ 16 tuổi đã hoạt động. Nộp đồng thời Thông báo MXH (Mẫu 20) và Hồ sơ xin Giấy phép MXH. |
| **M2 — Ra mắt công khai 1A** | Ngay khi có Giấy xác nhận thông báo (Mẫu 21) | Gắn mã biểu tượng xác nhận MXH lên web/app; mở công khai Phase 1A (**hoàn toàn miễn phí, 0đ doanh thu, không quảng cáo** — tuân thủ tuyệt đối quy định chưa phát sinh doanh thu khi đang chờ Giấy phép). |
| **M3 — Mở Phase 1B (có doanh thu)** | Khi đạt Cổng C ở tài liệu `13` **và đã cầm trên tay Giấy phép MXH** | Bật Xu Vàng (IAP), Thẻ Lữ Khách VIP, Quảng cáo thưởng (AdMob) và rút nhuận bút. |

**7 điều kiện vận hành bắt buộc phải phản ánh vào sản phẩm & tài liệu:**
1. **Đầu mối cơ quan quản lý (cập nhật 11/2026)**: **Cục Thông tin điện tử và Chuyển đổi số — Bộ Văn hóa, Thể thao và Du lịch** (đơn vị quản lý mảng mạng xã hội sau đợt kiện toàn bộ máy tháng 3/2025 và ngày 01/10/2026; tra cứu tại `giayphep.abei.gov.vn`).
2. **Nhân sự chịu trách nhiệm quản lý nội dung**: Founder đứng tên (điều kiện theo NĐ 147: quốc tịch Việt Nam, có **trình độ Đại học trở lên**, đầy đủ năng lực hành vi dân sự).
3. **Xác thực tài khoản bằng số di động Việt Nam**: bắt buộc trước khi đăng truyện, bình luận, chia sẻ nội dung hoặc gửi báo cáo tính ngưỡng. Người chỉ đọc, mở khóa GPS, bỏ túi, làm nhiệm vụ đọc **không** cần xác thực SĐT. *(Lưu ý tương lai: nếu sau này có mở tính năng phát trực tiếp thương mại thì người phát phải xác thực thêm CCCD/VNeID — hiện Nghe Kể không có tính năng này).*
4. **Độ tuổi tối thiểu 16**: để không phát sinh nghĩa vụ xác thực thông tin cha mẹ/người giám hộ đối với trẻ dưới 16 tuổi theo NĐ 147 và Luật BVDLCN.
5. **Thời hạn gỡ nội dung vi phạm**: chậm nhất **24 giờ** kể từ khi nhận yêu cầu từ cơ quan nhà nước có thẩm quyền (hoặc **ngay lập tức / tối đa 3 giờ** với thông tin xâm phạm an ninh quốc gia khẩn cấp); tiếp nhận và phản hồi khiếu nại của người dùng trong vòng **48 giờ** (xử lý báo cáo UGC thông thường trong **24 giờ**).
6. **Thời hạn lưu trữ nhật ký bắt buộc**: tối thiểu **24 tháng (02 năm)** đối với thông tin tài khoản, thời gian đăng nhập/đăng xuất, địa chỉ IP người dùng và nhật ký xử lý thông tin đăng tải (Điều 27 NĐ 147/2024 & Điều 26 NĐ 53/2022).
7. **Thỏa thuận cung cấp và sử dụng dịch vụ MXH**: hiển thị rõ và bắt buộc người dùng tích đồng ý trước khi hoàn tất đăng ký tài khoản (lưu `policy_version` + `consented_at`).

---

## 4. Dữ Liệu Cá Nhân: Thiết Kế "Thu Ít, Giữ Ngắn, Đóng Băng Đúng Luật"

### 4.1. Nguyên tắc theo Luật BVDLCN 91/2025/QH15 & Nghị định 356/2025/NĐ-CP
1. **Dữ liệu vị trí GPS là dữ liệu cá nhân nhạy cảm**: Server tuyệt đối **không lưu lịch sử di chuyển**. Chỉ giữ đúng 1 dòng "lần quét gần nhất" (`user_last_checkins`) để chống nhảy tọa độ giả, ghi đè mỗi lần quét và tự xóa sau 30 ngày không hoạt động.
2. **Bản ghi mở khóa thực địa chỉ ghi tới cấp phường/xã và ngày**, không ghi tọa độ người dùng.
3. **Số điện thoại** lưu mã hóa `AES-256-GCM` kèm bản băm `HMAC-SHA256` có pepper để chống trùng 1 SĐT nhiều nick; màn hình Admin chỉ hiện 3 số cuối.
4. **Xin đồng ý tách bạch theo từng mục đích** (đăng ký tài khoản; quyền vị trí *khi đang dùng ứng dụng* — khi vào Bản Đồ để nạp vị trí ban đầu lên bản đồ 2D hoặc khi bấm quét, chỉ giữ 1 dòng hiện tại, không lưu lịch sử di chuyển, cho phép từ chối và vẫn mở khóa bình thường bằng Đốm Lửa; thông báo đẩy sau lần mở khóa đầu tiên), cho phép rút lại đồng ý bất cứ lúc nào.
5. **Tự lập & nộp Hồ sơ DPIA + CTIA miễn phí trong 60 ngày**: Do xử lý dữ liệu vị trí (nhạy cảm) và có chuyển dữ liệu xác thực/log lỗi qua Google, Apple, Sentry, Cloudflare, doanh nghiệp bắt buộc nộp 01 bản chính *Hồ sơ ĐGTĐ xử lý DLCN* và *Hồ sơ ĐGTĐ chuyển DLCN xuyên biên giới* về **Cục A05 — Bộ Công an** trong vòng **60 ngày** kể từ ngày bắt đầu xử lý dữ liệu thật (xem hướng dẫn điền mẫu tại `09a` mục 5).

### 4.2. Bản đồ dữ liệu & Thời hạn lưu trữ chuẩn pháp luật (Data Inventory)

| Dữ liệu | Mục đích | Nơi lưu | Thời hạn giữ chính xác |
| :--- | :--- | :--- | :--- |
| Định danh Google/Apple, email, tên hiển thị, ảnh đại diện | Đăng nhập, hồ sơ công khai | DB chính (Việt Nam) | Xóa ngay khỏi giao diện/bảng `users` khi xóa tài khoản; riêng `username`, `email`, `provider_subject` mã hóa chuyển sang bảng lưu trữ tuân thủ 24 tháng rồi xóa cứng |
| Số điện thoại đã xác thực (mã hóa + băm) | Tuân thủ Điều 27 NĐ 147 | DB chính → chuyển sang bảng lưu trữ tuân thủ khi xóa TK | Khi đang hoạt động + **đóng băng đúng 24 tháng** sau khi xóa tài khoản (theo Điều 27 NĐ 147), sau đó xóa cứng vĩnh viễn; áp dụng thời gian chờ **30 ngày** trước khi cho phép xác thực lại cho tài khoản mới |
| Vị trí tức thời khi quét/mở khóa | Kiểm tra bán kính, chống giả mạo | Chỉ 1 dòng `user_last_checkins` | Ghi đè mỗi lần quét; xóa sau **30 ngày** không hoạt động hoặc xóa ngay khi xóa tài khoản |
| Bản ghi mở khóa (phương thức, phường/xã, ngày) | Túi Ký Ức, dấu mộc thực địa | DB chính | Xóa ngay khi xóa tài khoản |
| Tọa độ gốc tác giả chấm khi đăng truyện | Kiểm duyệt, tính vùng mờ | Bảng tách biệt `story_locations_private` | Theo vòng đời truyện (xóa nếu truyện bị gỡ vĩnh viễn và qua thời hạn lưu log 24 tháng) |
| Chỉ số soạn thảo (`paste_ratio`, thời gian soạn) | Chống spam/AI rác | Bảng private | **180 ngày** |
| Nội dung truyện, bình luận, biểu cảm | Cung cấp dịch vụ | DB chính | Đến khi người dùng xóa (nhật ký xử lý đăng tải lưu đóng băng **24 tháng** theo NĐ 147) |
| Giao dịch ví Đốm Lửa (miễn phí) | Vận hành điểm thưởng | DB chính (`wallet_ledger_entries`) | Khi xóa tài khoản: số dư về 0 bằng một bút toán; các bút toán cũ giữ lại vì sổ cái là chỉ-ghi-thêm, nhưng trỏ về dòng tài khoản đã xóa trắng nên không còn nhận diện được người |
| Giao dịch tiền thật *(Phase 1B: Xu Vàng, VIP, Ngọc Kể, rút tiền, khấu trừ thuế)* | Kế toán, đối soát thuế | DB chính (`wallet_ledger_entries` chỉ-ghi-thêm) | Tối thiểu **10 năm** theo Điều 41 Luật Kế toán 2015 |
| Nhật ký bảo mật & truy cập (IP, thời gian đăng nhập/đăng xuất, đăng bài) | Bảo mật & Điều 27 NĐ 147 | DB / Log mã hóa trên VPS Việt Nam | **24 tháng (02 năm)**, sau đó tự động xoay vòng xóa cứng |

### 4.3. Quy trình thông báo sự cố dữ liệu vị trí (72 giờ kép)
Theo Nghị định 356/2025/NĐ-CP, nếu xảy ra lộ/mất dữ liệu liên quan tới **dữ liệu vị trí**, bên kiểm soát dữ liệu bắt buộc:
1. Thông báo cho **Cục A05 — Bộ Công an** trong vòng **72 giờ** kể từ khi phát hiện.
2. Đồng thời **thông báo trực tiếp cho người dùng bị ảnh hưởng trong vòng 72 giờ** kể từ khi phát hiện.

### 4.4. Quy tắc kỹ thuật bắt buộc cho AI Agent khi code chức năng "Xóa tài khoản" (`S6-03`)
> [!IMPORTANT]
> Để vừa tuân thủ **Quyền xóa dữ liệu** (Luật BVDLCN 91/2025 + yêu cầu Apple/Google Store) vừa không vi phạm **Nghĩa vụ lưu trữ 24 tháng của Mạng xã hội** (Điều 27 NĐ 147/2024 & chống lách luật xóa nick tạo lại bằng cùng SĐT sau khi đăng bài vi phạm), chức năng `DELETE /me` bắt buộc thực hiện theo mô hình **Hai pha (Two-Phase Erasure)**:
> 1. **Pha 1 — Xóa tức thì trên ứng dụng (Immediate App Scrub)**: Thu hồi toàn bộ refresh token; xóa sạch email, OAuth subject, tên hiển thị, tiểu sử, ảnh đại diện, `user_last_checkins`, tiến độ đọc, Túi Ký Ức, danh sách theo dõi, lịch sử mở khóa; đưa số dư Đốm Lửa về 0 bằng một bút toán qua `wallet_apply`; truyện đã xuất bản được gỡ (nếu chưa có người dùng khác mở khóa trả phí) hoặc chuyển về dưới tên "Người kể ẩn danh" (bắt buộc giữ ẩn danh nếu đã có người khác mở khóa trả phí bằng Đốm Lửa/Xu Vàng và không vi phạm pháp luật/đời tư; cột `author_id` bắt buộc nên vẫn trỏ về dòng `users` đã xóa trắng; dòng này hiển thị là "Người kể ẩn danh"). Câu lệnh đầy đủ, đã chạy thử, ở `15` `S6-03`.
> 2. **Pha 2 — Đóng băng tuân thủ có thời hạn (24-Month Compliance Tombstone)**: Áp dụng cho **mọi** tài khoản xóa: chuyển bản ghi định danh pháp lý tối thiểu (gồm `username`, `email`, `provider_subject` mã hóa; `phone_encrypted`, `phone_hash`, lịch sử án phạt `was_account_suspended`, `posting_suspended_until`, `dismissed_urgent_reports_count`, mốc chờ `phone_cooldown_until = now() + interval '30 days'`, cùng lịch sử IP đăng nhập/làm mới đổi IP/đăng bài) sang bảng/trạng thái lưu trữ đóng băng chỉ dành cho thanh tra pháp lý với cột `purge_after = now() + interval '24 months'`. Cron job hằng đêm tự động `DELETE` vĩnh viễn mọi bản ghi đã quá hạn `purge_after` (riêng bút toán kế toán tiền thật ở Phase 1B giữ đủ 10 năm dưới mã tham chiếu kế toán).

---

## 5. Nội Dung & Trách Nhiệm Nền Tảng

- Nền tảng chịu trách nhiệm về nội dung hiển thị công khai → áp dụng **chế độ Bóng** khi ra mắt: AI chấm điểm, Founder duyệt tay 100% bài (chi tiết ở tài liệu `11`).
- Ranh giới pháp lý cốt lõi: **kể lại** tín ngưỡng, phong tục, truyền thuyết dân gian gắn đúng nhãn thì hợp lệ; **cổ súy** mê tín dị đoan (mời gọi cúng bái/xem bói thu tiền, cam kết chữa bệnh, hù dọa trục lợi) thì cấm tuyệt đối.
- Mọi thao tác duyệt, ẩn, gỡ bài đều ghi vào `admin_audit_logs` và nhật ký lưu trữ 24 tháng.

---

## 6. Sở Hữu Trí Tuệ

1. **Seed content**: Viết lại hoàn toàn bằng lời kể riêng của Nghe Kể từ nhiều nguồn tư liệu + dẫn chiếu rõ xuất xứ văn học dân gian/sử liệu ở cuối bài.
2. **UGC**: Tác giả giữ quyền tác giả; cấp quyền không độc quyền cho Nghe Kể theo Điều khoản sử dụng.
3. **Nhãn hiệu**: Tự tra cứu trên `wipopublish.ipvietnam.gov.vn` và tự nộp đơn đăng ký trực tuyến cho 3 nhóm `09, 41, 42` (tối đa 6 sản phẩm/dịch vụ mỗi nhóm, tổng lệ phí nhà nước giai đoạn nộp ~2.460.000 đ — hướng dẫn chi tiết ở `09a` mục 2).
4. **Phông chữ & tài nguyên**: Lora, Literata, Be Vietnam Pro (giấy phép mở SIL OFL 1.1).

---

## 7. Thuế & Dòng Tiền (Chỉ Áp Dụng Từ Phase 1B)

- **Bán nội dung số**: Bắt buộc đi qua Apple IAP / Google Play Billing; đăng ký gói hoa hồng ưu đãi **15%** cho doanh nghiệp dưới 1 triệu USD/năm (Apple Small Business Program & Google Play 15% service fee tier).
- **Khấu trừ thuế TNCN khi chi trả nhuận bút (đã xác minh theo Luật Thuế TNCN 109/2025/QH15 hiệu lực 01/7/2026)**:
  - Tiền chia sẻ doanh thu/nhuận bút nền tảng trả cho tác giả cộng đồng không ký HĐLĐ thuộc diện **thu nhập từ tiền lương, tiền công dạng thù lao vãng lai**.
  - Ngưỡng bắt buộc khấu trừ **10% tại nguồn**: khi mức chi trả **từ 5.000.000 đồng/lần trở lên** *(đã tăng từ mức 2 triệu đồng cũ lên 5 triệu đồng)*.
  - Do Nghe Kể chi trả theo lô **01 lần/tháng**, tác giả rút dưới `5.000.000 đ` trong tháng không bị khấu trừ 10%; rút từ `5.000.000 đ` trở lên hệ thống tự khấu trừ 10% và cấp chứng từ khấu trừ thuế TNCN điện tử. *(Lưu ý: không áp dụng biểu thuế "tiền bản quyền 5% phần vượt 20 triệu" vì tác giả không chuyển nhượng/chuyển quyền SHTT đã đăng ký văn bằng nhà nước).*
- **Thông tin định danh thuế khi rút tiền lần đầu**: Họ tên, số CCCD/Mã số thuế cá nhân (12 số định danh), số tài khoản ngân hàng chính chủ — thu thập đúng lúc rút tiền lần đầu ở Phase 1B, lưu mã hóa.

---

## 8. Checklist Pháp Lý Theo Giai Đoạn (DIY 100%)

### Trước & Trong Sprint 0–1
- [ ] Tra cứu trùng nhãn hiệu `"Nghe Kể"` trên WIPO Publish IPVN, App Store, Google Play; mua tên miền chính đuôi **`.vn`**.
- [ ] Tự nộp đơn đăng ký nhãn hiệu online 3 nhóm (`09, 41, 42`, ≤ 6 mục/nhóm).

### Trong Sprint 4–5 (Chuẩn bị pháp nhân trước Beta)
- [ ] Tự nộp hồ sơ thành lập **Công ty TNHH MTV** qua `dangkykinhdoanh.gov.vn` (mã ngành `6312`, `6311`, `6201`, `5820`, `7310`, `5920`; Giám đốc không hưởng lương).
- [ ] Khắc dấu, mua Chữ ký số, mở tài khoản ngân hàng công ty, kích hoạt `thuedientu.gdt.gov.vn` kê khai theo Quý.
- [ ] Xin mã **D-U-N-S miễn phí** ngay ngày có GPKD; mở tài khoản Apple Developer & Google Play Tổ chức; đăng ký Zalo OA xác thực + ZNS OTP.

### Trước Beta Kín (M1 — Sprint 6)
- [ ] Database production chạy trên VPS Việt Nam; luồng xác thực SĐT + đủ 16 tuổi + xóa tài khoản hai pha (`S6-03`) hoạt động.
- [ ] Ba văn bản trong `phap-ly/` đã điền thông tin pháp nhân thật và đăng công khai trên tên miền `.vn`.
- [ ] Nộp đồng thời **Thông báo MXH (Mẫu 20)** và **Hồ sơ xin Giấy phép MXH** lên Cục Thông tin điện tử và Chuyển đổi số (Bộ VHTTDL).
- [ ] Trong vòng **60 ngày** kể từ ngày mở Beta xử lý dữ liệu thật: nộp **Hồ sơ DPIA + CTIA** về Cục A05 — Bộ Công an.

### Trước Ra Mắt Công Khai Phase 1A (M2)
- [ ] Đã nhận **Giấy xác nhận thông báo MXH (Mẫu 21)** và gắn mã biểu tượng xác nhận lên web/app.
- [ ] Kiểm tra 100% không có tính năng thu tiền hay quảng cáo nào hiển thị ở bản 1A.

### Trước Mở Phase 1B (M3)
- [ ] Đã được cấp **Giấy phép cung cấp dịch vụ mạng xã hội**.
- [ ] Hoàn tất hồ sơ thuế Paid Apps trên Apple/Google, cập nhật bổ sung hồ sơ CTIA (thêm RevenueCat, AdMob) gửi A05 và cập nhật Chính sách quyền riêng tư.

---

## 9. Bộ Văn Bản Công Khai & Sổ Tay Đi Kèm

- [09a — Sổ tay tự làm thủ tục pháp lý, nhãn hiệu & thuế 0đ](./09a-so-tay-tu-lam-thu-tuc-phap-ly.md)
- [Chính sách quyền riêng tư](./phap-ly/chinh-sach-quyen-rieng-tu.md)
- [Điều khoản sử dụng (Thỏa thuận dịch vụ MXH)](./phap-ly/dieu-khoan-su-dung.md)
- [Quy tắc cộng đồng](./phap-ly/quy-tac-cong-dong.md)
