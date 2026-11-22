/**
 * NGHE KỂ — DANH MỤC 34 TỈNH/THÀNH VIỆT NAM (từ 01/7/2025, không còn cấp huyện)
 * Kèm tọa độ tâm đất liền cố định & nhãn chủ quyền bắt buộc cho hai quần đảo Hoàng Sa và Trường Sa (AGENTS.md Quy tắc 7 & 8).
 */

export interface ProvinceInfo {
  readonly code: string;
  readonly name: string;
  readonly unitType: "TINH" | "THANH_PHO";
  readonly mergedFrom: string | null;
  readonly centerLat: number;
  readonly centerLng: number;
}

export const VIETNAM_PROVINCES: readonly ProvinceInfo[] = [
  { code: "01", name: "Hà Nội", unitType: "THANH_PHO", mergedFrom: null, centerLat: 21.0285, centerLng: 105.8542 },
  { code: "04", name: "Cao Bằng", unitType: "TINH", mergedFrom: null, centerLat: 22.6657, centerLng: 106.2579 },
  { code: "08", name: "Tuyên Quang", unitType: "TINH", mergedFrom: "Tuyên Quang, Hà Giang", centerLat: 21.8236, centerLng: 105.2142 },
  { code: "11", name: "Điện Biên", unitType: "TINH", mergedFrom: null, centerLat: 21.386, centerLng: 103.023 },
  { code: "12", name: "Lai Châu", unitType: "TINH", mergedFrom: null, centerLat: 22.3964, centerLng: 103.4582 },
  { code: "14", name: "Sơn La", unitType: "TINH", mergedFrom: null, centerLat: 21.3256, centerLng: 103.9188 },
  { code: "15", name: "Lào Cai", unitType: "TINH", mergedFrom: "Lào Cai, Yên Bái", centerLat: 22.4856, centerLng: 103.9707 },
  { code: "19", name: "Thái Nguyên", unitType: "TINH", mergedFrom: "Thái Nguyên, Bắc Kạn", centerLat: 21.5942, centerLng: 105.8482 },
  { code: "20", name: "Lạng Sơn", unitType: "TINH", mergedFrom: null, centerLat: 21.8537, centerLng: 106.7615 },
  { code: "22", name: "Quảng Ninh", unitType: "TINH", mergedFrom: null, centerLat: 20.9599, centerLng: 107.0425 },
  { code: "24", name: "Bắc Ninh", unitType: "TINH", mergedFrom: "Bắc Ninh, Bắc Giang", centerLat: 21.1861, centerLng: 106.0763 },
  { code: "25", name: "Phú Thọ", unitType: "TINH", mergedFrom: "Phú Thọ, Vĩnh Phúc, Hòa Bình", centerLat: 21.3227, centerLng: 105.402 },
  { code: "31", name: "Hải Phòng", unitType: "THANH_PHO", mergedFrom: "Hải Phòng, Hải Dương", centerLat: 20.8449, centerLng: 106.6881 },
  { code: "33", name: "Hưng Yên", unitType: "TINH", mergedFrom: "Hưng Yên, Thái Bình", centerLat: 20.6464, centerLng: 106.0511 },
  { code: "37", name: "Ninh Bình", unitType: "TINH", mergedFrom: "Ninh Bình, Hà Nam, Nam Định", centerLat: 20.2506, centerLng: 105.9745 },
  { code: "38", name: "Thanh Hóa", unitType: "TINH", mergedFrom: null, centerLat: 19.8067, centerLng: 105.7852 },
  { code: "40", name: "Nghệ An", unitType: "TINH", mergedFrom: null, centerLat: 18.6796, centerLng: 105.6813 },
  { code: "42", name: "Hà Tĩnh", unitType: "TINH", mergedFrom: null, centerLat: 18.3428, centerLng: 105.9057 },
  { code: "44", name: "Quảng Trị", unitType: "TINH", mergedFrom: "Quảng Trị, Quảng Bình", centerLat: 16.8163, centerLng: 107.1003 },
  { code: "46", name: "Huế", unitType: "THANH_PHO", mergedFrom: null, centerLat: 16.4637, centerLng: 107.5909 },
  { code: "48", name: "Đà Nẵng", unitType: "THANH_PHO", mergedFrom: "Đà Nẵng, Quảng Nam", centerLat: 16.0544, centerLng: 108.2022 },
  { code: "51", name: "Quảng Ngãi", unitType: "TINH", mergedFrom: "Quảng Ngãi, Kon Tum", centerLat: 15.1214, centerLng: 108.8044 },
  { code: "52", name: "Gia Lai", unitType: "TINH", mergedFrom: "Gia Lai, Bình Định", centerLat: 13.9833, centerLng: 108.0 },
  { code: "56", name: "Khánh Hòa", unitType: "TINH", mergedFrom: "Khánh Hòa, Ninh Thuận", centerLat: 12.2388, centerLng: 109.1967 },
  { code: "66", name: "Đắk Lắk", unitType: "TINH", mergedFrom: "Đắk Lắk, Phú Yên", centerLat: 12.6667, centerLng: 108.05 },
  { code: "68", name: "Lâm Đồng", unitType: "TINH", mergedFrom: "Lâm Đồng, Đắk Nông, Bình Thuận", centerLat: 11.9404, centerLng: 108.4583 },
  { code: "75", name: "Đồng Nai", unitType: "TINH", mergedFrom: "Đồng Nai, Bình Phước", centerLat: 10.9574, centerLng: 106.8427 },
  { code: "79", name: "Hồ Chí Minh", unitType: "THANH_PHO", mergedFrom: "TP. Hồ Chí Minh, Bình Dương, Bà Rịa – Vũng Tàu", centerLat: 10.7769, centerLng: 106.7009 },
  { code: "80", name: "Tây Ninh", unitType: "TINH", mergedFrom: "Tây Ninh, Long An", centerLat: 11.3352, centerLng: 106.1099 },
  { code: "82", name: "Đồng Tháp", unitType: "TINH", mergedFrom: "Đồng Tháp, Tiền Giang", centerLat: 10.455, centerLng: 105.6327 },
  { code: "86", name: "Vĩnh Long", unitType: "TINH", mergedFrom: "Vĩnh Long, Bến Tre, Trà Vinh", centerLat: 10.2537, centerLng: 105.9722 },
  { code: "91", name: "An Giang", unitType: "TINH", mergedFrom: "An Giang, Kiên Giang", centerLat: 10.3864, centerLng: 105.4352 },
  { code: "92", name: "Cần Thơ", unitType: "THANH_PHO", mergedFrom: "Cần Thơ, Sóc Trăng, Hậu Giang", centerLat: 10.0452, centerLng: 105.7469 },
  { code: "96", name: "Cà Mau", unitType: "TINH", mergedFrom: "Cà Mau, Bạc Liêu", centerLat: 9.1768, centerLng: 105.1524 },
] as const;

export const VALID_PROVINCE_CODES = new Set(VIETNAM_PROVINCES.map((p) => p.code));

/**
 * Lớp nhãn chủ quyền bắt buộc luôn phủ riêng trên mọi bản đồ Nghe Kể (zoom 4–16).
 */
export const SOVEREIGNTY_LABELS = [
  {
    id: "hoang-sa",
    nameVi: "Quần đảo Hoàng Sa (Việt Nam)",
    provinceCode: "48", // TP. Đà Nẵng
    lat: 16.5333,
    lng: 111.6167,
    minZoom: 4,
    maxZoom: 16,
  },
  {
    id: "truong-sa",
    nameVi: "Quần đảo Trường Sa (Việt Nam)",
    provinceCode: "56", // Tỉnh Khánh Hòa
    lat: 9.65,
    lng: 114.25,
    minZoom: 4,
    maxZoom: 16,
  },
] as const;
