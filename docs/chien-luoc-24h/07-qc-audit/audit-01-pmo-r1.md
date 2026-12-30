# BIÊN BẢN THẨM ĐỊNH QC ĐỘC LẬP — VÒNG 1: KHỐI `01-pmo` (`@pmo-lead`)

- **Đơn vị thẩm định**: `qc-lead` (tổng hợp độc lập từ `qc-compliance` [`compliance-pmo.md`] + `qc-technical` [`technical-pmo.md`] + kiểm chứng sống trực tiếp 2026 của `qc-lead`)
- **Hồ sơ nộp (`#72`)**:
  1. `docs/chien-luoc-24h/01-pmo/master-plan-va-toi-uu-chi-phi.md`
  2. `docs/chien-luoc-24h/01-pmo/bang-cham-cheo-pmo.md`
- **Xác minh an toàn (`VETO-08`)**: 7/7 tệp uncommitted được bảo vệ của Founder khớp **100% SHA-256 baseline**; 0 chạm code; 0 thao tác thanh toán/checkout; 0 chạm GPU/Ollama.
- **Kết luận Vòng 1**: **CHƯA ĐẠT — CHẶN NGHIỆM THU VÒNG 1** (**`71/100`** · **1 VETO kích hoạt: `VETO-01`** · **5 Phải sửa** · **6 Nên sửa** · **2 Gợi ý**).

---

## 1. Bảng Chấm Điểm Độc Lập Vòng 1 (`rubric-cham-cheo.md`)

| Tiêu chí | Điểm Vòng 1 | Ngưỡng ≥65% | Nhận xét tổng hợp QC |
| :--- | :---: | :---: | :--- |
| **TC-1. Giá trị Kinh doanh** (20) | **18 / 20** | Đạt | Chuyển trục sắc bén hậu `TD-38` (nén 27→11–13 tuần kèm 1–2 tuần gia cố P0), bắt chuẩn 6 bẫy chi phí sống 2026 và khóa sàn Founder `≤15h/tuần`. |
| **TC-2. Hiệu quả Chi phí / TCO** (20) | **14 / 20** | Đạt | Tối ưu thực chất (`-41%` đến `-52%`), nhưng có **4 lỗi số học & đối khớp `Phải sửa`** (`QC-PMO-01..04`). |
| **TC-3. Độ chặt chẽ Kỹ thuật** (20) | **16 / 20** | Đạt | Đối chiếu chuẩn `infra/scripts/`, `next.config.ts`, `sovereignty-labels.geojson`, `docs/16`; trừ điểm do `QC-PMO-01`, `QC-PMO-05..06`. |
| **TC-4. Dẫn chứng Thực tế 2026** (15) | **14 / 15** | Đạt | `qc-lead` & `qc-compliance` xác minh sống `TT 29/2026/TT-BTC`, `TT 149/2026/TT-BTC`, `QĐ 36/2025/QĐ-TTg`, `NĐ 20/2026`, `NĐ 253/2026` đều **chính xác 100%**; -1đ do nhầm mức phạt tổ chức `NĐ 18/2020` & mốc lịch dương `TT 29/2026`. |
| **TC-5. Tuân thủ `AGENTS.md` & Pháp lý** (15) | **0 / 15** *(AUTO-FAIL `VETO-01`)* | **FAIL** | **9/10 cổng `VETO-02..10` PASS xuất sắc**. Dính **`VETO-01`** tại `QC-PMO-C01` (bảng §6 bỏ sót `docs/02`, `docs/04`, `docs/06`, `docs/06a`, `docs/11`). |
| **TC-6. Tính Khả thi & Triển khai** (10) | **9 / 10** | Đạt | Bảng RACI tuần, ngưỡng trigger chi tiêu, sổ rủi ro và `bang-cham-cheo-pmo.md` đủ 3 bảng, 5/5 dòng tổng điểm khớp 100%. |
| **TỔNG ĐIỂM VÒNG 1** | **71 / 100** | **CHƯA ĐẠT** | Sửa dứt điểm **5 lỗi `Phải sửa`** dưới đây và nộp Vòng 2 (dự kiến đạt **94–97/100, 0 VETO**). |

---

## 2. Danh Sách Phải Sửa (5 Must-Fix — Bắt Buộc Đóng 100% Trước Vòng 2)

