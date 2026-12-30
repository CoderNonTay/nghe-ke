import {
  BUSINESS_RULES,
  type NarratorVoiceId,
  SOVEREIGNTY_LABELS,
  STORY_NARRATOR_VOICES,
  VIETNAM_FAMOUS_PLACES_CATALOG,
  VIETNAM_PROVINCES,
} from "@nghe-ke/shared";

export const LANDING_METRICS = {
  provincesCount: VIETNAM_PROVINCES.length,
  placesCount: VIETNAM_FAMOUS_PLACES_CATALOG.length,
  previewPercent: Math.round(BUSINESS_RULES.PREVIEW_RATIO * 100),
  lockedPercent: Math.round((1 - BUSINESS_RULES.PREVIEW_RATIO) * 100),
  previewMinWords: BUSINESS_RULES.PREVIEW_MIN_WORDS,
  previewMaxWords: BUSINESS_RULES.PREVIEW_MAX_WORDS,
  storyMinWords: BUSINESS_RULES.STORY_MIN_WORDS,
  storyMaxWords: BUSINESS_RULES.STORY_MAX_WORDS,
  fuzzyRadiusDefaultM: BUSINESS_RULES.FUZZY_RADIUS_DEFAULT_M,
  fuzzyOffsetMinM: BUSINESS_RULES.FUZZY_OFFSET_MIN_M,
  fuzzyOffsetMaxM: BUSINESS_RULES.FUZZY_OFFSET_MAX_M,
  unlockDomLuaPrice: BUSINESS_RULES.UNLOCK_PRICE_DOM_LUA,
  welcomeBonusDomLua: BUSINESS_RULES.WELCOME_BONUS_DOM_LUA,
  domLuaCap: BUSINESS_RULES.DOM_LUA_BALANCE_CAP,
  pocketCapPerScan: BUSINESS_RULES.SCAN_NEARBY_LIMIT,
  pocketCapPerDay: BUSINESS_RULES.DAILY_FREE_POCKET_LIMIT,
  streakDays: BUSINESS_RULES.QUEST_STREAK_LENGTH_DAYS,
  moderationSlaHours: BUSINESS_RULES.MODERATION_SLA_HOURS,
  minimumAge: BUSINESS_RULES.MINIMUM_USER_AGE,
  narratorVoicesCount: STORY_NARRATOR_VOICES.length,
  sovereigntyShort: SOVEREIGNTY_LABELS.map((item) => item.nameVi.replace(" (Việt Nam)", "")).join(
    " & ",
  ),
} as const;

export type HeroActionTone = "wisp" | "cinnabar" | "amber" | "indigo" | "bone";

export interface HeroRotatingAction {
  readonly id: string;
  readonly label: string;
  readonly ctaLabel: string;
  readonly ctaHref: string;
  readonly tone: HeroActionTone;
  readonly widgetFocus: "radar" | "excerpt" | "audio" | "passport";
}

export const HERO_ROTATING_ACTIONS: readonly HeroRotatingAction[] = [
  {
    id: "quy-thoai",
    label: "Nghe Quỷ Thoại",
    ctaLabel: "Vào Đài Quỷ Thoại",
    ctaHref: "/demo",
    tone: "wisp",
    widgetFocus: "audio",
  },
  {
    id: "do-pho-co",
    label: "Dò Phố Cổ",
    ctaLabel: "Mở Bản Đồ Đêm Nay",
    ctaHref: "/demo",
    tone: "cinnabar",
    widgetFocus: "radar",
  },
  {
    id: "pha-niem-phong",
    label: "Phá Niêm Phong",
    ctaLabel: "Thử Phá Ấn 0đ",
    ctaHref: "#khoi-dem",
    tone: "amber",
    widgetFocus: "excerpt",
  },
  {
    id: "mo-ho-chieu",
    label: "Mở Hộ Chiếu",
    ctaLabel: `Khám Phá ${LANDING_METRICS.provincesCount} Tỉnh`,
    ctaHref: "/demo",
    tone: "indigo",
    widgetFocus: "passport",
  },
  {
    id: "ke-chuyen-ma",
    label: "Kể Chuyện Ma",
    ctaLabel: "Góp Chuyện Vùng Đất",
    ctaHref: "#hoi-ong-ba",
    tone: "bone",
    widgetFocus: "excerpt",
  },
];

