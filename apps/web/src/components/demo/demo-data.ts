import {
  BUSINESS_RULES,
  getNarratorVoiceOption,
  type NarratorVoiceId,
  type NarratorVoiceOption,
  type OriginDeclaration,
  type ProvinceInfo,
  type ReactionType,
  resolveDemoAudioPath,
  resolveStoryAudioMeta,
  resolveStoryVoiceAudioId,
  SOVEREIGNTY_LABELS,
  STORY_NARRATOR_VOICES,
  type StoryCategory,
  VIETNAM_PROVINCES,
  type VoiceStoryKey,
} from "@nghe-ke/shared";

export {
  getNarratorVoiceOption,
  resolveDemoAudioPath,
  resolveStoryAudioMeta,
  resolveStoryVoiceAudioId,
  STORY_NARRATOR_VOICES,
};
export type { NarratorVoiceId, NarratorVoiceOption, VoiceStoryKey };

export interface DemoHotspot {
  readonly id: string;
  readonly label: string;
  readonly subtitle: string;
  readonly lat: number;
  readonly lng: number;
  readonly zoom: number;
  readonly provinceCode: string;
  readonly isSovereignty?: boolean;
}

export const DEMO_HOTSPOTS: readonly DemoHotspot[] = [
  {
    id: "ha-noi",
    label: "Hà Nội",
    subtitle: "Phố cổ & Hồ Gươm",
    lat: 21.0285,
    lng: 105.8542,
    zoom: 11.4,
    provinceCode: "01",
  },
  {
    id: "tp-hcm",
    label: "TP. Hồ Chí Minh",
    subtitle: "Sài Gòn — Chợ Lớn",
    lat: 10.7769,
    lng: 106.7009,
    zoom: 11.2,
    provinceCode: "79",
  },
  {
    id: "da-lat",
    label: "Đà Lạt",
    subtitle: "Cao nguyên Lâm Đồng",
    lat: 11.9404,
    lng: 108.4583,
    zoom: 11.2,
    provinceCode: "68",
  },
  {
    id: "hue",
    label: "TP. Huế",
    subtitle: "Sông Hương & Cố đô",
    lat: 16.4637,
    lng: 107.5909,
    zoom: 11.4,
    provinceCode: "46",
  },
  {
    id: "hoi-an",
    label: "Hội An",
    subtitle: "Phố cổ — TP. Đà Nẵng",
    lat: 15.8771,
    lng: 108.3261,
    zoom: 11.8,
    provinceCode: "48",
  },
  {
    id: "con-dao",
    label: "Côn Đảo",
    subtitle: "Đặc khu biển — TP.HCM",
    lat: 8.6833,
    lng: 106.6083,
    zoom: 10.6,
    provinceCode: "79",
  },
  {
    id: "hoang-sa",
    label: "Quần đảo Hoàng Sa",
    subtitle: "TP. Đà Nẵng (Việt Nam)",
    lat: SOVEREIGNTY_LABELS[0].lat,
    lng: SOVEREIGNTY_LABELS[0].lng,
    zoom: 7.4,
    provinceCode: "48",
    isSovereignty: true,
  },
  {
    id: "truong-sa",
    label: "Quần đảo Trường Sa",
    subtitle: "Tỉnh Khánh Hòa (Việt Nam)",
    lat: SOVEREIGNTY_LABELS[1].lat,
    lng: SOVEREIGNTY_LABELS[1].lng,
    zoom: 7.4,
    provinceCode: "56",
    isSovereignty: true,
  },
];

export function resolveStoryVoiceUrl(
  storyKey: VoiceStoryKey,
  voiceId: NarratorVoiceId,
): string {
  return resolveDemoAudioPath(resolveStoryVoiceAudioId(storyKey, voiceId));
}

export interface RadioEpisode {
  readonly id: string;
  readonly numberLabel: string;
  readonly title: string;
  readonly placeLabel: string;
  readonly provinceCode: string | null;
  readonly durationHint: string;
  readonly description: string;
  readonly keywords: readonly string[];
  readonly audioUrl: string;
  readonly voiceStoryKey?: VoiceStoryKey;
  readonly defaultVoiceId?: NarratorVoiceId;
}

