# NÂNG TẦM SẢN PHẨM & MÔ HÌNH KINH DOANH (PO + BO) — DỰ ÁN "NGHE KỂ"

- **Phiên bản**: 2.1 (Vòng 2 hậu kiểm toán QC `audit-02-product-r1.md` — đã đóng 100% 6/6 `Phải sửa`, 6/6 `Nên sửa` và 2/2 `Gợi ý`) — Tổng hợp từ tranh biện 2 vòng giữa 3 nhóm chuyên trách (`po-vision` ↔ `bo-monetize` ↔ `ba-flows`), điều phối bởi `product-lead` (Ngày 29/11/2026).
- **Phạm vi**: Làm giàu tầm nhìn sản phẩm, vòng lặp gameplay & giữ chân, trải nghiệm Audio/Podcast & Radio Đêm Khuya, mô hình kinh tế đơn vị (BO Unit Economics) và chiến lược đối tác B2B2C chi phí tối thiểu – biên lợi nhuận tối đa cho Solo Founder + AI Agents.
- **Nguyên tắc bất di bất dịch**: Tuân thủ tuyệt đối 12 quy tắc `AGENTS.md`, bảng ưu tiên tài liệu tại `docs/00-quy-trinh-phat-trien-app-chuyen-nghiep.md`, bảng hằng số `docs/04-prd-dac-ta-san-pham.md` (Mục 7) & `packages/shared/src/business-rules.ts`, địa giới **34 tỉnh/thành – 3.321 phường/xã/đặc khu (0 cấp huyện)**, chủ quyền **Hoàng Sa & Trường Sa**, và **Phase 1A hoàn toàn 0đ doanh thu / 0 SDK thanh toán & quảng cáo** (Quy tắc 6 & Nghị định 147/2024/NĐ-CP).
- **Minh bạch số liệu**: Mọi số liệu trong tài liệu được gắn nhãn rõ giữa **`[Kiểm chứng 2026]`** (tra cứu web sống ngày 29/11/2026 kèm nguồn hoặc đo thực tế trong repo) và **`[Ước tính mô hình]`** (giả định lập kế hoạch, hiệu chỉnh sau 30 ngày ra mắt).

---

## 1. Tóm Tắt Điều Hành & Bản Đồ Quyết Định Chiến Lược

Sau đợt hoàn thiện mã nguồn Phase 1A (`TD-38`: **492/492 test tự động xanh**, 0 lỗi `biome lint`, 7/7 workspace typecheck xanh — lưu ý đồng bộ `@tech-lead` vá 1 lỗi flaky timeout `beforeAll 30s → 60s` ở `apps/api/test/stories-moderation.test.ts:L125` theo `QC-BASE-01` trước M1), nút thắt sống còn của Nghe Kể **không còn là viết thêm thật nhiều tính năng trước Ngày G**, mà là 3 bài toán chiến lược:

1. **Giải bài toán giữ chân D7/D30 ("One-and-Done Churn") của app du lịch – bản đồ**: Các app audio-walk thuần túy (VoiceMap, izi.TRAVEL) bị rời bỏ ngay sau chuyến đi. Nghe Kể chuyển hóa từ *"app bản đồ du lịch"* thành **thói quen thưởng thức văn hóa – kể chuyện đêm khuya hằng ngày** (Đọc/Nghe tại nhà kết hợp Khám phá thực địa) thông qua 4 đòn bẩy: *Vòng lặp 20% đọc thử → Mở khóa GPS/Đốm Lửa → Hồ Sơ Nhiều Kỳ (Serialized Arcs) → Radio Đêm Khuya (Phase 1.5)* và cơ chế *Mồi Giữ Lửa* (Streak Freeze) chống gãy chuỗi.
2. **Giải bài toán kinh tế đơn vị Solo Founder đã chỉ ra ở `docs/14` mục 4**: Phân tích kiểm thử chịu tải (stress-test) theo dữ liệu thực 2026 cho thấy **Net ARPPU D2C nền tảng giữ lại chỉ đạt `~18.000 đ/người trả tiền/tháng`** (`17.944 đ`, thấp hơn 22% so với giả định `23.000 đ` thuần VIP tháng ở `docs/14`). Nếu chỉ sống bằng D2C (tỷ lệ trả tiền 2,5% MAU), dù đã áp dụng khung OpEx tinh gọn của `01-pmo`, dự án phải đạt **~5.000–6.000 MAU** mới hòa vốn OpEx cơ sở và **~75.000 MAU** (mất ~2 năm) mới nuôi được 1 Founder (`25 triệu đ/tháng`). Kết hợp mô hình **B2B2C Trạm Nghe Kể** (QR/NFC SaaS biên gộp chuẩn mix 75/25 đạt **`73,5%` Năm 1 [`546k/trạm`] → `85,5%` Năm 2+ [`635k/trạm`]**; thí điểm 10 Trạm Văn bản từ Phase 1B sau Giấy phép MXH, bổ sung Audio AI TTS & nhân rộng ở Phase 1.5/2) cùng **Audio Walking Tour Pass (IAP)** giúp **hòa vốn OpEx ngay tại 2.000 MAU + 10 Trạm Phố Cổ**, và **vượt 100% thu nhập nuôi trọn Founder ở cả 2 mức thuế TNDN (`0%` và `15%`) tại 10.000 MAU + 45 Trạm** — **nhanh hơn ~7,5 lần** so với thuần D2C (`~75.000 MAU`), đồng thời tạo nguồn thù lao đặt bài sớm cho nhóm *Người Giữ Lửa Sáng Lập*.
3. **Kỷ luật 0-Migration Tính Năng Sản Phẩm Mới Trước Ngày G (Cổng B) & 0đ Doanh Thu tuyệt đối ở Phase 1A**: Giữ nguyên đường găng **11–13 tuần** hậu `TD-38` (đồng bộ `01-pmo/master-plan-va-toi-uu-chi-phi.md` `#72`), **không** thêm migration tính năng sản phẩm mới trước Ngày G (chỉ duy nhất 1 migration tuân thủ P0 cho Apple Guideline 5.1.1(v): bảng `account_cleanup_outbox` + cột `auth_identities.apple_refresh_token_encrypted`, đồng bộ `@tech-lead #64`). Phân tách rành mạch: **Phase 1A Launch** → **Phase 1A.1 (tuần 3–6 hậu G)** → **Phase 1B (sau Giấy phép MXH & Cổng C, gồm thí điểm 10 Trạm Nghe Kể Văn bản)** → **Phase 1.5 (Audio/Podcast + Tour Pass sau Cổng D)** → **Phase 2 (Nhập vai thực địa & B2B quy mô)**.

---

## 2. Cơ Sở Dẫn Chứng Thị Trường & Pháp Lý Thực Tế 2025–2026 `[Kiểm chứng 2026]`

Toàn bộ thiết kế sản phẩm và bài toán tài chính dưới đây được neo vào dữ liệu kiểm chứng sống ngày **29/11/2026** (không dựa vào trí nhớ):

