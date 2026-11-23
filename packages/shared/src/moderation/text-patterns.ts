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
  "Hứa", "Thân", "Đào", "Phùng", "Vương", "Tăng", "Doãn",
  "Ksor", "Siu", "Rơ Châm", "Niê", "Êban", "Mlô", "Điểu", "Sùng", "Giàng", "Lò", "Thào", "Vàng", "Mùa", "Y",
];
/** Họ ít trùng từ thường: cho phép bắt cả dạng viết thường ngay sau danh xưng ("ông nguyễn văn nam", "chú bùi dũng"). */
const UNAMBIGUOUS_LOWER_SURNAMES = [
  "nguyễn", "trần", "lê", "phạm", "huỳnh", "đặng", "bùi", "phùng", "ngô", "trương", "tôn nữ", "tôn thất",
  "trịnh", "quách", "ksor", "siu", "rơ châm", "niê", "êban", "mlô", "điểu", "sùng", "giàng",
];
/** Tên đệm tiếng Việt phổ biến: giúp bắt tên viết thường có họ trùng từ thường ("chú hoàng văn bảy", "cô mai thị lan"). */
const COMMON_MIDDLE_NAMES = new Set([
  "văn", "thị", "minh", "quốc", "hoàng", "ngọc", "thu", "thanh", "hồng", "gia", "đức", "tuấn", "anh", "hữu",
  "công", "quang", "xuân", "đình", "trọng", "bảo", "duy", "khánh", "thế", "kim", "mỹ", "phương", "tấn", "chí",
  "bá", "khắc", "đăng", "trung", "tiến", "phúc", "hải", "thành", "thái", "nhật", "kiều", "lệ", "bích", "diễm",
  "hương", "thảo", "như", "tuyết", "yến", "tường", "cẩm", "trúc", "quỳnh", "vĩnh", "thiện", "trí", "sỹ", "sĩ",
  "huy", "khang", "mạnh", "phú", "việt", "nguyên", "khải", "lộc", "phát", "thịnh", "vân", "tâm", "thúy", "thủy",
  "trâm", "hoài", "nhã", "diệu", "tất", "đại", "chấn", "phi", "tố", "cát", "thục", "đoan", "khả", "trà", "lan",
]);

/**
 * Từ hư từ / động từ / danh từ cảnh vật không bao giờ là âm tiết của tên người.
 * Dùng để cắt đuôi thừa và loại tiêu đề viết hoa từng chữ ("Hoàng Hôn Trên Phố Cổ", "Đoàn Tàu Đêm", "Lý Do Rời Phố").
 * Cố ý KHÔNG đưa các từ hay dùng làm họ/tên đệm/tên thật (An, Bình, Bảo, Đình, Như, Tường, Cát, Trường, Lễ, Nhỏ, Lớn, Vui, Đẹp, Em, Hồ, Đoàn, Tô…).
 */