| Mã | File & Dòng | Mức độ | Cổng/Quy tắc | Lý do & Bằng chứng đối chiếu | Yêu cầu khắc phục |
| :--- | :--- | :---: | :---: | :--- | :--- |
| **`QC-PMO-01`** | `master-plan-va-toi-uu-chi-phi.md:L28, L50, L80, L146, L153, L168` & `bang-cham-cheo-pmo.md:L34, L45, L62` | **Phải sửa** | `TC-2`, `TC-3` | **Sai toán điểm hòa vốn OTP**: eSMS 1-cửa có đơn giá bình quân **`680 đ/OTP`** (`0,85×750 + 0,15×280`) vs Zalo OA Growth (`2,5tr/năm`) + ZBS (`400 đ/tin`) → điểm hòa vốn thật là `2.500.000 / (680 - 400)` = **`8.929 OTP/năm` (`744 OTP/tháng`)**, KHÔNG phải `7.143 OTP/năm` (mốc so với SMS thuần `750đ`). Hệ quả ngay tại `L80` (`730 OTP/th`): Zalo `208,3k + 730×400 = 500,3k` **tự đắt hơn** eSMS `730×680 = 496,4k`, và ngưỡng kích hoạt `L168` (`≥600/th`) gây lỗ `40k/th`. | Chọn 1 phương án nhất quán toàn bộ 2 tệp: **(a)** Giữ ZBS `400đ` → sửa điểm hòa vốn thành **`8.929 OTP/năm` (`≥745 OTP/tháng`)** và sửa `L80` tương ứng (VD `≥800 OTP/th` hoặc giữ eSMS `496k` ở 730 OTP/th); **hoặc (b)** Dùng ZBS `330đ` (đúng hòa vốn `7.143 OTP/năm`) và tính lại cột `L80` (`208k + 730×330 = 449k` hoặc `~885 OTP × 330 = 292k`). |
| **`QC-PMO-02`** | `master-plan-va-toi-uu-chi-phi.md:L48, L93-L94, L102, L141-L142` | **Phải sửa** | `TC-2`, `TC-6` | **2 lỗi số học & mâu thuẫn lịch trong Bảng dòng tiền 3.3**:<br>(1) CapEx T1 (`L93`) liệt kê `400 + 1.750 + 600 + 2.310 + 50 = 5.110k` nhưng ghi **`4.750k`** (`-360k`); CapEx T2 (`L94`) liệt kê `2.580 + 650 + 300 = 3.530k` nhưng ghi **`3.890k`** (`+360k`).<br>(2) OpEx T2 (`L94`, W5–W8 mở Beta) ghi **`45k`** (`0đ` VPS Prod), mâu thuẫn trực tiếp với `L48`, `L141` (W3–W4 *Dựng VPS Prod VN 4 GB*) và `L142` (W5–W6 *Triển khai lên VPS Prod*). | Sửa CapEx T1 = **`5.110k`** & T2 = **`3.530k`** (cập nhật lũy kế T1); đồng bộ lịch thuê VPS Prod vào OpEx T2 (cộng `264k` VPS Prod + backup nếu dựng từ W5, hoặc nêu rõ thời điểm bắt đầu trả phí khớp 100% W1–W8) và cập nhật lại tổng OpEx 12 tháng tại Bảng 1.1 (`PA-A/B/C`) & Bảng 3.3. |
| **`QC-PMO-03`** | `master-plan-va-toi-uu-chi-phi.md:L85, L108-L113, L152` & `bang-cham-cheo-pmo.md:L74` | **Phải sửa** | `TC-2`, Mục 5.2 (Đối khớp liên khối) | (1) `L110` chép lại biên B2B2C sai toán từ `02-product-ba-bo` (`77% Năm 1 / 89% Năm 2+`) — biên thật cho mix 75/25 là **`73,5% Năm 1 (546k/trạm) → 85,5% Năm 2+ (635k/trạm)`** (và `L108` dùng `77,5%` thay vì `77,3%`).<br>(2) `L85` & `bang-cham-cheo:L74` ghi bảng OpEx lõi *"Khớp 100% `02-product`"* dù `02-product` đang để OpEx 1B = `3,5–7,0tr` (>2× PMO). | Sửa `L110` thành **`73,5% Năm 1 / 85,5% Năm 2+`** và `L108` thành `~77,3%`; ghi rõ bảng TCO PMO (`2,66–3,15tr/th` ở 20k MAU) là chuẩn OpEx lõi thống nhất toàn dự án (đã đồng bộ với `@product-lead` đang chỉnh về cùng mốc tại Vòng 2 `#80`). |
| **`QC-PMO-04`** | `master-plan-va-toi-uu-chi-phi.md:L77-L85` | **Phải sửa** | `TC-2` (Cộng cột 20k MAU) | Cột trần 20k MAU: tổng các dòng thành phần (`700 + 82 + 76 + 500 + 150 + 0`) = **`1.508k`**, nhưng `L83` ghi **`trần 1.650k`** (dư **`+142k`** không giải trình), kéo `L85` thành `3.150k`. | Sửa trần hạ tầng 20k MAU thành **`1.508k`** (`L85` = **`3.008k`**), **hoặc** giải trình rõ `+142k` nằm ở dòng nào để tổng cột khớp 100%. |
| **`QC-PMO-C01`** | `master-plan-va-toi-uu-chi-phi.md:L110, L112, L132, L140-L143, L146, L152, L199-L208` | **Phải sửa** | **`VETO-01`**, `AGENTS.md` #1, #11, `docs/00` §2 | (1) Kéo *Trạm Nghe Kể B2B2C* vào Phase 1B (`L110, L112, L132, L146`) trái `docs/02:L64` & `docs/04:L25` (Phase 2).<br>(2) Lịch hóa 3 hạng mục schema/endpoint P0 ngay W1–W4 (`Apple auth/revoke outbox`, `GET /places/search`, `analytics_events Partition + BRIN` tại `L140–141`), trái cụm *"0-migration trước G"* (`L143, L152`).<br>(3) Danh mục `VETO-01` §6 (`L199–208`) **bỏ sót hoàn toàn** `docs/02`, `docs/04`, `docs/06`, `docs/06a` và `docs/11`. | (1) Sửa diễn đạt thành *"0-migration tính năng sản phẩm mới trước G; chỉ giữ migration P0 tuân thủ/hạ tầng (`account_cleanup_outbox`, `analytics_events` Partition/BRIN)"*.<br>(2) Thống nhất phân kỳ *Trạm Nghe Kể* với `@product-lead` (nếu thí điểm 10 trạm văn bản 100% ở 1B hậu Giấy phép MXH hoặc giữ từ 1.5/2) và bổ sung đầy đủ **`docs/02`, `docs/04`, `docs/06`, `docs/06a`, `docs/11`** vào bảng `VETO-01` §6 (`L199–208`). |