| Lĩnh vực | Dữ liệu kiểm chứng thực tế 2025–2026 | Nguồn kiểm chứng | Hàm ý trực tiếp cho Nghe Kể |
| :--- | :--- | :--- | :--- |
| **App kể chuyện địa điểm & Audio Walk** | **VoiceMap**, **izi.TRAVEL**, **Echoes**, **STQRY/Locatify** chống churn "đi 1 chuyến rồi xóa app" bằng 3 đòn bẩy: *Virtual Playback* (nghe tại nhà như podcast), *QR/NFC tại điểm* giảm ma sát tải app, và **B2B SaaS / white-label** cho bảo tàng, DMO, địa điểm du lịch. Chia sẻ D2C phổ biến ~50/50 sau phí Store 15–30%. | `voicemap.me`, `izi.travel`, `echoes.xyz`, `locatify.com`, `musa.guide` | Khẳng định hướng kết hợp **Mở khóa từ xa + Thực địa** và **B2B2C Trạm Nghe Kể** biên cao thay vì phụ thuộc 100% D2C. |
| **Truyện nhiều kỳ & Microtransaction Audio** | **Pocket FM** vượt **$500M ARR** nhờ cấu trúc nhiều kỳ có cliffhanger + chờ miễn phí ngày hoặc mở ngay bằng coin; mở rộng kho nội dung kết hợp AI (giảm ~80× chi phí sản xuất) đẩy **giữ chân doanh thu 12 tháng từ 44% lên 76%**; tỷ lệ chuyển đổi freemium ngành đọc/nghe phổ biến **2–5%** (SEA/India median Day-35 freemium **~1,4%** vs hybrid paywall **2,1–10,7%**). | `dealroom.co`, `techcrunch.com`, `asiatechreview.com`, `adapty.io`, *RevenueCat State of Subscription Apps 2025–2026* | Thêm cơ chế **Hồ Sơ Nhiều Kỳ** (2–5 kỳ/vùng đất ở Phase 1A.1) + **Gói Hồ Sơ Nhiều Kỳ** (Phase 1B) cho người không dùng VIP; lập kịch bản chịu tải chuyển đổi D2C ở mức bảo thủ **1,4%**. |
| **Thị trường Podcast / Truyện Ma Đêm Khuya VN** | **Fonos** (gói Lite `42k–69k đ/tháng`), **Voiz FM** (VIP `99k đ/tháng`, `699k đ/năm`), **YouTube Membership** (`20k/40k đ/tháng`, Premium Lite `49k đ/tháng`). Thể loại *truyện ma làng quê / giai thoại đêm khuya* (MC Tả Từ, MC Duy Thuận, Tú Quỳnh) dẫn đầu thói quen nghe tắt màn hình trước khi ngủ với nhịp đọc chậm + âm thanh nền (mưa, dế, chuông chùa). Tốc độ tiếng Việt chuẩn 150–180 âm tiết/phút → kể chuyện đêm khuya tối ưu **`145–165 wpm`**. | `fonos.vn`, `appstoreprice.org`, `vovworld.vn`, `chottop.com`, `vietnamnet.vn` | Mức giá VIP **`49.000 đ/tháng` (`399.000 đ/năm`)** và gói Xu khởi điểm **`19.000 đ`** chạm đúng ngưỡng tâm lý VN (`<100k/th`, ngang YouTube Member `20k`). Phase 1.5 phải ưu tiên UX *Radio Đêm Khuya* (tắt màn hình, Sleep Timer, soundscape, `145–165 wpm`). |
| **Micro-Gamification & Chuẩn Giữ Chân App** | Trung vị app phổ thông: **D1 22–25% · D7 4–8% · D30 0,7–4%**; nhóm top-quartile có gamification đạt **D1 35–45%+ · D7 15–25%+ · D30 8–15%+**. Nghiên cứu **Duolingo** cho thấy người đạt chuỗi 7 ngày có xác suất quay lại hôm sau cao gấp **2,4×**, và cơ chế *Streak Freeze / Recovery* chặn gãy chuỗi bỏ app đột ngột. | `appagent.com`, `uxcam.com`, `asohot.com`, `strivecloud.io`, `pulse2.com` | Giữ mục tiêu PRD D1/D7/D30 = `35%/20%/8%` ở Phase 1A Launch, nâng trần bằng **Mồi Giữ Lửa** (mua `15` Đốm Lửa làm sink thực, không phát miễn phí làm lạm phát) ở Phase 1A.1. |
| **Du lịch, Di sản & B2B2C Việt Nam 2025–2026** | Du lịch VN năm 2025 đón **21,2 triệu khách quốc tế + 135–137 triệu khách nội địa**; 10 tháng đầu 2026 đạt **19,5 triệu quốc tế + 133 triệu nội địa** (VNAT/MoCST). Bộ VHTTDL triển khai **Bản đồ số Văn hóa Việt Nam (`cmap.vn`)** và *Hà Nội Heritage Tourism Journey*. Giá audio guide tại Bảo tàng Chứng tích Chiến tranh `60k` (VN) / `120k` (quốc tế), Hỏa Lò `50k–100k`, VoiceMap VN `$4.99–$11.99` (`130k–300k đ`). Giá xưởng standee mica QR + chip NFC NTAG215: **`50k–110k đ/cái`**. | `vovworld.vn`, `vietnamnews.vn`, `vietnamnet.vn`, `laodong.vn`, `inan2h.vn`, `ezonetech.com.vn` | Cơ hội B2B2C cực rõ cho **Trạm Nghe Kể QR/NFC** (`490k–1.500k đ/tháng`), **Audio Tour Pass** (`39k đ` VN / `$4.99` EN) và **Gói DMO / 34 Sở VHTTDL / CMAP** (`25–50tr đ/tuyến`). |
| **Rewarded Ads, Phí Store & Thuế VN 2026** | AdMob Rewarded Ads VN: Android `$0.50–$0.90`, iOS `$0.80–$1.50`, bình quân **`~$0.80 eCPM`** (`20,82 đ/lượt`). **Apple Small Business Program & Google Play `15%`** dưới `$1M/năm` (bắt buộc chủ động opt-in). Tỷ giá bán ra VCB **`26.030 đ/USD`** (đồng bộ `01-pmo`). **NĐ 362/2025** xóa lệ phí môn bài (`0đ` từ 01/01/2026); **NQ 198/2025 + NĐ 20/2026** (hiệu lực 15/01/2026) miễn **0% thuế TNDN 3 năm đầu** cho DNNVV mới thành lập (có điều kiện loại trừ người đại diện pháp luật — dự phòng **15% TNDN** doanh thu ≤3 tỷ/năm theo Luật 67/2025/QH15); **Luật Thuế TNCN 109/2025 + NĐ 253/2026 (Khoản 2 Điều 50)** (hiệu lực 01/07/2026) nâng ngưỡng khấu trừ **10% TNCN vãng lai lên ≥5.000.000 đ/lần**. | `revenuebyadapp.com`, `apple.com`, `qonversion.io`, `chinhphu.vn`, `luatvietnam.vn`, `thuvienphapluat.vn`, `vcci.com.vn` | Rewarded Ads VN chỉ tạo **`~42 đ/MAU/tháng`** → chỉ là van giữ chân freemium, không xây mediation phức tạp. Miễn 0% TNDN 3 năm (dự phòng 15%) và ngưỡng TNCN 5 triệu tối ưu dòng tiền 1B/1.5/2. |
| **Địa giới 34 tỉnh/thành, Luật Quảng cáo & Pháp lý MXH** | **Nghị quyết 202/2025/QH15** (hiệu lực 01/07/2025): **34 đơn vị cấp tỉnh** (28 tỉnh + 6 TP trực thuộc TW: Hà Nội, TP.HCM, Hải Phòng, Đà Nẵng, Cần Thơ, Huế) và **3.321 phường/xã/đặc khu**, bỏ hoàn toàn cấp huyện. **NĐ 147/2024/NĐ-CP**: Thông báo Mẫu 21 = **0đ doanh thu dưới mọi hình thức**; cấp phép MXH 22 ngày làm việc. **Luật 91/2025/QH15 + NĐ 356/2025** (01/01/2026): GPS nhạy cảm, DPIA/CTIA trong 60 ngày, thông báo sự cố kép 72 giờ. **Luật Quảng cáo sửa đổi `75/2025/QH15`** (01/01/2026, điểm đ khoản 2 Điều 23): nội dung tài trợ trên MXH bắt buộc có dấu hiệu nhận diện rõ ràng. | `edukatesg.com`, `vietnamnet.vn`, `chinhphu.vn`, `vietnam-briefing.com`, `lntpartners.com`, `docs/09` | Mọi sản phẩm, bản đồ, bộ tìm kiếm, hộ chiếu, chiến dịch và đối tác khóa cứng **34 tỉnh/thành + Hoàng Sa (`48`) & Trường Sa (`56`)**, tách tuyệt đối **0đ doanh thu ở Phase 1A**, và gắn nhãn **`"Được tài trợ · Hợp tác văn hóa cùng [Đơn vị]"`** cho nội dung B2B thu tiền từ Phase 1B+. |

---

## 3. Tầm Nhìn Sản Phẩm Nâng Tầm & Vòng Lặp Cốt Lõi (PO Vision)

### 3.1. Kiến trúc Vòng Lặp Gameplay Kép ("Hai Chế Độ, Một Linh Hồn")

Để đánh bại lỗi *"tải app 1 chuyến du lịch rồi xóa"* của VoiceMap/izi.TRAVEL, Nghe Kể vận hành **hai vòng lặp lồng nhau** gắn chặt vào bản sắc *"Hoài Cổ Đương Đại"*:

```mermaid
flowchart TD
    A["Khám phá: Bản đồ 34 tỉnh / Dòng Chảy / Web SEO / QR 0đ tại quán"] --> B["Đọc thử 20% (80–300 từ, ≤50%, mờ 3 dòng cuối)\n+ Phase 1.5: Teaser Audio 30–45s"]
    B --> C{"Vị trí người dùng?"}
    C -->|"Trong bán kính + 30m\n(GPS chuẩn ≤100m)"| D["Mở khóa Thực địa 0đ\n(GPS_DIRECT / WALK_BY_POCKET)\n+ Dấu mộc Triện Đỏ & Sáng Hộ chiếu 34 tỉnh"]
    C -->|"Ở nhà / Tỉnh khác"| E["Mở khóa Từ xa\n1A: 20 Đốm Lửa (wallet_apply)\n1B+: 10/20 Xu Vàng hoặc Thẻ VIP 49k"]
    D --> F["Trải nghiệm trọn vẹn 100%\nĐọc (Giấy Dó / Đêm Khuya) · Phase 1.5: Podcast 145–165 wpm + Soundscape + Sleep Timer"]
    E --> F
    F --> G["Đọc/Nghe trọn vẹn (≥95% cuộn + ≥max(60s, 40% est))\n→ Thưởng +5 Đốm Lửa (1 lần/ngày) & Bình luận Tầng Bàn luận sâu"]
    G --> H{"Tiếp nối vòng lặp giữ chân"}
    H --> I["Đọc tiếp Kỳ sau\n(Hồ Sơ Nhiều Kỳ — 1A.1+)"]
    H --> J["Thẻ chia sẻ 1-chạm client-side\n(+5 Đốm Lửa/ngày, không khóa OTP)"]
    H --> K["Động lực Kể chuyện\n(Người Khai Mở H3 +30 · 1B: Mời trà 10/30/100 Xu & Ngọc Kể)"]
    I --> B
    J --> A
    K --> A
```

### 3.2. Phân Kỳ Nâng Cấp Sản Phẩm (Kỷ Luật 0-Migration Tính Năng Mới Trước Ngày G)

Nguyên tắc xuyên suốt sau khi đối chiếu tiến độ `TD-38` (492/492 test xanh, đồng bộ `@tech-lead` vá `QC-BASE-01`) và đường găng 11–13 tuần của `01-pmo`: **KHÔNG làm phình phạm vi tính năng sản phẩm chặn Cổng B**; trước Ngày G chỉ duy nhất 1 migration tuân thủ P0 Apple 5.1.1(v) (`account_cleanup_outbox` + `auth_identities.apple_refresh_token_encrypted`).