const NON_NAME_WORDS = new Set([
  "trên", "dưới", "trong", "ngoài", "của", "và", "với", "cho", "từ", "đến", "về", "qua", "tại", "khi", "mà", "vì",
  "nên", "những", "các", "không", "chưa", "đã", "đang", "sẽ", "vẫn", "còn", "lại", "ra", "vào", "lên", "xuống",
  "đi", "ở", "làm", "là", "thì", "hoặc", "nhưng", "tuy", "dù", "nếu", "kẻo", "vậy", "nào", "đâu", "gì", "đây",
  "đó", "kia", "ấy", "này", "cũng", "chỉ", "rất", "quá", "lắm", "nhiều", "ít", "hơn", "nữa", "cả", "mọi", "từng",
  "mỗi", "sau", "trước", "giữa", "bên", "cạnh", "quanh", "theo", "bằng", "cùng", "do", "bị", "được", "phải",
  "muốn", "thấy", "nghe", "kể", "nhớ", "quên", "biết", "nói", "hỏi", "gọi", "nhìn", "đứng", "ngồi", "chạy",
  "bay", "chảy", "trôi", "rơi", "nở", "rụng", "tắt", "sống", "chết", "ăn", "uống", "ngủ", "bán", "mua", "mở",
  "đóng", "gửi", "đưa", "mang", "đem", "giữ", "chờ", "đợi", "tìm", "gặp", "ghé", "tới", "bước", "lỗi", "rời",
  "trở", "vượt", "leo", "trèo", "lẻn", "chui", "nhảy", "lội", "bơi", "lặn", "chìm", "nổi", "vọng", "vang", "rúc",
  "gảy", "gõ", "lắc", "ôm", "bế", "dắt", "khiêng", "gánh", "chở", "nấu", "nướng", "phơi", "vá", "sửa", "giặt",
  "tắm", "quét", "phủ", "giăng", "đốt", "nhóm", "gói", "buộc", "thả", "cắm", "trồng", "hái", "nhặt", "đếm", "đổi",
  "trả", "mượn", "xin", "mời", "dâng", "thắp", "cúng", "thờ", "canh", "gác", "trông", "coi", "ngắm", "soi", "hẹn",
  "chào", "dặn", "nhắc", "báo", "khen", "chê", "trêu", "chửi", "đánh", "chặt", "cắt", "rạch", "trói", "bắt", "đuổi",
  "trốn", "mắc", "tôi", "mình", "họ", "chúng", "nó", "hắn", "vợ", "chồng", "bạn", "con", "mẹ", "cha", "bố", "má",
  "ông", "bà", "chị", "cô", "chú", "bác", "cậu", "mợ", "dì", "thím", "cháu", "cụ", "thầy", "vua",
  "chúa", "chủ", "dạy", "viết", "đọc", "hát", "vẽ", "chơi", "lái", "đạp", "chèo", "kéo", "đẩy", "may", "dệt", "thuê",
  "lính", "dân", "khách", "người", "hôn", "phố", "đường", "làng", "xóm", "ngõ", "hẻm", "kiệt", "chợ",
  "sông", "biển", "núi", "đồi", "rừng", "cầu", "chùa", "đền", "miếu", "đảo", "vịnh", "đèo", "thác",
  "động", "hang", "dãy", "mùa", "đêm", "chiều", "trưa", "ngày", "tháng", "xưa", "cũ", "mới", "trắng",
  "đỏ", "đen", "tàu", "thuyền", "ghe", "đò", "xe", "nhà", "cửa", "mái", "bến", "gốc", "cây", "lá", "mưa", "nắng",
  "đất", "trời", "nước", "lửa", "bóng", "tiếng", "mùi", "chuyện", "lời", "bài", "câu", "ký", "ức", "cổ", "báu",
  "đá", "cung", "triều", "cực", "tưởng", "thuyết", "tốc", "tháp", "bia", "tượng", "mộ", "lăng", "hầm", "trạm",
  "quán", "tiệm", "xưởng", "kho", "rạp", "viện", "lớp", "đội", "hội", "tục", "vía", "bầy",
  "đàn", "hơi", "làn", "màn", "vệt", "dấu", "vết", "hình", "dáng", "vẻ", "nét", "điệu", "nhịp", "cơn", "trận",
  "đợt", "chuyến", "lần", "buổi", "thuở", "thời", "đời", "kiếp", "tầng", "cổng", "sân", "bãi", "bờ", "mặt", "dòng",
  "khúc", "góc", "đầu", "cuối", "lòng", "tay", "mắt", "đỉnh", "vách", "hàng", "tấm", "chiếc", "cái", "ngọn",
  "bức", "vòng", "vạch", "giàn", "nồi", "ly", "chén", "bát", "mâm", "ống", "khung", "đèn", "chuông", "còi",
  "vắng", "lạnh", "ấm", "buồn", "xấu", "thật", "giả", "riêng", "chung", "khác", "ngùi", "hởi", "hệt",
  "độ", "tỉnh", "phường", "xã", "thôn", "ấp", "quận", "huyện", "đặc", "khu", "vùng", "xứ", "quê", "nơi", "chỗ",
  "phía", "hướng", "cồn", "hòn", "mũi", "kênh", "rạch", "mương", "ao", "giếng", "suối", "ghềnh", "vực", "thung",
  "lũng", "bản", "buôn", "sóc", "trại", "đồn", "cảng", "phà", "ga", "phòng", "buồng", "gác", "hiên", "thềm",
  "rào", "ngói", "gạch", "gỗ", "tre", "nứa", "rơm", "rạ", "cỏ", "lúa", "gạo", "cơm", "chè", "cháo",
  "phở", "bún", "bánh", "nem", "mắm", "muối", "cá", "tôm", "cua", "mực", "thịt", "trứng", "rau", "củ", "quả",
  "trái", "hạt", "thuốc", "rượu", "cà", "phê", "sữa", "sắt", "thép", "nhôm", "nhựa", "vải", "len",
  "giấy", "sách", "báo", "tranh", "ảnh", "phim", "nhạc", "trống", "chiêng", "mõ", "cờ", "kiếm", "gươm", "súng",
  "bom", "đạn", "pháo", "cọc", "lưới", "vó", "chài", "nón", "mũ", "áo", "quần", "váy", "khăn", "giày", "dép",
  "túi", "giỏ", "thúng", "rổ", "dao", "kéo", "kìm", "búa", "cưa", "cuốc", "xẻng", "chày", "cối", "bếp", "lò",
  "than", "củi", "khói", "tro", "bụi", "bùn", "sỏi", "vôi", "vữa", "tôn", "kính", "gương", "bàn", "ghế",
  "giường", "tủ", "rương", "hòm", "hộp", "chai", "lọ", "chum", "vại", "tách", "cốc", "đĩa", "muỗng", "thìa",
  "đũa", "xô", "chậu", "thùng", "trâu", "ngựa", "voi", "chó", "mèo", "gà", "vịt", "lợn", "heo", "dê", "khỉ",
  "hổ", "cọp", "gấu", "nai", "thỏ", "chuột", "rắn", "rùa", "ếch", "chim", "cò", "vạc", "quạ", "bướm", "ong",
  "kiến", "muỗi", "ốc", "hến", "sò", "sứa",
  // Chặn FP cho họ đa nghĩa sau danh xưng ("ông lê lết", "thằng trần trụi", "thằng ngô nghê") và cụm tiêu đề phổ thông.
  // Cố ý KHÔNG chặn "khoa", "luật", "nghiệp", "hóa", "học", "lụa", "gấm", "chân" vì là tên người thật rất phổ biến;
  // các cụm cố định ("Phạm Luật", "Y Khoa", "Lương Tâm"...) chặn ở danh sách cụm riêng bên dưới.
  "tội", "quy", "lết", "trụi", "nghê", "tế", "dược", "nghề", "sản", "miền", "trụ",
  "trào", "cách", "mạng", "đóa", "rực", "rỡ", "gái", "trai", "già", "lão", "trẻ", "tuổi", "cướp", "thể",
  "hành", "một", "hay", "luôn", "mãi", "ngay", "vừa", "đều", "rồi",
]);

