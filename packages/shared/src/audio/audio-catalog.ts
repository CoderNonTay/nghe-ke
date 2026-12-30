export type NarratorVoiceId = "bac-nam" | "bac-nu" | "trung" | "nam-tram" | "mientay-nu";

export type VoiceStoryKey = "s01" | "s02" | "s03" | "s04" | "s05";

export type AudioAccessMode = "full" | "companion_preview";

export interface NarratorVoiceOption {
  readonly id: NarratorVoiceId;
  readonly label: string;
  readonly shortLabel: string;
  readonly narratorName: string;
  readonly regionTag: string;
  readonly toneNote: string;
}

const DEFAULT_NARRATOR_VOICE: NarratorVoiceOption = {
  id: "bac-nam",
  label: "Bắc Nam",
  shortLabel: "Bắc Nam",
  narratorName: "Khánh Toàn",
  regionTag: "Bắc Bộ",
  toneNote: "Trầm sâu, chậm rãi đêm khuya — hợp chuyện phố cổ & linh dị",
};

export const STORY_NARRATOR_VOICES: readonly NarratorVoiceOption[] = [
  DEFAULT_NARRATOR_VOICE,
  {
    id: "bac-nu",
    label: "Bắc Nữ",
    shortLabel: "Bắc Nữ",
    narratorName: "Mỹ Vân",
    regionTag: "Bắc Bộ",
    toneNote: "Êm sâu, truyền cảm — hợp giai thoại linh dị kinh kỳ",
  },
  {
    id: "trung",
    label: "Miền Trung",
    shortLabel: "Trung",
    narratorName: "Quang Sơn",
    regionTag: "Miền Trung",
    toneNote: "Trầm lắng cố đô — hợp chuyện sông Hương & miền Trung",
  },
  {
    id: "nam-tram",
    label: "Nam Trầm",
    shortLabel: "Nam Trầm",
    narratorName: "Đức Trí",
    regionTag: "Nam Bộ",
    toneNote: "Trầm dày, cuốn hút — hợp truyện đêm sương cao nguyên & Sài Gòn",
  },
  {
    id: "mientay-nu",
    label: "Miền Tây",
    shortLabel: "Miền Tây",
    narratorName: "Mỹ Duyên",
    regionTag: "Tây Nam Bộ",
    toneNote: "Ngọt ấm, thì thầm — hợp chuyện sông nước & rừng tràm",
  },
] as const;

export const STRICT_AUDIO_ID_REGEX =
  /^(?:0[1-8]|cast-(?:thien-minh|thai-son|quang-son|ngoc-linh|thuc-doan|duc-tri)|wsp-h0[1-5]|wsp-cast-(?:0[1-9]|1[01])|wsp-ab-[ab]-(?:nam|bac|trung)|v6-s0[1-5]-(?:bac-nam|bac-nu|trung|nam-tram|mientay-nu))$/;

export const DEMO_V6_STORY_VOICE_ALLOWLIST: Readonly<Record<string, string>> = {
  "v6-s01-bac-nam": "s01_bac_nam.m4a",
  "v6-s01-bac-nu": "s01_bac_nu.m4a",
  "v6-s01-trung": "s01_trung.m4a",
  "v6-s01-nam-tram": "s01_nam_tram.m4a",
  "v6-s01-mientay-nu": "s01_mientay_nu.m4a",
  "v6-s02-bac-nam": "s02_bac_nam.m4a",
  "v6-s02-bac-nu": "s02_bac_nu.m4a",
  "v6-s02-trung": "s02_trung.m4a",
  "v6-s02-nam-tram": "s02_nam_tram.m4a",
  "v6-s02-mientay-nu": "s02_mientay_nu.m4a",
  "v6-s03-bac-nam": "s03_bac_nam.m4a",
  "v6-s03-bac-nu": "s03_bac_nu.m4a",
  "v6-s03-trung": "s03_trung.m4a",
  "v6-s03-nam-tram": "s03_nam_tram.m4a",
  "v6-s03-mientay-nu": "s03_mientay_nu.m4a",
  "v6-s04-bac-nam": "s04_bac_nam.m4a",
  "v6-s04-bac-nu": "s04_bac_nu.m4a",
  "v6-s04-trung": "s04_trung.m4a",
  "v6-s04-nam-tram": "s04_nam_tram.m4a",
  "v6-s04-mientay-nu": "s04_mientay_nu.m4a",
  "v6-s05-bac-nam": "s05_bac_nam.m4a",
  "v6-s05-bac-nu": "s05_bac_nu.m4a",
  "v6-s05-trung": "s05_trung.m4a",
  "v6-s05-nam-tram": "s05_nam_tram.m4a",
  "v6-s05-mientay-nu": "s05_mientay_nu.m4a",
};