export const RADIO_MA_EPISODES: readonly RadioEpisode[] = [
  {
    id: "01",
    numberLabel: "Tập 01",
    title: "Lời mở đầu Nghe Kể — Khi đất Việt lên tiếng",
    placeLabel: "34 tỉnh/thành Việt Nam",
    provinceCode: null,
    durationHint: "0:11",
    description:
      "Khởi đầu hành trình kể chuyện gắn với địa điểm: đọc thử 20%, mở khóa miễn phí khi đặt chân tới tận nơi.",
    keywords: ["trailer", "gioi-thieu"],
    audioUrl: "/api/demo-audio/01",
  },
  {
    id: "02",
    numberLabel: "Tập 02",
    title: "Ô Quan Chưởng và tiếng gõ cửa lúc giao canh",
    placeLabel: "Phố cổ Hà Nội",
    provinceCode: "01",
    durationHint: "0:37",
    description:
      "Chuyện truyền miệng quanh cửa ô cổ duy nhất còn sót lại của kinh thành Thăng Long trong đêm mưa phố cổ.",
    keywords: [
      "o-quan-chuong",
      "o quan chuong",
      "pho-co",
      "hoan-kiem",
      "long-bien",
      "thap-rua",
      "ha-noi",
    ],
    audioUrl: "/api/demo-audio/02",
    voiceStoryKey: "s01",
    defaultVoiceId: "bac-nam",
  },
  {
    id: "03",
    numberLabel: "Tập 03",
    title: "Sáu vài mười hai nhịp cầu Trường Tiền trong sương",
    placeLabel: "Sông Hương, TP. Huế",
    provinceCode: "46",
    durationHint: "0:41",
    description:
      "Ký ức đôi bờ sông Hương, tiếng chuông Thiên Mụ vọng qua làn sương sớm và lời hẹn cũ bên nhịp cầu thép.",
    keywords: ["truong-tien", "truong tien", "song-huong", "thien-mu", "kim-long", "hue"],
    audioUrl: "/api/demo-audio/03",
    voiceStoryKey: "s02",
    defaultVoiceId: "trung",
  },
  {
    id: "04",
    numberLabel: "Tập 04",
    title: "Dấu nước lũ trên cột gỗ Chùa Cầu phố Hội",
    placeLabel: "Phường Hội An, TP. Đà Nẵng",
    provinceCode: "48",
    durationHint: "0:37",
    description:
      "Chuyện Lai Viễn Kiều bốn trăm năm tuổi, đôi tượng khỉ chó canh cầu và những vạch lũ khắc trên cột lim đen bóng.",
    keywords: ["chua-cau", "chua cau", "lai-vien-kieu", "hoi-an", "hoi an", "song hoai", "pho hoi", "da-nang", "da nang"],
    audioUrl: "/api/demo-audio/04",
    voiceStoryKey: "s02",
    defaultVoiceId: "trung",
  },
  {
    id: "05",
    numberLabel: "Tập 05",
    title: "Cầu Mống xanh rêu và những chuyến đò Bến Nghé",
    placeLabel: "Trung tâm TP. Hồ Chí Minh",
    provinceCode: "79",
    durationHint: "0:41",
    description:
      "Nhịp cầu thép thế kỷ XIX bắc qua rạch Bến Nghé, hơi gió sông Sài Gòn và nếp sinh hoạt Chợ Lớn một thuở.",
    keywords: [
      "cau-mong",
      "cau mong",
      "ben-nghe",
      "sai-gon",
      "cho-lon",
      "hai-thuong-lan-ong",
      "ho-chi-minh",
    ],
    audioUrl: "/api/demo-audio/05",
    voiceStoryKey: "s04",
    defaultVoiceId: "nam-tram",
  },
  {
    id: "06",
    numberLabel: "Tập 06",
    title: "Đêm khuya Đà Lạt — Sương mù qua đồi thông",
    placeLabel: "Đà Lạt, Tỉnh Lâm Đồng",
    provinceCode: "68",
    durationHint: "2:43",
    description:
      "Số phát sóng đặc biệt giữa tiếng thông reo cao nguyên Lâm Viên: ga cổ răng cưa, dốc đá sương mù và giai thoại đêm lạnh.",
    keywords: ["da-lat", "da lat", "langbiang", "ga-co", "lam-dong", "trai-mat"],
    audioUrl: "/api/demo-audio/06",
    voiceStoryKey: "s03",
    defaultVoiceId: "nam-tram",
  },
  {
    id: "07",
    numberLabel: "Tập 07",
    title: "Ngọn hải đăng giữ biển giữa Hoàng Sa & Trường Sa",
    placeLabel: "Quần đảo Hoàng Sa & Trường Sa (Việt Nam)",
    provinceCode: "56",
    durationHint: "0:54",
    description:
      "Cuốn sổ trực đèn biển giữa mùa gió chướng, ánh sáng dẫn lối tàu cá ngư dân về tránh sóng ngoài khơi Biển Đông.",
    keywords: ["truong-sa", "hoang-sa", "song-tu-tay", "hai-dang", "khanh-hoa", "dao"],
    audioUrl: "/api/demo-audio/07",
    voiceStoryKey: "s05",
    defaultVoiceId: "mientay-nu",
  },
  {
    id: "08",
    numberLabel: "Tập 08",
    title: "Hỏi ông bà một chuyện trước khi ký ức phai màu",
    placeLabel: "Ký ức gia đình Việt",
    provinceCode: null,
    durationHint: "0:33",
    description:
      "Mỗi mái hiên, giếng làng hay góc phố nhỏ đều có một câu chuyện chỉ còn trong trí nhớ của thế hệ đi trước.",
    keywords: ["ong-ba", "ky-uc", "gia-dinh"],
    audioUrl: "/api/demo-audio/08",
  },
];

