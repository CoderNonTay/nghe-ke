import { VIETNAM_PROVINCES } from "../provinces.js";
import type {
  RegionalSealCatalogEntry,
  RegionalSealMotifId,
  RegionalSealMotifMeta,
  VietnamRegionCode,
} from "./types.js";

export type {
  RegionalSealCatalogEntry,
  RegionalSealMotifId,
  RegionalSealMotifMeta,
  VietnamRegionCode,
} from "./types.js";

export const REGIONAL_SEAL_MOTIF_IDS = [
  "thap-rua",
  "mai-dinh",
  "non-cao",
  "hai-dang",
  "ngo-mon",
  "rung-thong",
  "cau-vong",
  "song-nuoc",
] as const;

export const REGIONAL_SEAL_MOTIFS: Readonly<Record<RegionalSealMotifId, RegionalSealMotifMeta>> = {
  "thap-rua": {
    id: "thap-rua",
    sealTitle: "Ấn Khuê Văn",
    description: "Khuê Văn Các & Tháp Rùa kinh kỳ",
  },
  "mai-dinh": {
    id: "mai-dinh",
    sealTitle: "Ấn Đình Làng",
    description: "Mái đình cong & trống đồng Bắc Bộ",
  },
  "non-cao": {
    id: "non-cao",
    sealTitle: "Ấn Non Cao",
    description: "Đỉnh núi mây vờn Tây Bắc – Đông Bắc",
  },
  "hai-dang": {
    id: "hai-dang",
    sealTitle: "Ấn Thủy Ba",
    description: "Hải đăng đá & sóng thủy ba Biển Đông",
  },
  "ngo-mon": {
    id: "ngo-mon",
    sealTitle: "Ấn Cố Đô",
    description: "Ngọ Môn & cầu vòm sông Hương",
  },
  "rung-thong": {
    id: "rung-thong",
    sealTitle: "Ấn Cao Nguyên",
    description: "Rừng thông sương & nhà rông Tây Nguyên",
  },
  "cau-vong": {
    id: "cau-vong",
    sealTitle: "Ấn Phố Sông",
    description: "Vòm cầu cổ & bến nước Đông Nam Bộ",
  },
  "song-nuoc": {
    id: "song-nuoc",
    sealTitle: "Ấn Sông Nước",
    description: "Xuồng ba lá & rừng tràm Cửu Long",
  },
};

export const PROVINCE_SEAL_MOTIF_MAP: Readonly<Record<string, RegionalSealMotifId>> = {
  "01": "thap-rua",
  "24": "mai-dinh",
  "25": "mai-dinh",
  "33": "mai-dinh",
  "37": "mai-dinh",
  "04": "non-cao",
  "08": "non-cao",
  "11": "non-cao",
  "12": "non-cao",
  "14": "non-cao",
  "15": "non-cao",
  "19": "non-cao",
  "20": "non-cao",
  "22": "hai-dang",
  "31": "hai-dang",
  "51": "hai-dang",
  "56": "hai-dang",
  "38": "ngo-mon",
  "40": "ngo-mon",
  "42": "ngo-mon",
  "44": "ngo-mon",
  "46": "ngo-mon",
  "48": "ngo-mon",
  "52": "rung-thong",
  "66": "rung-thong",
  "68": "rung-thong",
  "75": "cau-vong",
  "79": "cau-vong",
  "80": "cau-vong",
  "82": "song-nuoc",
  "86": "song-nuoc",
  "91": "song-nuoc",
  "92": "song-nuoc",
  "96": "song-nuoc",
};

interface ProvinceSealCopy {
  readonly sealTitle: string;
  readonly loreSummary: string;
}

