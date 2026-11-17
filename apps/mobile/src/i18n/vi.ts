/**
 * Chuỗi hiển thị tiếng Việt tập trung một nơi (docs/10 Mục 5).
 * LƯU Ý QUY TẮC 6 & 7: Không dùng "63 tỉnh/thành" hay "quận/huyện"; không hiện giao diện tiền thật ở Phase 1A.
 */
export const VI_STRINGS = {
  appName: "Nghe Kể",
  tabs: {
    map: "Bản Đồ",
    feed: "Dòng Chảy",
    compose: "Kể Chuyện",
    pocket: "Túi Ký Ức",
    profile: "Hồ Sơ", // docs/07 mục 2: Tab 5 — Hồ Sơ, Ví & Studio Tác Giả (Hộ chiếu Vùng Đất nằm bên trong)
  },
  locationPrompt: {
    title: "Khám phá chuyện kể quanh bước chân bạn",
    body: "Cho phép Nghe Kể xác định vị trí để mở khóa MIỄN PHÍ các câu chuyện quanh bạn. Vị trí của bạn không bao giờ bị hiển thị công khai và không lưu lịch sử di chuyển.",
    acceptButton: "Đồng ý khám phá",
    weakSignal: "Tín hiệu định vị đang yếu. Bạn thử ra chỗ thoáng hơn nhé.",
    unverifiedLocation:
      "Chưa xác nhận được vị trí của bạn lần này. Bạn vẫn có thể mở truyện bằng Đốm Lửa.",
  },
  emptyNearby:
    "Vùng đất dưới chân bạn vẫn đang giữ kín bí mật của riêng mình. Hãy trở thành Người Khai Mở Đầu Tiên của vùng đất này (+30 Đốm Lửa khi bài được duyệt)!",
} as const;