export interface VoiceCastSample {
  readonly id: string;
  readonly name: string;
  readonly regionTag: string;
  readonly toneNote: string;
  readonly sampleLine: string;
  readonly durationHint: string;
  readonly audioUrl: string;
}

export const VOICE_CAST_SAMPLES: readonly VoiceCastSample[] = [
  {
    id: "cast-thien-minh",
    name: "Thiện Minh",
    regionTag: "Nam Bắc",
    toneNote: "Trầm ấm, chậm rãi — hợp chuyện phố cổ đêm khuya",
    sampleLine: "Đêm đông gió bấc qua vòm gạch Ô Quan Chưởng…",
    durationHint: "0:25",
    audioUrl: "/api/demo-audio/cast-thien-minh",
  },
  {
    id: "cast-thai-son",
    name: "Thái Sơn",
    regionTag: "Nam Nam",
    toneNote: "Mộc mạc, hào sảng — hợp chuyện sông nước phương Nam",
    sampleLine: "Nhịp cầu Mống xanh rêu in bóng bên rạch Bến Nghé…",
    durationHint: "0:29",
    audioUrl: "/api/demo-audio/cast-thai-son",
  },
  {
    id: "cast-quang-son",
    name: "Quang Sơn",
    regionTag: "Nam Trung",
    toneNote: "Sâu lắng, trầm hùng — hợp chuyện cố đô & miền Trung",
    sampleLine: "Sáu vài mười hai nhịp Trường Tiền trong sương sông Hương…",
    durationHint: "0:29",
    audioUrl: "/api/demo-audio/cast-quang-son",
  },
  {
    id: "cast-ngoc-linh",
    name: "Ngọc Linh",
    regionTag: "Nữ Bắc",
    toneNote: "Dịu nhẹ, truyền cảm — hợp ký ức phố phường & tản văn",
    sampleLine: "Những tán sấu già giữ hộ lời hẹn của cả một thời…",
    durationHint: "0:27",
    audioUrl: "/api/demo-audio/cast-ngoc-linh",
  },
  {
    id: "cast-thuc-doan",
    name: "Thục Đoan",
    regionTag: "Nữ Nam",
    toneNote: "Ngọt ấm, gần gũi — hợp hồi ức gia đình & đời sống",
    sampleLine: "Chiều Chợ Lớn thoảng mùi thảo mộc và tiếng rao quen…",
    durationHint: "0:29",
    audioUrl: "/api/demo-audio/cast-thuc-doan",
  },
  {
    id: "cast-duc-tri",
    name: "Đức Trí",
    regionTag: "Nam Nam",
    toneNote: "Kịch tính, cuốn hút — hợp truyền thuyết & giai thoại kỳ bí",
    sampleLine: "Sương mù phủ kín đồi thông khi chuyến tàu cuối vừa dừng…",
    durationHint: "0:35",
    audioUrl: "/api/demo-audio/cast-duc-tri",
  },
];

export interface HorrorStoryEpisode extends RadioEpisode {
  readonly narratorName: string;
  readonly regionBadge: string;
}