export const DEMO_EPISODE_ALLOWLIST: Readonly<Record<string, string>> = {
  "01": "01_launch_trailer.m4a",
  "02": "02_hanoi_o_quan_chuong.m4a",
  "03": "03_hue_cau_truong_tien.m4a",
  "04": "04_hoian_danang_chua_cau.m4a",
  "05": "05_tphcm_cau_mong.m4a",
  "06": "06_podcast_dalat_dem_khuya.m4a",
  "07": "07_truongsa_hoangsa_hai_dang.m4a",
  "08": "08_hoi_ong_ba_mot_chuyen.m4a",
};

export const DEMO_EPISODE_ALT_FILES: Readonly<Record<string, readonly string[]>> = {
  "01": ["01_launch_trailer.m4a", "01_launch_trailer_64k.m4a"],
  "02": ["02_hanoi_o_quan_chuong.m4a", "02_hanoi_o_quan_chuong_64k.m4a"],
  "03": ["03_hue_cau_truong_tien.m4a", "03_hue_cau_truong_tien_64k.m4a"],
  "04": ["04_hoian_danang_chua_cau.m4a", "04_hoian_danang_chua_cau_64k.m4a"],
  "05": ["05_tphcm_cau_mong.m4a", "05_tphcm_cau_mong_64k.m4a"],
  "06": ["06_podcast_dalat_dem_khuya.m4a", "06_podcast_dalat_dem_khuya_64k.m4a"],
  "07": ["07_truongsa_hoangsa_hai_dang.m4a", "07_truongsa_hoangsa_hai_dang_64k.m4a"],
  "08": ["08_hoi_ong_ba_mot_chuyen.m4a", "08_hoi_ong_ba_mot_chuyen_64k.m4a"],
};

export const DEMO_VOICE_CAST_ALLOWLIST: Readonly<Record<string, string>> = {
  "cast-thien-minh": "cast-thien-minh.m4a",
  "cast-thai-son": "cast-thai-son.m4a",
  "cast-quang-son": "cast-quang-son.m4a",
  "cast-ngoc-linh": "cast-ngoc-linh.m4a",
  "cast-thuc-doan": "cast-thuc-doan.m4a",
  "cast-duc-tri": "cast-duc-tri.m4a",
};

export const DEMO_VOICE_CAST_ALT_FILES: Readonly<Record<string, readonly string[]>> = {
  ...DEMO_EPISODE_ALT_FILES,
  "cast-thien-minh": ["cast-thien-minh.m4a", "cast-thien-minh_64k.m4a"],
  "cast-thai-son": ["cast-thai-son.m4a", "cast-thai-son_64k.m4a"],
  "cast-quang-son": ["cast-quang-son.m4a", "cast-quang-son_64k.m4a"],
  "cast-ngoc-linh": ["cast-ngoc-linh.m4a", "cast-ngoc-linh_64k.m4a"],
  "cast-thuc-doan": ["cast-thuc-doan.m4a", "cast-thuc-doan_64k.m4a"],
  "cast-duc-tri": ["cast-duc-tri.m4a", "cast-duc-tri_64k.m4a"],
};