#### A. Phase 1A — Ra Mắt Công Khai (0-Migration Tính Năng Mới, `0đ` Doanh Thu, `0đ` OpEx Phát Sinh, `0` SDK Tiền/Quảng Cáo)

Giữ trọn toàn bộ 7 phân hệ cốt lõi trong `docs/04` và bổ sung **4 cải tiến giá trị cao, không tạo bảng tính năng mới**:

| # | Nâng cấp Phase 1A Launch | Chi tiết thiết kế & Bảo vệ Quy tắc `AGENTS.md` | Tác động KPI `[Ước tính mô hình]` |
| :-: | :--- | :--- | :--- |
| **1A-1** | **Khóa Hộ chiếu 34 Tỉnh/Thành 100% riêng tư + Thẻ Thành Tích Trừu Tượng (Client-side Opt-in)** | Sửa ngay mâu thuẫn tại `docs/07:L58` (đang ghi nhầm Hộ chiếu nằm trên trang cá nhân công khai) khớp về `docs/04:L148` & `docs/06:L260-261` (`GET /me/passport` chỉ chủ tài khoản xem; `GET /users/:username` trả 0 dữ liệu Hộ chiếu). Bổ sung nút chủ động xuất ảnh **Thẻ Thành Tích Trừu Tượng** (*"7/34 vùng đất đã đặt chân"* + dấu triện, hiển thị đúng đủ **Hoàng Sa – TP. Đà Nẵng `48`** và **Trường Sa – Khánh Hòa `56`**): render 100% cục bộ trên máy, **không** ngày giờ, **không** phường/xã hay ô H3, **không** tạo URL công khai lưu vị trí trên `ngheke.vn`, có dòng nhắc đồng ý Luật 91/2025 trước khi xuất. | Tăng chia sẻ tự nhiên mà **0 rủi ro VETO-04/06**. |
| **1A-2** | **Thẻ Chia Sẻ 1-Chạm (<2s) & Phễu Web→App Chống Gãy WebView Zalo/FB** | Render ảnh trích dẫn tỷ lệ `9:16` (TikTok/Reels/Stories) và `1:1` (Zalo/Facebook) trực tiếp trên máy (`0đ` CPU server). **TUYỆT ĐỐI KHÔNG khóa OTP** nút chia sẻ thẻ ra ngoài (đúng `docs/04:L37` — chỉ yêu cầu OTP khi đăng bài, bình luận, báo cáo, nhận thưởng mời bạn). Tách rạch ròi: **Dynamic OG công khai `/truyen/[slug]` chỉ hiển thị tiêu đề + tên vùng đất chung** (cache CDN tốt, 0 rò vị trí cá nhân); dấu mộc *"Thực địa chứng kiến"* chỉ xuất hiện trên ảnh chia sẻ do người dùng tự xuất từ máy. Trên `/truyen/[slug]` bổ sung banner hướng dẫn mở app mượt khi người dùng bấm link trong trình duyệt in-app Zalo/Facebook (nơi `ngheke://` dễ bị chặn). | Đưa lượt chia sẻ từ `≥10` lên **`15–22/100 MAU`**; **K-factor thực tế VN `0,12–0,22`** (đồng bộ `@mkt-lead #43`). |
| **1A-3** | **Gợi ý Nền "Đêm Phố Cổ" tự động + Delight "Người Khai Mở" H3** | Sau `21:00` giờ Việt Nam (`Asia/Ho_Chi_Minh`), hiện thanh gợi ý tinh tế chuyển sang nền đọc *Đêm Khuya* (`#121417`, tương phản `14,8:1` WCAG AA+) không ép buộc; tận dụng đúng giới hạn push `≤3/tuần` khung `19–21h` (`docs/13` mục 7) cho *Truyện của ngày* (cấm L4). Khi quét tại ô H3 cấp 7 trống (`found_count = 0`), nút Radar hiện lời mời *"Trở thành Người Khai Mở Đầu Tiên (+30 Đốm Lửa)"* dẫn 1 chạm vào Bước 1 trình đăng truyện điền sẵn tỉnh/phường hiện tại (34 tỉnh/thành, 0 cấp huyện). | Kích hoạt tác giả bản địa ở tỉnh ngoài HN/TP.HCM; tăng nguồn UGC đạt mốc `≥20 truyện/tuần`. |
| **1A-4** | **Soft Audio-Ready Metadata + Tìm kiếm Địa danh Tương thích Sáp nhập** | Khai thác cột JSONB `stories.media_assets` đã có sẵn ở `docs/06a:L184` (0 migration): khi Admin duyệt bài, gắn sẵn `{ "audio_ready": false, "mood_tag": "...", "est_audio_sec": ..., "accent_hint": "north|central|south" }` giúp sẵn sàng chạy batch TTS ở Phase 1.5. Tích hợp bảng tra cứu địa danh tĩnh **34 tỉnh/thành – 3.321 phường/xã/đặc khu** kèm từ điển bí danh sáp nhập (tận dụng trường `mergedFrom` có sẵn trong `provinces.ts`, VD gõ *"Hội An, Quảng Nam"* → hiện *"Phường Hội An, TP. Đà Nẵng (trước sáp nhập: Quảng Nam)"*, `province_code='48'`) — **0đ phí Google Places API**, không lộ giao diện 63 tỉnh hay cấp huyện. | Giảm tỷ lệ tìm kiếm địa danh ra kết quả rỗng xuống `<5%`; tiết kiệm `100%` phí Maps Places API. |

> [!IMPORTANT]
> **Cam kết tuyệt đối VETO-05 (Phase 1A)**: Toàn bộ bản dựng Phase 1A và 1A.1 **không cài** bất kỳ SDK RevenueCat/IAP/AdMob nào (kiểm chứng trực tiếp qua kiểm tra `package.json`/lockfile của cả 7 workspace như `compliance-baseline.md`, đồng thời đề xuất `@tech-lead` bổ sung luật tự động chặn SDK thanh toán/quảng cáo vào `tools/check-dependency-rules.mjs` — lưu ý `pnpm check:deps` hiện tại mới kiểm 3 luật ranh giới package nội bộ), và **không hiển thị** bất kỳ nút bị khóa, số dư, tab hay lời hứa kiếm tiền về Xu Vàng, VIP, Ngọc Kể, Quảng cáo thưởng.

#### B. Phase 1A.1 — Tối Ưu Giữ Chân Sau Ra Mắt (Tuần 3–6 Hậu Ngày G, Vẫn `0đ` Tiền Thật)

Triển khai ngay khi hệ thống ổn định hậu Hypercare để kéo mạnh **D7 (`20% → 25–28%`)**, **D30 (`8% → 11–13%`)** và **North Star (`≥3 → 4,2–5,0` truyện đọc trọn vẹn/user/tuần)** hướng tới Cổng C (`≥2.000 MAU`, `D30 ≥8%`):

1. **Mồi Giữ Lửa (Streak Freeze — Có Sink Thực Chống Lạm Phát)**:
   - *Quyết định sau phản biện `BO-PO-03`*: **Bác bỏ** phương án tặng 1 lượt miễn phí mỗi 14 ngày (vì biến thưởng chuỗi 7 ngày `+25` Đốm Lửa thành tự động, gây lạm phát Đốm Lửa trước Phase 1B).
   - *Cơ chế chốt*: Người dùng đang có chuỗi điểm danh **`≥3` ngày** được mua tối đa **1 Mồi Giữ Lửa mỗi 7 ngày** (tích trữ tối đa `1` lượt) với giá **`15` Đốm Lửa** qua `POST /quests/streak-freeze/purchase` (bắt buộc `Idempotency-Key`, gọi `wallet_apply(..., 'DOM_LUA', -15, 'STREAK_FREEZE_BUY', ...)`). Nếu người dùng cứu chuỗi ở ngày 5–6 để chạm thưởng ngày 7 (`+25`), lợi nhuận ròng vẫn dương (`+10` Đốm Lửa) nhưng thực sự đốt bớt lượng Đốm Lửa dư thừa dưới trần `300`.
   - *Kỹ thuật 0-Cron*: Dùng **lazy evaluation** theo múi giờ `Asia/Ho_Chi_Minh` khi người dùng gọi `GET /quests/daily` hoặc `POST /quests/DAILY_CHECKIN/claim`: nếu `today_vn - last_checkin_date == 2` và `freeze_count >= 1` thì tự tiêu `1` freeze và giữ chuỗi trong cùng transaction; nếu `≥3` ngày thì đặt lại chuỗi về `0`.
2. **Hồ Sơ Nhiều Kỳ (Serialized Story Chains — 2 đến 5 Kỳ/Vùng Đất)**:
   - Cho phép Ban biên tập (truyện mồi) và Tác giả mức tin cậy `≥1` nhóm `2–5` truyện liên kết trong cùng tỉnh/vùng thành một bộ (*"Kỳ 1/3 → Đọc tiếp Kỳ 2/3"* hiển thị ngay dưới cuối bài khi hoàn thành đọc).
   - Lưu siêu dữ liệu chuỗi trong cột `stories.media_assets.series` (`{ series_slug, series_title, part_number, total_parts }`) hoặc bảng nhẹ `story_series` (cập nhật `docs/06a` trước code). **Quy tắc an toàn**: nếu một kỳ bị `HIDDEN_PENDING_REVIEW` hoặc `REMOVED`, API tự bỏ qua kỳ đó và **không** trả tiêu đề/tóm tắt bài ẩn.
   - Giữ nguyên tuyệt đối luật đọc thử `20%` (`80–300` từ, `≤50%`) và giá mở khóa `20` Đốm Lửa / `0đ` GPS cho từng kỳ ở Phase 1A.1; gắn trực tiếp với chiến dịch *"Hỏi ông bà một chuyện"* (`docs/04` mục 6).

