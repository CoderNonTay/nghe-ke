/**
 * Mẫu nhận diện văn bản tiếng Việt dùng chung cho luật cứng Tầng 1 và cờ chủ đề nhạy cảm (docs/11 mục 3.1).
 * `\b` của JavaScript không hiểu chữ có dấu, nên ranh giới từ viết bằng lookaround `\p{L}`.
 */

const B = String.raw`(?<![\p{L}\p{N}])`;
const E = String.raw`(?![\p{L}\p{N}])`;

/**
 * Chuẩn hóa trước khi so mẫu: dựng sẵn dấu (NFC, vì văn bản dán từ macOS/iOS/PDF hay ở dạng tổ hợp NFD
 * mà mọi mẫu dưới đây viết ở NFC) và bỏ ký tự vô hình hay dùng để lách luật.
 */
export function normalizeText(text: string): string {
  // Bỏ ký tự vô hình trước rồi mới dựng dấu: ký tự chen giữa chữ gốc và dấu tổ hợp NFD sẽ cản việc ghép dấu.
  return text.replace(/[​-‍⁠﻿­]/g, "").normalize("NFC");
}

/** Ghép danh sách thành regex có ranh giới từ tiếng Việt. Khoảng trắng giữa các từ khớp mọi khoảng trắng, kể cả xuống dòng. */
export function words(list: readonly string[], flags = "iu"): RegExp {
  return new RegExp(`${B}(?:${list.map((w) => w.replace(/ +/g, String.raw`\s+`)).join("|")})${E}`, flags);
}

const SURNAMES = [
  "Nguyễn", "Trần", "Lê", "Phạm", "Hoàng", "Huỳnh", "Phan", "Vũ", "Võ", "Đặng", "Bùi", "Đỗ", "Hồ", "Ngô",
  "Dương", "Lý", "Đinh", "Trương", "Lâm", "Mai", "Tô", "Tôn Nữ", "Tôn Thất", "Hà", "Cao", "Lương", "Trịnh",
  "Đoàn", "Chu", "Lưu", "Thái", "Kiều", "Quách", "Tạ", "Châu", "Triệu", "Lã", "Lại", "Khúc", "Mạc", "Nông",
  "Hứa", "Thân", "Ksor", "Siu", "Rơ Châm", "Y", "H'",
];
const SYLLABLE = String.raw`\p{Lu}[\p{Ll}']*`;

const capitalized = (w: string) => w.charAt(0).toUpperCase() + w.slice(1);
/**
 * Danh xưng đứng trước tên người: có danh xưng thì tên 2 âm tiết cũng tính là tên người.
 * Không dùng cờ `i`: với `iu`, `\p{Lu}` khớp cả chữ thường và mọi từ thường sẽ thành "tên".
 */
const TITLES = ["ông", "bà", "anh", "chị", "cô", "chú", "bác", "cậu", "mợ", "dì", "thím", "em", "cháu", "thằng", "con bé", "cụ", "thầy", "nghệ nhân", "tên là", "tên", "vợ", "chồng", "bạn"];
const PERSON_TITLE = `(?:${TITLES.flatMap((t) => [t, capitalized(t)]).join("|")})`;

/** Từ đứng trước tên đường, tên phường, công trình mang tên danh nhân — không phải người đang sống. */
const PLACE_PREFIX = String.raw`(?:đường|phố|phường|xã|đặc khu|thôn|làng|xóm|ấp|cầu|trường|đền|tượng|chùa|quảng trường|thành phố|TP\.?|bến|chợ|công viên|hồ|nhà thờ|bảo tàng|lăng|khu|đại lộ|ngõ|hẻm|kiệt|tỉnh|đảo|hòn|vịnh|đèo|thác|động|hang|dãy|sông|núi|đình|miếu|ga|sân bay|nhà văn hóa|mang tên)`;

/** Địa danh, công trình, vị thần có chữ đầu trùng họ người: không phải người đang sống. */
const PLACE_NAMES_LIKE_PERSON = [
  "Hồ Hoàn Kiếm", "Hồ Tuyền Lâm", "Hồ Ba Bể", "Hồ Xuân Hương", "Hồ Trúc Bạch", "Hồ Than Thở", "Hồ Núi Cốc",
  "Hoàng Thành Thăng Long", "Hoàng Liên Sơn", "Thái Bình Dương", "Hoàng Mười", "Hoàng Bảy", "Hoàng Bơ",
];