export const WSP_HORROR_EPISODES: readonly HorrorStoryEpisode[] = [
  {
    id: "wsp-h01",
    numberLabel: "Bắc Bộ · Hà Nội",
    regionBadge: "Hà Nội",
    narratorName: "Khánh Toàn",
    title: "Dinh thự 300 Kim Mã và tiếng gõ cửa lúc canh ba",
    placeLabel: "Phố cổ & trục Kim Mã · TP. Hà Nội",
    provinceCode: "01",
    durationHint: "1:08",
    description:
      "Gió bấc phố cổ, tòa biệt thự gỗ lim đóng kín ba thập kỷ và tiếng guốc gỗ chậm rãi lúc canh ba.",
    keywords: ["kim-ma", "300-kim-ma", "ha-noi", "pho-co"],
    audioUrl: "/api/demo-audio/v6-s01-bac-nam",
    voiceStoryKey: "s01",
    defaultVoiceId: "bac-nam",
  },
  {
    id: "wsp-h02",
    numberLabel: "Miền Trung · Huế",
    regionBadge: "TP. Huế",
    narratorName: "Quang Sơn",
    title: "Tiếng khua mái chèo lúc nửa đêm dưới nhịp cầu Trường Tiền",
    placeLabel: "Sông Hương · TP. Huế",
    provinceCode: "46",
    durationHint: "1:04",
    description:
      "Màn sương dày phủ sáu vài mười hai nhịp cầu, con thuyền nan không đèn và tiếng gọi khẽ từ gầm cầu.",
    keywords: ["truong-tien", "song-huong", "hue", "kim-long"],
    audioUrl: "/api/demo-audio/v6-s02-trung",
    voiceStoryKey: "s02",
    defaultVoiceId: "trung",
  },
  {
    id: "wsp-h03",
    numberLabel: "Tây Nguyên · Đà Lạt",
    regionBadge: "Đà Lạt",
    narratorName: "Đức Trí",
    title: "Chuyến tàu cuối qua đồi thông sương mù Đà Lạt",
    placeLabel: "Ga cổ Đà Lạt · Tỉnh Lâm Đồng",
    provinceCode: "68",
    durationHint: "1:12",
    description:
      "Tiếng bánh sắt nghiến trên đường ray răng cưa bỏ trống và bóng áo trắng trong gương chiếu hậu đêm lạnh.",
    keywords: ["da-lat", "doi-thong", "lam-dong", "ga-co"],
    audioUrl: "/api/demo-audio/v6-s03-nam-tram",
    voiceStoryKey: "s03",
    defaultVoiceId: "nam-tram",
  },
  {
    id: "wsp-h04",
    numberLabel: "Đông Nam Bộ · Sài Gòn",
    regionBadge: "TP.HCM",
    narratorName: "Đức Trí",
    title: "Ánh đèn dầu trên rạch Bến Nghé dưới chân cầu Mống",
    placeLabel: "Rạch Bến Nghé · TP. Hồ Chí Minh",
    provinceCode: "79",
    durationHint: "0:58",
    description:
      "Chiếc ghe nhỏ thắp ngọn đèn dầu xanh lét lúc nước ròng canh tư và bàn tay lạnh buốt dưới gầm cầu đá.",
    keywords: ["cau-mong", "ben-nghe", "sai-gon", "ho-chi-minh"],
    audioUrl: "/api/demo-audio/v6-s04-nam-tram",
    voiceStoryKey: "s04",
    defaultVoiceId: "nam-tram",
  },
  {
    id: "wsp-h05",
    numberLabel: "Tây Nam Bộ · Miền Tây",
    regionBadge: "Cà Mau",
    narratorName: "Mỹ Duyên",
    title: "Ngọn đèn ma trơi giữa rừng tràm đêm khuya miền Tây",
    placeLabel: "Rừng tràm U Minh · Tỉnh Cà Mau",
    provinceCode: "96",
    durationHint: "1:06",
    description:
      "Đốm lửa xanh lơ trôi ngang mặt rạch đen ngòm và lời dặn đừng bao giờ đáp lại tiếng gọi đò giữa đêm.",
    keywords: ["u-minh", "ca-mau", "mien-tay", "rung-tram"],
    audioUrl: "/api/demo-audio/v6-s05-mientay-nu",
    voiceStoryKey: "s05",
    defaultVoiceId: "mientay-nu",
  },
];