#### C. Phase 1.5 — Đánh Thức Thính Giác: Podcast & "Radio Đêm Khuya" (Hậu Cổng D: ≥100 Trả Tiền/Tháng Hoặc ≥10.000 MAU)

Chuyển đổi Nghe Kể thành **nền tảng Podcast Kể Chuyện Địa Điểm hàng đầu Việt Nam** với biến phí cực thấp:

- **Phễu 20% → Mở Khóa → Nghe Tắt Màn Hình**:
  - Truyện chưa mở khóa: nghe **Teaser Audio `30–45 giây`** khớp đoạn đọc thử 20% (kiêm nguồn xuất **Audiogram `15 giây`** chia sẻ lên TikTok/Reels/Shorts).
  - Truyện đã mở khóa (GPS / Đốm Lửa / Xu / VIP): App gọi **`GET /stories/:id/audio-url`** (đồng bộ 100% `@tech-lead #64` & `@ai-lead #71`, **không** proxy luồng âm thanh qua API VPS) → server xác thực `story_unlocks` (hoặc tác giả), đọc object key từ bảng hạn chế **`story_audio_private`** (bổ sung vào `tools/check-restricted-tables.mjs`) và cấp JSON chứa **Signed Cloudflare R2 URL (`TTL ≤ 15 phút`)** (bảo vệ chống scrape ngang cấp `story_bodies` — tuân thủ **VETO-02**).
- **Chuẩn Âm Thanh Radio Đêm Khuya (Đồng bộ `@ai-lead #56/#79` & `@tech-lead #64/#70`)**:
  - **Định dạng**: Single-file **AAC-LC Mono `.m4a` `48–64 kbps`, `48 kHz`, `-16 LUFS`, `-1.0 dBTP`, `-movflags +faststart`** — tương thích 100% iOS AVPlayer và Android ExoPlayer, khớp đầu ra gốc `48 kHz` của `VieNeu-TTS-v3-Turbo`. Dung lượng **`1,8–2,4 MB`/truyện 5 phút** (`48 kbps ≈ 1,8 MB`, `64 kbps ≈ 2,4 MB`) → **1.000 truyện = `1,8–2,4 GB`** (nằm gọn trong gói miễn phí **Cloudflare R2 Free 10 GB + $0 egress**; ở `20.000 MAU × 12` lượt nghe/tháng = `240.000` Class B reads, chỉ bằng **2,4%** hạn mức miễn phí 10 triệu reads/tháng!).
  - **Sản xuất AI TTS 0đ API**: Tự host mô hình TTS tiếng Việt giấy phép thương mại sạch (**Apache-2.0 / MIT / CC-BY-4.0**, cấm tuyệt đối model/dataset `NC` — **VETO-09**), chốt duy nhất **`VieNeu-TTS-v3-Turbo` (Apache-2.0, 48 kHz)** chạy trên máy local RTX 2080 Super Max-Q 8 GB Turing SM 7.5 (`fp16`, **chạy tuần tự theo khóa GPU**, tuyệt đối không chạy song song với worker kiểm duyệt `qwen3.5:4b` — đã loại `Qwen3-TTS-1.7B-Vi` do lỗi `fp16 NaN` trên Turing SM 7.5 và OOM `fp32` >8 GB theo `#56`), chi phí điện chỉ `~8 đ/truyện 5 phút` (`~35–50k đ/tháng`).
  - **Trải nghiệm nghe kể sâu**: Nhịp kể đêm khuya **`145–165 wpm`** (chậm rãi, nhấn nhá, nghỉ có chủ đích; kiểm soát cả `articulation_wpm ≤ 225 wpm` theo `@ai-lead #71`), bộ trộn âm thanh nền tắt/bật độc lập (*mưa đêm phố cổ, tiếng dế đồng quê, chuông chùa xa* dùng âm thanh bản quyền mở CC0), **Hẹn giờ tắt ngủ (Sleep Timer `15 / 30 / 45 phút`)**, phát nền khi khóa màn hình (`expo-audio`), và tải trước vào **Túi Ký Ức Audio Offline** (tự động xóa file cục bộ khi `GET /me/pocket/ids` phát hiện bài đã gỡ/tạm ẩn).
- **Author Voice Studio & Gửi Chuyện Bằng Giọng Nói (STT)**:
  - Tác giả mức tin cậy `≥1` tải bản thu giọng thật (`.mp3`/`.m4a`) đi qua API `POST /media/audio` (cấm client tải thẳng lên R2 — **VETO-07**). Để bảo vệ RAM VPS 4 GB (`3,67/4 GB` theo `#70`), **KHÔNG chạy `ffmpeg` transcode trên VPS 4 GB**: chỉ bật `POST /media/audio` khi đã nâng **VPS 8 GB** (hàng đợi `ffmpeg` concurrency=1, giới hạn `≤10–25 MB`) hoặc đẩy tác vụ xóa ID3/GPS + chuẩn hóa `-16 LUFS` sang `tts-worker` bất đồng bộ (qua per-job Presigned PUT TTL 10p).
  - **Rào kiểm duyệt bắt buộc**: Chỉ mở Author Voice Studio sau khi triển khai pipeline **Whisper STT tự động chạy tuần tự trên RTX 2080 Super** để trích văn bản đưa qua đủ 4 tầng kiểm duyệt `docs/11` (bảo đảm cam kết 24h và 0 lọt lưới L1–L5/P1–P2/L4). Tính năng *Gửi chuyện bằng giọng nói* cho người lớn tuổi chuyển lời nói → chữ để tác giả duyệt sửa trước khi gửi (nếu dùng STT cloud ngoài VN phải cập nhật hồ sơ CTIA gửi Cục A05 trước khi bật).
- **Lộ Trình Kể Chuyện (Curated Walking Routes)**: Gom `5–7` truyện theo tuyến đi bộ 45–60 phút (VD: *"Một vòng Hồ Gươm sau hoàng hôn"*, *"Dấu xưa Phố cổ Hội An – TP. Đà Nẵng"*), hỗ trợ cả **tải trước Wi-Fi đi thực địa** (*head-up, eyes-free* + danh sách thủ công dự phòng trôi GPS phố hẹp) lẫn **Chế độ Nghe tại nhà (Virtual Playback)**.
- *KPI kỳ vọng Phase 1.5 `[Ước tính mô hình]`*: North Star tăng **`+40–60%`**, D30 đạt **`15–20%`**, thời gian giữ chân hội viên VIP tăng từ `4,5` lên **`7+ tháng`**.

#### D. Phase 2 — Nhập Vai Thực Địa & B2B Quy Mô (Sau Phase 1.5)

- **Bản đồ Sương Mù H3 (Privacy-First Fog of War)**: Lưu **100% mã ô H3 cấp 7 cục bộ trên máy** (SQLite + tùy chọn sao lưu **thuần OS-native** iCloud / Google Drive cá nhân hoặc xuất file cục bộ). **Tuyệt đối 0 byte** hành trình H3 đẩy lên máy chủ Nghe Kể (bảo vệ bất khả xâm phạm **VETO-04** & Luật 91/2025/QH15).
- **Radio Hành Trình**: Chỉ chạy trong phiên người dùng chủ động bật nút *"Bắt đầu hành trình"* (quyền `When In Use`, không chạy nền âm thầm); tự phát truyện khi đi vào bán kính + fallback danh sách theo thứ tự.
- **Dân Bản Địa Xác Nhận & Thước Đo Thực Hư**: Đếm số ngày hoạt động tại ô H3 cục bộ trên thiết bị (`≥5/30 ngày` gần nhất), chỉ gửi cờ xác thực boolean ẩn danh khi bình chọn.
- **Đúng Giờ – Đúng Cảnh**: Mở ngoại truyện theo khung giờ hoặc điều kiện thời tiết cấp `province_code` (VD: ngoại truyện mưa phố cổ) — kiểm duyệt nghiêm ngặt, cấm tuyệt đối yếu tố mê tín dị đoan trục lợi (`L4`).

---

## 4. Mô Hình Kinh Doanh & Kinh Tế Đơn Vị (BO Monetization & B2B2C Stack)

### 4.1. Khung Thời Điểm Doanh Thu & Phân Kỳ Thống Nhất (Khớp `01-pmo` & `ba-user-flows-va-spec.md`)

*(Lưu ý `VETO-01`: Việc kéo thí điểm 10 **Trạm Nghe Kể Phố Cổ phiên bản Văn bản** từ Phase 2 lên Phase 1B sau Giấy phép MXH là đề xuất tối ưu dòng tiền có kiểm chứng; mục 5 bên dưới liệt kê đầy đủ các tài liệu gốc `docs/02`, `docs/04` §0, `docs/06`, `docs/06a`, `docs/11` bắt buộc cập nhật trước khi triển khai.)*