const PROVINCE_SEAL_COPY: Readonly<Record<string, ProvinceSealCopy>> = {
  "01": {
    sealTitle: "Ấn Thăng Long · Tháp Rùa",
    loreSummary:
      "Thủ đô ngàn năm văn hiến bên hồ Hoàn Kiếm và sông Hồng, nơi cửa ô gạch cổ giữ nhịp mõ canh đêm.",
  },
  "04": {
    sealTitle: "Ấn Non Nước · Pác Bó",
    loreSummary:
      "Miền đá vôi biên viễn với thác Bản Giốc, suối Lê-nin và những bản làng Tày Nùng trầm mặc trong mây.",
  },
  "08": {
    sealTitle: "Ấn Tuyên Quang · Đá Hà Giang",
    loreSummary:
      "Hợp lưu sông Lô cùng cao nguyên đá Đồng Văn, nơi hoa tam giác mạch và phiên chợ vùng cao nối dài ký ức.",
  },
  "11": {
    sealTitle: "Ấn Mường Thanh · Đèo Pha Đin",
    loreSummary:
      "Lòng chảo Tây Bắc hùng vĩ vang vọng sử thi Mường Thanh, hoa ban trắng nở dọc triền núi gió lộng.",
  },
  "12": {
    sealTitle: "Ấn Đỉnh Mây · Ô Quy Hồ",
    loreSummary:
      "Miền đầu nguồn sông Đà với những cung đèo chạm mây và nếp nhà trình tường ẩn hiện giữa rừng già.",
  },
  "14": {
    sealTitle: "Ấn Thảo Nguyên · Tà Xùa",
    loreSummary:
      "Cao nguyên Mộc Châu mù sương cùng biển mây Tà Xùa, nơi tiếng khèn Thái ngân vang bên bếp lửa đêm.",
  },
  "15": {
    sealTitle: "Ấn Hoàng Liên · Sông Hồng",
    loreSummary:
      "Nóc nhà Fansipan, ruộng bậc thang Mù Cang Chải và cửa ngõ thượng nguồn sông Hồng đổ vào đất Việt.",
  },
  "19": {
    sealTitle: "Ấn Đệ Nhất Trà · Ba Bể",
    loreSummary:
      "Đồi chè Tân Cương nối liền hồ Ba Bể xanh biếc, lưu giữ câu hát Then và ký ức chiến khu xưa.",
  },
  "20": {
    sealTitle: "Ấn Ải Chi Lăng · Kỳ Cùng",
    loreSummary:
      "Thành cổ Xứ Lạng bên dòng Kỳ Cùng chảy ngược, nơi ải Chi Lăng ngàn đời khắc ghi khí phách giữ biên.",
  },
  "22": {
    sealTitle: "Ấn Kỳ Quan · Hạ Long",
    loreSummary:
      "Hàng nghìn đảo đá vôi vịnh Hạ Long và non thiêng Yên Tử, nơi ngọn hải đăng Cô Tô soi lối ngư dân.",
  },
  "24": {
    sealTitle: "Ấn Kinh Bắc · Quan Họ",
    loreSummary:
      "Đất mái đình cong, tranh Đông Hồ và câu hát giao duyên bên sông Cầu, nối liền dải đất Bắc Giang trù phú.",
  },
  "25": {
    sealTitle: "Ấn Đất Tổ · Hùng Vương",
    loreSummary:
      "Ngã ba Bạch Hạc tụ thủy, đền Hùng linh thiêng cùng đất Mường Hòa Bình và đỉnh Tam Đảo mờ sương.",
  },
  "31": {
    sealTitle: "Ấn Thành Phố Cảng · Bạch Đằng",
    loreSummary:
      "Cửa biển phượng đỏ nối liền xứ Đông Hải Dương, vang bóng sóng Bạch Đằng và đảo ngọc Cát Bà.",
  },
  "33": {
    sealTitle: "Ấn Phố Hiến · Chiếu Chèo",
    loreSummary:
      "Thương cảng Phố Hiến xưa hòa cùng đồng lúa Thái Bình, nơi tiếng trống chèo và chùa Keo bền gan cùng năm tháng.",
  },
  "37": {
    sealTitle: "Ấn Cố Đô · Tràng An",
    loreSummary:
      "Kinh đô Hoa Lư đá dựng hòa cùng đất văn hiến Nam Định – Hà Nam, nơi chuông chùa Bái Đính ngân qua sóng nước.",
  },
  "38": {
    sealTitle: "Ấn Thành Nhà Hồ · Sông Mã",
    loreSummary:
      "Đất Lam Kinh hào kiệt và thành đá Tây Đô kỳ vĩ bên cầu Hàm Rồng soi bóng dòng sông Mã.",
  },
  "40": {
    sealTitle: "Ấn Sông Lam · Làng Sen",
    loreSummary:
      "Núi Hồng sông Lam câu ví giặm nặng tình, quê hương Làng Sen và cánh đồng hoa hướng dương miền Tây xứ Nghệ.",
  },
  "42": {
    sealTitle: "Ấn Núi Hồng · Ngã Ba Đồng Lộc",
    loreSummary:
      "Dải đất Hoành Sơn kiên trung, quê hương đại thi hào Nguyễn Du với tiếng đàn Kiều vọng bên dòng La.",
  },
  "44": {
    sealTitle: "Ấn Hiền Lương · Phong Nha",
    loreSummary:
      "Sông Thạch Hãn, cầu Hiền Lương nối đôi bờ và hệ thống hang động Phong Nha – Kẻ Bàng kỳ bí bậc nhất.",
  },
  "46": {
    sealTitle: "Ấn Cố Đô · Sông Hương",
    loreSummary:
      "Kinh thành Huế rêu phong, chùa Thiên Mụ và nhã nhạc cung đình trầm lắng trên từng nhịp cầu Trường Tiền.",
  },
  "48": {
    sealTitle: "Ấn Hải Vân · Phố Cổ Hội An",
    loreSummary:
      "Cầu Rồng bên sông Hàn, Chùa Cầu Hội An đèn lồng vàng ấm cùng đặc khu Hoàng Sa thiêng liêng giữa Biển Đông.",
  },
  "51": {
    sealTitle: "Ấn Thiên Ấn · Lý Sơn",
    loreSummary:
      "Đỉnh Thiên Ấn sông Trà kết nối đại ngàn Kon Tum và đảo tiền tiêu Lý Sơn nơi đội hùng binh Hoàng Sa xuất bến.",
  },
  "52": {
    sealTitle: "Ấn Đất Võ · Biển Hồ",
    loreSummary:
      "Tháp Chăm Bình Định và tiếng cồng chiêng đại ngàn quanh Biển Hồ Pleiku lộng gió bazan.",
  },
  "56": {
    sealTitle: "Ấn Trầm Hương · Trường Sa",
    loreSummary:
      "Vịnh Nha Trang xanh thẳm, tháp Chăm Ninh Thuận nắng gió cùng đặc khu Trường Sa sừng sững nơi đầu sóng.",
  },
  "66": {
    sealTitle: "Ấn Đại Ngàn · Ghềnh Đá Đĩa",
    loreSummary:
      "Cao nguyên Đắk Lắk hòa cùng biển Phú Yên, nơi thác Dray Nur và ghềnh đá bazan nối liền rừng với sóng.",
  },
  "68": {
    sealTitle: "Ấn Cao Nguyên · Ngàn Thông",
    loreSummary:
      "Phố núi Đà Lạt trong màn sương, hồ Xuân Hương và cung đường nối cao nguyên Đắk Nông tới biển Mũi Né.",
  },
  "75": {
    sealTitle: "Ấn Biên Hòa · Rừng Mã Đà",
    loreSummary:
      "Đất gốm Biên Hòa bên sông Đồng Nai nối liền chiến khu Đ và rừng cao su đỏ Bình Phước.",
  },
  "79": {
    sealTitle: "Ấn Bến Nghé · Sài Gòn",
    loreSummary:
      "Đô thị phương Nam bên sông Sài Gòn kết nối đất gốm Bình Dương và hải đăng Vũng Tàu – Côn Đảo.",
  },
  "80": {
    sealTitle: "Ấn Núi Bà Đen · Vàm Cỏ",
    loreSummary:
      "Đỉnh Bà Đen sừng sững bên dòng Vàm Cỏ Tây – Vàm Cỏ Đông, giao hòa nét văn hóa biên thùy và đồng bằng.",
  },
  "82": {
    sealTitle: "Ấn Sen Hồng · Cửu Long",
    loreSummary:
      "Vườn tràm Tháp Mười, làng hoa Sa Đéc và miệt vườn Mỹ Tho soi bóng phù sa sông Tiền quanh năm.",
  },
  "86": {
    sealTitle: "Ấn Miệt Vườn · Ba Dòng Sông",
    loreSummary:
      "Đất cù lao giữa Tiền Giang – Hậu Giang, xứ dừa Bến Tre và những ngôi chùa Khmer cổ kính Trà Vinh.",
  },
  "91": {
    sealTitle: "Ấn Thất Sơn · Đảo Ngọc",
    loreSummary:
      "Vùng Bảy Núi huyền tích nối liền biển Tây và đảo ngọc Phú Quốc – Thổ Chu giữ yên bờ cõi Tây Nam.",
  },
  "92": {
    sealTitle: "Ấn Chợ Nổi · Tây Đô",
    loreSummary:
      "Bến Ninh Kiều, chợ nổi Cái Răng tấp nập ghe xuồng hòa cùng giai điệu ngũ âm Sóc Trăng và đồng lúa Hậu Giang.",
  },
  "96": {
    sealTitle: "Ấn Đất Mũi · Rừng Đước",
    loreSummary:
      "Mũi Cà Mau nơi cuối trời phương Nam, rừng đước U Minh Hạ và tiếng đờn kìm Bạc Liêu vọng qua con nước.",
  },
};

