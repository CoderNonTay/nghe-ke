import { ERROR_HTTP_STATUS, type ErrorCode } from "@nghe-ke/shared";

/**
 * Bảng dịch 19 mã lỗi chuẩn của API sang tiếng Việt (docs/06 mục 6, docs/07 mục 5.7, docs/15 S1-06).
 * - Không hiện mã lỗi kỹ thuật thô cho người dùng.
 * - Giọng điệu ấm áp, lịch sự, không buộc tội (đặc biệt ở LOCATION_NOT_TRUSTED).
 * - Tuân thủ Quy tắc 6 & 7: không nhắc tiền thật Phase 1B, không dùng "63 tỉnh/thành" hay "quận/huyện".
 */
export const ERROR_MESSAGES: Readonly<Record<ErrorCode, string>> = {
  UNAUTHENTICATED:
    "Phiên đăng nhập đã hết hạn. Bạn vui lòng đăng nhập lại để tiếp tục nhé.",
  FORBIDDEN: "Bạn chưa có quyền thực hiện thao tác này.",
  PHONE_VERIFICATION_REQUIRED:
    "Theo quy định về mạng xã hội tại Việt Nam, bạn cần xác thực số điện thoại để đăng truyện và bình luận.",
  POSTING_SUSPENDED:
    "Quyền đăng bài của tài khoản đang tạm dừng. Bạn vẫn có thể đọc truyện như bình thường.",
  STORY_LOCKED:
    "Hãy mở khóa câu chuyện này để đọc trọn vẹn và tham gia bàn luận sâu nhé.",
  NOT_FOUND:
    "Không tìm thấy nội dung bạn đang tìm — có thể truyện đã được gỡ hoặc tạm ẩn.",
  PHONE_ALREADY_USED: "Số điện thoại này đã được gắn với một tài khoản khác.",
  OUT_OF_RANGE:
    "Bạn đang ở ngoài bán kính mở khóa thực địa. Hãy tiến lại gần vùng kể chuyện hoặc mở từ xa bằng Đốm Lửa nhé.",
  LOCATION_NOT_TRUSTED:
    "Chưa xác nhận được vị trí của bạn lần này. Bạn vẫn có thể mở truyện bằng Đốm Lửa.",
  QUEST_ALREADY_CLAIMED: "Bạn đã nhận thưởng nhiệm vụ này trong hôm nay rồi.",
  QUEST_NOT_ELIGIBLE: "Bạn chưa hoàn thành đủ điều kiện cho nhiệm vụ này.",
  INSUFFICIENT_BALANCE:
    "Bạn chưa đủ Đốm Lửa để mở truyện này. Ghé Trạm Đốm Lửa làm vài nhiệm vụ nhỏ để nhận thêm nhé.",
  OTP_INVALID:
    "Mã xác thực chưa đúng hoặc đã hết hạn. Bạn kiểm tra lại hoặc yêu cầu gửi mã mới nhé.",
  IDEMPOTENCY_KEY_REQUIRED:
    "Yêu cầu chưa hợp lệ do thiếu mã chống trùng lặp. Bạn thử thao tác lại nhé.",
  VALIDATION_FAILED:
    "Một vài thông tin bạn nhập chưa đúng định dạng. Bạn kiểm tra lại giúp Nghe Kể nhé.",
  GPS_ACCURACY_TOO_LOW:
    "Tín hiệu định vị đang yếu. Bạn thử ra chỗ thoáng hơn nhé.",
  CONTENT_RULE_VIOLATION:
    "Một vài chi tiết trong nội dung chưa phù hợp quy tắc cộng đồng. Bạn xem gợi ý chỉnh sửa rồi gửi lại nhé.",
  RATE_LIMITED:
    "Bạn thao tác hơi nhanh một chút. Nghỉ vài giây rồi thử lại nhé.",
  DAILY_LIMIT_REACHED:
    "Bạn đã dùng hết lượt cho phép trong hôm nay. Hẹn bạn ngày mai tiếp tục nhé.",
};

export const NETWORK_ERROR_MESSAGE =
  "Không kết nối được tới máy chủ Nghe Kể. Bạn kiểm tra lại mạng rồi thử lại nhé.";

export const UNKNOWN_ERROR_MESSAGE =
  "Có chút trục trặc ngoài ý muốn. Bạn thử lại sau ít phút nhé.";

/** Kiểm tra một chuỗi có thuộc danh mục 19 mã lỗi chuẩn hay không. */
export function isKnownErrorCode(code: unknown): code is ErrorCode {
  return typeof code === "string" && Object.hasOwn(ERROR_HTTP_STATUS, code);
}

/**
 * Tra lời nhắn tiếng Việt thân thiện từ mã lỗi API.
 * Mã không thuộc bảng chuẩn luôn rơi về lời nhắn chung, không bao giờ lộ mã kỹ thuật thô.
 */
export function getErrorMessage(code: string | null | undefined): string {
  if (isKnownErrorCode(code)) {
    return ERROR_MESSAGES[code];
  }
  return UNKNOWN_ERROR_MESSAGE;
}