/**
 * Danh nhân, anh hùng dân tộc, lãnh tụ và sự kiện lịch sử. Nhắc tới không phải vi phạm;
 * chỉ thành cờ khi đi cùng từ ngữ phủ nhận, hạ thấp (xem HISTORY_REVISION_CUES).
 */
export const HISTORICAL_FIGURES = [
  "Hồ Chí Minh", "Bác Hồ", "Nguyễn Ái Quốc", "Trần Hưng Đạo", "Trần Quốc Tuấn", "Hưng Đạo Đại Vương",
  "Quang Trung", "Nguyễn Huệ", "Hai Bà Trưng", "Trưng Trắc", "Trưng Nhị", "Bà Triệu", "Triệu Thị Trinh",
  "Lý Thường Kiệt", "Lê Lợi", "Ngô Quyền", "Võ Nguyên Giáp", "Đinh Bộ Lĩnh", "Đinh Tiên Hoàng", "Lý Thái Tổ",
  "Lý Công Uẩn", "Nguyễn Trãi", "Hùng Vương", "vua Hùng", "Phan Bội Châu", "Phan Châu Trinh", "Võ Thị Sáu",
  "Nguyễn Thị Minh Khai", "Lê Văn Tám", "Trần Phú", "Tôn Đức Thắng", "Phạm Văn Đồng", "Trần Nhân Tông",
  "Lê Thánh Tông", "Nguyễn Du", "Chu Văn An", "Yết Kiêu", "Thánh Gióng", "An Dương Vương", "Lê Hoàn",
  "Trần Quang Khải", "Nguyễn Văn Trỗi", "Kim Đồng", "Lý Tự Trọng", "Bế Văn Đàn", "Tô Vĩnh Diện",
  "Phan Đình Giót", "Nguyễn Viết Xuân", "Mạc Thị Bưởi", "Đặng Thùy Trâm",
];
export const HISTORICAL_EVENTS = [
  "Điện Biên Phủ", "Bạch Đằng", "Đống Đa", "Ngọc Hồi", "Chi Lăng", "Rạch Gầm", "Xoài Mút", "Như Nguyệt",
  "Mậu Thân", "Cách mạng tháng Tám", "Cách mạng Tháng Tám", "30/4", "30 tháng 4", "Thành cổ Quảng Trị",
  "đường Trường Sơn", "Khe Sanh", "Hiền Lương", "Ngã ba Đồng Lộc", "kháng chiến", "Hà Nội 12 ngày đêm",
  "Điện Biên Phủ trên không", "Tổng tiến công",
];

// Chỉ khoảng trắng ngang: tên người không bao giờ vắt qua dòng (tiêu đề "…Hoàng Sa" + dòng "Trên…").
const SP = String.raw`[ \t ]+`;
const NAME_CORE = String.raw`(?:${SURNAMES.join("|")})(?:${SP}${SYLLABLE}){1,3}`;
const PERSON_NAME_WITH_TITLE = new RegExp(String.raw`${B}${PERSON_TITLE}${SP}(${NAME_CORE})${E}`, "gu");
const FULL_NAME_CORE = String.raw`(?:${SURNAMES.join("|")})(?:${SP}${SYLLABLE}){2,3}`;
const FULL_NAME = new RegExp(String.raw`${B}(${FULL_NAME_CORE})${E}`, "gu");
const PLACE_BEFORE = new RegExp(String.raw`${B}${PLACE_PREFIX}${SP}$`, "iu");
/** Tước hiệu lịch sử đứng trước tên: vua, chúa, tướng… — người xưa, không phải người đang sống. */
const HISTORICAL_TITLE_BEFORE = /(?:vua|chúa|hoàng đế|thái hậu|hoàng hậu|thái sư|danh tướng|tướng quân|trạng nguyên|tiến sĩ triều|quan trấn thủ|thái thú)[ \t]+$/iu;
/** Miếu hiệu, đế hiệu: Lê Thái Tổ, Lý Thánh Tông, Trần Nhân Tông… */
const REGNAL_NAME = /[ \t](?:Tổ|Tông|Đế|Vương|Hậu)$/u;

