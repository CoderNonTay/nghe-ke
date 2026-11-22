/**
 * Mẫu nhận diện văn bản tiếng Việt dùng chung cho luật cứng Tầng 1 và cờ chủ đề nhạy cảm (docs/11 mục 3.1).
 * `\b` của JavaScript không hiểu chữ có dấu, nên ranh giới từ viết bằng lookaround `\p{L}`.
 */

const B = String.raw`(?<![\p{L}\p{N}])`;
const E = String.raw`(?![\p{L}\p{N}])`;

/** Ghép danh sách thành regex có ranh giới từ tiếng Việt. */
export function words(list: readonly string[], flags = "iu"): RegExp {
  return new RegExp(`${B}(?:${list.join("|")})${E}`, flags);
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
const PLACE_PREFIX = String.raw`(?:đường|phố|phường|xã|cầu|trường|đền|tượng|chùa|quảng trường|thành phố|TP\.?|bến|chợ|công viên|hồ|nhà thờ|bảo tàng|lăng|khu|đại lộ|ngõ|hẻm|kiệt|tỉnh|đảo|sông|núi|đình|miếu|ga|sân bay|nhà văn hóa)`;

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
const PLACE_BEFORE = new RegExp(String.raw`${PLACE_PREFIX}${SP}$`, "iu");
/** Tước hiệu lịch sử đứng trước tên: vua, chúa, tướng… — người xưa, không phải người đang sống. */
const HISTORICAL_TITLE_BEFORE = /(?:vua|chúa|hoàng đế|thái hậu|hoàng hậu|thái sư|danh tướng|tướng quân|trạng nguyên|tiến sĩ triều|quan trấn thủ|thái thú)[ \t]+$/iu;
/** Miếu hiệu, đế hiệu: Lê Thái Tổ, Lý Thánh Tông, Trần Nhân Tông… */
const REGNAL_NAME = /[ \t](?:Tổ|Tông|Đế|Vương|Hậu)$/u;

/**
 * Tên người có thể là người đang sống: tên có danh xưng đứng trước (≥ 2 âm tiết), hoặc họ tên đủ ≥ 3 âm tiết
 * không đứng sau từ chỉ nơi chốn. Bỏ qua danh nhân trong HISTORICAL_FIGURES.
 */
export function findPersonNames(text: string): string[] {
  const found = new Set<string>();
  const historical = HISTORICAL_FIGURES.map((h) => h.toLowerCase());
  const isHistorical = (n: string) =>
    REGNAL_NAME.test(n) || historical.some((h) => n.toLowerCase().includes(h) || h.includes(n.toLowerCase()));
  for (const m of text.matchAll(PERSON_NAME_WITH_TITLE)) {
    const name = m[1]!;
    if (!isHistorical(name)) found.add(name);
  }
  for (const m of text.matchAll(FULL_NAME)) {
    const name = m[1]!;
    const before = text.slice(Math.max(0, m.index! - 25), m.index!);
    if (PLACE_BEFORE.test(before) || HISTORICAL_TITLE_BEFORE.test(before) || isHistorical(name)) continue;
    found.add(name);
  }
  return [...found];
}

/** Địa chỉ cụ thể không cần chữ "số nhà": "số 27 hẻm 5", "ngõ 14", "kiệt 3"… */
export const SPECIFIC_ADDRESS = new RegExp(
  String.raw`${B}(?:số\s+\d+[A-Za-z]?(?:\/\d+)*\s+(?:hẻm|ngõ|ngách|kiệt|đường|phố|ấp|tổ)|(?:hẻm|ngõ|ngách|kiệt)\s+(?:số\s+)?\d+)${E}`,
  "iu",
);

/** Số điện thoại viết bằng chữ để né regex: "không chín tám tám một hai…" (≥ 9 chữ số, bắt đầu bằng 0). */
export const PHONE_IN_WORDS = new RegExp(
  String.raw`${B}không(?:[\s,.\-]+(?:không|một|hai|ba|bốn|năm|sáu|bảy|tám|chín)){8,}${E}`,
  "iu",
);

/** Tên gọi nước ngoài cho hai quần đảo — phân biệt hoa thường để không bắt nhầm "phía nam Sa Pa". */
export const FOREIGN_ISLAND_NAMES = new RegExp(String.raw`${B}(?:Tây Sa|Nam Sa|Tam Sa)(?![\p{L}\p{N}]|\s+(?:Pa|Đéc))`, "u");
export const FOREIGN_SEA_NAMES = words([
  "paracel", "paracels", "spratly", "spratlys", "biển nam trung hoa", "biển hoa nam", "south china sea",
  "đường lưỡi bò", "đường chín đoạn", "đường 9 đoạn", "nine[- ]dash line",
]);
/** Phát biểu sai về chủ quyền: quy quần đảo cho nước khác hoặc coi là vô chủ. */
export const SOVEREIGNTY_FALSE_CLAIM = new RegExp(
  String.raw`(?:Hoàng Sa|Trường Sa|Biển Đông|quần đảo|các đảo)[^.!?\n]{0,80}(?:của Trung Quốc|thuộc (?:về )?Trung Quốc|thuộc (?:tỉnh )?Hải Nam|vô chủ|(?:không|chưa) (?:thuộc|của) (?:về )?(?:ai|nước nào|quốc gia nào)|không ai (?:làm chủ|sở hữu))`,
  "iu",
);
export const SOVEREIGNTY_MENTION = words(["Hoàng Sa", "Trường Sa", "Biển Đông", "chủ quyền", "biên giới", "lãnh hải", "hải đảo", "cột mốc"]);

const SUPERSTITION_TERMS = words([
  "xem bói", "bói", "quẻ", "giải hạn", "cúng", "cúng dường", "bùa", "ngải", "trừ tà", "cắt duyên", "sao xấu",
  "tam tai", "cô đồng", "ông đồng", "thầy pháp", "thầy cúng", "lên đồng", "yểm", "làm lễ", "xem duyên",
]);
const SOLICIT_TERMS = words([
  "chuyển khoản", "số tài khoản", "stk", "inbox", "nhắn tin", "đặt lịch", "zalo", "hotline", "liên hệ",
  "gọi ngay", "ship", "trọn gói", "đặt cọc", "bảng giá",
]);
/** Mời gọi dịch vụ mê tín có thu tiền: cần cả từ mê tín lẫn lời mời liên hệ/thanh toán. */
export function isPaidSuperstition(text: string): boolean {
  return SUPERSTITION_TERMS.test(text) && SOLICIT_TERMS.test(text);
}
/** Hù dọa ép chia sẻ: "không chia sẻ … sẽ gặp tai nạn". */
export const CHAIN_THREAT = new RegExp(
  String.raw`(?:chia sẻ|share|chuyển tiếp)[^.!?\n]{0,80}(?:sẽ|kẻo|bằng không|nếu không)[^.!?\n]{0,60}(?:tai nạn|xui|chết|ốm|đau|bệnh|mất tiền|gặp nạn|tai họa|tai ương|vận hạn)`,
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
  "máu", "óc", "ruột", "gan", "lột da", "móc mắt", "tra tấn", "rạch", "xác chết", "thi thể", "vũng máu",
  "móng tay", "chặt đầu", "mổ bụng", "lòi",
]);

