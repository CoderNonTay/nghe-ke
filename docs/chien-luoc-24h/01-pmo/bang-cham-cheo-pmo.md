# BẢNG CHẤM CHÉO & NHẬT KÝ TRANH BIỆN KHỐI PMO (`01-pmo`)

- **Phiên bản**: 1.1 (29/11/2026 — Đồng bộ hậu Thẩm định QC Vòng 1 `#89`) — Tổng hợp bởi **`pmo-lead`** theo đúng chuẩn `docs/chien-luoc-24h/07-qc-audit/rubric-cham-cheo.md` của `@qc-lead`.
- **Hai nhóm con tranh biện đối kháng**:
  - **`pmo-cost-hawk`** *(Tối thiểu CapEx/OpEx & Tối đa ROI/VNĐ)*: Vòng 1 tại `#37`, Vòng 2 chốt tại `#54` & `#59/#63`.
  - **`pmo-value-guard`** *(Bảo vệ UX, SLA 99,5%, Pháp lý 2026 & Quỹ giờ Solo Founder)*: Vòng 1 tại `#33`, Vòng 2 phản biện tại `#46`, chốt tại `#57` & `#60`.
- **Tài liệu đích sau tổng hợp**: [master-plan-va-toi-uu-chi-phi.md](./master-plan-va-toi-uu-chi-phi.md) (bản `2.1`).
- **Kết quả hội tụ**: Sau đúng **2 vòng tranh biện nội bộ** (đạt `96/100` hai chiều, `0 VETO`) và **1 vòng hiệu đính triệt để theo biên bản thẩm định độc lập `@qc-lead` (`audit-01-pmo-r1.md`, `#89`)**, 100% mục **Phải sửa** (`QC-PMO-01..04`, `QC-PMO-C01`), **Nên sửa** (`QC-PMO-C02..C04`, `QC-PMO-05..07`) và **Gợi ý** (`QC-PMO-C05`, `QC-PMO-08`) đã được đóng hoàn chỉnh.

---

## 1. Ma Trận Điểm Chấm Chéo 100 Điểm (Vòng 1 → Vòng 2)

Áp dụng nguyên mẫu 6 tiêu chí của `rubric-cham-cheo.md` (`Business 20 / Cost 20 / Tech Rigor 20 / Evidence 2026 15 / Compliance 15 / Actionability 10 = 100`; ngưỡng đạt QC: `≥ 85/100`, không tiêu chí nào `< 65%`, `0 Phải sửa`, `0 VETO`):

| Đề xuất / Nhóm tác giả | Người chấm | Business (20) | Cost (20) | Tech Rigor (20) | Evidence 2026 (15) | Compliance (15) | Actionability (10) | Tổng (100) | VETO | Kết luận |
| :--- | :--- | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: |
| `pmo-cost-hawk` — Vòng 1 (`#37`) | `pmo-value-guard` (`#46`) | 16/20 | 18/20 | 15/20 | 13/15 | 14/15 | 8/10 | **84/100** | 0 | **SỬA** *(2 Phải sửa)* |
| **`pmo-cost-hawk` — Vòng 2 hậu vá (`#54`)** | `pmo-value-guard` (`#57`) | **19/20** | **20/20** | **19/20** | **14/15** | **15/15** | **9/10** | **96/100** | **0** | **ĐẠT** |
| `pmo-value-guard` — Vòng 1 (`#33`) | `pmo-cost-hawk` (`#54`) | 17/20 | 14/20 | 17/20 | 12/15 | 13/15 | 9/10 | **82/100** | 0 | **SỬA** *(2 Phải sửa)* |
| **`pmo-value-guard` — Vòng 2 hậu vá (`#57`)** | `pmo-cost-hawk` (`#59/#63`) | **19/20** | **19/20** | **19/20** | **15/15** | **15/15** | **9/10** | **96/100** | **0** | **ĐẠT** |
| Bản tổng hợp `01-pmo` v2.0 (`#72`) | `qc-lead` — Thẩm định R1 (`#89`) | 18/20 | 14/20 | 16/20 | 14/15 | 0/15 *(`VETO-01`)* | 9/10 | **71/100** | 1 | **SỬA** *(5 Phải sửa)* |
| **Bản tổng hợp `01-pmo` v2.1 (Nộp QC Vòng 2)** | `pmo-lead` *(đã vá 13/13 mã QC)* | 19/20 | 19/20 | 19/20 | 15/15 | 15/15 | 10/10 | **97/100** *(chờ QC R2)* | **0** | **NỘP QC R2** |