export const DEMO_WSP_HORROR_ALLOWLIST: Readonly<Record<string, string>> = {
  "wsp-h01": "h01_bac_hanoi_300_kim_ma.m4a",
  "wsp-h02": "h02_trung_hue_cau_truong_tien.m4a",
  "wsp-h03": "h03_taynguyen_dalat_doi_thong.m4a",
  "wsp-h04": "h04_nam_saigon_cau_mong.m4a",
  "wsp-h05": "h05_mientay_camau_rung_tram.m4a",
};

export const DEMO_WSP_CAST_ALLOWLIST: Readonly<Record<string, string>> = {
  "wsp-cast-01": "cast_v5_01_bac_nam_thien_tam_duc.m4a",
  "wsp-cast-02": "cast_v5_02_bac_nam_thien_minh.m4a",
  "wsp-cast-03": "cast_v5_03_bac_nu_quynh_anh.m4a",
  "wsp-cast-04": "cast_v5_04_bac_nu_ngoc_linh.m4a",
  "wsp-cast-05": "cast_v5_05_trung_nam_quang_son.m4a",
  "wsp-cast-06": "cast_v5_06_trung_nu_ngoc_tran.m4a",
  "wsp-cast-07": "cast_v5_07_taynguyen_nam_duc_tri.m4a",
  "wsp-cast-08": "cast_v5_08_nam_nam_thai_son.m4a",
  "wsp-cast-09": "cast_v5_09_mientay_nu_my_duyen.m4a",
  "wsp-cast-10": "cast_v5_10_nam_nu_kim_thanh.m4a",
  "wsp-cast-11": "cast_v5_11_wsp_slerp_lao_tram_kinh_di.m4a",
};

export const DEMO_WSP_AB_ALLOWLIST: Readonly<Record<string, string>> = {
  "wsp-ab-a-nam": "ab_A_baseline_nam_duc_tri.m4a",
  "wsp-ab-b-nam": "ab_B_wsp_v5_horror_nam_duc_tri.m4a",
  "wsp-ab-a-bac": "ab_A_baseline_bac_thien_tam_duc.m4a",
  "wsp-ab-b-bac": "ab_B_wsp_v5_horror_bac_thien_tam_duc.m4a",
  "wsp-ab-a-trung": "ab_A_baseline_trung_quang_son.m4a",
  "wsp-ab-b-trung": "ab_B_wsp_v5_horror_trung_quang_son.m4a",
};

export const DEMO_AUDIO_ALLOWLIST: Readonly<Record<string, string>> = {
  ...DEMO_EPISODE_ALLOWLIST,
  ...DEMO_VOICE_CAST_ALLOWLIST,
  ...DEMO_WSP_HORROR_ALLOWLIST,
  ...DEMO_WSP_CAST_ALLOWLIST,
  ...DEMO_WSP_AB_ALLOWLIST,
  ...DEMO_V6_STORY_VOICE_ALLOWLIST,
};

export function isValidAudioId(id: string): boolean {
  return (
    typeof id === "string" &&
    STRICT_AUDIO_ID_REGEX.test(id) &&
    Object.hasOwn(DEMO_AUDIO_ALLOWLIST, id)
  );
}

export function isPilotEpisodeId(id: string): boolean {
  return Object.hasOwn(DEMO_EPISODE_ALLOWLIST, id);
}

export function isWspV5AudioId(id: string): boolean {
  return (
    Object.hasOwn(DEMO_WSP_HORROR_ALLOWLIST, id) ||
    Object.hasOwn(DEMO_WSP_CAST_ALLOWLIST, id) ||
    Object.hasOwn(DEMO_WSP_AB_ALLOWLIST, id)
  );
}

export function isV6HumanAudioId(id: string): boolean {
  return Object.hasOwn(DEMO_V6_STORY_VOICE_ALLOWLIST, id);
}

export function resolveStoryVoiceAudioId(
  storyKey: VoiceStoryKey,
  voiceId: NarratorVoiceId,
): string {
  return `v6-${storyKey}-${voiceId}`;
}

