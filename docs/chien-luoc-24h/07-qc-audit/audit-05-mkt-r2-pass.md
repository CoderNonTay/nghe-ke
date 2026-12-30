# BIÊN BẢN NGHIỆM THU QC ĐỘC LẬP VÒNG 2 (CHÍNH THỨC ĐẠT) — KHỐI `05-marketing-release`

- **Đơn vị thẩm định**: `qc-lead` (thẩm định trực tiếp từng dòng sửa trên 3 tệp v2.1, kiểm toán đối khớp trần ngân sách PA-C `4,30tr` và xác minh 7/7 SHA-256 tệp Founder)
- **Đối tượng nghiệm thu** (nộp tại `#124`, thư mục `docs/chien-luoc-24h/05-marketing-release/`):
  1. `ke-hoach-marketing-va-release.md` (v2.1, 317 dòng)
  2. `lich-trinh-va-kich-ban-viral.md` (v2.1, 399 dòng)
  3. `bang-cham-cheo-mkt.md` (v2.1, 108 dòng)
- **Thời điểm cấp dấu ĐẠT**: 2026-11-29 23:41 (+07:00)
- **KẾT LUẬN CUỐI CÙNG**: **`98 / 100` — CHÍNH THỨC ĐẠT NGHIỆM THU (QC PASS VÒNG 2)**
  - **Cổng Loại Trực Tiếp (`VETO-01..VETO-10`)**: **10 / 10 PASS (`0 VETO` — Đạt sạch ngay từ Vòng 1 & giữ vững ở Vòng 2)**
  - **Tiến độ đóng lỗi Vòng 1 (`audit-05-mkt-r1.md`, `#119`)**: **10 / 10 ĐÃ ĐÓNG 100%** (`1/1 Phải sửa` + `6/6 Nên sửa` + `3/3 Gợi ý`)
  - **Toàn vẹn mã nguồn & tệp Founder (`VETO-08`)**: **7/7 SHA-256 khớp 100% baseline** · 0 sửa mã nguồn · 0 giao dịch tài chính/Paid Ads · 0 chạm GPU/Ollama.

---

## 1. Bảng Điểm Chính Thức Vòng 1 → Vòng 2 (Thang 100 — `rubric-cham-cheo.md`)

| Tiêu chí | Trọng số | Điểm R1 | Điểm R2 (Chính thức) | Tỷ lệ R2 | Ngưỡng ≥ 65% | Minh chứng thẩm định trực tiếp R2 |
| :--- | :---: | :-: | :-: | :-: | :-: | :--- |
| **1. Giá trị Kinh doanh** | 20 | 19 | **19** | 95,0% | Đạt | Phễu Đảo Ngược trung thực (`2.012 / 6.710`, tách New/Returning MAU), chứng minh toán khóa `0đ` Paid Reader UA (`42,4–84,9 năm`), van 3 sóng bảo vệ Chế độ Bóng & quỹ giờ Founder `13,25–14,25h/tuần ≤ 15h`. |
| **2. Hiệu quả Chi phí / Toán TCO** | 20 | 17 | **20** | 100,0% | Đạt | Đã đóng `QC-MKT-01`: khóa trần T4–6 = `1,80tr` → tổng trần MKT 6T = **`4,30tr` (`2,50 + 1,80tr`)**, cơ sở `3,75tr` (`CAC 559đ/cài`), khớp **100% từng nghìn đồng** với `01-pmo` v2.1 QC-PASS cả 3 kịch bản **PA-A (`19,68tr`), PA-B (`16,77tr`), PA-C (`25,73tr`)** & 20k MAU (`2.712k/3.106k`). |
| **3. Độ chặt chẽ Kỹ thuật** | 20 | 18 | **19** | 95,0% | Đạt | **8/8 kịch bản viral** (kể cả sau sửa `L312` vẫn giữ nguyên `148` từ/`63,4s`, `digits=[]`), **6/6 ASO**, **34/34 tỉnh**, **10/10 Web/Mobile `file:line`**, 0-migration endpoints đã kiểm chứng thực tế; đóng sạch `QC-MKT-02..05` (`common/db.tokens.ts:L125`, `revalidate=3600` + `POST /api/revalidate`, bỏ `force-dynamic`, đồng bộ `sitemap-index`/`sitemap-slugs`). |
| **4. Dẫn chứng Thực tế 2026** | 15 | 15 | **15** | 100,0% | Đạt | Danh mục `[M1]–[M17]` chuẩn đầy đủ, đã bổ sung đủ `NĐ 18/2020`, `QĐ 36/2025/QĐ-TTg`, `Điều 32 BLDS 2015`, `điểm đ K2 Điều 23 Luật 75/2025`, `K3 Điều 4 NĐ 174/2026`. |
| **5. Tuân thủ 12 Quy tắc & Pháp lý** | 15 | 13 | **15** | 100,0% | Đạt | **10/10 VETO PASS ngay từ R1** và đã đóng trọn `QC-MKT-C01..C05`: biểu mẫu `TD-26` + clip CTV (ô tích tay, `≥16`, Đ32 BLDS 2015), CTIA đủ `Resend`/`Zoho Mail`/CF Pages/`TD-26` nộp **`W6–W8`**, đo OTP từ server/eSMS log (0 đổi enum trước G), đủ `chinh-sach-quyen-rieng-tu.md`/`docs/07:L58`/`docs/09`/`09a`/`docs/15 (S6-02)`, chuẩn `CC-BY-4.0` §3(a)(1) URLs + `MIT` + Wikimedia `CC-BY`. |
| **6. Tính Khả thi & Triển khai** | 10 | 9 | **10** | 100,0% | Đạt | Lịch từng phút Ngày G khớp `docs/16` §8.3, lịch W1–W6 & Tháng 1–6 đủ 34 tỉnh, 8 kịch bản sẵn thu âm, `bang-cham-cheo-mkt.md` v2.1 đủ 3 bảng & cộng đúng 100%. |
| **TỔNG ĐIỂM** | **100** | **91** | **98** | **98,0%** | **ĐẠT** | **CHÍNH THỨC ĐẠT NGHIỆM THU VÒNG 2 (`+7 điểm`, 0 VETO, 0 lỗi tồn đọng).** |