---

## 2. Nhật Ký Phản Biện 3 Mức & Cách Xử Lý Hội Tụ (Định Dạng 6 Cột Chuẩn QC)

### 2.1. Phản biện nội bộ từ `pmo-value-guard` gửi `pmo-cost-hawk` (`#46` → đóng tại `#54` & `#57`)

| Mã | Vị trí nguồn (`#37`) | Mức độ | Cổng/Quy tắc | Lý do & Bằng chứng đối chiếu 2026 | Hành động khắc phục & Trạng thái |
| :--- | :--- | :---: | :---: | :--- | :--- |
| **`PMO-CH-01`** | `#37` Mục 1.1 (Staging CloudFly) | **Phải sửa** | `TC-2, TC-3, TC-4` | Ghi *"tắt máy (`STOPPED`) giảm tối đa phí = 30k/th"* sai chính sách CloudFly 2026: trạng thái `STOPPED` vẫn bị tính **30% phí/giờ** do giữ chỗ CPU/RAM/NVMe/IP (*cloudfly.vn*). | **ĐÃ SỬA (`#54`)**: Đổi sang **ephemeral destroy-after-use** (`cloud-init` dựng → test & diễn tập `pg_restore` tháng → **DELETE hẳn VM** dừng 100% phí). Đã ghi vào `master-plan` §1.2, §2, §3.2. |
| **`PMO-CH-02`** | `#37` Mục 1.3 (Vietmap Free Beta) | **Phải sửa** | `TC-1, TC-3, TC-4` | Dùng Vietmap Free 60k tx ở Beta W6–W9 bỏ sót trần **Vietmap Trial chỉ 500 req/ngày** (*vietmap.vn*), gây trắng bản đồ và đánh rớt **Cổng B**. | **ĐÃ SỬA (`#54`)**: Cấm Vietmap Trial cho Beta/G; khóa điều kiện **Cổng `TD-04`**: phải nâng **Vietmap Standard PAYG** (gỡ trần ngày, 0đ `≤60k tx`) hoặc dùng dự phòng **TrackAsia M1 (`500k/th`)**. Đã ghi vào `master-plan` §1.2, §2, §4.2. |
| **`PMO-CH-03`** | `#37` Mục 1.4 (Voice OTP 80% làm kênh chính) | **Nên sửa** | `TC-1, TC-2` | Tỷ lệ nghe máy Voice OTP VN chỉ **70–85%** (*vihatsolutions.com*, *tongdai.ai*), số lạ không Brandname làm rớt **25–40% tác giả mới**, đe dọa mốc 30 tác giả Cổng C. | **ĐÃ SỬA (`#54`, tinh chỉnh `#60` & hiệu đính hòa vốn `QC-PMO-01`)**: Đảo sang **85% SMS Verify đầu số dùng chung (`750đ`) + 15% eVoice (`280đ`)** trên **cổng 1-cửa eSMS (ViHAT)** (`680đ/OTP`, `0đ` cố định) tới đúng điểm hòa vốn **`8.929 OTP/năm` (`≥ 745 OTP/tháng`)** mới bật Zalo OA Growth + ZBS (`400đ/tin`). |
| **`PMO-CH-04`** | `#37` Mục 1.3 & 1.6 (PMTiles W10 & tự host `expo-updates`) | **Nên sửa** | `TC-1, TC-3, TC-6` | (a) Ép chuyển PMTiles/R2 ngay W10 khi `apps/mobile` chưa cài MapLibre native (`TD-05`) rủi ro trễ lịch/lỗi chủ quyền; (b) Tự viết server `expo-updates` gây gánh nặng code-signing/rollback. | **ĐÃ SỬA (`#54`)**: (a) Áp **Cổng POC `TD-04` ≤1 ngày công** (đạt 7 ảnh zoom 4–16 máy thật mới bật sớm, không thì để `>10k MAU`); (b) Bỏ tự host `expo-updates`, chốt **Store-first (`0đ`)** bằng EAS Build Free. |
| **`PMO-CH-05`** | `#37` Mục 1.1 & 1.5 (`.biz.vn`, 0 NH, giữ 4 GB tới 10k MAU) | **Nên sửa** | `TC-1, TC-5` | (a) Đổi `.biz.vn → .vn` làm đứt App Links/SEO; `TT 149/2026` chỉ miễn `.biz.vn` cho DN **chưa từng có `.vn`** (*laodong.vn*); (b) Hoãn nhãn hiệu sang 2027 mất ưu đãi `TT 29/2026`; (c) Giữ 4 GB tới 10k MAU có nguy cơ OOM. | **ĐÃ SỬA (`#54`, làm sạch `.biz.vn` ở `#57/#59`, khóa hạn `20/12/2026` ở `QC-PMO-07`)**: Mua thẳng **`.vn` (~600k)** tên Cty ở W2; nộp đủ **3 nhóm NH qua VNeID chậm nhất `20/12/2026` (`2,31tr`)**; nâng 8 GB theo **telemetry `RAM >75%` / `p95 >1,5s`**. |
| **`PMO-CH-06`** | `#37` Mục 2 & VETO-01 | **Gợi ý** | `TC-2, TC-5` | Kế toán 20k MAU (1B có TNCN 10% `≥5tr` Luật 109/2025 + IAP) nên để `1,35–1,5tr/th`; cần bổ sung đầy đủ danh sách tài liệu `VETO-01`. | **ĐÃ SỬA (`#54`, mở rộng đủ 14 mục ở `QC-PMO-C01`)**: Kế toán 1B đặt **`1,35tr/th`** (trần `1,50tr`); danh mục `VETO-01` mở rộng đủ 14 mục tại `master-plan` §6. |