---

## 3. Danh Sách Nên Sửa (6 Should-Fix) & Gợi Ý (2 Suggestions)

| Mã | File & Dòng | Mức độ | Lý do ngắn gọn | Cách xử lý khuyến nghị |
| :--- | :--- | :---: | :--- | :--- |
| **`QC-PMO-C02`** | `master-plan:L51, L82, L143-L144, L202` | **Nên sửa** | Đưa 2 dịch vụ email nước ngoài mới (**`Resend`** & **`Zoho Mail`**) xử lý email waitlist/khiếu nại chứa PII nhưng bỏ sót khỏi danh mục CTIA gửi Cục A05 (`L143, L202`) & `chinh-sach-quyen-rieng-tu.md`. | Bổ sung `Resend` & `Zoho Mail` vào danh mục CTIA (nếu không dùng mail server đặt tại VN) và thêm `docs/phap-ly/chinh-sach-quyen-rieng-tu.md` vào §6. |
| **`QC-PMO-C03`** | `master-plan:L49, L140, L189, L201-202` | **Nên sửa** | (1) Mức phạt sai chủ quyền bản đồ theo **Khoản 2 Điều 4 `NĐ 18/2020/NĐ-CP`** cho **tổ chức** (Công ty TNHH MTV) là **`60–80 triệu đ`** (`30–40tr` là mức cá nhân).<br>(2) Đưa yêu cầu cập nhật ánh xạ mã ngành VSIC 2025 theo `QĐ 36/2025/QĐ-TTg` vào `docs/09` §2 & `docs/09a` §3 tại §6. | Sửa `30–40tr` → **`60–80tr (tổ chức) / 30–40tr (cá nhân)`** tại `L49, L189`; thêm cập nhật `QĐ 36/2025` vào `L201–202`. |
| **`QC-PMO-C04`** | `master-plan:L140, L190` | **Nên sửa** | (1) `FIN-04` (`L190`): dự phòng Google Play cá nhân chỉ được dùng tạm cho Beta kín; phát hành công khai 1A/1B bắt buộc đứng tên **Google Play Organization của Cty TNHH MTV** (`NĐ 147`).<br>(2) `L140`: nêu đủ cả **6 ngưỡng `docs/11` §9.3** (JSON 100%, recall ≥95%, lọt lưới = 0, trùng nhãn >87,7%, REJECT nhầm ≤5%, 800 từ ≤30s) & giấy phép thương mại sạch (chờ chốt phương án từ `06-ai`). | Bổ sung rào pháp nhân Google Play tại `L190` và chuẩn hóa đủ 6 ngưỡng `docs/11` §9.3 tại `L140`. |
| **`QC-PMO-05`** | `master-plan:L140, L145, L153-L154` | **Nên sửa** | Khối `04-data` (`#67/#73/#78`) đã chốt tên bảng chung **`geo_cell_demand_daily`** (thay `geo_zero_scan_daily`); bật Next.js `standalone` cần lưu ý cập nhật song hành `tools/check-infra-config.mjs` (để CI không đỏ). | Đổi `geo_zero_scan_daily` → `geo_cell_demand_daily` và thêm ghi chú cập nhật `tools/check-infra-config.mjs`. |
| **`QC-PMO-06`** | `master-plan:L95, L143-L144, L171` | **Nên sửa** | (1) Lỗi đơn vị `L171`: với D2C ARPU `500đ/th` (`6k/năm`), CPI `20–28k` không phải hoàn vốn `>70 năm` — chính xác là **không hoàn vốn** (LTV 4,5th chỉ `~2k đ << CPI 20–28k`, lý thuyết `40–120 tháng`).<br>(2) Bảng 4.2 (`L143–144`) bị chồng tuần `W10`: Beta `W7–W10` nhưng dưới lại ghi `W10 (T-3)` → `W11–W12 (G)` (nếu `T-3 = W10` thì G rơi vào `W13`). | Sửa diễn đạt `L171` và làm sạch nhãn tuần `W10–W13` hết chồng lấn. |
| **`QC-PMO-07`** | `master-plan:L30, L69, L104, L140, L188` | **Nên sửa** | Ngày hiện tại là **29/11/2026** (chỉ còn 32 ngày trước hạn `31/12/2026` của `TT 29/2026/TT-BTC`) → nên khóa mốc lịch dương cụ thể (VD chậm nhất `20/12/2026` nộp 3 NH VNeID) và đồng bộ mức phí phát sinh nếu trễ hạn giữa `L30/L104` vs `L188`. | Ghi rõ hạn chót lịch dương và đồng bộ con số chênh lệch sau `31/12/2026`. |
| **`QC-PMO-C05`** | `master-plan:L110, L146, L207` | **Gợi ý** | Gắn diễn tập cảnh báo sự cố vị trí **72 giờ kép (Mẫu 08 `NĐ 356/2025`)** vào dòng cập nhật `docs/16` (`L207`) và ghi chú nhãn *"Được tài trợ"* (`Luật 75/2025/QH15`) cho B2B2C (`L146`). | Bổ sung 1 dòng ngắn gọn. |
| **`QC-PMO-08`** | `master-plan:L19-L24, L79-L81, L86, L95-L102` | **Gợi ý** | (1) Thêm chú thích công thức lưu lượng (PMTiles `16M` reads, `41/124/730` OTP) dưới Bảng 3.2; (2) Lưu ý theo dõi số chốt ngân sách MKT 6T cuối cùng của `05-marketing-release` (Vòng 2 `#82` vừa tối ưu từ `4,58tr` xuống `3,75tr` — đồng bộ nếu `mkt-lead` chốt mức mới). | Bổ sung chú thích & kiểm đồng bộ MKT ở Vòng 2. |

---

## 4. Hướng Dẫn Nộp Vòng 2
`@pmo-lead` sửa trực tiếp các tệp trong `docs/chien-luoc-24h/01-pmo/`, phản hồi từng mã (`QC-PMO-01..04`, `QC-PMO-C01`, và trạng thái các mục `Nên sửa`) rồi gắn thẻ `@qc-lead` để tiến hành **Thẩm định Vòng 2** (dự kiến đạt **94–97/100, 0 VETO**).
