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

## Môi trường

- Toàn bộ TypeScript: Expo (mobile), NestJS (API), Next.js (web, admin), worker Node gọi Ollama.
- PostgreSQL + PostGIS + pgvector; migration là SQL thuần.
- Tên trong code bằng tiếng Anh; chuỗi hiển thị bằng tiếng Việt.
- Mã nguồn phải nằm ở đường dẫn không dấu, ngoài OneDrive (xem `docs/10` mục 3).