export const WSP_REGIONAL_CAST_SAMPLES: readonly VoiceCastSample[] = [
  {
    id: "wsp-cast-01",
    name: "Thiền Tâm Đức",
    regionTag: "Nam Bắc · Hà Nội",
    toneNote: "Trầm sâu, thì thầm rợn gáy — hợp truyện ma phố cổ",
    sampleLine: "Đêm khuya thanh vắng, gió lạnh khẽ lùa qua mái ngói rêu phong…",
    durationHint: "0:33",
    audioUrl: "/api/demo-audio/wsp-cast-01",
  },
  {
    id: "wsp-cast-02",
    name: "Thiện Minh",
    regionTag: "Nam Bắc · Phố cổ",
    toneNote: "Ấm áp, tự sự — hợp podcast đêm khuya & chuyện xưa",
    sampleLine: "Mỗi vùng đất trên bản đồ ba mươi tư tỉnh thành đều giữ bí mật…",
    durationHint: "0:26",
    audioUrl: "/api/demo-audio/wsp-cast-02",
  },
  {
    id: "wsp-cast-03",
    name: "Quỳnh Anh",
    regionTag: "Nữ Bắc · Hà Nội",
    toneNote: "Sắc nét, ma mị — hợp giai thoại tâm linh & bí ẩn",
    sampleLine: "Một tiếng bước chân rất chậm bỗng vang lên ngay sau lưng…",
    durationHint: "0:28",
    audioUrl: "/api/demo-audio/wsp-cast-03",
  },
  {
    id: "wsp-cast-04",
    name: "Ngọc Linh",
    regionTag: "Nữ Bắc · Tản văn",
    toneNote: "Dịu nhẹ, sâu lắng — hợp ký ức phố phường đêm muộn",
    sampleLine: "Gió lạnh khẽ lùa qua những hàng cây tối thẫm ngoài sân…",
    durationHint: "0:28",
    audioUrl: "/api/demo-audio/wsp-cast-04",
  },
  {
    id: "wsp-cast-05",
    name: "Quang Sơn",
    regionTag: "Nam Trung · Huế",
    toneNote: "Trầm hùng, đậm chất cố đô — hợp chuyện sông Hương & miền Trung",
    sampleLine: "Dừng lại lắng nghe giữa khoảng lặng sau canh ba…",
    durationHint: "0:30",
    audioUrl: "/api/demo-audio/wsp-cast-05",
  },
  {
    id: "wsp-cast-06",
    name: "Ngọc Trân",
    regionTag: "Nữ Trung · Huế/Đà Nẵng",
    toneNote: "Nhỏ nhẹ, ám ảnh — hợp truyền thuyết cổ miền Trung",
    sampleLine: "Rồi im bặt giữa màn sương dày lúc nửa đêm…",
    durationHint: "0:30",
    audioUrl: "/api/demo-audio/wsp-cast-06",
  },
  {
    id: "wsp-cast-07",
    name: "Đức Trí",
    regionTag: "Nam Tây Nguyên · Nam",
    toneNote: "Trầm dày, chậm rãi rùng rợn — giọng kể kinh dị chủ lực",
    sampleLine: "Sương mù phủ kín đồi thông khi chuyến tàu cuối vừa dừng…",
    durationHint: "0:34",
    audioUrl: "/api/demo-audio/wsp-cast-07",
  },
  {
    id: "wsp-cast-08",
    name: "Thái Sơn",
    regionTag: "Nam Đông Nam Bộ",
    toneNote: "Mộc mạc, gần gũi — hợp giai thoại Sài Gòn & Chợ Lớn",
    sampleLine: "Ánh đèn đường hắt xuống mặt nước đen dưới chân cầu…",
    durationHint: "0:29",
    audioUrl: "/api/demo-audio/wsp-cast-08",
  },
  {
    id: "wsp-cast-09",
    name: "Mỹ Duyên",
    regionTag: "Nữ Miền Tây · Cà Mau",
    toneNote: "Ngọt ấm, truyền cảm — hợp chuyện sông nước & rừng tràm",
    sampleLine: "Bóng tối trùm kín những con rạch nhỏ giữa rừng tràm…",
    durationHint: "0:33",
    audioUrl: "/api/demo-audio/wsp-cast-09",
  },
  {
    id: "wsp-cast-10",
    name: "Kim Thanh",
    regionTag: "Nữ Nam Bộ · Đọc truyện",
    toneNote: "Chậm rãi, sâu lắng — hợp hồi ức đêm khuya phương Nam",
    sampleLine: "Mời bạn đeo tai nghe vào và bước vào câu chuyện đêm nay…",
    durationHint: "0:35",
    audioUrl: "/api/demo-audio/wsp-cast-10",
  },
  {
    id: "wsp-cast-11",
    name: "Lão Trầm Đêm Khuya",
    regionTag: "Bắc – Nam trầm đặc biệt",
    toneNote: "Giọng trầm sâu phối trộn Bắc–Nam chuyên trị truyện kinh dị",
    sampleLine: "Có bao giờ bạn dừng lại lắng nghe giữa khoảng lặng sau canh ba…",
    durationHint: "0:34",
    audioUrl: "/api/demo-audio/wsp-cast-11",
  },
];