| Giai đoạn | Giấy tờ pháp lý | Trạng thái doanh thu | Cấu trúc sản phẩm thương mại & đối tác (Thống nhất 100% với `ba-user-flows-va-spec.md`) |
| :--- | :--- | :---: | :--- |
| **Phase 1A & 1A.1** | Giấy xác nhận thông báo MXH (**Mẫu 21**) | **0 đồng tuyệt đối** | 100% miễn phí; **Chương trình "Đối tác Văn hóa Sáng lập — 0đ"** (thuần trao đổi giá trị văn hóa phi thương mại, 0 giao dịch, 0 quảng cáo, 0 ghim trả phí). |
| **Phase 1B** | **Giấy phép MXH** (Cục TTĐT & CĐS – Bộ VHTTDL) + Đạt **Cổng C** (`≥2.000 MAU`, `D30 ≥8%`, `≥30` tác giả) | **Bật D2C & Thí điểm B2B Văn bản** | Xu Vàng (IAP 15%), Mời trà, Thẻ Lữ Khách VIP, Gói Hồ Sơ Nhiều Kỳ (non-VIP), Quảng cáo thưởng (van freemium), rút Ngọc Kể (TNCN 10% `≥5tr/lần`), và **thí điểm 10 Trạm Nghe Kể Phố Cổ (100% Văn bản — chưa có Audio AI TTS)** gắn nhãn **`"Được tài trợ · Hợp tác văn hóa cùng [Đơn vị]"`** (`is_sponsored = true`, Luật Quảng cáo `75/2025/QH15`). |
| **Phase 1.5 & 2** | Giấy phép MXH + Đạt **Cổng D** (`≥100` trả tiền/tháng hoặc `≥10.000 MAU`) | **Tăng tốc Audio & B2B2C biên 73,5–85,5%** | Gộp AI TTS `VieNeu-TTS-v3-Turbo` vào VIP & **nâng cấp Audio AI TTS `-16 LUFS` cho toàn bộ Trạm Nghe Kể**; mở *Author Voice Studio* (`20 Xu`); nhân rộng **30–45 Trạm Nghe Kể (Phố Cổ + Di Sản VN/EN)**; mở **Audio Walking Tour Pass** (IAP `39k` VN / `$4.99` EN); **Gói DMO / 34 Sở VHTTDL / CMAP (`cmap.vn`)** & **Branded Cultural Series**. |

### 4.2. Phase 1A: "Đối Tác Văn Hóa Sáng Lập" (`0đ` Doanh Thu, `CAC = 0đ`, Chuẩn NĐ 147)

Để vừa tuân thủ tuyệt đối **NĐ 147 (Mẫu 21 = 0đ doanh thu)**, vừa tránh bẫy **`PUBLIC_LANDMARK` + Q5 (quảng cáo ẩn) / P2 (bôi nhọ)**, đối tác Phase 1A được tách thành **2 nhóm minh bạch**:

1. **Nhóm 1 — Đơn vị Văn hóa Phi thương mại** (Bảo tàng, Ban quản lý di tích, CLB Sử học, Thư viện tỉnh): Được cấp **tài khoản chính thức** và gắn truyện ở chế độ `PUBLIC_LANDMARK` (đúng `docs/04` mục 6), đóng góp nguồn truyện mồi uy tín.
2. **Nhóm 2 — 10–15 (Đợt 1) → 25–30 (Tháng 1–3) Quán Cà phê Di sản & Homestay Boutique tại 5 cụm trọng điểm** (Hà Nội, TP.HCM, Huế, Hội An – TP. Đà Nẵng, Đà Lạt – Lâm Đồng — khớp `@mkt-lead #43/#68` & `01-pmo`):
   - **KHÔNG** dùng `PUBLIC_LANDMARK` ghim quán và **KHÔNG** đăng bài quảng cáo quán trong app.
   - Ký **Biên bản Hợp tác Văn hóa Phi thương mại 1 trang** (`0đ` thanh toán, `0` ưu tiên thuật toán xếp hạng). Nghe Kể cung cấp file PDF mẫu standee để bàn `0đ` (sau Cổng A trích ngân sách MKT riêng `~1,95–2,48 triệu đ`/3 tháng đầu của khối `05-mkt` in kệ mica A6 + bookmark C300).
   - Mã QR trên bàn trỏ tới **truyện di sản khu phố / phường lân cận** (`https://ngheke.vn/truyen/[slug]?utm_source=qr_1a`), khách đọc thử 20% trên web → tải app mở khóa GPS miễn phí ngay tại khu vực.
   - **Ước tính hiệu quả bảo thủ `[Ước tính mô hình]`**: `30 điểm × 30 khách/ngày × 3–5% quét × 10–18% cài đặt` = **`~90–240 lượt cài chất lượng/tháng` ở `CAC ≈ 0đ`** (tiết kiệm `3–10 triệu đ/tháng` so với chạy ads trả phí VN có CPI `20k–28k đ`), đồng thời tạo sẵn phễu khách hàng ấm để chuyển đổi sang *Trạm Nghe Kể* trả phí khi có Giấy phép MXH.

### 4.3. Phase 1B: Kiểm Thử Chịu Tải Kinh Tế Đơn Vị D2C (Khớp 100% TCO `01-pmo`)

Áp dụng **Apple Small Business Program & Google Play `15%` service fee tier** (bắt buộc chủ động opt-in trước Cổng M3) và tỷ giá Vietcombank **`26.030 đ/USD`** (đồng bộ `01-pmo/master-plan-va-toi-uu-chi-phi.md` §2):

- **Tỷ lệ thực thu ròng Store về Công ty TNHH MTV**:
  $$\text{Net Store} = 100\% - 9{,}09\%\text{ (VAT 10\% nội sinh)} - 13{,}64\%\text{ (Phí Store 15\% trên giá chưa VAT)} = \mathbf{77{,}27\%\ (\approx 77{,}3\%)}$$
  *(Lưu ý minh bạch: trường hợp phát sinh FCT 5% trên hoa hồng 13,64% tương đương `-0,68%` được hạch toán chi phí hợp lệ; toàn bộ phép tính bên dưới dùng chuẩn **`77,27%`** thay vì làm tròn lên `77,5%`.)*
- **Phân tích từng dòng doanh thu D2C**:
  1. **Thẻ Lữ Khách VIP (`49.000 đ/tháng` hoặc `399.000 đ/năm` = `33.250 đ/tháng`)**: Giả định mix `75%` gói tháng / `25%` gói năm → Gross bình quân **`45.063 đ/tháng`** → Net Store (`77,27%`) = **`34.820 đ`** → Trừ Quỹ nhuận bút user-centric **`40%`** (`13.928 đ`) → **Nền tảng giữ lại `20.892 đ/VIP/tháng`**. *(Kiểm chứng chống gian lận tự đọc: người gian lận tự mở 100% truyện của mình vẫn tự lỗ **`~33.860 đ/tháng`** với gói tháng và **`~22.970 đ/tháng`** [`~275,6k đ/năm`] với gói năm!)*
  2. **Xu Vàng (`19k / 49k / 99k / 199k`), Mời Trà & Gói Hồ Sơ Nhiều Kỳ (Non-VIP)**:
     - Gói khởi điểm **`19.000 đ` (100 Xu)** chạm đúng mốc tâm lý `20.000 đ` của YouTube Membership VN.
     - **Mời trà (`10 / 30 / 100 Xu`)** đặt tên giàu cảm xúc (*Trà đá vỉa hè · Cà phê phin · Ấm trà sen*), hiển thị tinh tế ngay sau sự kiện `story_read_completed` — giúp thương mại hóa cả những độc giả mở khóa GPS miễn phí ngoài thực địa!
     - **Gói Hồ Sơ Nhiều Kỳ (`35 Xu` cho chuỗi 5 kỳ tiêu chuẩn = giảm `30%` so với `50 Xu`)**: Chỉ bán cho **non-VIP** (hội viên VIP đã mở không giới hạn mọi truyện tiêu chuẩn theo `docs/04:L285`, tránh tự ăn thịt giá trị VIP). Giai đoạn 1B giới hạn gói cho chuỗi **cùng 1 tác giả**, trừ tiền **pro-rata** các kỳ `PUBLISHED` chưa mở, đặt CTA ngay cuối Kỳ 1.
     - Với người mua Xu chi bình quân **`35.000 đ/tháng`** → Net Store (`77,27%`) = `27.045 đ` → Chia `50%` tác giả (`60%` tác giả sáng lập 6 tháng đầu) → **Nền tảng giữ lại `13.522 đ/payer/tháng`** (`10.818 đ` với tác giả sáng lập).
  3. **Blended D2C Base Case (`2,5%` MAU trả tiền; tỷ trọng `60%` VIP / `40%` Xu)**:
     - Gross ARPPU: **`41.038 đ/payer/tháng`** · **Net ARPPU nền tảng giữ lại: `17.944 đ ≈ 18.000 đ/payer/tháng`** *(thấp hơn `-22,0%` so với mốc `23.000 đ` ở `docs/14`!)*.
  4. **Quảng cáo thưởng (Rewarded Ads)**: Trung bình `2 lượt/MAU/tháng × ($0,80 × 26.030 / 1.000 = 20,82 đ/lượt)` = **`41,65 đ ≈ 42 đ/MAU/tháng`** → chỉ đóng vai trò van giữ chân người dùng miễn phí, **không** đầu tư mediation phức tạp trước 50k MAU.
  5. **Tổng D2C Net ARPU = `491 đ/MAU/tháng`** (`449 đ` IAP + `42 đ` Ads = **`0,491 triệu đ / 1.000 MAU`**) · **LTV ròng nền tảng (vòng đời trả phí 4,5 tháng)**: phần IAP = **`80.748 đ/payer` (`2.019 đ/MAU`)**; cộng phần Ads 4,5 tháng (`189 đ/MAU`) = **`2.208 đ/MAU`** tổng. So với chi phí Paid UA VN 2026 (`CPI 20k–28k đ`, `Cost/MAU 40k–60k đ`, `@mkt-lead #43`): **D2C LTV thấp hơn 18–27 lần Paid UA** → **Khóa cứng nguyên tắc 0đ quảng cáo mua user đại trà suốt Phase 1A và chỉ mở thử nghiệm từ Phase 1B khi D7 ≥ 20%**.