const APOS = String.raw`['’]`;
/** Một âm tiết tên (Title Case): hỗ trợ cả dạng Ê Đê có tiền tố H' (dấu nháy thẳng/cong, liền hoặc cách: "H'Hen", "H’Hen"). */
const SYLLABLE_TC = String.raw`(?:[Hh]${APOS}[ \t]?)?\p{Lu}[\p{Ll}'’]*`;
/** Một âm tiết tên viết IN HOA toàn bộ ("NGUYỄN", "H'HEN", "H’MƠ", "A"). */
const SYLLABLE_UC = String.raw`(?:H${APOS}[ \t]?)?\p{Lu}[\p{Lu}'’]*`;
/** Một âm tiết viết thường (chỉ dùng sau danh xưng tường minh). */
const SYLLABLE_LC = String.raw`(?:h${APOS}[ \t]?)?\p{Ll}+`;
/** Một âm tiết lẫn hoa/thường (chỉ dùng sau danh xưng tường minh + họ rõ/đệm rõ để bắt lỗi gõ như "ông Nguyễn văn nam"). */
const SYLLABLE_MIX = String.raw`(?:[Hh]${APOS}[ \t]?)?\p{L}[\p{L}'’]*`;

const capitalized = (w: string) => w.charAt(0).toUpperCase() + w.slice(1);
const titleCased = (w: string) => w.split(" ").map(capitalized).join(" ");
const uppercased = (w: string) => w.toLocaleUpperCase("vi-VN");
const lowercased = (w: string) => w.toLocaleLowerCase("vi-VN");
/**
 * Danh xưng đứng trước tên người: có danh xưng thì tên 2 âm tiết cũng tính là tên người.
 * Không dùng cờ `i` cho nhóm Title Case: với `iu`, `\p{Lu}` khớp cả chữ thường và mọi từ thường sẽ thành "tên".
 */