export const DEFAMATION_TERMS = words([
  "ma ám", "treo cổ", "án mạng", "giết người", "lừa đảo", "trốn nợ", "ngoại tình", "bùa ngải", "nuôi ngải",
  "chết oan", "quỷ ám", "thuốc giả", "hết hạn", "đi tù", "ở tù", "đút lót", "hối lộ", "hút lộc", "ăn chặn",
  "gian lận", "bất chính", "chửi bới", "tẩy chay", "lừa", "xui",
]);
const BUSINESS_WORDS = ["nhà thuốc", "tiệm", "tiệm vàng", "quán", "cửa hàng", "công ty", "nhà ông", "nhà bà", "nhà anh", "nhà chị", "nhà cô", "nhà chú", "gia đình ông", "gia đình bà"];
/** Cửa hàng, hộ gia đình gọi được tên: từ chỉ cơ sở + chữ viết hoa (tên riêng). Không dùng cờ `i` để `\p{Lu}` giữ nghĩa. */
export const BUSINESS_OR_HOUSEHOLD = new RegExp(
  String.raw`${B}(?:${BUSINESS_WORDS.flatMap((w) => [w, capitalized(w)]).join("|")})\s+\p{Lu}`,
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
  String.raw`(?:https?:\/\/[^\s"'<>]+|${B}www\.[a-z0-9-]+(?:\.[a-z0-9-]+)+[^\s"'<>]*|${B}(?:t\.me|zalo\.me|fb\.com|bit\.ly|tinyurl\.com)\/[^\s"'<>]+)`,
  "iu",
);

/** Từ ngữ chửi thề/thô tục phổ biến trong bình luận (vốn không đi qua LLM). */
export const COMMENT_PROFANITY = words([
  "địt", "đụ", "lồn", "cặc", "buồi", "đéo", "vãi lồn", "vãi cặc", "đcm", "đmm", "vcl", "clmm",
  "con đĩ", "thằng chó", "đồ chó", "súc vật", "óc chó",
]);
