# Nghe Kể — Ngữ cảnh cho AI Agent

Nghe Kể là mạng xã hội kể chuyện gắn với địa điểm ở Việt Nam: bản đồ truyện, đọc thử 20%, mở khóa miễn phí khi đến tận nơi (GPS) hoặc từ xa bằng điểm thưởng. Một người phát triển cùng AI Agents.

## Đọc gì trước khi làm

| Cần biết | Đọc |
| :--- | :--- |
| Luật nghiệp vụ, con số, tiêu chí nghiệm thu | `docs/04-prd-dac-ta-san-pham.md` (mục 7 là bảng hằng số) |
| Công nghệ đã chốt, cấu trúc repo, quy ước, test bắt buộc | `docs/10-quyet-dinh-ky-thuat-va-quy-uoc.md` |
| Tên bảng, cột, ràng buộc | `docs/06a-schema-postgresql.sql`, giải thích ở `docs/06-…` |
| Việc của từng Sprint (mã `S<n>-<nn>`) & thiết kế code chi tiết | `docs/08-ke-hoach-trien-khai-sprint-va-kiem-thu.md`, `docs/15-ke-hoach-code-chi-tiet.md` |
| Kế hoạch Go-Live, cấu hình VPS Việt Nam, duyệt Store & Rollback | `docs/16-ke-hoach-golive-chi-tiet.md` |
| Kiểm duyệt: ngưỡng, prompt, rubric | `docs/11-chinh-sach-noi-dung-va-rubric-kiem-duyet.md` |
| Giao diện, lời nhắn & nguồn tile bản đồ | `docs/07-thiet-ke-ui-ux-va-luong-man-hinh.md`, `docs/10a-danh-gia-nguon-tile-ban-do.md` |
| Ràng buộc pháp lý & quy trình tự làm thủ tục 100% | `docs/09-phap-ly-va-tuan-thu.md`, `docs/09a-so-tay-tu-lam-thu-tuc-phap-ly.md` |
| Việc tồn đọng, việc phát sinh, việc chờ quyết | `CHECKLIST-TON-DONG.md` |

Mục lục đầy đủ và bảng "tài liệu nào quyết định khi mâu thuẫn" ở `docs/00-…`.

## Quy tắc không được phá

1. **Tài liệu trước, code sau.** Muốn đổi hành vi so với tài liệu thì sửa tài liệu trước và nói rõ với người dùng.
2. **Không bao giờ để lộ** tọa độ gốc (`story_locations_private`), toàn văn truyện chưa mở khóa (`story_bodies`), số điện thoại. Hai bảng trên chỉ được đọc trong service mở khóa và service kiểm duyệt.
3. **Mọi thay đổi số dư đi qua hàm `wallet_apply`** kèm khóa chống trùng. Không `UPDATE wallets` trực tiếp.
4. **Hằng số nghiệp vụ** lấy từ `packages/shared/src/business-rules.ts`, khớp PRD mục 7. Không viết số trực tiếp trong code.
5. **Không lưu lịch sử vị trí người dùng.** Chỉ có một dòng "lần quét gần nhất" cho mỗi người.
6. **Phase 1A không có tiền thật**: không cài SDK thanh toán hay quảng cáo, không hiện giao diện Xu Vàng, VIP, Ngọc Kể.
7. **Việt Nam có 34 tỉnh/thành và không còn cấp huyện.** Không dùng "63 tỉnh thành", "quận/huyện" trong dữ liệu hay giao diện.
8. **Bản đồ** luôn hiển thị quần đảo Hoàng Sa và Trường Sa.
9. Phần liên quan tới số dư, mở khóa, vùng mờ, cắt đoạn đọc thử, quyền đọc nội dung **phải có test tự động** (danh sách ở `docs/10` mục 6).
10. **Ảnh người dùng tải lên đi qua API** để mã hóa lại và xóa EXIF/GPS trước khi lưu; không cấp URL cho client tải thẳng lên R2.
11. **Endpoint đặt đúng tên ở `docs/06` mục 5.** Cần endpoint mới thì thêm vào `docs/06` trước.
12. **Luôn cập nhật `CHECKLIST-TON-DONG.md`.** Đọc file này khi bắt đầu phiên. Xong một việc `TD-xx` (đã kiểm chứng) thì đánh dấu `[x]` kèm ngày ngay trong cùng commit. Phát sinh việc mới, việc làm dở hoặc việc chờ quyết thì thêm dòng với mã `TD-xx` kế tiếp. Chi tiết ở phần "Quy tắc dùng file này" đầu file.