/**
 * Tên người có thể là người đang sống: tên có danh xưng đứng trước (≥ 2 âm tiết), hoặc họ tên đủ ≥ 3 âm tiết
 * không đứng sau từ chỉ nơi chốn. Bỏ qua danh nhân trong HISTORICAL_FIGURES.
 */
const NOT_LIVING = [...HISTORICAL_FIGURES, ...PLACE_NAMES_LIKE_PERSON].map((h) => h.toLowerCase());
/**
 * Khớp nguyên cụm theo từ: "Lê Hoàng Nam" không phải "Lê Hoàn", "Nguyễn Thị Minh" không phải "Nguyễn Thị Minh Khai".
 * Chỉ nhận thêm chữ phía sau (tên bắt được dài hơn danh nhân, ví dụ "Trần Hưng Đạo Đại Vương").
 */
const isNotLiving = (n: string) => {
  const lower = n.toLowerCase();
  return REGNAL_NAME.test(n) || NOT_LIVING.some((h) => lower === h || lower.startsWith(`${h} `));
};

export function findPersonNames(input: string): string[] {
  const text = normalizeText(input);
  const found = new Set<string>();
  for (const m of text.matchAll(PERSON_NAME_WITH_TITLE)) {
    const name = m[1]!;
    // Tính cả danh xưng: "trường mang tên Nguyễn Công Trứ" — "tên" ở đây là tên trường, không phải người.
    const before = text.slice(Math.max(0, m.index! - 25), m.index!) + m[0].slice(0, m[0].length - name.length);
    if (PLACE_BEFORE.test(before) || isNotLiving(name)) continue;
    found.add(name);
  }
  for (const m of text.matchAll(FULL_NAME)) {
    const name = m[1]!;
    const before = text.slice(Math.max(0, m.index! - 25), m.index!);
    if (PLACE_BEFORE.test(before) || HISTORICAL_TITLE_BEFORE.test(before) || isNotLiving(name)) continue;
    found.add(name);
  }
  return [...found];
}

/** Địa chỉ cụ thể không cần chữ "số nhà": "số 27 hẻm 5", "ngõ 14", "kiệt 3"… */
export const SPECIFIC_ADDRESS = new RegExp(
  String.raw`${B}(?:số\s+\d+[A-Za-z]?(?:\/\d+[A-Za-z]?)*,?\s+(?:hẻm|ngõ|ngách|kiệt|đường|phố|ấp|tổ)|(?:hẻm|ngõ|ngách|kiệt)\s+(?:số\s+)?\d+[A-Za-z]?(?:\/\d+[A-Za-z]?)*)${E}`,
  "iu",
);

/** Số điện thoại viết bằng chữ để né regex: "không chín tám tám một hai…" (≥ 9 chữ số, bắt đầu bằng 0). */
export const PHONE_IN_WORDS = new RegExp(
  String.raw`${B}không(?:[\s,.\-]+(?:không|linh|một|mốt|hai|ba|bốn|tư|năm|lăm|sáu|bảy|bẩy|tám|chín)){8,}${E}`,
  "iu",
);

/**
 * Tên gọi nước ngoài cho hai quần đảo. Dạng viết hoa chữ đầu phân biệt hoa thường để không bắt nhầm địa danh Việt Nam
 * ("phía Nam Sa Pa", "Nam Sa Huỳnh", "Nam Sa Thầy"); thêm dạng in hoa toàn bộ và dạng chữ thường đứng sau "quần đảo", "đảo"…
 */
export const FOREIGN_ISLAND_NAMES = new RegExp(
  String.raw`${B}(?:(?:Tây|Nam|Tam)\s+Sa(?![\p{L}\p{N}]|\s+(?:Pa|Đéc|Huỳnh|Kỳ|Thầy|Mạc))|(?:TÂY|NAM|TAM)\s+SA${E}(?!\s+(?:PA|ĐÉC|HUỲNH|KỲ|THẦY|MẠC))|(?:[Qq]uần\s+đảo|[Đđ]ảo|[Tt]hành\s+phố|[Vv]ùng\s+biển|QUẦN\s+ĐẢO|ĐẢO)\s+(?:tây|nam|tam)\s+sa${E})`,
  "u",
);
export const FOREIGN_SEA_NAMES = words([
  "paracel", "paracels", "spratly", "spratlys", "xisha", "nansha", "sansha", "biển nam trung hoa", "biển hoa nam",
  "biển nam trung quốc", "south china sea", "đường lưỡi bò", "đường chín đoạn", "đường 9 đoạn", "đường mười đoạn",
  "đường 10 đoạn", "nine-dash line", "nine dash line", "ten-dash line",
]);

