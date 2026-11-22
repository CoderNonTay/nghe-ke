import { describe, expect, it } from "vitest";
import { BUSINESS_RULES as R } from "../src/business-rules.js";

/**
 * Ảnh chụp bảng hằng số nghiệp vụ ở docs/04-prd-dac-ta-san-pham.md mục 7 (docs/15 S0-01).
 * Muốn đổi một con số: sửa PRD trước, rồi sửa business-rules.ts VÀ dòng tương ứng ở đây.
 */
describe("@nghe-ke/shared — business-rules khớp PRD mục 7", () => {
  it("Phase 1A", () => {
    expect({
      // Tỷ lệ đọc thử: 20%, tối thiểu 80 từ, tối đa 300 từ, không quá 50% truyện (PRD 2.1)
      preview: [R.PREVIEW_RATIO, R.PREVIEW_MIN_WORDS, R.PREVIEW_MAX_WORDS, R.PREVIEW_MAX_STORY_FRACTION],
      // Độ dài truyện 250–2.500 từ (Phân hệ 5)
      storyWords: [R.STORY_MIN_WORDS, R.STORY_MAX_WORDS],
      // Bán kính địa danh công cộng: 100 m (phường), 300 m (xã, đặc khu) (1.2)
      landmarkRadius: [R.PUBLIC_LANDMARK_RADIUS_WARD_M, R.PUBLIC_LANDMARK_RADIUS_COMMUNE_M],
      // Vùng mờ: lệch 80–200 m / bán kính 200–500 m, mặc định 300 m; điểm gốc cách mép ≥ 50 m (1.2)
      fuzzy: [R.FUZZY_OFFSET_MIN_M, R.FUZZY_OFFSET_MAX_M, R.FUZZY_RADIUS_MIN_M, R.FUZZY_RADIUS_MAX_M, R.FUZZY_RADIUS_DEFAULT_M, R.FUZZY_SAFETY_MARGIN_M],
      // Bù sai số GPS +30 m; độ chính xác tối đa 100 m (1.3)
      gps: [R.GPS_ACCURACY_BUFFER_M, R.GPS_MAX_ACCEPTED_ACCURACY_M],
      // Vận tốc: > 5 km và > 150 km/h; cách ≥ 2 giờ thì tới 900 km/h (1.3)
      velocity: [R.VELOCITY_CHECK_MIN_DISTANCE_KM, R.VELOCITY_MAX_GROUND_KMH, R.VELOCITY_FLIGHT_MIN_ELAPSED_HOURS, R.VELOCITY_MAX_FLIGHT_KMH],
      // 20 truyện mỗi lần quét; 30 truyện bỏ túi miễn phí mỗi ngày (1.3)
      scan: [R.SCAN_NEARBY_LIMIT, R.DAILY_FREE_POCKET_LIMIT],
      // Giá mở khóa 20 Đốm Lửa; trần 300; quà chào mừng +40 (Phân hệ 4)
      domLua: [R.UNLOCK_PRICE_DOM_LUA, R.DOM_LUA_BALANCE_CAP, R.WELCOME_BONUS_DOM_LUA],
      // Mời bạn +40 / 10 bạn mỗi tháng / nhập mã trong 7 ngày; Người Khai Mở +30 (Phân hệ 4)
      referral: [R.REFERRAL_REWARD_DOM_LUA, R.REFERRAL_MONTHLY_INVITE_LIMIT, R.REFERRAL_CODE_WINDOW_DAYS],
      pioneer: R.PIONEER_REWARD_DOM_LUA,
      // Nhiệm vụ: điểm danh +5, chuỗi 7 ngày +25, đọc trọn +5, chia sẻ +5, bỏ túi +10, quảng cáo +10 × 5 (Phân hệ 4)
      quests: [R.QUEST_DAILY_CHECKIN_REWARD, R.QUEST_STREAK_7_REWARD, R.QUEST_STREAK_LENGTH_DAYS, R.QUEST_READ_COMPLETE_REWARD, R.QUEST_SHARE_CARD_REWARD, R.QUEST_WALK_BY_SCAN_REWARD, R.QUEST_REWARDED_AD_REWARD, R.QUEST_REWARDED_AD_DAILY_LIMIT],
      // 3 truyện/ngày; 10 bình luận/giờ; 3 báo cáo để tự ẩn bình luận (Phân hệ 3, 5)
      posting: [R.DAILY_STORY_SUBMISSION_LIMIT, R.HOURLY_COMMENT_LIMIT, R.COMMENT_AUTO_HIDE_REPORT_COUNT],
      // Báo cáo khẩn "liên quan đến tôi": 3/ngày; bị bác 2 lần thì mất quyền tự ẩn (Phân hệ 3)
      urgentReports: [R.URGENT_REPORTS_PER_DAY, R.URGENT_REPORT_DISMISSALS_TO_REVOKE],
      // Mốc huy hiệu Người Giữ Lửa: 1 / 5 / 20 truyện (Phân hệ 3)
      keeperBadges: R.KEEPER_BADGE_THRESHOLDS,
      // 3 lần gửi OTP mỗi số mỗi ngày; tuổi tối thiểu 16; chờ dùng lại SĐT sau xóa 30 ngày (Phân hệ 6)
      account: [R.DAILY_OTP_PER_PHONE_LIMIT, R.MINIMUM_USER_AGE, R.DELETED_PHONE_COOLDOWN_DAYS],
      // Hạn kiểm duyệt 24 giờ; dự phòng cloud sau 30 phút (Phân hệ 5)
      moderation: [R.MODERATION_SLA_HOURS, R.MODERATION_FALLBACK_AFTER_MINUTES],
      // Đọc trọn vẹn: cuộn hết + ≥ 40% thời gian ước tính, tối thiểu 60 giây; tốc độ 200 từ/phút (2.3)
      reading: [R.COMPLETE_READ_MIN_DWELL_RATIO, R.COMPLETE_READ_MIN_DWELL_SECONDS, R.READING_SPEED_WPM],
    }).toEqual({
      preview: [0.2, 80, 300, 0.5],
      storyWords: [250, 2500],
      landmarkRadius: [100, 300],
      fuzzy: [80, 200, 200, 500, 300, 50],
      gps: [30, 100],
      velocity: [5, 150, 2, 900],
      scan: [20, 30],
      domLua: [20, 300, 40],
      referral: [40, 10, 7],
      pioneer: 30,
      quests: [5, 25, 7, 5, 5, 10, 10, 5],
      posting: [3, 10, 3],
      urgentReports: [3, 2],
      keeperBadges: [1, 5, 20],
      account: [3, 16, 30],
      moderation: [24, 30],
      reading: [0.4, 60, 200],
    });
  });

  it("Phase 1B (chỉ hằng số, không có SDK hay giao diện ở 1A)", () => {
    expect({
      // Giá mở khóa bằng Xu: 10 (tiêu chuẩn), 20 (tuyển chọn) (3.2)
      xu: [R.UNLOCK_PRICE_XU_STANDARD, R.UNLOCK_PRICE_XU_PREMIUM],
      // Tỷ lệ chia từ Xu và Mời trà: 50% (sáng lập 60%); Quỹ VIP 40% doanh thu ròng từng hội viên (3.3, 3.4)
      royalty: [R.ROYALTY_SHARE_STANDARD, R.ROYALTY_SHARE_FOUNDING_CREATOR, R.VIP_POOL_SHARE_PER_MEMBER],
      // 1 Ngọc = 100 đ; rút tối thiểu 2.000 Ngọc; giữ 14 ngày (3.1, 3.4)
      payout: [R.NGOC_KE_VND_VALUE, R.MIN_PAYOUT_NGOC_KE, R.ROYALTY_HOLD_DAYS],
      // Khấu trừ 10% thuế TNCN khi chi trả từ 5.000.000 đ/lần (docs/09 mục 7)
      tax: [R.PIT_WITHHOLDING_THRESHOLD_VND, R.PIT_WITHHOLDING_RATE],
    }).toEqual({
      xu: [10, 20],
      royalty: [0.5, 0.6, 0.4],
      payout: [100, 2000, 14],
      tax: [5_000_000, 0.1],
    });
  });

  it("các ràng buộc nội tại giữa hằng số", () => {
    // Độ lệch vùng mờ lớn nhất luôn để điểm gốc nằm trong bán kính nhỏ nhất
    expect(R.FUZZY_OFFSET_MAX_M).toBeLessThanOrEqual(R.FUZZY_RADIUS_MAX_M - R.FUZZY_SAFETY_MARGIN_M);
    expect(R.FUZZY_OFFSET_MIN_M).toBeLessThan(R.FUZZY_RADIUS_MIN_M - R.FUZZY_SAFETY_MARGIN_M);
    // Một ngày nhiệm vụ miễn phí ở Phase 1A (không quảng cáo) đủ mở ít nhất một truyện
    const dailyFree = R.QUEST_DAILY_CHECKIN_REWARD + R.QUEST_READ_COMPLETE_REWARD + R.QUEST_SHARE_CARD_REWARD + R.QUEST_WALK_BY_SCAN_REWARD;
    expect(dailyFree).toBeGreaterThanOrEqual(R.UNLOCK_PRICE_DOM_LUA);
    expect(R.WELCOME_BONUS_DOM_LUA).toBeGreaterThanOrEqual(R.UNLOCK_PRICE_DOM_LUA);
    expect(R.DOM_LUA_BALANCE_CAP % R.UNLOCK_PRICE_DOM_LUA).toBe(0);
  });
});