export interface HauntedBentoSpot {
  readonly id: string;
  readonly chipLabel: string;
  readonly placeHeading: string;
  readonly coordTag: string;
  readonly whisper: string;
  readonly voiceName: string;
  readonly categoryLabel: string;
}

export const HAUNTED_BENTO_SPOTS: readonly HauntedBentoSpot[] = [
  {
    id: "kim-ma",
    chipLabel: "300 Kim Mã · Hà Nội",
    placeHeading: "Ngã tư Kim Mã · Phường Ngọc Hà, TP. Hà Nội",
    coordTag: "Vùng mờ 300m · Canh Ba 02:17",
    whisper:
      "Tòa nhà gỗ lim đóng kín ba thập kỷ. Ai dừng dưới tán xà cừ sau hai giờ sáng thường nghe tiếng lật trang sổ cũ từ hành lang tầng hai vọng xuống.",
    voiceName: "Khánh Toàn · Bắc Nam",
    categoryLabel: "Truyền thuyết · Bí ẩn",
  },
  {
    id: "o-quan-chuong",
    chipLabel: "Ô Quan Chưởng · Hà Nội",
    placeHeading: "Cửa Đông Hà Môn · Phường Hoàn Kiếm, TP. Hà Nội",
    coordTag: "Vùng mờ 300m · Canh Hai 23:40",
    whisper:
      "Mưa phùn tháng Chạp hắt qua vòm gạch rêu cổ. Người bán trà khuya nói tiếng gõ cửa gỗ ba nhịp không bao giờ vang lên lần thứ tư.",
    voiceName: "Mỹ Vân · Bắc Nữ",
    categoryLabel: "Truyền thuyết · Bí ẩn",
  },
  {
    id: "truong-tien",
    chipLabel: "Cầu Trường Tiền · Huế",
    placeHeading: "Sáu vài mười hai nhịp · Sông Hương, TP. Huế",
    coordTag: "Vùng mờ 300m · Sương Sớm 01:05",
    whisper:
      "Làn sương trắng phủ kín mặt sông Hương. Dưới nhịp cầu thứ tư có tiếng khua mái chèo gỗ rất khẽ — nhưng soi đèn xuống chỉ thấy mặt nước lặng tờ.",
    voiceName: "Quang Sơn · Miền Trung",
    categoryLabel: "Truyền thuyết · Bí ẩn",
  },
  {
    id: "doi-thong",
    chipLabel: "Đồi Thông Đà Lạt · Lâm Đồng",
    placeHeading: "Ga cổ & dốc thông sương · Tỉnh Lâm Đồng",
    coordTag: "Vùng mờ 300m · Đêm Sương 00:50",
    whisper:
      "Tiếng bánh sắt nghiến trên đường ray răng cưa bỏ trống giữa đồi thông lạnh. Đứng đúng sân ga cũ, đèn dầu trên màn hình tự sáng ánh hổ phách.",
    voiceName: "Đức Trí · Nam Trầm",
    categoryLabel: "Văn hóa · Lịch sử",
  },
  {
    id: "cau-mong",
    chipLabel: "Cầu Mống · TP. HCM",
    placeHeading: "Rạch Bến Nghé · Trung tâm TP. Hồ Chí Minh",
    coordTag: "Vùng mờ 300m · Gió Sông 22:45",
    whisper:
      "Nhịp cầu thép xanh rêu thế kỷ XIX từng giữ lại bao lời hẹn của những chuyến đò đêm qua Chợ Lớn, nơi ánh đèn dầu in dài trên sóng nước.",
    voiceName: "Đức Trí · Nam Trầm",
    categoryLabel: "Chuyện phố phường",
  },
  {
    id: "truong-sa",
    chipLabel: "Hải Đăng Trường Sa",
    placeHeading: "Quần đảo Hoàng Sa & Trường Sa (Việt Nam)",
    coordTag: "Biển Đông · Trực Đèn 03:10",
    whisper:
      "Cuốn sổ trực đèn biển giữa mùa gió chướng ghi lại ngọn sáng giữ biển, dẫn lối tàu cá ngư dân về tránh sóng dữ ngoài khơi Biển Đông.",
    voiceName: "Mỹ Duyên · Miền Tây",
    categoryLabel: "Văn hóa · Lịch sử",
  },
];