const REGION_LABEL_BY_CODE: Readonly<Record<VietnamRegionCode, string>> = {
  BAC: "Bắc Bộ",
  TRUNG: "Trung Bộ & Tây Nguyên",
  NAM: "Nam Bộ",
};

export function getProvinceRegionCode(provinceCode: string): VietnamRegionCode {
  const num = Number.parseInt(provinceCode, 10);
  if (Number.isFinite(num) && num <= 37) return "BAC";
  if (Number.isFinite(num) && num <= 68) return "TRUNG";
  return "NAM";
}

export function getProvinceSealMotifId(provinceCode: string): RegionalSealMotifId {
  return PROVINCE_SEAL_MOTIF_MAP[provinceCode] ?? "mai-dinh";
}

export function getProvinceSealMotifName(provinceCode: string): string {
  return REGIONAL_SEAL_MOTIFS[getProvinceSealMotifId(provinceCode)].sealTitle;
}

export function getProvinceSealMotifDescription(provinceCode: string): string {
  return REGIONAL_SEAL_MOTIFS[getProvinceSealMotifId(provinceCode)].description;
}

/**
 * Danh mục ấn triện cho đủ 34 tỉnh/thành Việt Nam (khớp `VIETNAM_PROVINCES`).
 */
export const REGIONAL_SEAL_CATALOG: readonly RegionalSealCatalogEntry[] = VIETNAM_PROVINCES.map(
  (province) => {
    const motif = getProvinceSealMotifId(province.code);
    const region = getProvinceRegionCode(province.code);
    const copy = PROVINCE_SEAL_COPY[province.code];
    return {
      code: province.code,
      name: province.name,
      region,
      regionLabel: REGION_LABEL_BY_CODE[region],
      motif,
      sealTitle: copy?.sealTitle ?? REGIONAL_SEAL_MOTIFS[motif].sealTitle,
      loreSummary:
        copy?.loreSummary ??
        `${province.name} — vùng đất lưu giữ ký ức và câu chuyện bản địa Việt Nam.`,
    };
  },
);

export const REGIONAL_SEAL_BY_CODE: Readonly<Record<string, RegionalSealCatalogEntry>> =
  Object.fromEntries(REGIONAL_SEAL_CATALOG.map((entry) => [entry.code, entry]));

export function getRegionalSealEntry(
  provinceCode: string,
): RegionalSealCatalogEntry | undefined {
  return REGIONAL_SEAL_BY_CODE[provinceCode];
}