export interface VoiceAbComparisonPair {
  readonly id: string;
  readonly voiceName: string;
  readonly regionLabel: string;
  readonly beforeId: string;
  readonly beforeUrl: string;
  readonly beforeDuration: string;
  readonly afterId: string;
  readonly afterUrl: string;
  readonly afterDuration: string;
}

export const WSP_AB_COMPARISONS: readonly VoiceAbComparisonPair[] = [
  {
    id: "ab-nam",
    voiceName: "Đức Trí",
    regionLabel: "Nam Bộ & Tây Nguyên",
    beforeId: "wsp-ab-a-nam",
    beforeUrl: "/api/demo-audio/wsp-ab-a-nam",
    beforeDuration: "0:19",
    afterId: "wsp-ab-b-nam",
    afterUrl: "/api/demo-audio/wsp-ab-b-nam",
    afterDuration: "0:22",
  },
  {
    id: "ab-bac",
    voiceName: "Thiền Tâm Đức",
    regionLabel: "Bắc Bộ · Hà Nội",
    beforeId: "wsp-ab-a-bac",
    beforeUrl: "/api/demo-audio/wsp-ab-a-bac",
    beforeDuration: "0:19",
    afterId: "wsp-ab-b-bac",
    afterUrl: "/api/demo-audio/wsp-ab-b-bac",
    afterDuration: "0:21",
  },
  {
    id: "ab-trung",
    voiceName: "Quang Sơn",
    regionLabel: "Miền Trung · Huế",
    beforeId: "wsp-ab-a-trung",
    beforeUrl: "/api/demo-audio/wsp-ab-a-trung",
    beforeDuration: "0:17",
    afterId: "wsp-ab-b-trung",
    afterUrl: "/api/demo-audio/wsp-ab-b-trung",
    afterDuration: "0:20",
  },
];

export const CATEGORY_META: Readonly<
  Record<
    StoryCategory,
    {
      readonly label: string;
      readonly shortLabel: string;
      readonly nightColor: string;
      readonly dayColor: string;
      readonly color: string;
    }
  >
> = {
  LEGEND_MYSTERY: {
    label: "Bí ẩn & Tin đồn",
    shortLabel: "Bí ẩn",
    nightColor: "#D46A58",
    dayColor: "#9A2D22",
    color: "#D46A58",
  },
  CULTURE_HISTORY: {
    label: "Lịch sử",
    shortLabel: "Lịch sử",
    nightColor: "#DFBA7B",
    dayColor: "#8F5D1E",
    color: "#DFBA7B",
  },
  STREET_LIFE: {
    label: "Đời sống",
    shortLabel: "Đời sống",
    nightColor: "#E9DFCB",
    dayColor: "#52493F",
    color: "#E9DFCB",
  },
};

export const ORIGIN_LABELS: Readonly<Record<OriginDeclaration, string>> = {
  REAL_HISTORICAL: "Tư liệu lịch sử",
  ORAL_FOLKLORE: "Giai thoại truyền miệng",
  INSPIRED_FICTION: "Sáng tác lấy cảm hứng",
};

export const REACTION_META: Readonly<
  Record<ReactionType, { readonly label: string; readonly hint: string }>
> = {
  CAPTIVATING: { label: "Cuốn hút", hint: "Mạch kể hấp dẫn, khó rời mắt" },
  NOSTALGIC: { label: "Hoài niệm", hint: "Gợi nhớ ký ức xưa cũ" },
  CHILLING: { label: "Rợn gáy", hint: "Không khí kỳ bí, lặng người" },
};

export const WALLET_TX_LABELS: Readonly<Record<string, string>> = {
  WELCOME_BONUS: "Quà làm quen Đốm Lửa",
  QUEST_REWARD: "Thưởng Trạm Đốm Lửa",
  UNLOCK_SPEND: "Mở khóa câu chuyện từ xa",
  REFERRAL_REWARD: "Thưởng mời bạn đồng hành",
  PIONEER_REWARD: "Thưởng người khai mở vùng mới",
  ADMIN_ADJUST: "Điều chỉnh hệ thống",
};

export const PROVINCE_BY_CODE: ReadonlyMap<string, ProvinceInfo> = new Map(
  VIETNAM_PROVINCES.map((p) => [p.code, p]),
);

export function formatProvinceDisplay(province: ProvinceInfo): string {
  return province.unitType === "THANH_PHO" ? `TP. ${province.name}` : `Tỉnh ${province.name}`;
}