export type RadarCategoryKey = "ALL" | "LEGEND_MYSTERY" | "CULTURE_HISTORY" | "STREET_LIFE";

export interface RadarLanternNode {
  readonly id: string;
  readonly title: string;
  readonly province: string;
  readonly category: Exclude<RadarCategoryKey, "ALL">;
  readonly x: number;
  readonly y: number;
  readonly distanceLabel: string;
  readonly freeReady: boolean;
}

export const RADAR_LANTERN_NODES: readonly RadarLanternNode[] = [
  {
    id: "n-hn",
    title: "300 Kim Mã · Canh Ba",
    province: "TP. Hà Nội",
    category: "LEGEND_MYSTERY",
    x: 42,
    y: 22,
    distanceLabel: "Cách 84m · Mở 0đ",
    freeReady: true,
  },
  {
    id: "n-lc",
    title: "Sương Trắng Ô Quy Hồ",
    province: "Tỉnh Lào Cai",
    category: "LEGEND_MYSTERY",
    x: 31,
    y: 13,
    distanceLabel: "Vùng mờ 300m",
    freeReady: false,
  },
  {
    id: "n-hue",
    title: "Mái Chèo Cầu Trường Tiền",
    province: "TP. Huế",
    category: "CULTURE_HISTORY",
    x: 54,
    y: 47,
    distanceLabel: "Cách 110m · Mở 0đ",
    freeReady: true,
  },
  {
    id: "n-dn",
    title: "Vạch Lũ Cột Lim Chùa Cầu",
    province: "TP. Đà Nẵng",
    category: "CULTURE_HISTORY",
    x: 59,
    y: 53,
    distanceLabel: "Vùng mờ 300m",
    freeReady: false,
  },
  {
    id: "n-dl",
    title: "Chuyến Tàu Cuối Đồi Thông",
    province: "Tỉnh Lâm Đồng",
    category: "LEGEND_MYSTERY",
    x: 56,
    y: 69,
    distanceLabel: "Vùng mờ 300m",
    freeReady: false,
  },
  {
    id: "n-sg",
    title: "Đò Đêm Rạch Bến Nghé",
    province: "TP. Hồ Chí Minh",
    category: "STREET_LIFE",
    x: 49,
    y: 77,
    distanceLabel: "Cách 65m · Mở 0đ",
    freeReady: true,
  },
  {
    id: "n-ct",
    title: "Ghe Thương Hồ Sông Hậu",
    province: "TP. Cần Thơ",
    category: "STREET_LIFE",
    x: 41,
    y: 85,
    distanceLabel: "Vùng mờ 300m",
    freeReady: false,
  },
];

export interface VoiceDeckEntry {
  readonly id: NarratorVoiceId;
  readonly label: string;
  readonly narratorName: string;
  readonly regionTag: string;
  readonly toneNote: string;
  readonly sampleQuote: string;
  readonly durationLabel: string;
  readonly bars: readonly number[];
}