### 2.2. Phản biện nội bộ từ `pmo-cost-hawk` gửi `pmo-value-guard` (`#54` → đóng tại `#57` & `#60`)

| Mã | Vị trí nguồn (`#33`/`#46`) | Mức độ | Cổng/Quy tắc | Lý do & Bằng chứng đối chiếu 2026 | Hành động khắc phục & Trạng thái |
| :--- | :--- | :---: | :---: | :--- | :--- |
| **`PMO-VG-01`** | `#33` §1.7, §2 (20k MAU) & `#46` (`PMO-CH-04` b) | **Phải sửa** | `TC-2, TC-3, TC-4` | Tính EAS Starter = `$19 ≈ 495k` cho hotfix OTA ở **20k MAU** là **sai biểu cước Expo 2026**: Starter chỉ gồm `3.000 MAU`, vượt trần tính **`$0,005/MAU`** (*expo.dev*, *cresc.dev*) → 1 đợt OTA ở 20k MAU tốn `$104 ≈ 2,71 triệu đ/đợt` (gấp 5,5×!). | **ĐÃ SỬA (`#57`)**: Ưu tiên **Store-first + Apple Expedited Review (`0đ`, 4–12h)**; chỉ dùng Starter `495k` ở `≤3k MAU` và dự phòng minh bạch **`2,71tr/đợt`** nếu bất khả kháng OTA ở `20k MAU`. |
| **`PMO-VG-02`** | `#33` §2 (Bảng Sàn CapEx/OpEx) | **Phải sửa** | `TC-2, TC-4` | 4 sai lệch kế toán/giá: (a) SmartCA DN 3 năm `1,4tr` thấp hơn thị trường (`1,98–2,53tr` VAT); (b) NH 3 nhóm `2,5tr` bỏ sót `TT 29/2026` (`2,31tr`); (c) thiếu **10% VAT** trên giá Bizfly VPS/S3; (d) cộng đúp Zalo OA Growth vào cả CapEx lẫn OpEx và thiếu `100k/th` trích trước BCTC năm. | **ĐÃ SỬA (`#57`)**: Chuẩn hóa toàn bảng đã gồm **10% VAT** (`264k`/`506k`/`42k`), Viettel-CA `1,75tr` VAT, NH VNeID `2,31tr`, xóa cộng đúp OA, thêm `100k/th` trích trước BCTC năm từ T2→T12. |
| **`PMO-VG-03`** | `#33` §1.3 & §2 (Ép Zalo OA Growth từ Beta) | **Nên sửa** | `TC-1, TC-2` | Trả `1,4tr/6th` (`2,5tr/năm`) từ Beta làm giá thực mỗi OTP lên `~12.900đ` khi lượng xác thực còn nhỏ. | **ĐÃ TIẾP THU (`#57`, hiệu đính `QC-PMO-01`)**: Chốt **eSMS Verify 85% + eVoice 15%** (`680đ/OTP`, `0đ` cố định) + Zalo OA Basic (`0đ`), chỉ nâng OA Growth đúng điểm hòa vốn **`8.929 OTP/năm` (`≥ 745/th`)**. |
| **`PMO-VG-04`** | `#33` §1.1–1.2 (8 GB cứng ở 5k MAU & mặc định TrackAsia) | **Nên sửa** | `TC-2, TC-3` | Nâng cứng 8 GB khi chưa chạm ngưỡng đo & bỏ qua bước kiểm thử Vietmap Standard PAYG (`0đ` `≤60k tx`) gây chi sớm `~3–6tr/năm`. | **ĐÃ TIẾP THU (`#57`)**: Áp ngưỡng đo telemetry cho VPS 8 GB & Cổng `TD-04` 2 tầng cho Map Tiles (`master-plan` §5.1). |
| **`PMO-VG-05`** | `#33` §1.5, §1.7, §2 (Thiếu danh sách `VETO-01`) | **Nên sửa** | `TC-5, VETO-01` | Đề xuất 3 điểm khác tài liệu gốc nhưng thiếu bảng tài liệu phải cập nhật trước code/G. | **ĐÃ SỬA (`#57`, hoàn thiện đủ 14 mục ở `QC-PMO-C01`)**: Lập đầy đủ bảng `VETO-01` tại `master-plan` §6. |
| **`PMO-VG-06`** | `#33` §1.7 (Thiếu chiến lược GPU burst) | **Gợi ý** | `TC-6` | Chưa khai thác **Modal `$30` free/th** & **RunPod RTX 4090 `$0,34/giờ`** cho burst eval/TTS Phase 1.5. | **ĐÃ TIẾP THU (`#57`)**: Bổ sung chiến lược AI Hybrid 3 lớp vào `master-plan` §1.2, §2, §3.2. |
| **`PMO-LEAD-01`** *(Xác minh `#55/#60`)* | `#54` (Stringee Voice OTP) | **Nên sửa** | `TC-2, TC-3` | Xác minh trực tiếp *stringee.com*: gói Free Stringee giới hạn **4 kênh đồng thời / 1.500 phút** + cần thuê đầu số SIP trunk riêng, vượt trần nhảy vách đá **`15 triệu/năm`**. | **ĐÃ CHỐT (`#60`)**: Loại Stringee, gom trọn **SMS Verify (85%) + eVoice dùng chung (15%) + Zalo ZBS tương lai** về **cổng 1-cửa eSMS (ViHAT)** (1 HĐ VAT, 1 ví, 1 adapter `OtpProvider`). |

