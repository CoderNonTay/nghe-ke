/**
 * NGHE KỂ — DANH MỤC 34 TỈNH/THÀNH VIỆT NAM (từ 01/7/2025, không còn cấp huyện)
 * Kèm tọa độ nhãn chủ quyền bắt buộc cho hai quần đảo Hoàng Sa và Trường Sa (CLAUDE.md Quy tắc 7 & 8).
 */

export interface ProvinceInfo {
  readonly code: string;
  readonly name: string;
  readonly unitType: "TINH" | "THANH_PHO";
  readonly mergedFrom: string | null;
}

export const VIETNAM_PROVINCES: readonly ProvinceInfo[] = [
  { code: "01", name: "Hà Nội", unitType: "THANH_PHO", mergedFrom: null },
  { code: "04", name: "Cao Bằng", unitType: "TINH", mergedFrom: null },
  { code: "08", name: "Tuyên Quang", unitType: "TINH", mergedFrom: "Tuyên Quang, Hà Giang" },
  { code: "11", name: "Điện Biên", unitType: "TINH", mergedFrom: null },
  { code: "12", name: "Lai Châu", unitType: "TINH", mergedFrom: null },
  { code: "14", name: "Sơn La", unitType: "TINH", mergedFrom: null },
  { code: "15", name: "Lào Cai", unitType: "TINH", mergedFrom: "Lào Cai, Yên Bái" },
  { code: "19", name: "Thái Nguyên", unitType: "TINH", mergedFrom: "Thái Nguyên, Bắc Kạn" },
  { code: "20", name: "Lạng Sơn", unitType: "TINH", mergedFrom: null },
  { code: "22", name: "Quảng Ninh", unitType: "TINH", mergedFrom: null },
  { code: "24", name: "Bắc Ninh", unitType: "TINH", mergedFrom: "Bắc Ninh, Bắc Giang" },
  { code: "25", name: "Phú Thọ", unitType: "TINH", mergedFrom: "Phú Thọ, Vĩnh Phúc, Hòa Bình" },
  { code: "31", name: "Hải Phòng", unitType: "THANH_PHO", mergedFrom: "Hải Phòng, Hải Dương" },
  { code: "33", name: "Hưng Yên", unitType: "TINH", mergedFrom: "Hưng Yên, Thái Bình" },
  { code: "37", name: "Ninh Bình", unitType: "TINH", mergedFrom: "Ninh Bình, Hà Nam, Nam Định" },
  { code: "38", name: "Thanh Hóa", unitType: "TINH", mergedFrom: null },
  { code: "40", name: "Nghệ An", unitType: "TINH", mergedFrom: null },
  { code: "42", name: "Hà Tĩnh", unitType: "TINH", mergedFrom: null },
  { code: "44", name: "Quảng Trị", unitType: "TINH", mergedFrom: "Quảng Trị, Quảng Bình" },
  { code: "46", name: "Huế", unitType: "THANH_PHO", mergedFrom: null },
  { code: "48", name: "Đà Nẵng", unitType: "THANH_PHO", mergedFrom: "Đà Nẵng, Quảng Nam" },
  { code: "51", name: "Quảng Ngãi", unitType: "TINH", mergedFrom: "Quảng Ngãi, Kon Tum" },
  { code: "52", name: "Gia Lai", unitType: "TINH", mergedFrom: "Gia Lai, Bình Định" },
  { code: "56", name: "Khánh Hòa", unitType: "TINH", mergedFrom: "Khánh Hòa, Ninh Thuận" },
  { code: "66", name: "Đắk Lắk", unitType: "TINH", mergedFrom: "Đắk Lắk, Phú Yên" },
  { code: "68", name: "Lâm Đồng", unitType: "TINH", mergedFrom: "Lâm Đồng, Đắk Nông, Bình Thuận" },
  { code: "75", name: "Đồng Nai", unitType: "TINH", mergedFrom: "Đồng Nai, Bình Phước" },
  { code: "79", name: "Hồ Chí Minh", unitType: "THANH_PHO", mergedFrom: "TP. Hồ Chí Minh, Bình Dương, Bà Rịa – Vũng Tàu" },
  { code: "80", name: "Tây Ninh", unitType: "TINH", mergedFrom: "Tây Ninh, Long An" },
  { code: "82", name: "Đồng Tháp", unitType: "TINH", mergedFrom: "Đồng Tháp, Tiền Giang" },
  { code: "86", name: "Vĩnh Long", unitType: "TINH", mergedFrom: "Vĩnh Long, Bến Tre, Trà Vinh" },
  { code: "91", name: "An Giang", unitType: "TINH", mergedFrom: "An Giang, Kiên Giang" },
  { code: "92", name: "Cần Thơ", unitType: "THANH_PHO", mergedFrom: "Cần Thơ, Sóc Trăng, Hậu Giang" },
  { code: "96", name: "Cà Mau", unitType: "TINH", mergedFrom: "Cà Mau, Bạc Liêu" },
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