const TITLES = ["ông", "bà", "anh", "chị", "cô", "chú", "bác", "cậu", "mợ", "dì", "thím", "em", "cháu", "thằng", "con bé", "cụ", "thầy", "nghệ nhân", "tên là", "tên", "vợ", "chồng", "bạn"];
const PERSON_TITLE = `(?:${[...new Set(TITLES.flatMap((t) => [t, capitalized(t), titleCased(t), uppercased(t)]))].join("|")})`;

/** Từ đứng trước tên đường, tên phường, công trình mang tên danh nhân — không phải người đang sống. */
const PLACE_PREFIX = String.raw`(?:đường|phố|phường|xã|đặc khu|thôn|làng|xóm|ấp|quận|huyện|thị xã|thị trấn|cầu vượt|cầu|hầm chui|trường|bệnh viện|chung cư|tượng đài|đài tưởng niệm|nhà tưởng niệm|khu di tích|di tích|đền|tượng|chùa|quảng trường|thành phố|TP\.?|bến|chợ|công viên|hồ|nhà thờ|bảo tàng|lăng|khu|đại lộ|ngõ|hẻm|kiệt|tỉnh|đảo|hòn|vịnh|đèo|thác|động|hang|dãy|sông|núi|đình|miếu|ga|sân bay|nhà văn hóa|mang tên)`;

/** Địa danh, công trình, vị thần, cụm từ cố định có chữ đầu trùng họ người: không phải người đang sống. */
const PLACE_NAMES_LIKE_PERSON = [
  "Hồ Gươm", "Hồ Tây", "Hồ Hoàn Kiếm", "Hồ Tuyền Lâm", "Hồ Ba Bể", "Hồ Xuân Hương", "Hồ Trúc Bạch",
  "Hồ Than Thở", "Hồ Núi Cốc", "Hồ Lục Thủy", "Hồ Dầu Tiếng", "Hồ Trị An", "Hồ Thác Bà", "Hồ Kẻ Gỗ",
  "Hồ Phú Ninh", "Hồ Lak", "Hồ Lắk", "Hồ Đồng Mô", "Hồ Đại Lải", "Hồ Cam Ly",
  "Hoàng Sa", "Hoàng Thành", "Hoàng Thành Thăng Long", "Hoàng Liên Sơn", "Hoàng Su Phì",
  "Hoàng Mười", "Hoàng Bảy", "Hoàng Bơ", "Hoàng Hôn", "Hoàng Đế", "Hoàng Cung", "Hoàng Gia", "Hoàng Triều",
  "Thái Bình Dương", "Thái Nguyên", "Thái Lan", "Thái Phiên",
  "Hà Nội", "Hà Tĩnh", "Hà Nam", "Hà Tiên", "Hà Đông", "Hà Khê", "Hà Trung", "Hà Quảng",
  "Cao Bằng", "Cao Lãnh", "Cao Đài", "Cao Nguyên", "Cao Lộc",
  "Lâm Đồng", "Lâm Viên", "Lâm Thao", "Lâm Hà",
  "Lý Sơn", "Lý Nhân", "Lý Do",
  "Phan Thiết", "Phan Rang", "Phan Xi Păng", "Phan Huy Chú", "Phan Đình Phùng", "Phan Đăng Lưu",
  "Bùi Viện", "Bùi Chu", "Bùi Thị Xuân", "Bùi Hữu Nghĩa",
  "Mai Châu", "Mai Dịch", "Mai Sơn", "Mai Hắc Đế", "Mai Động",
  "Châu Đốc", "Châu Thành", "Châu Đức", "Châu Á", "Châu Âu", "Châu Thổ",
  "Lương Tài", "Lương Thế Vinh",
  "Vũ Thư", "Vũ Quang", "Võ Nhai", "Võ Văn Kiệt", "Võ Văn Tần",
  "Đỗ Xá", "Đỗ Mười", "Tô Hiệu", "Tô Hiến Thành", "Tô Ngọc Vân",
  "Mạc Đĩnh Chi", "Mạc Cửu", "Mạc Thị Bưởi",
  "Triệu Sơn", "Triệu Phong", "Quách Phẩm", "Chu Pah", "Chư Sê", "Chư Prông", "Lưu Xá",
  "Đinh Lập", "Đinh Công Tráng", "Trịnh Xá", "Trịnh Công Sơn", "Ngô Gia Tự", "Ngô Tất Tố",
  "Dương Đông", "Dương Minh Châu", "Dương Nội", "Dương Liễu", "Đặng Xá", "Đặng Thai Mai",
  "Phạm Ngũ Lão", "Trương Công Định", "Lê Duẩn", "Lê Quang Định",
  "Lê Văn Sỹ", "Lê Đại Hành", "Nguyễn Công Trứ", "Nguyễn Đình Chiểu", "Nguyễn Khuyến", "Nguyễn Bỉnh Khiêm",
  "Nguyễn Tri Phương", "Nguyễn Phúc Chu", "Trần Bình Trọng", "Trần Quốc Toản", "Trần Cao Vân",
  "Y Tý", "Y A Na", "Thiên Y A Na", "Y Tế", "Y Khoa", "Y Dược", "Y Học", "Y Sĩ", "Y Tá",
  "Phạm Luật", "Phạm Tội", "Phạm Quy", "Lương Tâm", "Nông Nghiệp", "Lâm Nghiệp",
  "Mùa Xuân", "Mùa Hạ", "Mùa Hè", "Mùa Thu", "Mùa Đông", "Mùa Mưa", "Mùa Khô", "Mùa Hoa", "Mùa Lúa", "Mùa Gặt", "Mùa Nước",
  "Vàng Son", "Vàng Bạc", "Vàng Óng", "Vàng Nắng", "Vàng Rực", "Đào Hoa", "Đào Rừng", "Đào Phai",
  "Kiều Kỵ", "Đoàn Kết", "Đoàn Thị Điểm", "Nông Cống", "Nông Sơn", "Hứa Xá", "Thân Cửu Nghĩa",
];
/**
 * Địa danh/tên đường 2 âm tiết trùng tên người đang sống hay gặp: bỏ qua khi đứng một mình hoặc sau PLACE_PREFIX,
 * nhưng VẪN BẮT khi đi liền sau danh xưng người ("chị Hoàng Mai", "ông Phạm Hùng", "anh Nguyễn Hoàng").
 */