const VOICE_EXTRA: Readonly<
  Record<
    NarratorVoiceId,
    {
      readonly sampleQuote: string;
      readonly durationLabel: string;
      readonly bars: readonly number[];
    }
  >
> = {
  "bac-nam": {
    sampleQuote:
      "“Đêm mưa phùn ấy, chiếc khóa đồng trước cổng 300 Kim Mã tự khẽ rung lên ba nhịp rồi lặng hẳn...”",
    durationLabel: "01:08",
    bars: [32, 64, 48, 86, 54, 92, 40, 74, 88, 52, 66, 94, 46, 70, 58, 36],
  },
  "bac-nu": {
    sampleQuote:
      "“Đi qua Ô Quan Chưởng lúc giao canh, đừng quay đầu nếu nghe có tiếng gọi tên mình sau làn mưa...”",
    durationLabel: "00:54",
    bars: [28, 52, 76, 62, 84, 44, 68, 90, 58, 72, 46, 82, 64, 48, 70, 34],
  },
  trung: {
    sampleQuote:
      "“Sương sông Hương đọng trên lan can cầu Trường Tiền, tiếng mái chèo khua rất đều từ bờ Bắc trôi sang...”",
    durationLabel: "01:04",
    bars: [36, 48, 62, 74, 56, 80, 68, 50, 76, 86, 54, 64, 72, 44, 58, 30],
  },
  "nam-tram": {
    sampleQuote:
      "“Chuyến tàu cuối rời ga cổ Đà Lạt trong màn sương trắng xóa, chỉ còn ánh đèn hổ phách hắt lên đồi thông...”",
    durationLabel: "01:12",
    bars: [44, 78, 60, 92, 70, 52, 88, 64, 96, 58, 74, 82, 50, 68, 46, 38],
  },
  "mientay-nu": {
    sampleQuote:
      "“Đèn dầu trên mũi ghe thương hồ lập lòe giữa rừng tràm, bà ngoại hạ giọng kể chuyện con nước năm cũ...”",
    durationLabel: "01:02",
    bars: [26, 46, 66, 54, 72, 82, 48, 64, 78, 60, 52, 74, 62, 42, 54, 28],
  },
};

export const VOICE_DECK_ENTRIES: readonly VoiceDeckEntry[] = STORY_NARRATOR_VOICES.map((voice) => ({
  id: voice.id,
  label: voice.label,
  narratorName: voice.narratorName,
  regionTag: voice.regionTag,
  toneNote: voice.toneNote,
  ...VOICE_EXTRA[voice.id],
}));

export interface WhisperTestimonial {
  readonly id: string;
  readonly topic: string;
  readonly quote: string;
  readonly readerName: string;
  readonly badge: string;
  readonly provinceCode: string;
  readonly provinceShort: string;
}