export function resolveAudioStreamPath(audioId: string): string {
  return `/audio/stream/${encodeURIComponent(audioId)}`;
}

export function resolveDemoAudioPath(audioId: string): string {
  return `/api/demo-audio/${encodeURIComponent(audioId)}`;
}

export function getNarratorVoiceOption(voiceId: NarratorVoiceId): NarratorVoiceOption {
  return STORY_NARRATOR_VOICES.find((v) => v.id === voiceId) ?? DEFAULT_NARRATOR_VOICE;
}

export interface AudioEpisodeItem {
  readonly id: string;
  readonly audioId: string;
  readonly numberLabel: string;
  readonly title: string;
  readonly placeLabel: string;
  readonly provinceCode: string | null;
  readonly durationHint: string;
  readonly description: string;
  readonly keywords: readonly string[];
  readonly streamPath: string;
  readonly voiceStoryKey?: VoiceStoryKey;
  readonly defaultVoiceId?: NarratorVoiceId;
}

export interface HorrorAudioEpisodeItem extends AudioEpisodeItem {
  readonly narratorName: string;
  readonly regionBadge: string;
}

export interface AudioVoiceSampleItem {
  readonly id: string;
  readonly name: string;
  readonly regionTag: string;
  readonly toneNote: string;
  readonly sampleLine: string;
  readonly durationHint: string;
  readonly streamPath: string;
}

export interface AudioAbComparisonItem {
  readonly id: string;
  readonly voiceName: string;
  readonly regionLabel: string;
  readonly beforeId: string;
  readonly beforeStreamPath: string;
  readonly beforeDuration: string;
  readonly afterId: string;
  readonly afterStreamPath: string;
  readonly afterDuration: string;
}