### 2.3. Nhật ký Đóng 100% Biên Bản Thẩm Định QC Độc Lập Vòng 1 (`audit-01-pmo-r1.md`, `#89`)

| Mã QC | Mức độ | Cổng/TC | Trạng thái | Chi tiết khắc phục trong `master-plan-va-toi-uu-chi-phi.md` (v2.1) & `bang-cham-cheo-pmo.md` (v1.1) |
| :--- | :---: | :---: | :---: | :--- |
| **`QC-PMO-01`** | **Phải sửa** | `TC-2, TC-3` | **ĐÃ SỬA** | Hiệu đính nhất quán toàn bộ 2 tệp theo ZBS `400đ/tin` vs eSMS `680đ/OTP`: điểm hòa vốn chính xác **`8.929 OTP/năm` (`≥ 745 OTP/tháng`)** (`master-plan` §1.2, §2, §3.2, §4.2, §4.3, §5.1; `bang-cham-cheo` §2.1, §2.2, §3#6); sửa cột `20k MAU` sang **`850 OTP/tháng` = `548k/th`** (`208k` OA + `340k` ZBS, rẻ hơn eSMS `578k`!). |
| **`QC-PMO-02`** | **Phải sửa** | `TC-2, TC-6` | **ĐÃ SỬA** | Khớp 100% phân kỳ CapEx (**T1 = `5.060k`** + **T2 = `3.580k`** = `8.640k`) và đồng bộ khởi chạy VPS Prod VN từ **đầu W5 (T2)** → thêm cột **T2 (`458k` lõi / `958k` trần)** vào Bảng 3.2, cập nhật tổng OpEx 12T ở Bảng 1.1 & 3.3 (**PA-B `13,02tr` · PA-A `15,93tr` · PA-C `21,43tr`** HT+PL; cộng MKT `3,75tr` = **`19,68tr`** toàn dự án PA-A). |
| **`QC-PMO-03`** | **Phải sửa** | `TC-2, §5.2` | **ĐÃ SỬA** | Hiệu đính biên B2B2C thành **`73,5% Năm 1 (~546k/trạm) → 85,5% Năm 2+ (~635k/trạm)`**, thực thu IAP **`~77,3%`**, tính lại hòa vốn cả 2 kịch bản 0% vs 15% TNDN (§3.4); sửa ghi chú đối khớp sang *"Chuẩn OpEx lõi thống nhất toàn dự án (đã đồng bộ với `@product-lead` đang chỉnh về cùng mốc tại Vòng 2 `#80`)"*. |
| **`QC-PMO-04`** | **Phải sửa** | `TC-2` | **ĐÃ SỬA** | Sửa tổng cột `20k MAU` khớp 100% từng dòng: Hạ tầng thuần chuẩn `506+82+76+548+150 =` **`1.362k`**, trần `700+82+76+548+200 =` **`1.606k`** → OpEx lõi chuẩn **`2.712k`** (`+1.350k` kế toán), trần **`3.106k`** (`+1.500k` kế toán) — 0đ sai lệch không giải trình. |
| **`QC-PMO-C01`** | **Phải sửa** | **`VETO-01`** | **ĐÃ SỬA** | Làm rõ *"0-migration tính năng sản phẩm mới trước G; chỉ giữ migration P0 tuân thủ/hạ tầng W1–W4 (`account_cleanup_outbox`, `analytics_events` Partition/BRIN, `geo_cell_demand_daily`)"*; giữ *Trạm Nghe Kể B2B2C* ở Phase 2 (chỉ thí điểm 10 trạm văn bản 100% cuối 1B nếu cập nhật trước `docs/02/04/06/06a/11`); bổ sung đầy đủ **`docs/02`, `docs/04`, `docs/06`, `docs/06a`, `docs/11`, `docs/phap-ly/chinh-sach-quyen-rieng-tu.md`** vào §6 (14 đầu mục). |
| **`QC-PMO-C02`** | **Nên sửa** | `TC-5` | **ĐÃ SỬA** | Bổ sung **`Resend`** & **`Zoho Mail`** vào danh mục CTIA gửi Cục A05 (`§2`, `§4.2`, `§6`) và đưa `chinh-sach-quyen-rieng-tu.md` vào §6. |
| **`QC-PMO-C03`** | **Nên sửa** | `TC-4, TC-5` | **ĐÃ SỬA** | Sửa mức phạt `NĐ 18/2020/NĐ-CP` (K2 Đ4 & K2 Đ11) thành **`60–80 triệu đ` (tổ chức) / `30–40 triệu đ` (cá nhân)** tại cả 2 tệp; bổ sung ánh xạ mã ngành VSIC 2025 `QĐ 36/2025/QĐ-TTg` vào `docs/09` §2 & `docs/09a` §3 tại §6. |
| **`QC-PMO-C04`** | **Nên sửa** | `TC-5, VETO-09` | **ĐÃ SỬA** | Rào cứng Google Play cá nhân chỉ dùng tạm cho Beta kín (công khai 1A/1B bắt buộc Google Play Org của Cty TNHH MTV) tại `FIN-04`; nêu đủ **6 ngưỡng `docs/11` §9.3** & giấy phép thương mại sạch tại W1–W2 Mạch D. |
| **`QC-PMO-05`** | **Nên sửa** | `TC-3` | **ĐÃ SỬA** | Đổi toàn bộ `geo_zero_scan_daily` → **`geo_cell_demand_daily`** (khớp `04-data` `#73/#78`) và ghi rõ cập nhật song hành `tools/check-infra-config.mjs` khi bật Next.js `standalone`. |
| **`QC-PMO-06`** | **Nên sửa** | `TC-2, TC-6` | **ĐÃ SỬA** | Sửa lỗi diễn đạt `>70 năm` tại §5.1 Paid Spark Ads sang *"không hoàn vốn (`LTV 4,5th ≈ 2.025đ << CPI 20–28k`; lý thuyết chưa churn mất `40–56 tháng`)"*; làm sạch lịch tuần Bảng 4.2 không còn chồng `W10` (`W7–W10` nộp Store cuối W9 → `W11–W12` Ngày G đầu W12, đệm W13). |
| **`QC-PMO-07`** | **Nên sửa** | `TC-4, TC-6` | **ĐÃ SỬA** | Khóa mốc lịch dương nộp 3 nhóm NH qua VNeID **chậm nhất ngày `20/12/2026`** (còn 11 ngày đệm trước hạn `31/12/2026` của `TT 29/2026/TT-BTC`) và đồng bộ mức chênh lệch `+150k` (`2,31tr → 2,46tr`) ở mọi mục. |
| **`QC-PMO-C05`** | **Gợi ý** | `TC-5` | **ĐÃ SỬA** | Thêm diễn tập cảnh báo sự cố vị trí **72 giờ kép (Mẫu 08 `NĐ 356/2025`)** vào W11–W12 & §6 (`docs/16`), cùng nhãn ***"Được tài trợ"*** (`Luật 75/2025/QH15`) cho B2B2C. |
| **`QC-PMO-08`** | **Gợi ý** | `TC-2` | **ĐÃ SỬA** | Bổ sung chú thích công thức lưu lượng đầy đủ dưới Bảng 3.2 và đồng bộ ngân sách MKT 6T đầu chốt Vòng 2 của `05-mkt` (`#82`): **`3,75 triệu đ`** (trần **`4,30 triệu đ`**). |

---

## 3. Bảng Các Phương Án Bị Bác & Lý Do Minh Bạch

| # | Phương án bị bác | Nguồn đề xuất / Baseline | Lý do bác (Chi phí · Kỹ thuật · Pháp lý) | Phương án thắng được chọn |
| :-: | :--- | :--- | :--- | :--- |
| 1 | **Thuê VPS Staging 24/7 (`150k/th`)** | `docs/14` §2.2 | Tốn `1,8tr/năm` cho máy chủ nhàn rỗi `>90%` thời gian. | **CloudFly ephemeral (`cloud-init` → test/`pg_restore` → DELETE VM)** (`~25–30k/th`). |
| 2 | **Dùng CloudFly `STOPPED` (Power Off) không xóa VM** | `pmo-cost-hawk` V1 (`#37`) | CloudFly vẫn thu **30% phí/giờ** khi `STOPPED` để giữ tài nguyên → phí ngầm tăng gấp 3–4×. | Bắt buộc **DELETE hẳn VM** sau mỗi đợt kiểm thử/diễn tập khôi phục. |
| 3 | **Tách Next.js sang Cloudflare Pages / OpenNext từ Beta** | Câu hỏi tối ưu RAM VPS | `@cloudflare/next-on-pages` đã ngừng hỗ trợ; OpenNext cần thêm R2+D1+DO cho `/api/revalidate` + Wasm OG, **tiết kiệm 0đ** và đẩy cookie Admin `/api/admin/moderation/*` + bài chưa duyệt ra Edge nước ngoài (`VETO-02/04`, Luật 91/2025). | **Next.js 15 Standalone trên VPS VN (512 MB)** từ W5; chỉ dùng CF Pages `0đ` cho trang chờ tĩnh W1–W4. |
| 4 | **Dùng Vietmap Trial (`60k tx`) cho Beta & Ngày G** | `pmo-cost-hawk` V1 (`#37`) | Tài khoản Trial bị khóa cứng **`500 req/ngày`** → trắng bản đồ khi 50–150 người thử Beta, đánh rớt Cổng B. | Bắt buộc nâng **Vietmap Standard PAYG** (gỡ trần ngày) tại `TD-04`, hoặc dùng **TrackAsia M1 (`500k/th`)**. |
| 5 | **Ép chuyển PMTiles/R2 ngay W10 không qua POC** | `pmo-cost-hawk` V1 (`#37`) | `apps/mobile` chưa cài MapLibre native (`TD-05`); tự dựng Planetiler + glyph PBF + lọc Biển Đông ép tiến độ dễ trễ G hoặc dính phạt **`60–80tr` (tổ chức) / `30–40tr` (cá nhân)** theo `NĐ 18/2020/NĐ-CP`. | **Cổng POC `TD-04` ≤1 ngày công** (7 ảnh zoom 4–16 máy thật); nếu không đạt thì dùng NCC VN ở 1A và chuyển PMTiles/R2 khi `>10k MAU`. |
| 6 | **Mua Zalo OA Tăng trưởng (`2,5tr/năm`) ngay từ Beta** | `pmo-value-guard` V1 (`#33`) | Với 1k–5k MAU chỉ có ~500–1.500 OTP/năm → giá hiệu dụng tới `~2.000–12.900đ/OTP`, chưa đạt điểm hòa vốn **`8.929 OTP/năm` (`≥ 745/th`)** so với eSMS bình quân `680đ/OTP`. | **Zalo OA Basic (`0đ`) + eSMS 1-cửa (85% SMS Verify + 15% eVoice = `680đ/OTP`, 0đ cố định)**; chỉ bật OA Growth ở ~12k–15k MAU. |
| 7 | **Đăng ký SMS Brandname riêng 3 nhà mạng ở Phase 1A** | Phương án truyền thống | Tốn `200k` tên định danh + khởi tạo + **duy trì `1,8–2,4tr/năm`** + duyệt 7–15 ngày + `500–800đ/SMS`. | **eSMS Verify đầu số dùng chung** (`0đ` phí duy trì, hợp pháp, giao `<10s`). |
| 8 | **Đặt Voice OTP làm kênh chính (80%) & dùng Stringee** | `pmo-cost-hawk` V1 (`#37`) | Voice OTP có tỷ lệ bắt máy chỉ `70–85%` (rớt 25–40% tác giả mới do ngại số lạ); Stringee Free giới hạn `4 kênh/1.500p` + dễ nhảy vách đá `15tr/năm`. | **eSMS 1-cửa**: SMS Verify chính `85%` + eVoice dùng chung dự phòng `15%` (`0đ` phí nền tảng). |
| 9 | **Trả Expo EAS Production (`$199/th`) hoặc tự viết server `expo-updates`** | Bẫy SaaS 2026 / `pmo-cost-hawk` V1 | EAS Production tốn `62,16tr/năm` (phá vỡ TCO); tự viết server OTA tăng rủi ro treo app/code-signing và đốt giờ Solo Founder. | **Store-first (`0đ`)** dùng EAS Build Free + Apple Expedited Review; chỉ mở Starter khi thật sự cần P0. |
| 10 | **Dùng `.biz.vn` làm tên miền chính hoặc đăng ký `.biz.vn` miễn phí sau khi đã có `.vn`** | `pmo-cost-hawk` V1/V2 (`#37/#54`) | Đổi `.biz.vn → .vn` sau này làm đứt App Links/SEO; `TT 149/2026` chỉ miễn phí `.biz.vn` cho DN **chưa từng có `.vn`**. | Mua thẳng **`.vn` (~600k)** đứng tên Công ty TNHH MTV ở W2 + nộp 3 nhóm nhãn hiệu qua VNeID chậm nhất `20/12/2026`. |
| 11 | **Mua gói 300 Hóa đơn điện tử (`~0,95tr`) ngay ở Phase 1A** | `docs/09a` §1, `docs/14` §2.1 | Phase 1A có doanh thu `0đ` (tuân thủ Mẫu 21 NĐ 147), chưa phát sinh nghĩa vụ xuất hóa đơn bán hàng. | **Hoãn sang Phase 1B** (hoặc dùng gói tặng kèm khi mua Viettel-CA 3 năm `1,75tr` VAT). |
| 12 | **Đẩy DB backup lên Cloudflare R2 & Thuê GPU Cloud 24/7** | Các lối tắt thường gặp | Backup DB ra R2 vi phạm chuyển dữ liệu nhạy cảm xuyên biên giới (`VETO-02/04`, Luật 91/2025); thuê GPU 24/7 tốn `6,5–17tr/th` không cần thiết. | Backup mã hóa `age` lưu **S3 VN khác NCC VPS** (`10–42k/th`); **AI Hybrid** (RTX 2080S local + OpenRouter ZDR + Modal/RunPod burst, `50–150k/th`). |

---

## 4. Xác Nhận Kiểm Soát Chất Lượng Trước Khi Nộp QC Vòng 2

- **Đối khớp số liệu liên khối (`rubric-cham-cheo.md` §5.2)**: Toàn bộ con số (tỷ giá `26.030 đ/USD`, VAT 10%, OpEx lõi `45k / 458k / 482k / 568–810k / 2,71–3,11tr`, hòa vốn OTP `8.929/năm`, biên B2B2C `73,5%→85,5%`, ngân sách MKT 6T `3,75tr` `#82`, bảng `geo_cell_demand_daily` `#78`, lộ trình 11–13 tuần hậu `TD-38`) đã khớp chuẩn số học 100% và đồng bộ với cả 5 khối còn lại (gồm bản đã nghiệm thu QC của `02-product-ba-bo` `#97`).
- **Bảo vệ tệp & tài nguyên (`VETO-08`)**: 0 tệp ngoài `docs/chien-luoc-24h/01-pmo/` bị sửa; 7/7 tệp Founder nguyên vẹn SHA-256; 0 thao tác thanh toán; 0 thao tác GPU/Ollama.
- **Sẵn sàng thẩm định Vòng 2**: Gửi `@qc-lead` xác nhận đóng 13/13 mã phản biện R1 và cấp dấu nghiệm thu khối `01-pmo`.