#### Bảng 4.3 — Kinh Tế Đơn Vị D2C Thuần Túy (Neo 100% Vào OpEx Lõi TCO `01-pmo` `#72`)

*Cột OpEx Lõi Phase 1B/1.5 dưới đây lấy trực tiếp từ **`01-pmo/master-plan-va-toi-uu-chi-phi.md` §3.2** (đã bao gồm VPS VN 4→8 GB VAT `264k→506k`, Staging ephemeral + S3 VN Cold `45k–82k`, Map Tiles + R2 `0đ–76k` [trần dự phòng TrackAsia `+500k` ở 2k–5k MAU], OTP eSMS 1-cửa `680đ/OTP` → Zalo OA Growth + ZBS `500k` khi vượt điểm hòa vốn **`8.929 OTP/năm` ≈ `744 OTP/tháng`**, AI Hybrid `60k–150k`, **Kế toán dịch vụ 1B `1.350k/tháng`**, và giữ EAS Update `0đ`):*

| Quy mô MAU | Người trả tiền (`2,5%`) | D2C Net giữ lại / tháng *(`491 đ/MAU`)* | OpEx Lõi PMO 1B/1.5 *(Trần bảo thủ \| Cơ sở)* | Lãi/Lỗ trước lương Founder (`25tr/th`, theo Trần PMO) | Nhận xét chiến lược |
| :-: | :-: | :-: | :-: | :--- | :--- |
| **2.000** | 50 | `0,98 triệu` | **`2,30tr`** \| `1,77tr` | **`-1,32 triệu`** | Chưa hòa vốn OpEx |
| **5.000** | 125 | `2,46 triệu` | **`2,60tr`** \| `2,06tr` | **`-0,14 triệu`** *(cơ sở `+0,40tr`)* | Xấp xỉ hòa vốn OpEx, `0đ` lương |
| **10.000** | 250 | `4,91 triệu` | **`2,90tr`** \| `2,40tr` | **`+2,01 triệu`** | Chỉ đạt `8%` lương Founder |
| **20.000** | 500 | `9,82 triệu` | **`3,15tr`** \| `2,664tr` *(khớp chính xác `01-pmo` §3.2)* | **`+6,67 triệu`** | Chỉ đạt `27%` lương Founder |
| **50.000** | 1.250 | `24,55 triệu` | **`7,00tr`** *(ước mở rộng 2 VPS)* | **`+17,55 triệu`** | Vẫn thiếu `7,45tr` lương |
| **75.000** | 1.875 | `36,83 triệu` | **`10,50tr`** *(ước mở rộng)* | **`+26,33 triệu`** | **Mốc tối thiểu nuôi 1 Founder (`25tr/th`) bằng D2C thuần!** |
| **100.000** | 2.500 | `49,10 triệu` | **`14,00tr`** *(ước mở rộng)* | **`+35,10 triệu`** | Dư biên tái đầu tư (~2–3 năm) |

### 4.4. Phase 1B (Thí Điểm) → Phase 1.5 & 2: Stack B2B2C & Audio Biên `73,5%–85,5%` (Hòa Vốn Sớm Hơn `~7,5×`!)

Toàn bộ doanh thu B2B xuất hóa đơn GTGT trực tiếp từ **Công ty TNHH MTV** → **0% hoa hồng Store 15%**, đồng thời tận dụng chính sách thuế doanh nghiệp 2026: **miễn 0% thuế TNDN 3 năm đầu** (NQ 198/2025 & NĐ 20/2026, kiểm tra điều kiện người đại diện pháp luật không đang đứng tên DN khác / không giải thể DN cũ trong 12 tháng — nếu không thỏa điều kiện vẫn hưởng thuế suất ưu đãi **15% TNDN** cho doanh thu `≤3 tỷ/năm` theo Luật Thuế TNDN 67/2025/QH15).

#### 1. Sản phẩm chủ lực: "Trạm Nghe Kể" — QR/NFC Cultural SaaS (Thuê bao B2B định kỳ)

| Hạng mục | Gói Phố Cổ (Cafe di sản / Homestay boutique) | Gói Di Sản (Chuỗi / Resort / Bảo tàng tư nhân) |
| :--- | :--- | :--- |
| **Giá niêm yết (chưa VAT)** | **`490.000 đ/tháng`** (`4,9 triệu đ/năm`) | **`1.500.000 đ/tháng`** (`15 triệu đ/năm`) |
| **Lộ trình triển khai** | **Phase 1B (Thí điểm 10 trạm — 100% Văn bản)** sau khi có Giấy phép MXH; tự động **nâng cấp thêm Audio AI TTS `-16 LUFS`** khi mở Phase 1.5. | **Phase 1.5 / Phase 2** (khi đã có Audio TTS & dịch thuật song ngữ VN+EN). |
| **Quyền lợi đối tác & Pháp lý quảng cáo `75/2025/QH15`** | 1–2 standee mica QR + NFC thụ động NTAG215; gắn **1–2 truyện di sản khu phố sẵn có + tối đa 1 bài đặt riêng** (Văn bản ở 1B → bổ sung Audio AI TTS ở 1.5); bắt buộc gắn nhãn **`"Được tài trợ · Hợp tác văn hóa cùng [Đơn vị]"`** (`is_sponsored = true`, ngoại lệ `Q5` giới hạn cho bài thương mại chính thức của nền tảng); khách tại quán quét mở khóa miễn phí (`PARTNER_QR` + kiểm GPS `≤100m+30m`). | 5 standee QR+NFC; **3–5 truyện VN + bản dịch EN** (kèm Audio TTS song ngữ); gắn điểm dừng trong *Lộ trình Kể Chuyện*; bắt buộc gắn nhãn **`"Được tài trợ · Hợp tác văn hóa cùng [Đơn vị]"`** (`is_sponsored = true`); báo cáo tổng hợp hàng tháng. |
| **Bảng thống kê (0 PII)** | `GET /partners/stations/:id/stats` — **chỉ hiển thị số đếm tổng hợp ẩn danh** (lượt quét, lượt đọc/nghe trọn vẹn, phân bổ khung giờ/ngày), **0 định danh, 0 SĐT, 0 tọa độ người dùng** (VETO-02/04). | Như Gói Phố Cổ + thống kê tỷ lệ hoàn thành tuyến theo ngôn ngữ VN/EN. |
| **Kiểm soát tải Founder (`≤3–4h/tuần`) & COGS** | Đặt **CTV / Người Giữ Lửa Sáng Lập** viết bài đặt riêng (`250k–300k đ/bài` trả 1 lần → vừa giảm tải Founder, vừa tạo thu nhập sớm cho tác giả trước mốc 10k MAU!). COGS phân bổ **`80.000 đ/tháng`** (khấu hao standee `15k` + local TTS `~0đ` + R2 `<5k` + biên tập `60k`). | COGS phân bổ **`190.000 đ/tháng`** (standee `35k` + biên tập/dịch thuật CTV VN+EN `150k` + R2 `<5k`). |
| **Biên lợi nhuận gộp thực tế (đã kiểm toán toán học)** | **Năm 1** *(sau 20% hoa hồng CTV trên 60% trạm mới = `12%` avg = `58,8k`)*: **`351,2k net/tháng` (`71,7%`)**<br>**Năm 2+** *(gia hạn trực tiếp, 0% CTV)*: **`410,0k net/tháng` (`83,7%`)**. | **Năm 1** *(sau `12%` avg CTV = `180,0k`)*: **`1.130,0k net/tháng` (`75,3%`)**<br>**Năm 2+**: **`1.310,0k net/tháng` (`87,3%`)**. |

- **Toán học Mix chuẩn `75% Phố Cổ / 25% Di Sản` (đã khắc phục `QC-PROD-01`)**:
  - ARPU B2B = `0,75 × 490k + 0,25 × 1.500k` = **`742,5k đ/trạm/tháng`**.
  - COGS bình quân gia quyền = `0,75 × 80k + 0,25 × 190k` = **`107,5k đ/trạm/tháng`**.
  - Hoa hồng CTV Năm 1 bình quân (`12%`) = `742,5k × 0,12` = **`89,1k đ/trạm/tháng`**.
  - **Net Năm 1 bình quân** = `742,5k - 89,1k - 107,5k` = **`545,9k ≈ 546k đ/trạm/tháng` (biên gộp `73,5%`)**.
  - **Net Năm 2+ bình quân** = `742,5k - 107,5k` = **`635,0k đ/trạm/tháng` (biên gộp `85,5%`)**.

#### 2. Chiến lược Giá Audio Phase 1.5 (Chuẩn Apple Guideline 3.1.1)