export const WHISPER_TESTIMONIALS: readonly WhisperTestimonial[] = [
  {
    id: "w-hn",
    topic: "Phá ấn 0đ giữa phố cổ",
    quote:
      "Đứng trước Ô Quan Chưởng gần nửa đêm, máy báo còn 40 thước là mở được 0 đồng. Lúc lớp sương 20% tan ra cùng giọng Khánh Toàn, tôi thật sự ngoái nhìn vòm gạch phía sau.",
    readerName: "Minh Quân",
    badge: "Triện Son Thực Địa",
    provinceCode: "01",
    provinceShort: "Hà Nội",
  },
  {
    id: "w-lc",
    topic: "Bỏ túi chuyện trong sương",
    quote:
      "Sương xuống trắng lối đi Sa Pa, máy rung nhẹ một nhịp khi bỏ túi xong chuyện cũ trong bản. Không ồn ào, không quảng cáo — như cầm cuốn dư địa chí còn hơi người.",
    readerName: "Thu Hà",
    badge: "Người Giữ Lửa",
    provinceCode: "15",
    provinceShort: "Lào Cai",
  },
  {
    id: "w-hue",
    topic: "Nghe Đài Quỷ Thoại bờ sông",
    quote:
      "Nghe giọng Quang Sơn đọc giai thoại bến đò đêm ngay lúc ngồi bờ Hương Giang nghe chuông Thiên Mụ. Chuyện vừa rợn gáy vừa thương đến lạ.",
    readerName: "Bảo Ngọc",
    badge: "Độc giả Cố Đô",
    provinceCode: "46",
    provinceShort: "TP. Huế",
  },
  {
    id: "w-dl",
    topic: "Đi trọn Cung Đường Đèn Lồng",
    quote:
      "Tôi đi hết bốn chặng Cung Đường Đà Lạt Trong Màn Sương trong một tối mưa phùn. Con triện Son Ta đóng lên ô tỉnh Lâm Đồng nhìn đã mắt thật sự.",
    readerName: "Hoàng Nam",
    badge: "11/34 tỉnh sáng đèn",
    provinceCode: "68",
    provinceShort: "Lâm Đồng",
  },
  {
    id: "w-sg",
    topic: "Quét quanh đây giữa lòng phố",
    quote:
      "Tưởng phố cũ quen từng viên gạch, ai ngờ bấm Quét quanh đây lên thấy tới sáu giai thoại trăm năm cách chỗ ngồi chưa đầy hai trăm thước.",
    readerName: "Thảo Vy",
    badge: "Chuyện phố phường",
    provinceCode: "79",
    provinceShort: "TP. HCM",
  },
  {
    id: "w-ct",
    topic: "Hỏi ông bà một chuyện",
    quote:
      "Hỏi bà nội một chuyện thời ghe thương hồ rồi gửi về Nghe Kể. Hôm truyện sáng đèn trên bản đồ sông Hậu, cả nhà mở giọng Mỹ Duyên nghe lại mà rưng rưng.",
    readerName: "Hữu Phước",
    badge: "Ký ức gia đình",
    provinceCode: "92",
    provinceShort: "Cần Thơ",
  },
];

export interface FaqEntry {
  readonly id: string;
  readonly question: string;
  readonly answer: string;
}