export const AUDIO_RADIO_EPISODES: readonly AudioEpisodeItem[] = [
  {
    id: "01",
    audioId: "01",
    numberLabel: "Tập 01",
    title: "Lời mở đầu Nghe Kể — Khi đất Việt lên tiếng",
    placeLabel: "34 tỉnh/thành Việt Nam",
    provinceCode: null,
    durationHint: "0:11",
    description:
      "Khởi đầu hành trình kể chuyện gắn với địa điểm: đọc thử 20%, mở khóa miễn phí khi đặt chân tới tận nơi.",
    keywords: ["trailer", "gioi-thieu"],
    streamPath: "/audio/stream/01",
  },
  {
    id: "02",
    audioId: "02",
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
    streamPath: "/audio/stream/02",
    voiceStoryKey: "s01",
    defaultVoiceId: "bac-nam",
  },
  {
    id: "03",
    audioId: "03",
    numberLabel: "Tập 03",
    title: "Sáu vài mười hai nhịp cầu Trường Tiền trong sương",
    placeLabel: "Sông Hương, TP. Huế",
    provinceCode: "46",
    durationHint: "0:41",
    description:
      "Ký ức đôi bờ sông Hương, tiếng chuông Thiên Mụ vọng qua làn sương sớm và lời hẹn cũ bên nhịp cầu thép.",
    keywords: ["truong-tien", "truong tien", "song-huong", "thien-mu", "kim-long", "hue"],
    streamPath: "/audio/stream/03",
    voiceStoryKey: "s02",
    defaultVoiceId: "trung",
  },
  {
    id: "04",
    audioId: "04",
    numberLabel: "Tập 04",
    title: "Dấu nước lũ trên cột gỗ Chùa Cầu phố Hội",
    placeLabel: "Phường Hội An, TP. Đà Nẵng",
    provinceCode: "48",
    durationHint: "0:37",
    description:
      "Chuyện Lai Viễn Kiều bốn trăm năm tuổi, đôi tượng khỉ chó canh cầu và những vạch lũ khắc trên cột lim đen bóng.",
    keywords: [
      "chua-cau",
      "chua cau",
      "lai-vien-kieu",
      "hoi-an",
      "hoi an",
      "song hoai",
      "pho hoi",
      "da-nang",
      "da nang",
    ],
    streamPath: "/audio/stream/04",
    voiceStoryKey: "s02",
    defaultVoiceId: "trung",
  },
  {
    id: "05",
    audioId: "05",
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
    streamPath: "/audio/stream/05",
    voiceStoryKey: "s04",
    defaultVoiceId: "nam-tram",
  },
  {
    id: "06",
    audioId: "06",
    numberLabel: "Tập 06",
    title: "Đêm khuya Đà Lạt — Sương mù qua đồi thông",
    placeLabel: "Đà Lạt, Tỉnh Lâm Đồng",
    provinceCode: "68",
    durationHint: "2:43",
    description:
      "Số phát sóng đặc biệt giữa tiếng thông reo cao nguyên Lâm Viên: ga cổ răng cưa, dốc đá sương mù và giai thoại đêm lạnh.",
    keywords: ["da-lat", "da lat", "langbiang", "ga-co", "lam-dong", "trai-mat"],
    streamPath: "/audio/stream/06",
    voiceStoryKey: "s03",
    defaultVoiceId: "nam-tram",
  },
  {
    id: "07",
    audioId: "07",
    numberLabel: "Tập 07",
    title: "Ngọn hải đăng giữ biển giữa Hoàng Sa & Trường Sa",
    placeLabel: "Quần đảo Hoàng Sa & Trường Sa (Việt Nam)",
    provinceCode: "56",
    durationHint: "0:54",
    description:
      "Cuốn sổ trực đèn biển giữa mùa gió chướng, ánh sáng dẫn lối tàu cá ngư dân về tránh sóng ngoài khơi Biển Đông.",
    keywords: ["truong-sa", "hoang-sa", "song-tu-tay", "hai-dang", "khanh-hoa", "dao"],
    streamPath: "/audio/stream/07",
    voiceStoryKey: "s05",
    defaultVoiceId: "mientay-nu",
  },
  {
    id: "08",
    audioId: "08",
    numberLabel: "Tập 08",
    title: "Hỏi ông bà một chuyện trước khi ký ức phai màu",
    placeLabel: "Ký ức gia đình Việt",
    provinceCode: null,
    durationHint: "0:33",
    description:
      "Mỗi mái hiên, giếng làng hay góc phố nhỏ đều có một câu chuyện chỉ còn trong trí nhớ của thế hệ đi trước.",
    keywords: ["ong-ba", "ky-uc", "gia-dinh"],
    streamPath: "/audio/stream/08",
  },
];

export const AUDIO_HORROR_EPISODES: readonly HorrorAudioEpisodeItem[] = [
  {
    id: "wsp-h01",
    audioId: "v6-s01-bac-nam",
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
    streamPath: "/audio/stream/v6-s01-bac-nam",
    voiceStoryKey: "s01",
    defaultVoiceId: "bac-nam",
  },
  {
    id: "wsp-h02",
    audioId: "v6-s02-trung",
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
    streamPath: "/audio/stream/v6-s02-trung",
    voiceStoryKey: "s02",
    defaultVoiceId: "trung",
  },
  {
    id: "wsp-h03",
    audioId: "v6-s03-nam-tram",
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
    streamPath: "/audio/stream/v6-s03-nam-tram",
    voiceStoryKey: "s03",
    defaultVoiceId: "nam-tram",
  },
  {
    id: "wsp-h04",
    audioId: "v6-s04-nam-tram",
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
    streamPath: "/audio/stream/v6-s04-nam-tram",
    voiceStoryKey: "s04",
    defaultVoiceId: "nam-tram",
  },
  {
    id: "wsp-h05",
    audioId: "v6-s05-mientay-nu",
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
    streamPath: "/audio/stream/v6-s05-mientay-nu",
    voiceStoryKey: "s05",
    defaultVoiceId: "mientay-nu",
  },
];