export function normalizeVietnameseSearch(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[đĐ]/g, "d")
    .toLowerCase()
    .trim();
}

export function matchRadioEpisodeForStory(story: {
  slug: string;
  title: string;
  place_label?: string;
  province_code?: string;
}): RadioEpisode | null {
  const normalizedHaystack = ` ${normalizeVietnameseSearch(
    `${story.slug} ${story.title} ${story.place_label ?? ""}`,
  ).replace(/[^a-z0-9]+/g, " ")} `;

  // 1. Ưu tiên khớp đúng từ khóa địa danh (theo ranh giới từ để tránh khớp nhầm như "hoai" trong "giai thoai")
  for (const episode of RADIO_MA_EPISODES) {
    if (episode.id === "01" || episode.id === "08") continue;
    for (const kw of episode.keywords) {
      const normalizedKw = normalizeVietnameseSearch(kw).replace(/[^a-z0-9]+/g, " ").trim();
      if (!normalizedKw) continue;
      if (normalizedHaystack.includes(` ${normalizedKw} `)) {
        return episode;
      }
    }
  }

  // 2. Sau đó ghép theo mã tỉnh/thành vùng miền
  if (story.province_code) {
    const byProvince = RADIO_MA_EPISODES.find(
      (ep) => ep.provinceCode === story.province_code && ep.id !== "01" && ep.id !== "08",
    );
    if (byProvince) return byProvince;
  }

  return null;
}

/**
 * Ghép bản thu kể chuyện đa giọng phù hợp nhất cho BẤT KỲ câu chuyện nào trên 34 tỉnh/thành
 * để người dùng luôn có thể đổi 5 giọng vùng miền ngay bên trong trình phát âm thanh.
 */
export function resolveStoryAudioForStory(story: {
  slug: string;
  title: string;
  place_label?: string;
  province_code?: string;
}): { episode: RadioEpisode; isExactMatch: boolean } {
  const exact = matchRadioEpisodeForStory(story);
  if (exact) {
    return { episode: exact, isExactMatch: true };
  }

  const numCode = story.province_code ? Number.parseInt(story.province_code, 10) : 1;
  if (Number.isFinite(numCode)) {
    if (numCode <= 37) {
      return { episode: WSP_HORROR_EPISODES[0], isExactMatch: false };
    }
    if (numCode <= 52) {
      return { episode: WSP_HORROR_EPISODES[1], isExactMatch: false };
    }
    if (numCode <= 68) {
      return { episode: WSP_HORROR_EPISODES[2], isExactMatch: false };
    }
    if (numCode <= 79) {
      return { episode: WSP_HORROR_EPISODES[3], isExactMatch: false };
    }
    return { episode: WSP_HORROR_EPISODES[4], isExactMatch: false };
  }
  return { episode: WSP_HORROR_EPISODES[0], isExactMatch: false };
}

/**
 * Tạo GeoJSON Polygon hình tròn vùng mờ mở khóa bằng lượng giác cầu thuần túy.
 */
export function buildFuzzyCircleGeoJson(
  lat: number,
  lng: number,
  radiusM: number,
  segments = 36,
): {
  type: "FeatureCollection";
  features: Array<{
    type: "Feature";
    properties: { radius_m: number };
    geometry: { type: "Polygon"; coordinates: number[][][] };
  }>;
} {
  const safeSegments = Math.max(12, Math.min(96, Math.round(segments)));
  const safeRadius = Math.max(50, radiusM);
  const earthRadiusM = 6_378_137;
  const latRad = (lat * Math.PI) / 180;
  const dLat = (safeRadius / earthRadiusM) * (180 / Math.PI);
  const cosLat = Math.max(Math.cos(latRad), 0.01);
  const dLng = dLat / cosLat;

  const ring: number[][] = [];
  for (let i = 0; i <= safeSegments; i += 1) {
    const angle = (i / safeSegments) * Math.PI * 2;
    const ptLng = lng + dLng * Math.cos(angle);
    const ptLat = lat + dLat * Math.sin(angle);
    ring.push([Number(ptLng.toFixed(6)), Number(ptLat.toFixed(6))]);
  }

  return {
    type: "FeatureCollection",
    features: [
      {
        type: "Feature",
        properties: { radius_m: safeRadius },
        geometry: {
          type: "Polygon",
          coordinates: [ring],
        },
      },
    ],
  };
}

