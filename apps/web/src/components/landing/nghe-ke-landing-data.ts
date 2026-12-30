import {
  BUSINESS_RULES,
  type NarratorVoiceId,
  REGIONAL_SEAL_BY_CODE,
  resolveDemoAudioPath,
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
  fuzzyMinM: BUSINESS_RULES.FUZZY_RADIUS_MIN_M,
  fuzzyMaxM: BUSINESS_RULES.FUZZY_RADIUS_MAX_M,
  fuzzyDefaultM: BUSINESS_RULES.FUZZY_RADIUS_DEFAULT_M,
  unlockDomLuaPrice: BUSINESS_RULES.UNLOCK_PRICE_DOM_LUA,
  welcomeBonusDomLua: BUSINESS_RULES.WELCOME_BONUS_DOM_LUA,
  domLuaCap: BUSINESS_RULES.DOM_LUA_BALANCE_CAP,
  narratorVoicesCount: STORY_NARRATOR_VOICES.length,
  sovereigntyShort: SOVEREIGNTY_LABELS.map((item) => item.nameVi.replace(" (Việt Nam)", "")).join(
    " & ",
  ),
} as const;

export const HERO_AUDIO_TRACK = {
  id: "v6-s01-bac-nam",
  src: resolveDemoAudioPath("v6-s01-bac-nam"),
  title: "Ô Quan Chưởng · Tiếng bước chân phố cổ",
  narrator: "Khánh Toàn · Bắc Nam",
  durationFallbackSec: 68,
} as const;

export type HeroPillTone = "son" | "tram" | "vang" | "ngoc";

export interface HeroRotatingPhrase {
  readonly id: string;
  readonly label: string;
  readonly tone: HeroPillTone;
  readonly focusFragment: "vignette" | "seal" | "excerpt" | "audio";
}

export const HERO_ROTATING_PHRASES: readonly HeroRotatingPhrase[] = [
  {
    id: "pho-co",
    label: "Nghe chuyện phố cổ",
    tone: "son",
    focusFragment: "vignette",
  },
  {
    id: "ha-noi",
    label: "Mở ấn Hà Nội",
    tone: "ngoc",
    focusFragment: "seal",
  },
  {
    id: "hue-dem",
    label: "Lắng nghe Huế đêm",
    tone: "vang",
    focusFragment: "audio",
  },
  {
    id: "34-tinh",
    label: "Khám phá 34 tỉnh",
    tone: "tram",
    focusFragment: "excerpt",
  },
] as const;

export interface StoryPillarBadge {
  readonly id: string;
  readonly label: string;
  readonly note: string;
}

export const THREE_STORY_PILLARS: readonly StoryPillarBadge[] = [
  {
    id: "van-hoa",
    label: "Văn hóa – Lịch sử",
    note: "Dư địa chí, di tích và ký ức trăm năm",
  },
  {
    id: "pho-phuong",
    label: "Chuyện phố phường",
    note: "Nhịp sống, hàng quán và con ngõ thân quen",
  },
  {
    id: "truyen-thuyet",
    label: "Truyền thuyết – Bí ẩn",
    note: "Giai thoại dân gian truyền miệng qua nhiều thế hệ",
  },
] as const;

export type LandmarkVignetteKind =
  | "thap-rua"
  | "o-quan-chuong"
  | "truong-tien"
  | "chua-cau"
  | "cau-mong"
  | "hai-dang";

export interface InteractiveMapLandmark {
  readonly id: string;
  readonly vignette: LandmarkVignetteKind;
  readonly name: string;
  readonly provinceCode: string;
  readonly provinceLabel: string;
  readonly regionTag: "Bắc Bộ" | "Miền Trung" | "Nam Bộ" | "Biển Đảo";
  readonly pillar: string;
  readonly previewExcerpt: string;
  readonly unlockHint: string;
  readonly mapX: number;
  readonly mapY: number;
}