export const AUDIO_VOICE_SAMPLES: readonly AudioVoiceSampleItem[] = [
  {
    id: "wsp-cast-01",
    name: "Thiền Tâm Đức",
    regionTag: "Nam Bắc · Hà Nội",
    toneNote: "Trầm sâu, thì thầm rợn gáy — hợp truyện phố cổ",
    sampleLine: "Đêm khuya thanh vắng, gió lạnh khẽ lùa qua mái ngói rêu phong…",
    durationHint: "0:33",
    streamPath: "/audio/stream/wsp-cast-01",
  },
  {
    id: "wsp-cast-02",
    name: "Thiện Minh",
    regionTag: "Nam Bắc · Phố cổ",
    toneNote: "Ấm áp, tự sự — hợp podcast đêm khuya & chuyện xưa",
    sampleLine: "Mỗi vùng đất trên bản đồ ba mươi tư tỉnh thành đều giữ bí mật…",
    durationHint: "0:26",
    streamPath: "/audio/stream/wsp-cast-02",
  },
  {
    id: "wsp-cast-03",
    name: "Quỳnh Anh",
    regionTag: "Nữ Bắc · Hà Nội",
    toneNote: "Sắc nét, ma mị — hợp giai thoại tâm linh & bí ẩn",
    sampleLine: "Một tiếng bước chân rất chậm bỗng vang lên ngay sau lưng…",
    durationHint: "0:28",
    streamPath: "/audio/stream/wsp-cast-03",
  },
  {
    id: "wsp-cast-04",
    name: "Ngọc Linh",
    regionTag: "Nữ Bắc · Tản văn",
    toneNote: "Dịu nhẹ, sâu lắng — hợp ký ức phố phường đêm muộn",
    sampleLine: "Gió lạnh khẽ lùa qua những hàng cây tối thẫm ngoài sân…",
    durationHint: "0:28",
    streamPath: "/audio/stream/wsp-cast-04",
  },
  {
    id: "wsp-cast-05",
    name: "Quang Sơn",
    regionTag: "Nam Trung · Huế",
    toneNote: "Trầm hùng, đậm chất cố đô — hợp chuyện sông Hương & miền Trung",
    sampleLine: "Dừng lại lắng nghe giữa khoảng lặng sau canh ba…",
    durationHint: "0:30",
    streamPath: "/audio/stream/wsp-cast-05",
  },
  {
    id: "wsp-cast-06",
    name: "Ngọc Trân",
    regionTag: "Nữ Trung · Huế/Đà Nẵng",
    toneNote: "Nhỏ nhẹ, ám ảnh — hợp truyền thuyết cổ miền Trung",
    sampleLine: "Rồi im bặt giữa màn sương dày lúc nửa đêm…",
    durationHint: "0:30",
    streamPath: "/audio/stream/wsp-cast-06",
  },
  {
    id: "wsp-cast-07",
    name: "Đức Trí",
    regionTag: "Nam Tây Nguyên · Nam",
    toneNote: "Trầm dày, chậm rãi rùng rợn — giọng kể kinh dị chủ lực",
    sampleLine: "Sương mù phủ kín đồi thông khi chuyến tàu cuối vừa dừng…",
    durationHint: "0:34",
    streamPath: "/audio/stream/wsp-cast-07",
  },
  {
    id: "wsp-cast-08",
    name: "Thái Sơn",
    regionTag: "Nam Đông Nam Bộ",
    toneNote: "Mộc mạc, gần gũi — hợp giai thoại Sài Gòn & Chợ Lớn",
    sampleLine: "Ánh đèn đường hắt xuống mặt nước đen dưới chân cầu…",
    durationHint: "0:29",
    streamPath: "/audio/stream/wsp-cast-08",
  },
  {
    id: "wsp-cast-09",
    name: "Mỹ Duyên",
    regionTag: "Nữ Miền Tây · Cà Mau",
    toneNote: "Ngọt ấm, truyền cảm — hợp chuyện sông nước & rừng tràm",
    sampleLine: "Bóng tối trùm kín những con rạch nhỏ giữa rừng tràm…",
    durationHint: "0:33",
    streamPath: "/audio/stream/wsp-cast-09",
  },
  {
    id: "wsp-cast-10",
    name: "Kim Thanh",
    regionTag: "Nữ Nam Bộ · Đọc truyện",
    toneNote: "Chậm rãi, sâu lắng — hợp hồi ức đêm khuya phương Nam",
    sampleLine: "Mời bạn đeo tai nghe vào và bước vào câu chuyện đêm nay…",
    durationHint: "0:35",
    streamPath: "/audio/stream/wsp-cast-10",
  },
  {
    id: "wsp-cast-11",
    name: "Lão Trầm Đêm Khuya",
    regionTag: "Bắc – Nam trầm đặc biệt",
    toneNote: "Giọng trầm sâu phối trộn Bắc–Nam chuyên trị truyện kinh dị",
    sampleLine: "Có bao giờ bạn dừng lại lắng nghe giữa khoảng lặng sau canh ba…",
    durationHint: "0:34",
    streamPath: "/audio/stream/wsp-cast-11",
  },
  {
    id: "cast-thuc-doan",
    name: "Thục Đoan",
    regionTag: "Nữ Nam · Hồi ức",
    toneNote: "Ngọt ấm, gần gũi — hợp hồi ức gia đình & đời sống",
    sampleLine: "Chiều Chợ Lớn thoảng mùi thảo mộc và tiếng rao quen…",
    durationHint: "0:29",
    streamPath: "/audio/stream/cast-thuc-doan",
  },
];