1. **AI TTS chuẩn (*Radio Đêm Khuya* — `VieNeu-TTS-v3-Turbo` local + R2 Free 10 GB)**: **Gộp miễn phí vào Thẻ Lữ Khách VIP `49k/tháng`** để đẩy tỷ lệ chuyển đổi VIP và kéo dài vòng đời hội viên từ `4,5` lên `7+ tháng` trong khi biến phí hạ tầng gần `0đ`.
2. **Author Voice Studio & Truyện Tuyển Chọn**: Giá mở khóa từ xa **`20 Xu`** (`is_premium = true`, tác giả nhận `50%/60%`), mở khóa GPS tại thực địa vẫn **0đ**.
3. **Audio Walking Tour Pass (Lộ trình 5–7 trạm, bán qua IAP `15%` — tuân thủ tuyệt đối Apple 3.1.1)**:
   - **Tuyến Nội địa VN (`39.000 đ` IAP)**: Hội viên VIP được nghe miễn phí; khách vãng lai mua lẻ qua IAP → Net Store (`77,27%`) = `30.135 đ` → trừ `30%` chia tác giả/biên tập (`9.041 đ`) → **Nền tảng giữ `21.095 đ ≈ 21,1k đ/pass`**.
   - **Tuyến Inbound Quốc tế EN (`$4.99` = `129.890 đ` IAP)**: Net Store (`77,27%`) = `100.366 đ` → trừ `30%` tác giả/dịch giả (`30.110 đ`) = **`70.256 đ`** (khách tự mua) hoặc **`50.773 đ`** (nếu trả thêm `15%` gross = `19.483 đ` hoa hồng giới thiệu off-app cho homestay — áp dụng khấu trừ 10% TNCN nếu chủ homestay cá nhân nhận `≥5 triệu đ/lần` theo Khoản 2 Điều 50 NĐ 253/2026). **Chốt blended bảo thủ: `55,0k đ/pass`** (~78% qua homestay / 22% organic).
   - *Tùy chọn mở rộng Phase 2 (0% phí Store, không vi phạm Apple 3.1.1)*: **Web-only Audio Tour Player** tại `ngheke.vn/tour/[slug]` bán độc lập trên web cho khách du lịch quốc tế không muốn tải app (tuyệt đối không mở khóa chéo trong app iOS và không dẫn link thanh toán ngoài từ trong app iOS).
4. **Hợp đồng Tổ chức (DMO / 34 Sở VHTTDL / CMAP `cmap.vn`) & Branded Cultural Series**:
   - Số hóa tuyến di sản địa phương / làng nghề OCOP: **`25–50 triệu đ/gói`** (thu tiền theo cột mốc hợp đồng).
   - Chuỗi Audio Văn hóa đồng hành thương hiệu (*Branded Cultural Series*): **`15–30 triệu đ/series`** — **cấm tuyệt đối mê tín trục lợi (`L4`)**, bắt buộc gắn nhãn **`"Được tài trợ · Hợp tác văn hóa cùng [Đơn vị]"`** (`is_sponsored = true`, Luật Quảng cáo `75/2025/QH15`).

#### 3. Bảng 4.4 — Hòa Vốn Kết Hợp & Kịch Bản Chịu Tải (Khớp 100% OpEx Lõi `01-pmo` & Toán COGS Mix `73,5%→85,5%`)

*Mọi dòng dùng **cùng 1 cột OpEx Lõi PMO (trần bảo thủ)** từ Bảng 4.3, tách minh bạch **Chi phí CSKH / vận hành B2B** thành cột riêng (`0,60tr` @ 10 trạm · `1,00tr` @ 30 trạm · `1,50tr` @ 32–45 trạm):*

| Kịch bản & Quy mô | D2C Net *(tr/th)* | B2B Net Y1 *(351,2k PC · 1.130k DS)* | Tour Pass Net *(21,1k VN · 55k EN)* | Tổng Net *(tr/th)* | OpEx Lõi PMO *(Trần)* + Vận hành B2B | Lãi ròng / tháng *(0% TNDN NĐ 20/2026 \| 15% TNDN Luật 67/2025)* | Ý nghĩa tài chính |
| :--- | :-: | :-: | :-: | :-: | :-: | :--- | :--- |
| **Base 1 (Phase 1B): `2k MAU` + `10` Trạm PC *(Văn bản)*** | `0,98` | `3,51` | `0,00` | **`4,49`** | `2,30 + 0,60` = **`2,90`** | **`+1,59tr`** \| **`+1,35tr`** | **Hòa vốn OpEx ngay tại 2.000 MAU!** |
| **Base 2 (Phase 1.5): `5k MAU` + `30` Trạm (`25` PC + `5` DS)** | `2,46` | `14,43` | `2,16` *(50 VN + 20 EN)* | **`19,05`** | `2,60 + 1,00` = **`3,60`** | **`+15,45tr`** \| **`+13,13tr`** *(Y2 không CTV: `+17,82tr` \| `+15,15tr`)* | Đạt 53–62% lương Founder (`25tr/th`) |
| **Base 3 (Phase 1.5/2): `10k MAU` + `45` Trạm (`35` PC + `10` DS)** | `4,91` | `23,59` | `5,96` *(100 VN + 70 EN)* | **`34,46`** | `2,90 + 1,50` = **`4,40`** | **`+30,06tr`** \| **`+25,55tr`** *(Y2 không CTV: `+33,92tr` \| `+28,83tr`)* | **Đạt `102%–120%` lương Founder (`25tr/th`) ở cả 2 mức thuế — sớm hơn `~7,5×` vs D2C thuần (`~75k MAU`)!** |
| **Stress Test (`10k MAU`, D2C `1,4%` + Churn B2B `30%` → `32` Trạm [`25` PC + `7` DS] + Tour `-50%`)** | `2,93` | `16,69` | `2,98` *(50 VN + 35 EN)* | **`22,60`** | `2,90 + 1,50` = **`4,40`** | **`+18,20tr`** \| **`+15,47tr`** | **Vẫn dương `3,5–4,1×` Tổng OpEx**, 0 nguy cơ cháy tiền! |

---

## 5. Bảng Tài Liệu Gốc & Hằng Số Bắt Buộc Cập Nhật Trước Khi Code (Tuân Thủ Tuyệt Đối `VETO-01` & Quy Tắc 1, 4, 11)

> [!CAUTION]
> Theo **Quy tắc 1 (`AGENTS.md`)** và **Cổng `VETO-01` (`rubric-cham-cheo.md`)**: KHÔNG ĐƯỢC viết code cho bất kỳ thay đổi luật nghiệp vụ, phân kỳ, schema hay endpoint nào dưới đây trước khi cập nhật các tài liệu gốc tương ứng và xác nhận với Founder (khi đổi luật PRD/chiến lược `docs/02`, `docs/04`).