export const LIEU_TRAI_FAQS: readonly FaqEntry[] = [
  {
    id: "faq-free",
    question: "Nghe Kể có mất phí hoặc quảng cáo chen ngang không?",
    answer: `Hoàn toàn miễn phí ở giai đoạn Phase 1A, không quảng cáo và không có giao dịch tiền thật. Bạn đọc thử ${LANDING_METRICS.previewPercent}% mọi câu chuyện ở bất cứ đâu; đến tận địa điểm mở khóa 0đ, hoặc dùng ${LANDING_METRICS.unlockDomLuaPrice} Đốm Lửa tích miễn phí hằng ngày (tặng sẵn +${LANDING_METRICS.welcomeBonusDomLua} Đốm Lửa chào mừng, trần ví ${LANDING_METRICS.domLuaCap}).`,
  },
  {
    id: "faq-gps",
    question: "Ứng dụng có theo dõi hay lưu lịch sử GPS di chuyển của tôi không?",
    answer:
      "Tuyệt đối không. Nghe Kể chỉ xin quyền vị trí khi bạn đang mở ứng dụng để kiểm tra khoảng cách mở truyện 0đ và chỉ giữ đúng một mốc quét gần nhất — không bao giờ lưu nhật ký đường đi. Nếu bạn tắt GPS, vẫn đọc thử 20% và mở trọn bài bằng Đốm Lửa bình thường.",
  },
  {
    id: "faq-fuzzy",
    question: `Vùng mờ ${LANDING_METRICS.fuzzyRadiusDefaultM}m hoạt động thế nào để bảo vệ nơi ở người dân?`,
    answer: `Tọa độ gốc của câu chuyện luôn bị khóa kín trên máy chủ. Bản đồ chỉ hiển thị một vòng tròn vùng mờ bán kính khoảng ${LANDING_METRICS.fuzzyRadiusDefaultM}m được dịch tâm ngẫu nhiên một lần từ ${LANDING_METRICS.fuzzyOffsetMinM}–${LANDING_METRICS.fuzzyOffsetMaxM}m. Ảnh tải lên đi qua máy chủ để mã hóa lại và xóa sạch dữ liệu EXIF/GPS.`,
  },
  {
    id: "faq-34-provinces",
    question: `Vì sao bản đồ có ${LANDING_METRICS.provincesCount} tỉnh/thành và không còn cấp huyện?`,
    answer: `Nghe Kể chuẩn hóa dữ liệu theo ${LANDING_METRICS.provincesCount} tỉnh/thành phố mới và cấp phường/xã (tích hợp tìm kiếm cả tên cũ trước sáp nhập), phủ ${LANDING_METRICS.placesCount.toLocaleString("vi-VN")}+ địa danh nổi tiếng và luôn hiển thị rõ ${LANDING_METRICS.sovereigntyShort} (Việt Nam).`,
  },
  {
    id: "faq-audio",
    question: `${LANDING_METRICS.narratorVoicesCount} giọng kể Đài Quỷ Thoại có làm nặng máy không?`,
    answer:
      "Không. Toàn bộ kho âm thanh kể chuyện đêm khuya được truyền phát trực tiếp từ máy chủ theo chuẩn HTTP Range (0 tệp âm thanh đóng gói nặng máy), cho phép đổi mượt 5 giọng Bắc – Trung – Nam và đồng bộ chặt với cổng đọc thử 20%.",
  },
  {
    id: "faq-passport",
    question: "Hộ chiếu 34 tỉnh có lộ nơi tôi từng đi qua cho người khác không?",
    answer:
      "Không. Hộ chiếu vùng đất là sổ tay riêng tư chỉ một mình chủ tài khoản xem được, phân biệt rõ Triện Son Ta (mở thực địa 0đ) và Ánh Vàng Quỳ (mở từ xa bằng Đốm Lửa).",
  },
  {
    id: "faq-contribute",
    question: "Tôi muốn góp một giai thoại ở quê mình thì bắt đầu từ đâu?",
    answer: `Bạn có thể gửi nguyên liệu ngay qua chiến dịch “Hỏi ông bà một chuyện” bên dưới, hoặc đăng trực tiếp trong ứng dụng (${LANDING_METRICS.storyMinWords}–${LANDING_METRICS.storyMaxWords} từ, xác thực số điện thoại và đủ ${LANDING_METRICS.minimumAge} tuổi). Mọi bài viết đều đi qua kiểm duyệt bảo vệ cộng đồng và xử lý phản hồi trong ${LANDING_METRICS.moderationSlaHours} giờ.`,
  },
];

export const PASSPORT_MATRIX_PROVINCES = VIETNAM_PROVINCES.map((province, index) => ({
  code: province.code,
  shortName: province.name.replace(/^Thành phố |^Tỉnh /, ""),
  fullName: province.name,
  tier:
    index % 5 === 0
      ? ("field" as const)
      : index % 3 === 0
        ? ("remote" as const)
        : ("mist" as const),
}));

export const FEATURED_ARTIFACTS = [
  {
    id: "art-khue-van",
    name: "Khuê Văn Các",
    origin: "TP. Hà Nội · Triện Đồng",
    hint: "Mở sau 3 truyện Văn hóa",
  },
  {
    id: "art-den-long",
    name: "Đèn Lồng Phố Hội",
    origin: "TP. Đà Nẵng · Sơn Mài",
    hint: "Hoàn thành 1 Cung Đường",
  },
  {
    id: "art-hai-dang",
    name: "Hải Đăng Biển Đông",
    origin: "Hoàng Sa & Trường Sa",
    hint: "Đọc truyện Hải Trình Đảo",
  },
] as const;