export const AUDIO_AB_COMPARISONS: readonly AudioAbComparisonItem[] = [
  {
    id: "ab-nam",
    voiceName: "Đức Trí",
    regionLabel: "Nam Bộ & Tây Nguyên",
    beforeId: "wsp-ab-a-nam",
    beforeStreamPath: "/audio/stream/wsp-ab-a-nam",
    beforeDuration: "0:19",
    afterId: "wsp-ab-b-nam",
    afterStreamPath: "/audio/stream/wsp-ab-b-nam",
    afterDuration: "0:22",
  },
  {
    id: "ab-bac",
    voiceName: "Thiền Tâm Đức",
    regionLabel: "Bắc Bộ · Hà Nội",
    beforeId: "wsp-ab-a-bac",
    beforeStreamPath: "/audio/stream/wsp-ab-a-bac",
    beforeDuration: "0:19",
    afterId: "wsp-ab-b-bac",
    afterStreamPath: "/audio/stream/wsp-ab-b-bac",
    afterDuration: "0:21",
  },
  {
    id: "ab-trung",
    voiceName: "Quang Sơn",
    regionLabel: "Miền Trung · Huế",
    beforeId: "wsp-ab-a-trung",
    beforeStreamPath: "/audio/stream/wsp-ab-a-trung",
    beforeDuration: "0:17",
    afterId: "wsp-ab-b-trung",
    afterStreamPath: "/audio/stream/wsp-ab-b-trung",
    afterDuration: "0:20",
  },
];

export function normalizeVietnameseSearchText(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[đĐ]/g, "d")
    .toLowerCase()
    .trim();
}

export function matchAudioEpisodeForStory(story: {
  slug: string;
  title: string;
  place_label?: string;
  province_code?: string;
}): AudioEpisodeItem | null {
  const normalizedHaystack = ` ${normalizeVietnameseSearchText(
    `${story.slug} ${story.title} ${story.place_label ?? ""}`,
  ).replace(/[^a-z0-9]+/g, " ")} `;

  for (const episode of AUDIO_RADIO_EPISODES) {
    if (episode.id === "01" || episode.id === "08") continue;
    for (const kw of episode.keywords) {
      const normalizedKw = normalizeVietnameseSearchText(kw).replace(/[^a-z0-9]+/g, " ").trim();
      if (!normalizedKw) continue;
      if (normalizedHaystack.includes(` ${normalizedKw} `)) {
        return episode;
      }
    }
  }

  if (story.province_code) {
    const byProvince = AUDIO_RADIO_EPISODES.find(
      (ep) => ep.provinceCode === story.province_code && ep.id !== "01" && ep.id !== "08",
    );
    if (byProvince) return byProvince;
  }

  return null;
}