/**
 * Tạo GeoJSON lớp nhãn chủ quyền bắt buộc từ `SOVEREIGNTY_LABELS` của `@nghe-ke/shared` (AGENTS.md #8).
 */
export function buildSovereigntyGeoJson() {
  return {
    type: "FeatureCollection" as const,
    features: SOVEREIGNTY_LABELS.map((item) => ({
      type: "Feature" as const,
      properties: {
        id: item.id,
        name_vi: item.nameVi,
        province_code: item.provinceCode,
      },
      geometry: {
        type: "Point" as const,
        coordinates: [item.lng, item.lat] as [number, number],
      },
    })),
  };
}

export const DEMO_SAMPLE_STORY_DRAFT = {
  title: "Ánh Đèn Dầu Đêm Đông Dưới Vòm Gạch Cũ Ô Quan Chưởng",
  category: "LEGEND_MYSTERY" as StoryCategory,
  originDeclaration: "ORAL_FOLKLORE" as OriginDeclaration,
  sourceNote: "Giai thoại truyền miệng của các bậc cao niên khu vực phố cổ Hoàn Kiếm, Hà Nội.",
  locationType: "FUZZY_ZONE" as const,
  provinceCode: "01",
  wardDisplayName: "Phường Hoàn Kiếm",
  placeLabel: "Khu vực ngã tư gần cửa Ô Quan Chưởng",
  bodyContent:
    "Mỗi độ gió mùa Đông Bắc tràn về phố cổ Hà Nội, khi những gánh hàng hoa sớm còn chưa kịp đổ xuống góc phố Hàng Chiếu, người đi ngang vòm gạch rêu phong của cửa Ô Quan Chưởng vẫn thường ngoái nhìn lên bậc thềm đá cũ bên mạn trái cổng thành. Các cụ già sống lâu năm quanh khu phố kể lại rằng thuở trước, khi đèn điện đường chưa sáng rực như hôm nay, ngay dưới vòm cổng gạch đỏ luôn treo một ngọn đèn dầu lạc nhỏ có chụp kính chắn gió để soi lối cho thuyền bè từ bến sông Hồng vào phố buôn bán lúc tảng sáng. Có một mùa đông sương xuống dày đặc tới mức đứng cách năm bước chân chỉ thấy bóng người mờ nhòa như tranh thủy mặc, một người thợ đúc đồng từ làng Ngũ Xã gánh hàng qua cửa ô đúng lúc trống canh tư vừa dứt. Ông nghe rõ tiếng guốc gỗ gõ rất chậm trên mặt đá lát, kèm theo tiếng khẽ khàng nhắc ông coi chừng vũng nước trơn ngay bậc cửa thành. Đến khi ông kịp cúi xuống tránh bước rồi ngẩng lên cảm ơn, dưới vòm cổng chỉ còn ngọn đèn dầu đang chao nhẹ trong gió bấc và mùi hương trầm dịu ấm thoang thoảng từ phía đền Bạch Mã đưa lại. Người phố cổ không xem đó là điều đáng sợ, mà tin rằng những bức tường gạch trăm năm vẫn lưu giữ tấm lòng canh giữ người đi đường của bao thế hệ ông cha từng sống chết bảo vệ cửa ô Kinh Kỳ xưa. Giữa nhịp sống hối hả ngày nay, chỉ cần dừng chân vài phút lắng nghe tiếng gió lùa qua vòm gạch cổ vào một đêm trở lạnh, người lữ khách vẫn dễ dàng cảm thấy một hơi ấm lặng lẽ như ánh đèn dầu năm nào chưa từng tắt giữa lòng đất Thăng Long.",
} as const;

export const DEMO_BUSINESS_CONSTANTS = {
  UNLOCK_PRICE_DOM_LUA: BUSINESS_RULES.UNLOCK_PRICE_DOM_LUA,
  DOM_LUA_BALANCE_CAP: BUSINESS_RULES.DOM_LUA_BALANCE_CAP,
  STORY_MIN_WORDS: BUSINESS_RULES.STORY_MIN_WORDS,
  STORY_MAX_WORDS: BUSINESS_RULES.STORY_MAX_WORDS,
  STORY_TITLE_MAX_CHARS: BUSINESS_RULES.STORY_TITLE_MAX_CHARS,
  COMMENT_MAX_CHARS: BUSINESS_RULES.COMMENT_MAX_CHARS,
  DAILY_FREE_POCKET_LIMIT: BUSINESS_RULES.DAILY_FREE_POCKET_LIMIT,
  TOTAL_PROVINCES: VIETNAM_PROVINCES.length,
} as const;