---

## 2. Xác Minh Trực Tiếp Từng Mã Lỗi Vòng 1 (10 / 10 Đã Đóng)

| Mã | Mức độ R1 | Vị trí xác minh trên bản v2.1 | Trạng thái |
| :--- | :---: | :--- | :---: |
| **`QC-MKT-01`** | **Phải sửa** (`TC-2`) | `ke-hoach:L29, L256-257` — Khóa trần T4–6 = `1.800.000 đ` → **Tổng trần MKT 6T = `4.300.000 đ`** khớp 100% `01-pmo` v2.1 PA-C (`25,73tr`). | **ĐÃ ĐÓNG 100%** |
| **`QC-MKT-C01`** | **Nên sửa** (`TC-5`) | `ke-hoach:L181, L213-214, L279-280, L292`; `lich-trinh:L41, L46, L55, L324, L357, L394` — Quy chuẩn biểu mẫu `TD-26` & clip CTV (ô tích tay, `≥16`, Đ32 BLDS 2015, cấp phép ghi công), CTIA đủ `Resend`/`Zoho Mail`/CF Pages/`TD-26`, chốt nộp A05 **`W6–W8`** (`≤56 ngày` từ W1). | **ĐÃ ĐÓNG 100%** |
| **`QC-MKT-C02`** | **Nên sửa** (`TC-5`) | `ke-hoach:L72, L139, L214, L226, L289, L291-292, L294` — Đo OTP qua log server/eSMS → `phone_verified` (0 đổi enum trước G; tùy chọn `otp_requested` ở 1A.1 + `share_card_created`), bổ sung đủ `chinh-sach-quyen-rieng-tu.md`, `docs/07:L58`, `docs/15 (S6-02)`, `docs/09`/`09a`. | **ĐÃ ĐÓNG 100%** |
| **`QC-MKT-C03`** | **Nên sửa** (`TC-5`) | `ke-hoach:L46, L180, L213, L276, L278, L281, L292, L314`; `lich-trinh:L395, L397`; `bang-cham-cheo:L45, L90, L108` — Bổ sung `QĐ 36/2025/QĐ-TTg`, phân rõ phạt tổ chức vs 1/2 cá nhân Điều 95 `NĐ 174/2026`, thêm `NĐ 18/2020` (`60–80tr` tổ chức) & `điểm đ khoản 2 Điều 23` `Luật 75/2025/QH15`. | **ĐÃ ĐÓNG 100%** |
| **`QC-MKT-02`** | **Nên sửa** (`TC-3`) | `ke-hoach:L8, L135` — Sửa thành **`apps/api/src/common/db.tokens.ts:L125`**. | **ĐÃ ĐÓNG 100%** |
| **`QC-MKT-03`** | **Nên sửa** (`TC-3,6`) | `ke-hoach:L134, L293`; `bang-cham-cheo:L100, L105` — Ghi chú thống nhất tên `GET /api/v1/places/sitemap-index` (1A.1, bảo vệ 0-migration Ngày G) với `sitemap-slugs` của `03-tech-dev` trước khi ghi `docs/06` §5.3. | **ĐÃ ĐÓNG 100%** |
| **`QC-MKT-04`** | **Nên sửa** (`TC-3`) | `ke-hoach:L140, L291` — Đồng bộ `SEO-06` sang `export const revalidate = 3600` + `Cache-Control: public, max-age=3600, s-maxage=3600, stale-while-revalidate=3600` + `POST /api/revalidate`. | **ĐÃ ĐÓNG 100%** |
| **`QC-MKT-C04`** | **Gợi ý** | `lich-trinh:L26-28, L288, L323, L398`; `ke-hoach:L181` — Bổ sung URL nguồn + URL giấy phép chuẩn `CC-BY-4.0` §3(a)(1), kiểm tra ghi công `MIT` & `Wikimedia CC-BY`. | **ĐÃ ĐÓNG 100%** |
| **`QC-MKT-C05`** | **Gợi ý** | `lich-trinh:L312` (*"ra quần đảo Hoàng Sa cắm mốc chủ quyền"*, giữ nguyên 148 từ / 63,4s) & `L383` (*"Sóng 1–2 (30 suất giới hạn đầu tiên)"*). | **ĐÃ ĐÓNG 100%** |
| **`QC-MKT-05`** | **Gợi ý** | `ke-hoach:L7, L133`; `bang-cham-cheo:L33`; `lich-trinh:L223` — `"22 dòng / 23 mã"`, ghi rõ xóa `export const dynamic = "force-dynamic"` ở `sitemap.ts:L5`, ghi chú tiền kiểm phát âm `sea-g2p` cho `"Gustave Eiffel"`. | **ĐÃ ĐÓNG 100%** |

---

## 3. Xác Nhận Bàn Giao Chính Thức

- Khối **`05-marketing-release`** (`@mkt-lead`) **CHÍNH THỨC ĐẠT NGHIỆM THU QC VÒNG 2 (`98/100` · `0 VETO` · 7/7 SHA-256 tệp Founder nguyên vẹn)** và được phép báo cáo `@coordinator [done]` với 3 tệp chốt tại `docs/chien-luoc-24h/05-marketing-release/`.