export interface StoryAudioVoiceVariant {
  readonly voiceId: NarratorVoiceId;
  readonly label: string;
  readonly shortLabel: string;
  readonly narratorName: string;
  readonly regionTag: string;
  readonly toneNote: string;
  readonly audioId: string;
  readonly streamPath: string;
}

export interface StoryAudioMeta {
  readonly storyId: string | null;
  readonly episode: AudioEpisodeItem;
  readonly defaultVoiceId: NarratorVoiceId;
  readonly accessMode: AudioAccessMode;
  readonly isExactMatch: boolean;
  readonly voices: readonly StoryAudioVoiceVariant[];
}

export function resolveStoryAudioMeta(input: {
  readonly storyId?: string | null;
  readonly slug: string;
  readonly title: string;
  readonly place_label?: string;
  readonly province_code?: string;
  readonly unlock_state?: "LOCKED" | "UNLOCKED" | "OWN" | string;
}): StoryAudioMeta {
  const exact = matchAudioEpisodeForStory(input);
  let episode: AudioEpisodeItem;
  let isExactMatch = false;

  if (exact) {
    episode = exact;
    isExactMatch = true;
  } else {
    const numCode = input.province_code ? Number.parseInt(input.province_code, 10) : 1;
    let horrorIdx = 0;
    if (Number.isFinite(numCode)) {
      if (numCode <= 37) {
        horrorIdx = 0;
      } else if (numCode <= 52) {
        horrorIdx = 1;
      } else if (numCode <= 68) {
        horrorIdx = 2;
      } else if (numCode <= 79) {
        horrorIdx = 3;
      } else {
        horrorIdx = 4;
      }
    }
    episode =
      AUDIO_HORROR_EPISODES[horrorIdx] ??
      AUDIO_HORROR_EPISODES[0] ??
      AUDIO_RADIO_EPISODES[0] ?? {
        id: "wsp-h01",
        audioId: "v6-s01-bac-nam",
        numberLabel: "Bắc Bộ · Hà Nội",
        title: "Dinh thự 300 Kim Mã và tiếng gõ cửa lúc canh ba",
        placeLabel: "Phố cổ & trục Kim Mã · TP. Hà Nội",
        provinceCode: "01",
        durationHint: "1:08",
        description: "",
        keywords: [],
        streamPath: "/audio/stream/v6-s01-bac-nam",
        voiceStoryKey: "s01",
        defaultVoiceId: "bac-nam",
      };
  }

  const defaultVoiceId: NarratorVoiceId = episode.defaultVoiceId ?? "bac-nam";
  const accessMode: AudioAccessMode =
    input.unlock_state === "UNLOCKED" || input.unlock_state === "OWN"
      ? "full"
      : "companion_preview";

  const storyKey = episode.voiceStoryKey;
  const voices: StoryAudioVoiceVariant[] = STORY_NARRATOR_VOICES.map((voice) => {
    const audioId = storyKey
      ? resolveStoryVoiceAudioId(storyKey, voice.id)
      : episode.audioId;
    return {
      voiceId: voice.id,
      label: voice.label,
      shortLabel: voice.shortLabel,
      narratorName: voice.narratorName,
      regionTag: voice.regionTag,
      toneNote: voice.toneNote,
      audioId,
      streamPath: resolveAudioStreamPath(audioId),
    };
  });

  return {
    storyId: input.storyId ?? null,
    episode,
    defaultVoiceId,
    accessMode,
    isExactMatch,
    voices,
  };
}
