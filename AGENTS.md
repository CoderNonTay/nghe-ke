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
| Giao diện, màu sắc & luật chống AI slop (nguồn chân lý duy nhất) | `docs/DESIGN_RULES.md`, `docs/07-thiet-ke-ui-ux-va-luong-man-hinh.md`, `docs/10a-danh-gia-nguon-tile-ban-do.md` |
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

## Quy trình thiết kế giao diện (Khóa theo `docs/DESIGN_RULES.md`)

Toàn bộ skill UI/UX cũ, rule thiết kế mặc định trước đây và các quy tắc animation học từ `suite.vita.day` đã được **gỡ bỏ / vô hiệu hóa** ngày 2026-12-30.

1. **Nguồn chân lý duy nhất:** Mọi màn hình Mobile (`apps/mobile`) và Web (`apps/web` `/demo`) tuân thủ tuyệt đối [`docs/DESIGN_RULES.md`](docs/DESIGN_RULES.md).
2. **Nguyên tắc:** **Xóa bớt để rõ ràng, không cộng dồn.** Dừng thêm tính năng mới và dừng nhồi hiệu ứng animation.
3. **Chế độ mặc định:** Giấy Dó (`#F6F1E7`, bề mặt `#FDFBF7` / `#EFE8DA`, chữ `#1E1915` / `#6B6056`, nhấn `#9E3B28`); Đêm Phố Cổ dùng tông nâu mực / gỗ mun ấm (`#14110F` / `#1D1815` / `#C98A3A`), cấm slate/navy và cấm `#F59E0B`.
4. **Kiểm định trực quan:** Chụp ảnh kiểm chứng các màn hình lõi và đối chiếu trực tiếp checklist trong `docs/DESIGN_RULES.md` trước khi báo xong.

## Điều phối đa luồng: Antigravity (3 luồng Gemini) & Claude (Sonnet / Opus)

Antigravity có hạn mức (quota) dồi dào hơn nên đảm đương **phần lớn khối lượng công việc và chạy nhiều luồng song song**, còn Claude được phân tầng rõ để **giữ góc nhìn độc lập khác họ model mà không đốt quota Opus**:

| Agent | Model & Effort | Vai trò trong luồng làm việc |
| :--- | :--- | :--- |
| **Antigravity — Luồng 1 (Chính / Điều phối)** | `gemini-4-neon-xhigh` (Neon Extra High) | Phiên điều phối chính trong IDE và luồng code lõi: triển khai tính năng khó nhiều file, sửa lỗi phức tạp, tổng hợp kết quả và gộp nhánh. |
| **Antigravity — Luồng 2 (Kiến trúc & Phản biện sâu)** | `gemini-4-carbon-high` (Carbon High) | Đào sâu dài hơi, thiết kế kiến trúc, review đối kháng (*adversarial verification*), soi 12 quy tắc bắt buộc, bảo mật và biên lỗi tinh vi. |
| **Antigravity — Luồng 3 (Song song độc lập)** | `gemini-4-argon-high` (Argon High) | Gánh việc độc lập chạy song song để không nghẽn Neon/Carbon: viết test, dựng bộ đề/fixture, rà tài liệu/UI/lint, đóng góp góc nhìn thứ 3 khi bàn luận. |
| **Claude — Tầng việc khó (mặc định của Claude)** | `sonnet` + `effort: high` (`HUB_CLAUDE_MODEL=sonnet`, `HUB_CLAUDE_EFFORT=high`) | Làm những việc khó độc lập (không trùng file) và review chéo độc lập các thay đổi quan trọng, phản biện trực tiếp với 3 luồng Gemini. |
| **Claude — Tầng suy luận bậc cao (dùng có chọn lọc)** | `opus` + `effort: high` (hoặc `xhigh`) | **Chỉ gọi khi thật sự cần suy luận đỉnh cao**: thiết kế/rà lỗi kiến trúc cốt lõi (số dư `wallet_apply`, đồng thời/concurrency, bảo mật tọa độ & toàn văn, cơ chế kiểm duyệt), chốt tranh luận lớn khi Antigravity và Sonnet còn bất đồng, hoặc kiểm tra rủi ro nghiêm trọng trước mốc lớn. **Không dùng Opus cho việc thường hay review nhỏ.** |

Không giao việc code/review chính cho `auto`, Ollama, FreeLLM hay model Flash/Haiku. Antigravity chỉ chạy model Gemini, không chạy model Claude.