| Giai đoạn áp dụng | Tài liệu gốc phải cập nhật TRƯỚC code | Nội dung cập nhật cụ thể | Test tự động bắt buộc (Quy tắc 9 / `docs/10` §6) |
| :--- | :--- | :--- | :--- |
| **Trước Ngày G (Phase 1A Launch)** | `docs/07` (`L58`, §3.3), `docs/09` (`L58`, §4.4), `docs/09a` (`L104`) | Sửa `docs/07:L58` khóa **Hộ chiếu 34 tỉnh/thành** là **riêng tư chỉ chủ tài khoản xem** (khớp `docs/04:L148`); thêm đặc tả xuất *Thẻ Thành Tích Trừu Tượng* client-side và gợi ý nền *Đêm Khuya* sau 21:00; làm rõ câu chữ tại `docs/09:L58` & `docs/09a:L104` giữa *chia sẻ lên MXH nội bộ (bắt buộc OTP theo Khoản 3 Điều 27 NĐ 147)* vs *xuất ảnh thẻ cục bộ sang Zalo/FB (không cần OTP, khớp `docs/04:L37`)*. | Test `GET /users/:username` trả 0 dữ liệu Hộ chiếu; test Dynamic OG `/truyen/[slug]` không chứa dấu mộc cá nhân. |
| **Trước Ngày G (Phase 1A Launch — Tuân thủ P0)** | `docs/04` (§6.5), `docs/06` (§5.1, §5.3, §6), `docs/06a` (Phần A), `docs/09` (§4.4), `docs/13` (§6) | (1) Migration tuân thủ P0 Apple 5.1.1(v): bổ sung bảng **`account_cleanup_outbox`** và cột **`auth_identities.apple_refresh_token_encrypted`** vào `docs/06a`, cập nhật quy trình Apple `auth/revoke` + outbox retry vào `docs/04` §6.5 & `docs/09` §4.4.<br>(2) Bổ sung `GET /places/search` (JSON tĩnh 34 tỉnh / 3.321 đơn vị + legacy alias), `PATCH /stories/:id`, `DELETE /stories/:id` vào `docs/06` §5.3; xác nhận mã lỗi `409 PHONE_ALREADY_USED` (kèm `details.cooldown_until`) cho cooldown 30 ngày tại `docs/06` §6; thêm sự kiện `legacy_place_search_resolved` vào `docs/13` §6. | Test `DELETE /me` ghi job vào `account_cleanup_outbox` ngay cả khi Apple `auth/revoke` trả 5xx; test tìm `"Hội An, Quảng Nam"` trả `province_code = '48'` (Đà Nẵng), 0 kết quả 63 tỉnh/quận-huyện; test `PATCH/DELETE /stories/:id`. |
| **Phase 1A.1 (Tuần 3–6 hậu G)** | `docs/04` (P.hệ 2, 4, 5 & Mục 7), `packages/shared/src/business-rules.ts`, `docs/06` (§5.4), `docs/06a`, `docs/13` (§6) | Thêm **4 hằng số**: `STREAK_FREEZE_COST_DOM_LUA = 15`, `STREAK_FREEZE_COOLDOWN_DAYS = 7`, `STREAK_FREEZE_MAX_HOLD = 1`, `STREAK_FREEZE_MIN_STREAK_DAYS = 3`; mô tả *Hồ Sơ Nhiều Kỳ* (2–5 kỳ, không lộ kỳ ẩn); thêm `POST /quests/streak-freeze/purchase`; thêm cột `freeze_count`, `last_freeze_purchased_at` vào `user_streaks`; chốt hợp đồng JSON `stories.media_assets.series`; thêm sự kiện `streak_freeze_used`, `series_next_tapped`. | Test biên `00:00 Asia/Ho_Chi_Minh` (quên 1 ngày cứu chuỗi, quên 2 ngày reset); test mua freeze lặp `Idempotency-Key` chỉ trừ `15` Đốm Lửa 1 lần qua `wallet_apply`; test đồng thời mua freeze + mở khóa không làm số dư âm; test ẩn kỳ `HIDDEN_PENDING_REVIEW`. |
| **Phase 1B (Sau Giấy phép MXH & Cổng C)** | `docs/02` (Phần 2), `docs/04` (§0, §3.2, §3.4, §6.5, §7), `packages/shared/src/business-rules.ts`, `docs/06` (§5.8, §6), `docs/06a` (Phần B), `docs/09` (§4.4, §7), `docs/09a`, `docs/11` (§2 mã `Q5`), `docs/14` (§4) | (1) **Phân kỳ thí điểm 10 Trạm Nghe Kể Văn bản ở Phase 1B**: cập nhật `docs/02` Phần 2 & `docs/04` §0; thêm bảng **`partner_stations`** (`docs/06a`), cột cờ `stories.is_sponsored`, endpoint `POST /unlocks/partner-qr` (static signed QR/NFC + GPS `≤100m+30m`) & `GET /partners/stations/:id/stats` (tổng hợp 0 PII) vào `docs/06` §5.8; bổ sung yêu cầu nhãn **`"Được tài trợ · Hợp tác văn hóa cùng [Đơn vị]"`** theo **Luật Quảng cáo sửa đổi `75/2025/QH15`** vào `docs/09` và ngoại lệ `Q5` giới hạn cho `is_sponsored = true` vào `docs/11` §2 (UGC tự quảng cáo vẫn `REJECT`).<br>(2) **Kinh tế 1B & Xóa tài khoản**: thêm `SERIES_BUNDLE_DISCOUNT_PCT = 0.30`; thêm `POST /unlocks/series` (pro-rata 1 tác giả cho non-VIP); lưu & kế thừa `clawback_remaining_ngoc` 24 tháng trong `compliance_account_archives`; cập nhật `docs/04` §6.5 & `docs/09` §4.4 cho quy tắc xóa TK có `ngoc_ke_balance/pending > 0` (2 lựa chọn: chờ rút hoặc tự nguyện từ bỏ về `0` qua `wallet_apply` tuân thủ Apple 5.1.1(v)); cập nhật `docs/09` §7, `09a`, `14` §4 (Net/payer `18k`, `77,27%`, `26.030 đ/USD`, NĐ 20/2026, Luật 67/2025, Khoản 2 Điều 50 NĐ 253/2026, opt-in 15%, bảng hòa vốn B2B2C). | Test pro-rata chuỗi khi đã mở Kỳ 1 + phân bổ `royalty_accruals`; test kế thừa `CLAWBACK_OWED` sau xóa nick; test `POST /unlocks/partner-qr` từ xa trả `409 OUT_OF_RANGE`; test `/partners/stations/:id/stats` có 0 PII/tọa độ; test khấu trừ 10% TNCN tại `4.999.900 đ` (`0đ`) vs `5.000.000 đ` (`500.000 đ`). |
| **Phase 1.5 & 2 (Hậu Cổng D)** | `docs/04` (§4, §7), `packages/shared/src/business-rules.ts`, `docs/06` (§5.3, §5.7, §5.8), `docs/06a` (Phần B), `docs/13` (§6), `tools/check-restricted-tables.mjs` | (1) **Audio Podcast 1.5**: thêm bảng hạn chế **`story_audio_private`** (`docs/06a` + whitelist `tools/check-restricted-tables.mjs`), `GET /stories/:id/audio-url` (trả JSON Presigned R2 URL `TTL ≤15p` kiểm `story_unlocks`), `/internal/tts-worker/*` (cấp per-job Presigned PUT TTL 10p), `POST /media/audio` (chạy transcode trên VPS 8 GB hoặc `tts-worker`, xóa ID3/GPS, `-16 LUFS` AAC-LC 48 kHz); thêm sự kiện `audio_play_started`, `audio_milestone_reached`, `audio_completed` (`docs/13` §6).<br>(2) **Audio Walking Tour Pass**: thêm `TOUR_PASS_CREATOR_SHARE = 0.30` (`docs/04` §7 & `business-rules.ts`), mở rộng ràng buộc `CHECK` tại **`docs/06a:L721`** (`royalty_accruals.source_type IN ('XU_UNLOCK', 'TIP', 'VIP_POOL', 'TOUR_PASS')`), và mapping webhook `POST /webhooks/revenuecat` cho sản phẩm `TOUR_PASS` (`docs/06` §5.8). | Test `GET /stories/:id/audio-url` trả `403 STORY_LOCKED` khi chưa mở khóa; test `check:restricted` chặn đọc `story_audio_private` ngoài `StoryAudioGate`; test webhook `TOUR_PASS` ghi đúng `royalty_accruals` 30%. |

---

## 6. Lộ Trình Hành Động & Tiêu Chí "Xong Khi" Cho Founder & Các Khối

| Thứ tự | Mốc & Chủ trì | Hành động cụ thể | Tiêu chí "Xong khi" kiểm chứng được |
| :-: | :--- | :--- | :--- |
| **1** | **W1–W6** (`Founder` + `@mkt-lead`) | Triển khai kênh nội dung Giai đoạn 0 (3 video/tuần + chiến dịch *"Hỏi ông bà một chuyện"*) & ký biên bản 0đ với 10–15 điểm *Đối tác Văn hóa Sáng lập* Đợt 1 (bảo tàng/CLB dùng `PUBLIC_LANDMARK`; cafe/homestay đặt QR PDF `0đ` trỏ truyện khu phố). | Đạt **Cổng A** (`≥150` chờ app, `≥30` chuyện gửi về hoặc `≥3` video >10k views); 0 giao dịch tiền. |
| **2** | **W1–W8** (`Founder` + `@tech-lead` + `@pmo-lead`) | Cập nhật `docs/07:L58` (Hộ chiếu riêng tư), `docs/06`/`06a` (bảng P0 `account_cleanup_outbox`, `GET /places/search`, `PATCH/DELETE /stories/:id`), gắn banner WebView Zalo/FB, vá `QC-BASE-01`, lập Công ty TNHH MTV (`6312/6311`, kiểm điều kiện NĐ 20/2026), nộp Mẫu 20 + Hồ sơ Giấy phép MXH + DPIA/CTIA Cục A05 (đối khớp đủ nhà cung cấp thực tế gồm `TD-26` biểu mẫu & `TD-32` cloud fallback). | Xanh toàn bộ test tự động (`pnpm lint`, `pnpm test`, `pnpm check:restricted`, `pnpm check:deps`); xác minh 0 SDK tiền/quảng cáo trong 7 `package.json`; có Mẫu 21. |
| **3** | **W7–W12** (`Founder` + `@qc-lead`) | Beta kín ≥50 người (4 tuần), hoàn thiện 300 truyện mồi phủ 34 tỉnh/thành (2 cụm dày HN & TP.HCM), xác nhận 7 ảnh chụp Hoàng Sa/Trường Sa zoom 4–16 trên máy thật (`TD-04`, `TD-05`). | Đạt **Cổng B** (phiên không lỗi `≥99%`, `≥60%` mở khóa truyện đầu tiên); phát hành công khai Phase 1A (0đ doanh thu). |
| **4** | **G + 3→6 tuần (Phase 1A.1)** (`@product-lead` + `@tech-lead` + `@data-lead`) | Cập nhật `docs/04`/`06`/`06a`/`13` & `business-rules.ts`; phát hành *Mồi Giữ Lửa* (`15` Đốm Lửa) và *Hồ Sơ Nhiều Kỳ* (2–5 kỳ); tối ưu D7 lên `≥25%` và D30 lên `≥10%`. | Đạt **Cổng C** (`≥2.000 MAU`, `D30 ≥8%`, `≥30` tác giả cộng đồng) **và** cầm tay **Giấy phép MXH**. |
| **5** | **Hậu Cổng C (Phase 1B)** (`Founder` + `@pmo-lead` + `@tech-lead`) | Cập nhật `docs/02/04/06/06a/09/11/14`; opt-in Apple/Google 15%; cập nhật CTIA (RevenueCat/AdMob); bật Xu Vàng/VIP/Mời trà/Gói Nhiều Kỳ/Ngọc Kể; chuyển đổi 10 đối tác cafe 1A sang **Trạm Nghe Kể Phố Cổ Văn bản** (`490k/th`, gắn nhãn *"Được tài trợ..."*). | Hòa vốn OpEx ngay tại mốc **`2.000 MAU + 10 Trạm`** (`+1,35–1,59tr/th`); tỷ lệ hoàn tiền `<2%`; đối soát Quỹ VIP khớp tới từng Ngọc. |
| **6** | **Hậu Cổng D (Phase 1.5 & 2)** (`@ai-lead` + `@tech-lead` + `Founder`) | Sinh batch Audio Podcast TTS (`VieNeu-TTS-v3-Turbo` 48 kHz, `-16 LUFS`, `145–165 wpm`, AAC-LC `.m4a` trên Private R2 qua `GET /stories/:id/audio-url`) gộp VIP & nâng cấp audio cho các Trạm Nghe Kể; mở *Audio Walking Tour Pass* (IAP) và nhân rộng 30–45 *Trạm Nghe Kể* + gói DMO/CMAP (`cmap.vn`). | Đạt `≥10.000 MAU + 45 Trạm` → lãi ròng **`25,55–30,06 triệu đ/tháng`** (vượt 100% lương Founder ở cả 2 mức thuế `0%` & `15%`). |