export const INTERACTIVE_MAP_LANDMARKS: readonly InteractiveMapLandmark[] = [
  {
    id: "lm-thap-rua",
    vignette: "thap-rua",
    name: "Tháp Rùa · Hồ Gươm",
    provinceCode: "01",
    provinceLabel: "TP. Hà Nội",
    regionTag: "Bắc Bộ",
    pillar: "Văn hóa – Lịch sử",
    previewExcerpt:
      "Sương sớm phủ mặt hồ Lục Thủy, tiếng chuông Nhà Thờ lớn hòa cùng nhịp chèo khua nước quanh gò rùa cổ rêu phong...",
    unlockHint: "Mở khóa 0đ khi dạo quanh Bờ Hồ hoặc dùng 20 Đốm Lửa",
    mapX: 43,
    mapY: 22,
  },
  {
    id: "lm-o-quan-chuong",
    vignette: "o-quan-chuong",
    name: "Ô Quan Chưởng",
    provinceCode: "01",
    provinceLabel: "Phố cổ Hà Nội",
    regionTag: "Bắc Bộ",
    pillar: "Chuyện phố phường",
    previewExcerpt:
      "Cửa Đông Hà Môn giữ nguyên vòm gạch vồ qua ba thế kỷ, nơi gánh hàng sớm và ấm trà đá vỉa hè kể lại chuyện Thăng Long xưa...",
    unlockHint: "Mở khóa 0đ trong bán kính thực địa hoặc 20 Đốm Lửa",
    mapX: 48,
    mapY: 26,
  },
  {
    id: "lm-truong-tien",
    vignette: "truong-tien",
    name: "Cầu Trường Tiền",
    provinceCode: "46",
    provinceLabel: "Sông Hương · TP. Huế",
    regionTag: "Miền Trung",
    pillar: "Văn hóa – Lịch sử",
    previewExcerpt:
      "Sáu vài mười hai nhịp cầu thép soi bóng dòng Hương Giang trầm mặc, giữ lại lời hẹn cũ bên tiếng chuông chùa Thiên Mụ...",
    unlockHint: "Đứng bên bờ sông Hương mở khóa 0đ hoặc 20 Đốm Lửa",
    mapX: 54,
    mapY: 46,
  },
  {
    id: "lm-chua-cau",
    vignette: "chua-cau",
    name: "Chùa Cầu Phố Hội",
    provinceCode: "48",
    provinceLabel: "Hội An · TP. Đà Nẵng",
    regionTag: "Miền Trung",
    pillar: "Truyền thuyết – Bí ẩn",
    previewExcerpt:
      "Những vạch mực nước lũ khắc trên cột gỗ lim đen bóng của Lai Viễn Kiều vẫn kể tiếp huyền tích đôi tượng khỉ chó canh cầu...",
    unlockHint: "Mở 0đ tại phố cổ Hội An hoặc 20 Đốm Lửa",
    mapX: 59,
    mapY: 53,
  },
  {
    id: "lm-cau-mong",
    vignette: "cau-mong",
    name: "Cầu Mống Bến Nghé",
    provinceCode: "79",
    provinceLabel: "Trung tâm TP. Hồ Chí Minh",
    regionTag: "Nam Bộ",
    pillar: "Chuyện phố phường",
    previewExcerpt:
      "Nhịp cầu xanh ngọc bắc qua rạch Bến Nghé từ thế kỷ XIX, nơi gió sông Sài Gòn mang theo ký ức những chuyến đò Chợ Lớn...",
    unlockHint: "Mở 0đ tại bến Bến Nghé hoặc 20 Đốm Lửa",
    mapX: 49,
    mapY: 77,
  },
  {
    id: "lm-hai-dang",
    vignette: "hai-dang",
    name: "Hải Đăng Biển Đông",
    provinceCode: "56",
    provinceLabel: "Hoàng Sa & Trường Sa (Việt Nam)",
    regionTag: "Biển Đảo",
    pillar: "Văn hóa – Lịch sử",
    previewExcerpt:
      "Cuốn sổ trực đèn biển giữa mùa gió chướng ghi lại ngọn sáng dẫn lối tàu cá ngư dân về tránh sóng ngoài khơi Biển Đông...",
    unlockHint: "Chạm để đọc hành trình biển đảo · 20 Đốm Lửa miễn phí",
    mapX: 79,
    mapY: 64,
  },
] as const;

export interface LandingVoiceTrack {
  readonly voiceId: NarratorVoiceId;
  readonly audioId: string;
  readonly src: string;
  readonly label: string;
  readonly narratorName: string;
  readonly regionTag: string;
  readonly sampleLine: string;
  readonly durationLabel: string;
  readonly bars: readonly number[];
}

const VOICE_TRACK_META: Readonly<
  Record<
    NarratorVoiceId,
    {
      readonly audioId: string;
      readonly sampleLine: string;
      readonly durationLabel: string;
      readonly toneOverride: string;
      readonly bars: readonly number[];
    }
  >