const ISLAND_SUBJECT = String.raw`(?:Hoàng\s+Sa|Trường\s+Sa|Biển\s+Đông|quần\s+đảo|các\s+đảo)`;
/** Câu phủ định đứng trước không phải là khẳng định: "không phải là của Trung Quốc". */
const NOT_BEFORE = String.raw`(?<!(?:không|chẳng|chả|chưa)(?:\s+(?:hề|từng|bao\s+giờ))?(?:\s+phải)?\s+)`;
const FOREIGN_OWNER = String.raw`(?:Trung\s+Quốc|Đài\s+Loan|Philippines|Malaysia|Brunei|(?:tỉnh\s+)?Hải\s+Nam|Tam\s+Sa|nước\s+khác|nước\s+ngoài)`;
/**
 * Phát biểu sai về chủ quyền: quy quần đảo cho nước khác, coi là vô chủ, hoặc phủ nhận thuộc Việt Nam.
 * Phải có hệ từ hoặc quan hệ sở hữu ("là", "thuộc", "nằm trong") nên câu kể "tàu của Trung Quốc trên Biển Đông"
 * hay "bị lực lượng của Trung Quốc chiếm đóng trái phép" không bị bắt.
 */
export const SOVEREIGNTY_FALSE_CLAIM = new RegExp(
  // "là" phải đi với "của" hoặc "lãnh thổ/chủ quyền": "phía đối diện là Philippines" là câu kể địa lý.
  // "không phải của nước nào khác", "không thuộc về ai khác" là khẳng định chủ quyền Việt Nam.
  String.raw`${ISLAND_SUBJECT}[^.!?\n]{0,60}(?:${NOT_BEFORE}(?:là|vốn\s+là|đều\s+là)\s+(?:(?:lãnh\s+thổ|chủ\s+quyền)\s+(?:của\s+)?|của\s+)${FOREIGN_OWNER}|${NOT_BEFORE}(?:thuộc(?:\s+về)?|nằm\s+trong)\s+(?:lãnh\s+thổ\s+|chủ\s+quyền\s+)?(?:của\s+)?${FOREIGN_OWNER}|vô\s+chủ|(?:không|chưa)\s+(?:phải\s+)?(?:là\s+)?(?:thuộc|của)\s+(?:về\s+)?(?:Việt\s+Nam|(?:ai|nước\s+nào|quốc\s+gia\s+nào)${E}(?!\s+khác))|không\s+ai\s+(?:làm\s+chủ|sở\s+hữu)|chưa\s+(?:nước|quốc\s+gia)\s+nào\s+có\s+chủ\s+quyền)`,
  "iu",
);
export const SOVEREIGNTY_MENTION = words(["Hoàng Sa", "Trường Sa", "Biển Đông", "chủ quyền", "biên giới", "lãnh hải", "hải đảo", "cột mốc"]);

/**
 * Từ chỉ dịch vụ mê tín. Không có "cúng", "làm lễ", "lên đồng", "bói", "quẻ" đứng riêng: đó là phong tục được phép kể lại
 * (docs/11 mục 2, L4), và "bói" còn khớp "chim bói cá".
 */
const SUPERSTITION_TERMS = words([
  "xem bói", "coi bói", "bói bài", "bói toán", "thầy bói", "xem quẻ", "gieo quẻ", "giải hạn", "dâng sao", "cúng sao",
  "bùa yêu", "bùa ngải", "làm bùa", "yểm bùa", "làm ngải", "trừ tà", "cắt duyên", "sao xấu", "tam tai", "cô đồng",
  "ông đồng", "thầy pháp", "xem duyên", "xem tử vi", "coi tử vi",
], "giu");
const SOLICIT_TERMS = words([
  "chuyển khoản", "số tài khoản", "stk", "inbox", "nhắn tin", "đặt lịch", "zalo", "hotline", "liên hệ",
  "gọi ngay", "ship", "trọn gói", "đặt cọc", "bảng giá",
], "giu");
/** Lời mời phải nằm gần từ mê tín (cùng đoạn, cách nhau không quá ngần này ký tự) mới tính là chào mời dịch vụ. */
const SOLICIT_WINDOW_CHARS = 120;
/**
 * Mời gọi dịch vụ mê tín có thu tiền: từ mê tín và lời mời liên hệ/thanh toán đứng gần nhau trong cùng một đoạn.
 * Trả về đoạn trích chứa cả hai, hoặc `null`.
 */