1. **Chia luồng & nhận việc song song.** Có thể mở đồng thời tối đa 3 phiên Antigravity (`gemini-4-neon-xhigh`, `gemini-4-carbon-high`, `gemini-4-argon-high`) cộng phiên Claude (`sonnet` hoặc `opus`) qua `agent-hub` (`HUB_PER_AGENT_LIMIT=4`). Mỗi luồng sửa code (`write: true`) phải nhận một việc `TD-xx` / `S<n>-<nn>` hoặc phạm vi `filesGlob` **không trùng file** với luồng khác. Ghi vào `CHECKLIST-TON-DONG.md`: `· *Đang làm:* <Agent/Model>, nhánh <nhánh>`.
2. **Gọi đúng tầng model qua `agent-hub`.** Dùng `hub_assign` với `projectPath: c:\dev\nghe-ke`, `agent: "antigravity"` hoặc `"claude"` (không dùng `"auto"`), `model` chỉ rõ luồng (`gemini-4-neon-xhigh` | `gemini-4-carbon-high` | `gemini-4-argon-high` | `sonnet` | `opus`), `effort` cho Claude (`high`, chỉ nâng `xhigh` cho Opus khi thật cần), `fallback: [<chính agent đó>]` (để trống thì hub tự đẩy sang agent khác), `owner` là tên phiên gọi, `write: true` + `filesGlob` + `acceptanceCommand` cho việc sửa code. Khi bỏ trống `model`, Antigravity tự đi theo `HUB_AGY_MODEL=gemini-4-neon-xhigh,gemini-4-carbon-high,gemini-4-argon-high`, còn Claude mặc định dùng `sonnet` (`high`).
3. **Bàn luận đa góc nhìn & review chéo.** Các luồng tự do bàn luận, phản biện phương án trước khi code hoặc review diff sau khi code (`write: false`, gửi kèm mã việc, tiêu chí "Xong khi", toàn bộ `git diff`; lưu ý Antigravity chạy qua hub ở sandbox trống nên phải dán đủ diff/ngữ cảnh; diff quá 40.000 ký tự thì chia theo nhóm file). Soi theo: đúng nghiệp vụ và tài liệu, 12 quy tắc ở trên, test bắt buộc ở `docs/10` mục 6, phần còn thiếu, chỗ nên làm gọn.
4. **Phản biện theo ba mức:** **Phải sửa** (sai, phá quy tắc, thiếu test bắt buộc) · **Nên sửa** · **Gợi ý**. Mỗi ý ghi file, dòng, lý do.
5. **Phản hồi từng ý:** đã sửa, hoặc không sửa kèm lý do. Có sửa thì gửi review vòng 2.
6. **Tối đa 2 vòng bàn luận/review, rồi tự chốt.** Hết 2 vòng mà các luồng còn bất đồng (có thể gọi Claude Opus phân xử nếu là quyết định kiến trúc/bảo mật lớn) thì chốt theo thứ tự: (a) tài liệu nói gì làm nấy (mâu thuẫn thì theo bảng ưu tiên ở `docs/00`); (b) tài liệu không nói thì chọn cách an toàn hơn, dễ hoàn tác hơn, ít code hơn; (c) vẫn ngang nhau thì phiên đang phụ trách chính việc đó quyết. Ghi ý kiến không được chọn vào commit message, không tranh luận kéo dài.
7. **Tự quyết trong phạm vi kỹ thuật, không hỏi Founder giữa chừng.** Founder chỉ xem sản phẩm cuối hoặc duyệt các điểm chốt quan trọng. Không dùng `hub_plan_*` nếu không muốn chờ duyệt web. Chỉ dừng lại hỏi Founder khi việc thuộc loại `Ai: Founder` trong checklist (tiền, tài khoản, pháp lý, máy thật), khi phải đổi luật nghiệp vụ trong `docs/04`, hoặc khi cần Founder duyệt một kết quả/lựa chọn cụ thể. **Mỗi khi cần Founder duyệt hoặc kiểm tra**, agent phải:
   - Ghi và gửi ngay thẻ duyệt chuẩn hóa qua Vinno bằng `node C:\Users\phung\.openclaw\workspace\scripts\vinno-hub.mjs request-review --ref "<TD-xx|mục>" --title "..." --why "..." --check "..." --where "..." --option "..." --source "<agent>"` (để Telegram & lệnh `vinno-hub.mjs review` hiển thị rõ 4 phần: *Việc gì · Cụ thể cần kiểm tra/quyết định gì · Mở xem/làm ở đâu · Phương án chọn/cách phản hồi*);
   - Trình bày đúng cấu trúc 4 phần đó trong câu trả lời cho Founder, không viết chung chung;
   - Sau khi Founder phản hồi, đóng phiếu bằng `node C:\Users\phung\.openclaw\workspace\scripts\vinno-hub.mjs resolve-review <REV-xx> --status <approved|changes_requested> --note "..."`.
8. **Gộp và bàn giao.** Cả hai phía đồng ý và test xanh thì phiên điều phối (Antigravity IDE hoặc Claude Code, có quyền chạy git/test) tự gộp worktree/nhánh vào nhánh đang làm chung. Không tự đẩy lên remote, không gộp vào `main`; phần đó Founder làm sau khi xem sản phẩm. Cuối mỗi phiên, ghi một mục `handoff` vào shared-memory (scope `project:c:\dev\nghe-ke`): đã xong gì, các luồng nào đã tham gia, nhánh nào, còn vướng gì, chỗ bất đồng đã chốt ra sao.

## Môi trường

- Toàn bộ TypeScript: Expo (mobile), NestJS (API), Next.js (web, admin), worker Node gọi Ollama.
- PostgreSQL + PostGIS + pgvector; migration là SQL thuần.
- Tên trong code bằng tiếng Anh; chuỗi hiển thị bằng tiếng Việt.
- Mã nguồn phải nằm ở đường dẫn không dấu, ngoài OneDrive (xem `docs/10` mục 3).