> = {
  "bac-nam": {
    audioId: "v6-s01-bac-nam",
    sampleLine:
      "“Dưới vòm gạch Ô Quan Chưởng, gió bấc lùa qua mái ngói cũ và giọng kể chậm rãi mở ra lớp ký ức kinh kỳ…”",
    durationLabel: "01:08",
    toneOverride: "Trầm sâu, ấm áp — hợp truyện phố cổ & lịch sử Thăng Long",
    bars: [34, 62, 48, 86, 56, 92, 44, 76, 88, 52, 68, 90, 48, 72],
  },
  "bac-nu": {
    audioId: "v6-s01-bac-nu",
    sampleLine:
      "“Mặt hồ Gươm phẳng lặng trong sương sớm, từng nếp chuyện hàng Đào, hàng Bạc hiện về rõ mồn một…”",
    durationLabel: "00:54",
    toneOverride: "Êm dịu, truyền cảm — hợp tản văn phố phường & giai thoại",
    bars: [28, 54, 76, 62, 84, 46, 70, 90, 58, 74, 48, 82, 64, 44],
  },
  trung: {
    audioId: "v6-s01-trung",
    sampleLine:
      "“Sáu vài mười hai nhịp Trường Tiền soi bóng sông Hương, tiếng mái chèo khua rất đều trong làn sương cố đô…”",
    durationLabel: "01:04",
    toneOverride: "Trầm lắng cố đô — hợp di sản miền Trung & sông Hương",
    bars: [38, 50, 66, 76, 58, 82, 70, 52, 78, 86, 54, 66, 72, 46],
  },
  "nam-tram": {
    audioId: "v6-s01-nam-tram",
    sampleLine:
      "“Gió rạch Bến Nghé thổi qua nhịp cầu Mống xanh rêu, nhắc lại những bến ghe tấp nập một thuở Sài Gòn…”",
    durationLabel: "01:12",
    toneOverride: "Trầm dày, cuốn hút — hợp chuyện Sài Gòn & truyền thuyết",
    bars: [44, 78, 60, 92, 70, 52, 88, 64, 94, 58, 74, 82, 50, 68],
  },
  "mientay-nu": {
    audioId: "v6-s01-mientay-nu",
    sampleLine:
      "“Đèn dầu trên mũi ghe thương hồ hắt xuống mặt rạch, lời kể miệt vườn ngọt ấm đưa ta về ký ức sông Hậu…”",
    durationLabel: "01:02",
    toneOverride: "Ngọt ấm, thì thầm — hợp chuyện sông nước & biển đảo",
    bars: [26, 48, 68, 54, 74, 84, 50, 66, 80, 60, 52, 76, 62, 42],
  },
};

export const LANDING_VOICE_TRACKS: readonly LandingVoiceTrack[] = STORY_NARRATOR_VOICES.map(
  (voice) => {
    const meta = VOICE_TRACK_META[voice.id];
    return {
      voiceId: voice.id,
      audioId: meta.audioId,
      src: resolveDemoAudioPath(meta.audioId),
      label: voice.label,
      narratorName: voice.narratorName,
      regionTag: voice.regionTag,
      sampleLine: meta.sampleLine,
      durationLabel: meta.durationLabel,
      bars: meta.bars,
    };
  },
);

export interface InteractiveProvinceSeal {
  readonly code: string;
  readonly shortName: string;
  readonly fullName: string;
  readonly regionLabel: string;
  readonly sealTitle: string;
  readonly loreSummary: string;
  readonly unlockMode: "Thực địa 0đ" | "20 Đốm Lửa";
  readonly accentHue: "son" | "ngoc" | "vang";
}

const SEAL_PROVINCE_CODES = ["01", "46", "48", "56", "79", "92"] as const;

export const INTERACTIVE_PROVINCE_SEALS: readonly InteractiveProvinceSeal[] =
  SEAL_PROVINCE_CODES.map((code, index) => {
    const entry = REGIONAL_SEAL_BY_CODE[code];
    return {
      code,
      shortName: (entry?.name ?? "").replace(/^Thành phố |^Tỉnh /, ""),
      fullName: entry?.name ?? `Tỉnh ${code}`,
      regionLabel: entry?.regionLabel ?? "Việt Nam",
      sealTitle: entry?.sealTitle ?? "Ấn Di Sản",
      loreSummary: entry?.loreSummary ?? "",
      unlockMode: index % 2 === 0 ? "Thực địa 0đ" : "20 Đốm Lửa",
      accentHue: index % 3 === 0 ? "son" : index % 3 === 1 ? "vang" : "ngoc",
    };
  });

export const FOOTER_LEGAL_LINKS = [
  { href: "/gioi-thieu", label: "Giới thiệu & Pháp lý" },
  { href: "/phap-ly/chinh-sach-quyen-rieng-tu", label: "Quyền riêng tư" },
  { href: "/phap-ly/dieu-khoan-su-dung", label: "Điều khoản sử dụng" },
  { href: "/phap-ly/quy-tac-cong-dong", label: "Quy tắc cộng đồng" },
  { href: "/lien-he-khan", label: "Liên hệ khẩn" },
  { href: "/xoa-tai-khoan", label: "Xóa tài khoản" },
] as const;