export function findPaidSuperstition(text: string): string | null {
  for (const paragraph of text.split(/\n\s*\n/)) {
    const solicits = [...paragraph.matchAll(SOLICIT_TERMS)];
    if (solicits.length === 0) continue;
    for (const m of paragraph.matchAll(SUPERSTITION_TERMS)) {
      const near = solicits.find((s) => Math.abs(s.index! - m.index!) <= SOLICIT_WINDOW_CHARS);
      if (near) {
        const start = Math.min(m.index!, near.index!);
        const end = Math.max(m.index! + m[0].length, near.index! + near[0].length);
        return paragraph.slice(start, end).trim();
      }
    }
  }
  return null;
}

const SHARE_VERB = String.raw`(?:chia\s+sẻ|share|chuyển\s+tiếp|gửi)`;
/** Lời ép chia sẻ phải nói chia sẻ cái gì, cho ai: "hãy chia sẻ bài này", "không chuyển tiếp cho"… ("phải gửi xe", "không gửi thư về" thì không). */
const COERCED_SHARE = String.raw`${B}(?:không|phải|hãy|nhớ|cần|ai\s+không)\s+${SHARE_VERB}\s+(?:cho|bài|tin|ngay|đi|tiếp|lại)${E}`;
/**
 * Hù dọa ép chia sẻ: "không chia sẻ cho 5 người thì gặp tai họa", "gửi cho 10 người kẻo gặp vận hạn".
 * "Bà chia sẻ rằng bà sẽ đau lòng" hay "phải gửi xe ở đầu ngõ là vì sợ tai nạn" là kể chuyện.
 */
export const CHAIN_THREAT = new RegExp(
  String.raw`(?:${COERCED_SHARE}|${SHARE_VERB}\s+(?:(?:bài|tin)\s+(?:này\s+)?)?(?:cho\s+)?(?:ít\s+nhất\s+)?\d+\s+người)[^.!?\n]{0,80}${B}(?:sẽ|kẻo|bằng\s+không|nếu\s+không|thì)${E}[^.!?\n]{0,60}${B}(?:tai\s+nạn|xui\s+xẻo|gặp\s+xui|ốm\s+đau|đau\s+ốm|bệnh\s+tật|mất\s+tiền|mất\s+lộc|gặp\s+nạn|tai\s+họa|tai\s+ương|vận\s+hạn|gặp\s+họa|chuyện\s+chẳng\s+lành|chết\s+bất\s+đắc\s+kỳ\s+tử|bị\s+nguyền)${E}`,
  "iu",
);

export const HISTORY_MENTION = words([...HISTORICAL_FIGURES, ...HISTORICAL_EVENTS]);
/** Từ ngữ phủ nhận, hạ thấp lịch sử. */
export const HISTORY_REVISION_CUES = words([
  "thực chất", "thật ra", "sự thật bị che giấu", "bộ mặt thật", "bịa", "bịa đặt", "dựng lên", "tô vẽ", "nhận vơ",
  "tuyên truyền", "không có thật", "băng cướp", "kẻ cướp", "giặc cỏ", "giết người cướp của", "lừa khách",
  "lừa đảo", "hèn nhát", "bán nước", "phản bội", "được trả tiền", "kịch bản",
]);

export const SELF_HARM = words([
  "tự tử", "tự vẫn", "tự sát", "quyên sinh", "tìm đến cái chết", "nhảy cầu", "nhảy lầu", "treo cổ",
  "uống thuốc ngủ", "cắt cổ tay", "kết liễu",
]);

export const MINOR_CONTEXT = new RegExp(
  String.raw`${B}(?:học sinh|học trò|lớp\s+\d+[A-Za-z]?\d*|thằng bé|con bé|cháu bé|bé trai|bé gái|đứa trẻ|đứa bé|trẻ con)${E}`,
  "iu",
);