## Hai Agent phối hợp ngang hàng

Repo này có hai Agent ngang hàng, không ai là trưởng: **Claude** (Claude Code, Opus) và **Antigravity** (Gemini 4 Neon XHigh; khi hết quota thì dùng Argon High). Chỉ hai Agent này được nhận việc và review lẫn nhau. Không giao cho `auto`, Ollama, FreeLLM hay model Flash/Sonnet/Haiku. Antigravity phải chạy model Gemini, không chạy model Claude, để hai bên thật sự có hai góc nhìn.

1. **Nhận việc.** Mỗi bên nhận một việc `TD-xx` (hoặc `S<n>-<nn>`) riêng, không trùng file với việc của bên kia. Ghi vào dòng của việc đó trong `CHECKLIST-TON-DONG.md`: `· *Đang làm:* Claude, nhánh claude/TD-xx` (hoặc `Antigravity, nhánh agy/TD-xx`).
2. **Giao việc cho bên kia** qua agent-hub: `hub_assign` với `projectPath: c:\dev\nghe-ke`, `agent: claude` hoặc `antigravity` (không dùng `auto`), `fallback` chỉ ghi lại chính agent đó, ví dụ `["antigravity"]` (để trống thì hub tự thêm agent khác vào làm thay), `owner` là tên mình, `write: true` cho việc sửa code, `acceptanceCommand` là lệnh test của phần đó. Bên nhận việc qua hub không chạy được lệnh, hub tự chạy `acceptanceCommand`.
3. **Review chéo.** Làm xong, gửi cho bên kia bằng `hub_assign` với `write: false`, kèm: mã việc, tiêu chí "Xong khi", toàn bộ `git diff main...<nhánh>` (Antigravity review trong sandbox trống, không đọc được repo; diff quá 40.000 ký tự thì chia theo nhóm file) và yêu cầu soi theo: đúng nghiệp vụ và tài liệu, 12 quy tắc ở trên, test bắt buộc ở `docs/10` mục 6, phần còn thiếu, chỗ nên làm gọn.
4. **Bên review trả lời** theo ba mức: **Phải sửa** (sai, phá quy tắc, thiếu test bắt buộc) · **Nên sửa** · **Gợi ý**. Mỗi ý ghi file, dòng, lý do.
5. **Bên làm phản hồi từng ý**: đã sửa, hoặc không sửa kèm lý do. Có sửa thì gửi review vòng 2.
6. **Tối đa 2 vòng review, rồi tự chốt.** Hết 2 vòng mà còn bất đồng thì chốt theo thứ tự: (a) tài liệu nói gì làm nấy (khi tài liệu mâu thuẫn nhau thì theo bảng ưu tiên ở `docs/00`); (b) tài liệu không nói thì chọn cách an toàn hơn, dễ hoàn tác hơn, ít code hơn; (c) vẫn ngang nhau thì bên làm việc đó quyết. Ghi ý kiến không được chọn vào commit message, không tranh luận tiếp.
7. **Hai Agent tự quyết, không hỏi Founder giữa chừng.** Founder chỉ xem sản phẩm cuối. Không dùng `hub_plan_*` vì luồng đó bắt Founder duyệt trên web. Chỉ dừng lại hỏi Founder khi việc thuộc loại `Ai: Founder` trong checklist (tiền, tài khoản, pháp lý, máy thật) hoặc khi phải đổi luật nghiệp vụ trong `docs/04`.
8. **Gộp và bàn giao.** Cả hai bên đồng ý và test xanh thì bên làm việc tự gộp nhánh của mình vào nhánh đang làm chung. Không tự đẩy lên remote, không gộp vào `main`; phần đó Founder làm sau khi xem sản phẩm. Cuối mỗi phiên, ghi một mục `handoff` vào shared-memory (scope `project:c:\dev\nghe-ke`): đã xong gì, nhánh nào, còn vướng gì, những chỗ hai bên từng bất đồng và đã chốt ra sao.

## Môi trường

- Toàn bộ TypeScript: Expo (mobile), NestJS (API), Next.js (web, admin), worker Node gọi Ollama.
- PostgreSQL + PostGIS + pgvector; migration là SQL thuần.
- Tên trong code bằng tiếng Anh; chuỗi hiển thị bằng tiếng Việt.
- Mã nguồn phải nằm ở đường dẫn không dấu, ngoài OneDrive (xem `docs/10` mục 3).