const AMBIGUOUS_PLACE_OR_PERSON = [
  "Hoàng Mai", "Thái Bình", "Thái Hà", "Hà Giang", "Cao Phong", "Lâm Bình", "Lương Sơn", "Châu Phong",
  "Lê Chân", "Ngô Mây", "Nguyễn Hoàng", "Phạm Hùng", "Trương Định",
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
const SURNAME_TC = SURNAMES.join("|");
const SURNAME_UC = SURNAMES.map(uppercased).join("|");
const SURNAME_LC = SURNAMES.map(lowercased).join("|");
const SURNAME_MIX = [...new Set(SURNAMES.flatMap((s) => [s, titleCased(s), uppercased(s), lowercased(s)]))].join("|");
const UNAMBIGUOUS_LC_SET = new Set(UNAMBIGUOUS_LOWER_SURNAMES);

// Tên Ê Đê dạng "H'Hen Niê" / "H’Hen Niê" / "H' Hen Niê" / "H'HEN NIÊ" (có hoặc không có danh xưng).
const EDE_HEAD_TC = String.raw`[Hh]${APOS}[ \t]?\p{Lu}[\p{Ll}'’]*`;
const EDE_HEAD_UC = String.raw`H${APOS}[ \t]?\p{Lu}[\p{Lu}'’]*`;
const EDE_HEAD_LC = String.raw`h${APOS}[ \t]?\p{Ll}+`;
const EDE_HEAD_MIX = String.raw`[Hh]${APOS}[ \t]?\p{L}[\p{L}'’]*`;

const EDE_TC = String.raw`${EDE_HEAD_TC}(?:${SP}${SYLLABLE_TC}){1,2}`;
const EDE_TC_WITH_TITLE = String.raw`${EDE_HEAD_TC}(?:${SP}${SYLLABLE_TC}){0,2}`;
const EDE_UC = String.raw`${EDE_HEAD_UC}(?:${SP}${SYLLABLE_UC}){1,2}`;
const EDE_UC_WITH_TITLE = String.raw`${EDE_HEAD_UC}(?:${SP}${SYLLABLE_UC}){0,2}`;
const EDE_LC_WITH_TITLE = String.raw`${EDE_HEAD_LC}(?:${SP}${SYLLABLE_LC}){0,2}`;
const EDE_MIX_WITH_TITLE = String.raw`${EDE_HEAD_MIX}(?:${SP}${SYLLABLE_MIX}){0,2}`;

const NAME_CORE_TC = String.raw`(?:(?:${SURNAME_TC})(?:${SP}${SYLLABLE_TC}){1,3}|${EDE_TC_WITH_TITLE})`;
const NAME_CORE_UC = String.raw`(?:(?:${SURNAME_UC})(?:${SP}${SYLLABLE_UC}){1,3}|${EDE_UC_WITH_TITLE})`;
const NAME_CORE_LC = String.raw`(?:(?:${SURNAME_LC})(?:${SP}${SYLLABLE_LC}){1,3}|${EDE_LC_WITH_TITLE})`;
const NAME_CORE_MIX = String.raw`(?:(?:${SURNAME_MIX})(?:${SP}${SYLLABLE_MIX}){1,3}|${EDE_MIX_WITH_TITLE})`;

const PERSON_NAME_WITH_TITLE_TC = new RegExp(String.raw`${B}${PERSON_TITLE}${SP}(${NAME_CORE_TC})${E}`, "gu");
const PERSON_NAME_WITH_TITLE_UC = new RegExp(String.raw`${B}${PERSON_TITLE}${SP}(${NAME_CORE_UC})${E}`, "gu");
const PERSON_NAME_WITH_TITLE_LC = new RegExp(String.raw`${B}${PERSON_TITLE}${SP}(${NAME_CORE_LC})${E}`, "gu");
const PERSON_NAME_WITH_TITLE_MIX = new RegExp(String.raw`${B}${PERSON_TITLE}${SP}(${NAME_CORE_MIX})${E}`, "gu");

const FULL_NAME_TC = new RegExp(String.raw`${B}((?:${SURNAME_TC})(?:${SP}${SYLLABLE_TC}){2,3}|${EDE_TC})${E}`, "gu");
const FULL_NAME_UC = new RegExp(String.raw`${B}((?:${SURNAME_UC})(?:${SP}${SYLLABLE_UC}){2,3}|${EDE_UC})${E}`, "gu");

const PLACE_BEFORE = new RegExp(String.raw`${B}${PLACE_PREFIX}${SP}$`, "iu");
/** Tước hiệu lịch sử đứng trước tên: vua, chúa, đại vương, tướng… — người xưa, không phải người đang sống. */
const HISTORICAL_TITLE_BEFORE = /(?:vua|chúa|hoàng đế|đại vương|quốc công|tiết chế|thái hậu|hoàng hậu|thái sư|danh tướng|tướng quân|trạng nguyên|tiến sĩ triều|quan trấn thủ|thái thú)[ \t]+$/iu;
/** Miếu hiệu, đế hiệu cổ: Lê Thái Tổ, Lý Thánh Tông, Trần Nhân Tông, Dương Thái Hậu… (không dùng hậu tố đơn "Hậu"/"Vương" vì trùng tên người đang sống như Trần Thị Hậu, Phạm Quốc Vương). */
const REGNAL_NAME = /[ \t](?:Thái[ \t]+Tổ|Thánh[ \t]+Tông|Nhân[ \t]+Tông|Anh[ \t]+Tông|Minh[ \t]+Tông|Hiến[ \t]+Tông|Thái[ \t]+Tông|Thế[ \t]+Tổ|Hiển[ \t]+Tông|Dụ[ \t]+Tông|Tiên[ \t]+Hoàng|Đại[ \t]+Đế|Đại[ \t]+Vương|Thái[ \t]+Hậu|Hoàng[ \t]+Hậu)$/iu;

/**
 * Tên người có thể là người đang sống: tên có danh xưng đứng trước (≥ 2 âm tiết, kể cả viết thường, lẫn hoa/thường hoặc IN HOA),
 * tên Ê Đê dạng "H'Hen Niê" / "H’Hen Niê" / "H' Hen Niê", hoặc họ tên đủ ≥ 3 âm tiết không đứng sau từ chỉ nơi chốn.
 * Bỏ qua danh nhân trong HISTORICAL_FIGURES, địa danh trùng họ và tiêu đề viết hoa từng chữ.
 */
const HISTORICAL_FIGURES_LOWER = HISTORICAL_FIGURES.map((h) => h.toLocaleLowerCase("vi-VN"));
const ALWAYS_NOT_LIVING = [...HISTORICAL_FIGURES_LOWER, ...PLACE_NAMES_LIKE_PERSON.map((h) => h.toLocaleLowerCase("vi-VN"))];
const AMBIGUOUS_PLACE_LOWER = AMBIGUOUS_PLACE_OR_PERSON.map((h) => h.toLocaleLowerCase("vi-VN"));
/**
 * Khớp nguyên cụm theo từ: "Lê Hoàng Nam" không phải "Lê Hoàn", "Nguyễn Thị Minh" không phải "Nguyễn Thị Minh Khai".
 * Địa danh dễ trùng tên người ("Hoàng Mai", "Thái Bình"…) chỉ loại khi đứng một mình, KHÔNG loại khi có danh xưng ("chị Hoàng Mai").
 * Xử lý trường hợp "Hưng Đạo Đại Vương Trần Quốc Tuấn" bị ghép dính "Vương" (thuộc SURNAMES) vào đầu tên danh nhân lịch sử.
 */
const isNotLiving = (n: string, hasPersonTitle: boolean) => {
  const lower = n.toLocaleLowerCase("vi-VN");
  if (REGNAL_NAME.test(n) || ALWAYS_NOT_LIVING.some((h) => lower === h || lower.startsWith(`${h} `))) return true;
  if (!hasPersonTitle && HISTORICAL_FIGURES_LOWER.some((h) => lower === `vương ${h}`)) return true;
  if (!hasPersonTitle && AMBIGUOUS_PLACE_LOWER.some((h) => lower === h || lower.startsWith(`${h} `))) return true;
  return false;
};

/** Tìm số âm tiết thuộc phần đầu tên (2 cho Tôn Nữ / Tôn Thất / Rơ Châm hoặc "H' Hen" viết cách, 1 cho họ đơn / "H'Hen"). */
function surnameTokenCount(tokens: string[]): number {
  if (tokens.length >= 2) {
    if (/^h['’]$/i.test(tokens[0] ?? "")) return 2;
    const pair = `${tokens[0]} ${tokens[1]}`.toLocaleLowerCase("vi-VN");
    if (pair === "tôn nữ" || pair === "tôn thất" || pair === "rơ châm") return 2;
  }
  return 1;
}

/**
 * Cắt bỏ các từ không phải tên dính ở đuôi (hay gặp ở tiêu đề viết hoa từng chữ hoặc câu IN HOA:
 * "NGUYỄN VĂN NAM Ở SỐ 14" → "NGUYỄN VĂN NAM"), rồi kiểm tra không còn từ thường nào chen giữa tên.
 */
function cleanCandidate(raw: string, minTokens: number, hasPersonTitle: boolean, requireStrongLower = false): string | null {
  const tokens = raw.trim().split(new RegExp(SP));
  const isEde = /^h['’]/i.test(tokens[0] ?? "");
  const headLen = surnameTokenCount(tokens);
  const effectiveMin = isEde
    ? hasPersonTitle
      ? headLen
      : headLen + 1
    : Math.max(minTokens, headLen + 1);

  while (tokens.length > headLen && NON_NAME_WORDS.has(tokens.at(-1)!.toLocaleLowerCase("vi-VN"))) {
    tokens.pop();
  }
  if (tokens.length < effectiveMin) return null;
  // Mọi âm tiết đứng sau phần họ không được là hư từ / danh từ cảnh vật.
  for (let i = headLen; i < tokens.length; i += 1) {
    if (NON_NAME_WORDS.has(tokens[i]!.toLocaleLowerCase("vi-VN"))) return null;
  }
  if (requireStrongLower && !isEde) {
    const surname = tokens.slice(0, headLen).join(" ").toLocaleLowerCase("vi-VN");
    const hasMiddle = tokens.length >= headLen + 2 && COMMON_MIDDLE_NAMES.has(tokens[headLen]!.toLocaleLowerCase("vi-VN"));
    if (!UNAMBIGUOUS_LC_SET.has(surname) && !hasMiddle) return null;
  }
  return tokens.join(" ");
}

/**
 * Kiểm tra xem dòng chứa chuỗi khớp có phải tiêu đề viết hoa từng chữ ("Hoàng Hôn Trên Phố Cổ")
 * hoặc dòng IN HOA toàn bộ tiêu đề hay không. Khi đó, nếu tên không có danh xưng và không dùng họ/đệm
 * đặc trưng thì bỏ qua để tránh bắt nhầm cụm danh từ đẹp như tên người.
 */
function isAmbiguousTitleCaseLine(text: string, index: number, candidate: string): boolean {
  const lineStart = text.lastIndexOf("\n", index) + 1;
  const nextNl = text.indexOf("\n", index);
  const line = text.slice(lineStart, nextNl === -1 ? text.length : nextNl).trim();
  const wordsOnLine = line.match(/[\p{L}][\p{L}'’]*/gu) ?? [];
  if (wordsOnLine.length < 4) return false;
  const titled = wordsOnLine.filter((w) => /^\p{Lu}/u.test(w)).length;
  if (titled / wordsOnLine.length < 0.8) return false;
  // Dòng tiêu đề viết hoa từng chữ (hoặc in hoa): vẫn BẮT nếu có họ rõ + tên đệm phổ biến ("Chuyện Về Nguyễn Văn Nam"),
  // hoặc tên Ê Đê H'...; còn họ dễ trùng từ thường không kèm đệm rõ ("Mai Vàng Rực Rỡ") thì bỏ qua.
  const tokens = candidate.split(new RegExp(SP));
  if (/^h['’]/i.test(tokens[0] ?? "")) return false;
  const headLen = surnameTokenCount(tokens);
  const surname = tokens.slice(0, headLen).join(" ").toLocaleLowerCase("vi-VN");
  const hasMiddle = tokens.length >= headLen + 2 && COMMON_MIDDLE_NAMES.has(tokens[headLen]!.toLocaleLowerCase("vi-VN"));
  return !(UNAMBIGUOUS_LC_SET.has(surname) || hasMiddle);
}

export function findPersonNames(input: string): string[] {
  const text = normalizeText(input);
  const found = new Map<string, string>();
  const add = (name: string) => {
    const key = name.toLocaleLowerCase("vi-VN");
    if (!found.has(key)) found.set(key, name);
  };

  for (const [re, isLower] of [
    [PERSON_NAME_WITH_TITLE_TC, false],
    [PERSON_NAME_WITH_TITLE_UC, false],
    [PERSON_NAME_WITH_TITLE_LC, true],
    [PERSON_NAME_WITH_TITLE_MIX, true],
  ] as const) {
    for (const m of text.matchAll(re)) {
      const raw = m[1]!;
      const minTok = /^h['’]/i.test(raw) ? 1 : 2;
      const name = cleanCandidate(raw, minTok, true, isLower);
      if (!name) continue;
      // Tính cả danh xưng: "trường mang tên Nguyễn Công Trứ" — "tên" ở đây là tên trường, không phải người.
      const before = text.slice(Math.max(0, m.index! - 25), m.index!) + m[0].slice(0, m[0].length - raw.length);
      if (PLACE_BEFORE.test(before) || HISTORICAL_TITLE_BEFORE.test(before) || isNotLiving(name, true)) continue;
      add(name);
    }
  }

  for (const re of [FULL_NAME_TC, FULL_NAME_UC]) {
    for (const m of text.matchAll(re)) {
      const raw = m[1]!;
      const minTok = /^h['’]/i.test(raw) ? 2 : 3;
      const name = cleanCandidate(raw, minTok, false, false);
      if (!name) continue;
      const before = text.slice(Math.max(0, m.index! - 25), m.index!);
      if (PLACE_BEFORE.test(before) || HISTORICAL_TITLE_BEFORE.test(before) || isNotLiving(name, false)) continue;
      if (isAmbiguousTitleCaseLine(text, m.index!, name)) continue;
      add(name);
    }
  }
  return [...found.values()];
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
  // "rạch" đứng riêng là con rạch miền Tây; "gan", "óc", "ruột" đứng riêng dễ trùng món ăn (cháo lòng, óc heo hấp gừng).
  // Chỉ dùng cụm rõ ngữ cảnh thương tích/máu me để tránh gắn cờ oan bài ẩm thực STREET_LIFE.
  "máu", "óc trắng", "ruột gan", "vỡ sọ", "vỡ nát", "lột da", "móc mắt", "tra tấn", "rạch da", "rạch tay", "rạch mặt",
  "xác chết", "thi thể", "vũng máu", "móng tay", "chặt đầu", "mổ bụng", "lòi",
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