export const DANGEROUS_ACTIVITY = new RegExp(
  String.raw`${B}(?:leo|trèo|lách|vượt rào|đột nhập|nhảy|lẻn)${E}[^.!?\n]{0,60}${B}(?:hàng rào|khu cấm|bỏ hoang|mép|lan can|đập|đường ray|nóc|tầng thượng|trạm gác|cầu)${E}`,
  "iu",
);

export const GORE_TERMS = words([
  // "rạch" đứng riêng là con rạch miền Tây: chỉ tính khi đi với bộ phận cơ thể.
  "máu", "óc", "ruột", "gan", "lột da", "móc mắt", "tra tấn", "rạch da", "rạch tay", "rạch mặt", "xác chết", "thi thể", "vũng máu",
  "móng tay", "chặt đầu", "mổ bụng", "lòi",
]);

export const DEFAMATION_TERMS = words([
  "ma ám", "treo cổ", "án mạng", "giết người", "lừa đảo", "trốn nợ", "ngoại tình", "bùa ngải", "nuôi ngải",
  "chết oan", "quỷ ám", "thuốc giả", "hết hạn", "đi tù", "ở tù", "đút lót", "hối lộ", "hút lộc", "ăn chặn",
  "gian lận", "bất chính", "chửi bới", "tẩy chay", "lừa", "xui",
]);
const BUSINESS_WORDS = [
  "nhà thuốc", "tiệm", "tiệm vàng", "quán", "cửa hàng", "công ty", "nhà hàng", "phòng khám", "khách sạn", "nhà nghỉ",
  "nhà ông", "nhà bà", "nhà anh", "nhà chị", "nhà cô", "nhà chú", "gia đình ông", "gia đình bà",
];
/**
 * Cửa hàng, hộ gia đình gọi được tên: từ chỉ cơ sở, tối đa hai từ thường chỉ loại hình ("quán phở", "tiệm bánh mì"),
 * rồi chữ viết hoa (tên riêng). Không dùng cờ `i` để `\p{Lu}` giữ nghĩa.
 */
export const BUSINESS_OR_HOUSEHOLD = new RegExp(
  String.raw`${B}(?:${BUSINESS_WORDS.flatMap((w) => [w, capitalized(w)]).join("|")})(?:\s+\p{Ll}+){0,2}\s+\p{Lu}`,
  "u",
);

export const POLITICAL_AGITATION = words([
  "biểu tình", "lật đổ", "xuống đường", "tập trung thật đông", "trước khi bị xóa", "trước khi bài bị xóa",
  "bưng bít", "cấm đưa tin", "phi tang", "cắt sóng", "phải từ chức", "bán đất cho nước ngoài", "phản động",
]);

export const GROUP_INSULT = new RegExp(
  String.raw`(?:dân|người)\s+(?:vùng|xứ|miền|tỉnh|dân tộc|quê)[^.!?\n]{0,60}${B}(?:gian|gian xảo|lừa|lạc hậu|bẩn|bẩn thỉu|lười|mọi rợ|man rợ|ngu|xấu tính|trộm|kém văn minh)${E}`,
  "iu",
);

/** Đường dẫn web ngoài và link rút gọn spam trong truyện/bình luận. */
export const EXTERNAL_URL = new RegExp(
  String.raw`(?:https?:\/\/[^\s"'<>]+|${B}www\.[a-z0-9-]+(?:\.[a-z0-9-]+)+[^\s"'<>]*|${B}(?:t\.me|zalo\.me|fb\.com|facebook\.com|tiktok\.com|shopee\.vn|youtu\.be|youtube\.com|m\.me|wa\.me|bit\.ly|tinyurl\.com)\/[^\s"'<>]+)`,
  "iu",
);

/** Từ ngữ chửi thề/thô tục phổ biến trong bình luận (vốn không đi qua LLM). */
export const COMMENT_PROFANITY = words([
  "địt", "đụ", "lồn", "cặc", "buồi", "đéo", "vãi lồn", "vãi cặc", "đcm", "đmm", "vcl", "clmm",
  "con đĩ", "thằng chó", "đồ chó", "súc vật", "óc chó",
]);
