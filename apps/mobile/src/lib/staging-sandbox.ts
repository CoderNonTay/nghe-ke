import {
  BUSINESS_RULES,
  type ClaimQuestResponse,
  type CommentItem,
  CreateStoryInputSchema,
  checkCommentHardRules,
  checkTier1HardRules,
  computeDisplayLocation,
  countWords,
  cutStoryPreview,
  type DailyQuestsResponse,
  type ErrorCode,
  haversineDistanceM,
  type LocationType,
  type MapCellCluster,
  type MapClustersResponse,
  type MapPin,
  type MapProvinceCluster,
  type OriginDeclaration,
  type PassportProvince,
  type PassportResponse,
  type PocketClaimResponse,
  type PocketClaimSkippedItem,
  type PocketIdsResponse,
  type PocketPage,
  type ProvinceInfo,
  type QuestState,
  type ReactionType,
  type RemoteUnlockResponse,
  type ScanNearbyResponse,
  type StoryCategory,
  type UnlockMethod,
  type UnlockResult,
  VIETNAM_PROVINCES,
  type WalletLedgerEntry,
} from "@nghe-ke/shared";
import { getErrorMessage } from "../i18n/error-messages";
import { authStore, DEFAULT_SANDBOX_USER, type MeProfile } from "./auth-store";
import { generateUuidV4 } from "./uuid";

const SANDBOX_MAX_FIX_AGE_MS = 15_000;

function isSandboxFixFresh(timestampMs: number, nowMs: number): boolean {
  if (!Number.isFinite(timestampMs) || !Number.isFinite(nowMs)) return false;
  const ageMs = nowMs - timestampMs;
  return ageMs >= -5_000 && ageMs <= SANDBOX_MAX_FIX_AGE_MS;
}

export class SandboxApiError extends Error {
  public readonly code: ErrorCode;
  public readonly httpStatus: number;
  public readonly userMessage: string;
  public readonly details: Record<string, unknown>;

  constructor(params: {
    readonly code: ErrorCode;
    readonly httpStatus: number;
    readonly userMessage?: string;
    readonly details?: Record<string, unknown>;
  }) {
    const msg = params.userMessage ?? getErrorMessage(params.code);
    super(msg);
    this.name = "SandboxApiError";
    this.code = params.code;
    this.httpStatus = params.httpStatus;
    this.userMessage = msg;
    this.details = params.details ?? {};
  }
}

export interface SandboxStoryRecord {
  readonly id: string;
  readonly slug: string;
  readonly title: string;
  readonly category: StoryCategory;
  readonly originDeclaration: OriginDeclaration;
  readonly sourceNote: string | null;
  readonly locationType: LocationType;
  readonly lat: number;
  readonly lng: number;
  readonly unlockRadiusM: number;
  readonly provinceCode: string;
  readonly provinceName: string;
  readonly wardDisplayName: string;
  readonly placeLabel: string;
  readonly body: string;
  readonly hookPreview: string;
  readonly wordCount: number;
  readonly readingTimeSec: number;
  readonly author: {
    readonly id: string;
    readonly username: string;
    readonly display_name: string;
    readonly avatar_url: string | null;
    readonly is_system_account: boolean;
    readonly is_founding_creator: boolean;
    readonly is_deleted: boolean;
  };
  readonly publishedAt: string;
  readonly trendingScore: number;
  reactionCount: number;
  commentCount: number;
  hiddenByUser: boolean;
}

interface SandboxUnlockRecord {
  readonly storyId: string;
  readonly method: UnlockMethod;
  readonly stampLabel: string | null;
  readonly unlockedAt: string;
  readonly vnDate: string;
}

interface SandboxWalletApplyResult {
  readonly balance: number;
  readonly appliedDelta: number;
  readonly capped: boolean;
  readonly entry: WalletLedgerEntry;
  readonly idempotent: boolean;
}

export interface SandboxState {
  user: MeProfile;
  walletBalance: number;
  walletCap: number;
  ledger: WalletLedgerEntry[];
  walletIdempotency: Map<string, SandboxWalletApplyResult>;
  requestIdempotency: Map<string, unknown>;
  stories: SandboxStoryRecord[];
  unlocks: Map<string, SandboxUnlockRecord>;
  passportStamps: Map<string, { count: number; firstStampedAt: string }>;
  reactions: Map<string, ReactionType>;
  bookmarks: Map<string, string>;
  followingAuthors: Set<string>;
  blockedUsers: Map<string, { user_id: string; username: string; display_name: string; blocked_at: string }>;
  comments: CommentItem[];
  questClaimsToday: Map<string, number>;
  questEligible: Set<string>;
  streakCurrent: number;
  lastCheckinDate: string | null;
  appliedReferralCode: string | null;
  consents: Record<string, boolean>;
}

const PROVINCE_BY_CODE = new Map<string, ProvinceInfo>(
  VIETNAM_PROVINCES.map((p) => [p.code, p]),
);

function getVietnamDateKey(date: Date = new Date()): string {
  const vnTime = new Date(date.getTime() + 7 * 3600_000);
  const y = vnTime.getUTCFullYear();
  const m = String(vnTime.getUTCMonth() + 1).padStart(2, "0");
  const d = String(vnTime.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function formatVnStampDate(date: Date = new Date()): string {
  const vnTime = new Date(date.getTime() + 7 * 3600_000);
  const d = String(vnTime.getUTCDate()).padStart(2, "0");
  const m = String(vnTime.getUTCMonth() + 1).padStart(2, "0");
  const y = vnTime.getUTCFullYear();
  return `${d}/${m}/${y}`;
}

interface SeedStoryInput {
  readonly id: string;
  readonly slug: string;
  readonly title: string;
  readonly category: StoryCategory;
  readonly originDeclaration: OriginDeclaration;
  readonly sourceNote: string | null;
  readonly locationType: LocationType;
  readonly lat: number;
  readonly lng: number;
  readonly unlockRadiusM: number;
  readonly provinceCode: string;
  readonly wardDisplayName: string;
  readonly placeLabel: string;
  readonly body: string;
  readonly authorId: string;
  readonly authorUsername: string;
  readonly authorDisplayName: string;
  readonly isFoundingCreator: boolean;
  readonly reactionCount: number;
  readonly commentCount: number;
  readonly publishedAt: string;
  readonly trendingScore: number;
}

const SEED_AUTHOR_1 = "22222222-2222-4222-8222-222222222201";
const SEED_AUTHOR_2 = "22222222-2222-4222-8222-222222222202";
const SEED_AUTHOR_3 = "22222222-2222-4222-8222-222222222203";
const SEED_AUTHOR_4 = "22222222-2222-4222-8222-222222222204";

export const RAW_SEED_STORIES: readonly SeedStoryInput[] = [
  {
    id: "33333333-3333-4333-8333-333333333301",
    slug: "suong-dem-o-quan-chuong",
    title: "Tiếng mõ tuần đêm qua cửa Ô Quan Chưởng",
    category: "CULTURE_HISTORY",
    originDeclaration: "REAL_HISTORICAL",
    sourceNote: "Tư liệu cửa ô Thăng Long – Hà Nội, lưu trữ phường Hoàn Kiếm",
    locationType: "PUBLIC_LANDMARK",
    lat: 21.0365,
    lng: 105.8529,
    unlockRadiusM: BUSINESS_RULES.PUBLIC_LANDMARK_RADIUS_WARD_M,
    provinceCode: "01",
    wardDisplayName: "Phường Hoàn Kiếm",
    placeLabel: "Cửa Ô Quan Chưởng",
    authorId: SEED_AUTHOR_1,
    authorUsername: "nguoi_ke_thang_long",
    authorDisplayName: "Trần Gia Bảo",
    isFoundingCreator: true,
    reactionCount: 42,
    commentCount: 2,
    publishedAt: "2026-11-18T19:30:00.000Z",
    trendingScore: 98,
    body:
      "Canh ba sương sông Hồng trùm xuống vòm gạch cổ, người gác cửa ô vẫn nghe văng vẳng tiếng guốc gỗ gõ nhịp trên phiến đá xanh mòn vẹt. Người già phố Hàng Chiếu kể rằng cứ vào đêm cuối thu gió bấc nổi lên, ngọn đèn dầu trong hốc tường phía Đông lại tự hắt bóng một vị tuần canh áo chàm cầm lồng đèn giấy dầu đứng lặng lẽ trông ra bến sông xưa.\n\n" +
      "Cửa ô Đông Hà xưa mở thẳng ra bãi sông Nhị Hà, nơi thuyền buôn tấp nập cập bến từ tờ mờ sáng để kịp phiên chợ Cầu Đông. Ban ngày tiếng quang gánh kẽo kẹt, tiếng rao hàng quà sáng ngân dài qua từng mái ngói thâm nâu. Nhưng khi mặt trời khuất sau dãy nhà cổ phố Hàng Ngang, cánh cổng gỗ lim nặng trịch khép lại, chỉ còn lại khoảng sân gạch ẩm sương và những bước chân chậm rãi của đội tuần phiên giữ bình yên cho phố phường.\n\n" +
      "Ông cụ bán trà mạn đầu ngõ vẫn nhớ lời cha mình kể lại từ thuở thành cổ còn nguyên dấu đạn năm xưa. Một đêm tháng mười sương dày tới mức đứng cách ba bước không thấy rõ mặt người, đội tuần đinh nghe tiếng mõ tre gõ ba hồi dồn dập ngoài bờ đê. Khi cánh cửa phụ mở hé, trước mắt chỉ thấy chiếc đèn bão treo ngay ngắn bên bậc tam cấp, bấc đèn cháy đều không tắt dù gió sông thổi thông thốc, còn dưới chân bậc đá là ba dấu chân bùn ướt dẫn về phía bến Nứa.\n\n" +
      "Sáng hôm sau, cả xóm bàng hoàng hay tin một chiếc thuyền gạo mắc cạn giữa dòng nước xiết đã kịp trông thấy ánh đèn vàng trên vọng lâu mà tránh được xoáy nước ngầm. Từ bấy đến nay, người dân quanh cửa ô luôn giữ thói quen thắp một nén hương trầm mỗi dịp rằm tháng tám bên bức tường gạch rêu phong. Không phải để cầu tài lộc xa xôi, mà để nhắc con cháu nhớ về những người giữ cửa thành thầm lặng đã coi từng viên gạch, từng nhịp cầu gỗ như máu thịt của đất kinh kỳ.\n\n" +
      "Ngày nay, du khách qua phố Thanh Hà buổi sớm thường dừng lại chụp ảnh dưới vòm cổng gạch cổ kính mà ít ai để ý hốc tường nhỏ bên tay phải vẫn còn vết muội đèn dầu sẫm màu theo năm tháng. Nếu bạn đứng yên nơi chân cổng vào lúc phố xá vừa lên đèn, giữa tiếng xe cộ hiện đại vẫn thoảng qua hơi mát của gió sông Hồng và cảm giác như quá khứ nghìn năm chỉ cách mình đúng một bước chân qua ngưỡng đá.",
  },
  {
    id: "33333333-3333-4333-8333-333333333302",
    slug: "tieng-chuong-den-ngoc-son-ho-guom",
    title: "Nhịp chuông sớm bên cầu Thê Húc giữa sương Hồ Gươm",
    category: "LEGEND_MYSTERY",
    originDeclaration: "ORAL_FOLKLORE",
    sourceNote: null,
    locationType: "PUBLIC_LANDMARK",
    lat: 21.0308,
    lng: 105.8525,
    unlockRadiusM: BUSINESS_RULES.PUBLIC_LANDMARK_RADIUS_WARD_M,
    provinceCode: "01",
    wardDisplayName: "Phường Hoàn Kiếm",
    placeLabel: "Cầu Thê Húc · Đền Ngọc Sơn",
    authorId: SEED_AUTHOR_1,
    authorUsername: "nguoi_ke_thang_long",
    authorDisplayName: "Trần Gia Bảo",
    isFoundingCreator: true,
    reactionCount: 51,
    commentCount: 1,
    publishedAt: "2026-11-19T06:15:00.000Z",
    trendingScore: 94,
    body:
      "Năm giờ sáng mùa đông, mặt hồ Hoàn Kiếm lặng như tờ giấy dó vừa trải, từng dải sương mỏng là là trên mặt nước xanh lục bảo quanh chân tháp Bút. Người tập thể dục quanh hồ thường quen tai với tiếng bước chân đều đặn trên cầu Thê Húc sơn son, nhưng có những buổi sớm sương đặc, người ta nghe rõ một tiếng chuông đồng ngân rất sâu dù ngôi đền trên đảo Ngọc vẫn chưa mở cửa.\n\n" +
      "Chuyện truyền miệng giữa những cụ ông đánh cờ bên gốc lộc vừng cổ thụ kể rằng tiếng chuông ấy không vọng từ gác chuông hiện tại, mà là dư âm của thời khắc người xưa gửi gắm khát vọng thái bình xuống lòng hồ Lục Thủy. Mỗi khi thành phố đổi mùa từ thu sang đông, hơi ấm từ mặt nước bốc lên gặp gió lạnh tạo thành màn khói trắng bao quanh đài Nghiên, khiến cả cây cầu cong như vệt son nổi bật giữa khoảng không tĩnh mịch.\n\n" +
      "Một họa sĩ già từng ngồi ký họa suốt bốn mùa bên bờ hồ kể lại rằng bức tranh đẹp nhất của ông không vẽ vào lúc nắng rực, mà vẽ trong hai mươi phút ngắn ngủi trước bình minh. Khi ánh đèn đường màu hổ phách vừa tắt, ánh sáng đầu tiên của ngày mới chạm vào mái ngói đền Ngọc Sơn, cả mặt hồ bỗng ánh lên sắc đồng cổ. Đúng khoảnh khắc ấy, mặt nước gợn một vòng tròn đồng tâm rất khẽ từ giữa hồ lan vào chân cầu, như có nhịp thở lặng lẽ của đất trời nâng đỡ thành phố thức giấc.\n\n" +
      "Các bạn trẻ ngày nay hay ghé qua đây vào cuối tuần để dạo phố đi bộ, thưởng thức ly cà phê trứng ấm nóng rồi đi qua cầu Thê Húc tìm chút bình yên giữa lòng thủ đô. Nhưng nếu thử thức dậy sớm một lần vào sáng chủ nhật vắng người, đứng dưới gốc đa cổ thụ nhìn ánh nắng đầu tiên đậu trên chữ Tả Thanh Thiên của tháp Bút, bạn sẽ hiểu vì sao bao thế hệ người Hà Nội vẫn xem nơi này là trái tim ký ức của cả vùng đất.\n\n" +
      "Không cần câu chữ hoa mỹ, chỉ riêng mùi hoa sữa thoảng nhẹ cuối thu, tiếng lá sấu rơi trên vỉa hè lát đá và dáng cầu cong mềm mại soi bóng xuống làn nước xanh ngọc đã đủ viết nên một trang nhật ký sống động mà ai đi xa cũng nhớ khôn nguôi.",
  },
  {
    id: "33333333-3333-4333-8333-333333333303",
    slug: "anh-den-cau-truong-tien-dem-mua",
    title: "Chuyện người chèo đò đêm dưới chân cầu Trường Tiền",
    category: "LEGEND_MYSTERY",
    originDeclaration: "ORAL_FOLKLORE",
    sourceNote: null,
    locationType: "FUZZY_ZONE",
    lat: 16.469,
    lng: 107.5892,
    unlockRadiusM: BUSINESS_RULES.FUZZY_RADIUS_DEFAULT_M,
    provinceCode: "46",
    wardDisplayName: "Phường Phú Hội",
    placeLabel: "Bến sông Hương · Cầu Trường Tiền",
    authorId: SEED_AUTHOR_2,
    authorUsername: "song_huong_dem",
    authorDisplayName: "Tôn Nữ Minh Khuê",
    isFoundingCreator: true,
    reactionCount: 58,
    commentCount: 2,
    publishedAt: "2026-11-20T20:15:00.000Z",
    trendingScore: 99,
    body:
      "Mưa Huế dầm dề suốt từ chiều tà khiến mặt sông Hương đen kịt như tấm sơn mài mới đánh vecni. Dưới nhịp cầu sắt sáu vài mười hai nhịp, ánh đèn măng-sông trên mũi chiếc đò ngang hắt một quầng vàng đục xuống dòng nước lững lờ. Khách qua sông đêm ấy chỉ thấy người lái đò đội nón lá sụp mặt, giọng hò ngân rất khẽ nhưng câu chữ lại nhắc đúng tên một người đã khuất nửa thế kỷ trước.\n\n" +
      "Bà mệ bán chè hẻm bên đường Lê Lợi kể rằng từ thời còn con gái theo mẹ gánh hàng ra bến Tòa Khâm, bà đã nghe người lớn dặn không được gọi với theo những chiếc thuyền không treo đèn hiệu sau giờ Tý. Sông Hương ban ngày hiền hòa xanh biếc màu ngọc bích, soi bóng phượng vĩ đỏ rực mỗi độ tháng năm, nhưng về khuya lại mang một vẻ trầm mặc khó tả, nhất là những đêm mưa dầm kéo dài từ tuần này sang tuần khác.\n\n" +
      "Chuyện kể về một sinh viên trường Quốc Học năm nào mải chép tư liệu đến khuya lỡ chuyến xe cuối về bờ Bắc. Đứng co ro bên bến đá ướt mưa, anh thấy một chiếc đò nhỏ ghé sát bờ, bác lái đò gầy gò mặc áo tơi lá cọ chỉ ra hiệu bước lên mà không lấy tiền công. Giữa tiếng mái chèo khua nước đều đặn dưới gầm cầu Trường Tiền, bác cất lên một điệu hò mái nhì buồn da diết, kể lại mối tình dang dở của một đôi bạn trẻ thời khói lửa hẹn gặp nhau bên chân cầu nhưng không bao giờ kịp trùng phùng.\n\n" +
      "Khi mũi đò chạm bến bên kia, chàng trai quay lại định gửi ít tiền mua ấm trà nóng thì bến nước đã vắng lặng, chỉ còn lại nhánh hoa ngọc lan ướt mưa đặt ngay ngắn trên phiến đá rêu. Sáng hôm sau hỏi những người chài lưới lâu năm quanh cồn Hến, ai nấy đều mỉm cười bảo người lái đò ấy đã gác mái từ lâu, chỉ thi thoảng trong đêm mưa lớn mới xuất hiện đưa người lỡ bước qua sông an toàn.\n\n" +
      "Dù là lời đồn truyền tai qua bao mùa mưa nắng cố đô, câu chuyện vẫn khiến những người trẻ ngồi bên bờ sông Hương hôm nay thêm trân quý từng nhịp cầu thép đã chứng kiến biết bao biến thiên lịch sử của xứ Huế mộng mơ.",
  },
  {
    id: "33333333-3333-4333-8333-333333333304",
    slug: "ben-song-cau-mong-sai-gon",
    title: "Chuyến tàu cuối và tiếng còi hơi bên Cầu Mống",
    category: "STREET_LIFE",
    originDeclaration: "INSPIRED_FICTION",
    sourceNote: null,
    locationType: "FUZZY_ZONE",
    lat: 10.7681,
    lng: 106.7038,
    unlockRadiusM: BUSINESS_RULES.FUZZY_RADIUS_DEFAULT_M,
    provinceCode: "79",
    wardDisplayName: "Phường Bến Nghé",
    placeLabel: "Khu vực Cầu Mống · Bến Chương Dương",
    authorId: SEED_AUTHOR_3,
    authorUsername: "sai_gon_ky_uc",
    authorDisplayName: "Nguyễn Hoàng Nam",
    isFoundingCreator: false,
    reactionCount: 37,
    commentCount: 1,
    publishedAt: "2026-11-22T21:00:00.000Z",
    trendingScore: 91,
    body:
      "Hơn mười một giờ đêm, gió từ rạch Bến Nghé thổi qua lan can thép sơn xanh của Cầu Mống mang theo mùi phù sa mặn nồng. Những người bán cà phê bệt thường kể cho nhau nghe về tiếng còi tàu hơi nước vang lên đúng mười hai giờ kém năm mỗi đêm rằm, dù bến cảng xưa đã dời đi từ rất lâu rồi.\n\n" +
      "Cây cầu bộ hành bắc qua kênh Tàu Hủ với màu xanh ngọc bích quen thuộc đã hơn một trăm năm tuổi, chứng kiến biết bao thế hệ người Sài Gòn lớn lên từ thuở xe kéo, tàu điện cho đến những tòa cao ốc rực ánh đèn hôm nay. Chú Tư chạy xe ôm gần bến Vân Đồn bảo ban ngày cầu đón hàng trăm lượt bạn trẻ tới chụp hình cưới, sinh viên ngồi hóng gió, nhưng phần hồn sâu lắng nhất của Cầu Mống chỉ thật sự hiện ra sau nửa đêm.\n\n" +
      "Trong một đêm rằm tháng bảy trời quang mây, hai người bạn cũ hẹn gặp lại trên nhịp cầu cao nhất sau mười năm xa cách mỗi người một phương trời. Họ mua hai ly trà đá vỉa hè, tựa lưng vào thanh sắt mát lạnh nhìn dòng nước đen nhánh lấp lánh ánh đèn phản chiếu từ tòa nhà bên bờ kia. Câu chuyện tuổi trẻ dang dở bỗng chốc ấm lại khi cả hai cùng nghe thấy một hồi còi trầm đục vọng từ phía hạ lưu sông Sài Gòn, kéo dài như lời nhắc thời gian không bao giờ chờ đợi ai.\n\n" +
      "Sài Gòn luôn hối hả vào ban ngày, nhưng chính những góc phố giao hòa giữa cũ và mới như Cầu Mống lại giữ cho thành phố một nhịp thở nhân hậu và bao dung. Bất kể bạn là người bản xứ hay người từ tỉnh xa đến lập nghiệp, chỉ cần đứng giữa nhịp cầu vào lúc thành phố dịu tiếng còi xe, gió sông sẽ thổi tan mọi mệt nhọc thường nhật.\n\n" +
      "Người ta nói ký ức của một đô thị không chỉ nằm trong sách sử trang trọng, mà nằm ở tiếng cười nói bên xe bánh mì đêm, ở màu sơn xanh bền bỉ qua hơn thế kỷ của những nhịp cầu sắt và ở tình người hào sảng luôn sẵn sàng san sẻ cho nhau từng ngụm nước mát giữa buổi trưa nắng gắt.",
  },
  {
    id: "33333333-3333-4333-8333-333333333305",
    slug: "ngon-hai-dang-bien-dong-hoang-sa",
    title: "Nhật ký người gác hải đăng giữa sóng Biển Đông",
    category: "CULTURE_HISTORY",
    originDeclaration: "REAL_HISTORICAL",
    sourceNote: "Tư liệu hải trình đội Hoàng Sa kiêm quản Bắc Hải và nhật ký đèn biển miền Trung",
    locationType: "PUBLIC_LANDMARK",
    lat: 16.5333,
    lng: 111.6167,
    unlockRadiusM: BUSINESS_RULES.PUBLIC_LANDMARK_RADIUS_COMMUNE_M,
    provinceCode: "48",
    wardDisplayName: "Đặc khu Hoàng Sa",
    placeLabel: "Quần đảo Hoàng Sa (Việt Nam)",
    authorId: SEED_AUTHOR_4,
    authorUsername: "hai_trinh_ly_son",
    authorDisplayName: "Lê Minh Triết",
    isFoundingCreator: true,
    reactionCount: 74,
    commentCount: 2,
    publishedAt: "2026-11-23T18:45:00.000Z",
    trendingScore: 100,
    body:
      "Giữa mùa gió chướng thổi rát mặt biển Đông, ánh đèn xoay từ đỉnh tháp hải đăng quét qua từng con sóng bạc đầu như giữ nhịp thở cho những con tàu cá Lý Sơn tìm đường về. Trong cuốn sổ tay ố muối biển, người giữ đèn ghi lại từng cột mốc chủ quyền, từng tên bãi cạn và cả những lá thư viết vội gửi về đất liền trước mùa bão.\n\n" +
      "Từ hàng trăm năm trước, những đội dân binh đi biển từ đảo Lý Sơn và vùng duyên hải miền Trung đã dong buồm tre vượt sóng ra Hoàng Sa trên những chiếc ghe bầu mộc mạc mang theo bảy nẹp tre, bảy sợi dây mây và thẻ bài khắc tên từng người. Sách Phủ biên tạp lục của Lê Quý Đôn từng chép rõ hải trình gian truân nhưng kiên cường ấy, nơi ông cha ta cắm mốc, đo đạc thủy trình và bảo vệ vùng biển đảo thiêng liêng của Tổ quốc.\n\n" +
      "Trong trang nhật ký viết tháng mười một của một người con đất Quảng, từng dòng chữ nắn nót kể về những buổi sáng bình minh rực hồng trên mặt biển xanh thẫm, nơi đàn chim hải âu bay rợp bầu trời và tiếng sóng vỗ đều đặn vào rạn san hô trắng xóa. Những đêm mưa bão mù mịt, chỉ cần nhìn thấy vệt sáng quay đều đặn trên đường chân trời, người thủy thủ nào cũng vững tay lái hơn bội phần vì biết nơi ấy có đồng bào, có đất Việt đang thức cùng biển cả.\n\n" +
      "Mỗi khi tàu từ đất liền tiếp tế nước ngọt và rau xanh ra khơi, những phong thư viết tay kèm cành bàng vuông xanh mướt lại được trao tận tay như sợi dây nối liền đảo xa với hậu phương. Trong ký ức của những ngư dân lão luyện, Hoàng Sa không phải một chấm nhỏ xa xôi trên bản đồ, mà là ngư trường thân thuộc thấm đẫm mồ hôi và niềm tự hào của biết bao thế hệ.\n\n" +
      "Ghi chép lại những câu chuyện biển đảo hôm nay là cách để thế hệ trẻ khắp ba miền khi mở bản đồ Nghe Kể đều nhìn thấy rõ dáng hình trọn vẹn của đất nước Việt Nam vươn mình ra Biển Đông rộng lớn.",
  },
  {
    id: "33333333-3333-4333-8333-333333333306",
    slug: "phong-ba-o-dao-sinh-ton-truong-sa",
    title: "Cây phong ba nở hoa trắng trước hiên đảo Sinh Tồn",
    category: "CULTURE_HISTORY",
    originDeclaration: "REAL_HISTORICAL",
    sourceNote: "Tư liệu Đặc khu Trường Sa – tỉnh Khánh Hòa và hồi ký chiến sĩ hải quân",
    locationType: "PUBLIC_LANDMARK",
    lat: 9.65,
    lng: 114.25,
    unlockRadiusM: BUSINESS_RULES.PUBLIC_LANDMARK_RADIUS_COMMUNE_M,
    provinceCode: "56",
    wardDisplayName: "Đặc khu Trường Sa",
    placeLabel: "Quần đảo Trường Sa (Việt Nam)",
    authorId: SEED_AUTHOR_4,
    authorUsername: "hai_trinh_ly_son",
    authorDisplayName: "Lê Minh Triết",
    isFoundingCreator: true,
    reactionCount: 69,
    commentCount: 1,
    publishedAt: "2026-11-24T07:00:00.000Z",
    trendingScore: 97,
    body:
      "Nắng gió Trường Sa quanh năm mặn mòi hơi biển, vậy mà ngay sát mép san hô trắng xóa trước hiên nhà, hàng cây phong ba vẫn vươn cành xanh thẫm đón gió khơi và trổ từng chùm hoa trắng muốt nhỏ xíu. Người lính trẻ lần đầu đặt chân ra đảo thường ngạc nhiên trước sức sống bền bỉ của loài cây mang tên gió bão ấy.\n\n" +
      "Buổi chiều trên đảo, khi nắng dịu xuống trên mặt biển xanh biếc màu ngọc lưu ly, tiếng chuông chùa vang lên hòa cùng tiếng trẻ nhỏ đọc bài vang ra từ lớp học tiểu học ngay giữa trùng khơi. Những luống rau mồng tơi, rau cải được che chắn cẩn thận bằng tấm lưới cản gió muối vẫn xanh non mơn mởn nhờ từng gáo nước ngọt chắt chiu sau những cơn mưa rào bất chợt.\n\n" +
      "Trong cuốn sổ lưu niệm của trạm khí tượng hải văn, mỗi đoàn công tác từ đất liền ra thăm đều chép lại vài dòng cảm xúc chân thành. Có người gửi tặng mấy gói hạt giống hoa cúc vàng, có người mang theo chiếc đàn ghi-ta mới thay dây để tối xuống cả đảo cùng quây quần hát vang những khúc ca về biển quê hương dưới bầu trời đầy sao sáng rực không một gợn khói bụi đô thị.\n\n" +
      "Mùa Tết ở Trường Sa luôn đến sớm hơn đất liền vài tuần qua những chuyến tàu mang lá dong xanh, gạo nếp thơm và cành mai vàng gói cẩn thận trong khoang mát. Đêm giao thừa giữa biển khơi, khoảnh khắc tiếng sóng vỗ hòa vào lời chúc năm mới truyền qua bộ đàm tới các tàu trực ngoài xa luôn khiến ai từng chứng kiến một lần cũng rưng rưng nhớ mãi.\n\n" +
      "Quần đảo Trường Sa thân thương của tỉnh Khánh Hòa không chỉ là phên dậu vững chắc nơi đầu sóng, mà còn là nơi lưu giữ những tình cảm sâu nặng nhất giữa đất liền và biển đảo trong lòng mỗi người con đất Việt.",
  },
  {
    id: "33333333-3333-4333-8333-333333333307",
    slug: "mai-ngoi-chua-cau-hoi-an",
    title: "Ánh đèn lồng giấy và nhịp gỗ Chùa Cầu lúc rạng đông",
    category: "CULTURE_HISTORY",
    originDeclaration: "REAL_HISTORICAL",
    sourceNote: "Hồ sơ di sản văn hóa thế giới Đô thị cổ Hội An – TP. Đà Nẵng",
    locationType: "PUBLIC_LANDMARK",
    lat: 15.8774,
    lng: 108.3261,
    unlockRadiusM: BUSINESS_RULES.PUBLIC_LANDMARK_RADIUS_WARD_M,
    provinceCode: "48",
    wardDisplayName: "Phường Hội An",
    placeLabel: "Chùa Cầu · Phố cổ Hội An",
    authorId: SEED_AUTHOR_2,
    authorUsername: "song_huong_dem",
    authorDisplayName: "Tôn Nữ Minh Khuê",
    isFoundingCreator: true,
    reactionCount: 64,
    commentCount: 1,
    publishedAt: "2026-11-21T05:30:00.000Z",
    trendingScore: 95,
    body:
      "Trước khi phố cổ đón bước chân rộn rã của du khách bốn phương, khoảng năm giờ rưỡi sáng là thời khắc đẹp nhất của Chùa Cầu bên nhánh sông Hoài. Những chiếc đèn lồng lụa vàng và đỏ sẫm treo dưới mái ngói âm dương vừa tắt ánh điện, để lại bức tường vôi vàng nghệ nhuốm màu thời gian in bóng lặng lẽ xuống mặt nước phẳng lỳ.\n\n" +
      "Cây cầu gỗ có mái che bắc qua lạch nước nhỏ dẫn ra sông Thu Bồn được xây dựng từ thế kỷ mười bảy, gắn liền với cảng thị quốc tế Faifo sầm uất thuở nào. Trên những thanh xà gỗ lim đen bóng, dấu chạm khắc tinh xảo hình hoa lá và linh vật đã đi qua hàng trăm mùa lụt lớn của miền Trung mà vẫn đứng vững vàng như chứng nhân trung thực của nghệ thuật kiến trúc giao thoa.\n\n" +
      "Bà cụ bán cao lầu gần đầu đường Nguyễn Thị Minh Khai kể rằng thuở nhỏ mỗi mùa nước sông Hoài dâng cao mấp mé bậc thềm, cả xóm lại chèo ghe qua lại thăm hỏi và san sẻ từng nắm gạo, bó củi. Khi nước rút, mọi người cùng nhau quét dọn lớp phù sa mịn trên nền gạch bát tràng, lau sạch từng bao lan gỗ để cây cầu sớm trở lại vẻ trang nghiêm vốn có.\n\n" +
      "Sau những đợt trùng tu công phu bằng chính kỹ nghệ mộc truyền thống, từng viên ngói âm dương, từng mộng gỗ khít khao vẫn giữ trọn tinh thần mộc mạc mà tinh tế của cha ông. Bước chậm trên ván cầu gỗ nghe tiếng gót giày chạm nhẹ, người ta như nghe thấy cả tiếng giao thương của những thương thuyền xưa cũ lẫn nhịp sống bình dị của người Hội An hôm nay.\n\n" +
      "Khi ánh nắng ban mai bắt đầu nhuộm vàng mặt tường vôi rêu phong hai bên phố Trần Phú, những gánh hàng hoa tươi, tiếng chổi tre quét nhẹ trên nền đá cũ và mùi hương trầm thoang thoảng từ các hội quán gần đó hòa quyện tạo nên bản nhạc đánh thức cả đô thị cổ. Dù thời gian có trôi qua bao thế kỷ, Chùa Cầu vẫn lặng lẽ đứng bên dòng nước như một trang sách mở bằng gỗ và ngói, chờ những người biết dừng chân lắng nghe câu chuyện dịu dàng của miền Trung nắng gió.",
  },
  {
    id: "33333333-3333-4333-8333-333333333308",
    slug: "nhip-cau-rong-song-han-dem-mua",
    title: "Chuyến phà cũ bên bờ Đông sông Hàn trước ngày có cầu mới",
    category: "STREET_LIFE",
    originDeclaration: "INSPIRED_FICTION",
    sourceNote: null,
    locationType: "PUBLIC_LANDMARK",
    lat: 16.061,
    lng: 108.227,
    unlockRadiusM: BUSINESS_RULES.PUBLIC_LANDMARK_RADIUS_WARD_M,
    provinceCode: "48",
    wardDisplayName: "Phường Hải Châu",
    placeLabel: "Đầu cầu Rồng · Bờ sông Hàn",
    authorId: SEED_AUTHOR_4,
    authorUsername: "hai_trinh_ly_son",
    authorDisplayName: "Lê Minh Triết",
    isFoundingCreator: true,
    reactionCount: 33,
    commentCount: 0,
    publishedAt: "2026-11-21T20:45:00.000Z",
    trendingScore: 86,
    body:
      "Bây giờ đứng bên bờ Tây sông Hàn nhìn dải đèn vàng uốn lượn trên thân cầu Rồng rực rỡ mỗi tối cuối tuần, ít bạn trẻ sinh sau năm hai nghìn biết nơi này từng có những bến phà lắc lư giữa gió biển thổi ngược từ cửa Thuận Phước. Chú Hùng sửa xe đạp góc đường Bạch Đằng vẫn giữ một tấm ảnh đen trắng chụp chiếc phà gỗ chở đầy xe thồ rau quả sang chợ Hàn vào buổi sáng sương mù.\n\n" +
      "Ngày ấy, mỗi chuyến qua sông mất gần hai mươi phút nếu gặp con nước ròng chảy xiết. Học sinh bên Sơn Trà muốn sang trung tâm học thêm phải dậy từ bốn giờ rưỡi sáng cho kịp chuyến phà đầu tiên, tay ôm cặp sách ngồi co ro trên mạn thuyền nhìn ánh đèn dầu từ những chiếc ghe câu mực lập lòe ngoài cửa biển. Chính trên những chuyến phà chậm rãi ấy, nhiều tình bạn học trò và những câu chuyện làm ăn đầu đời đã nảy nở.\n\n" +
      "Khi cây cầu quay đầu tiên rồi đến cầu Rồng lần lượt vươn mình nối liền hai bờ, thành phố đổi thay từng ngày với những đại lộ rộng thênh thang. Nhưng mỗi buổi tối dạo mát dọc bờ kè sông Hàn, ngắm làn nước lấp lánh ánh sáng phản chiếu từ những nhịp cầu thép hiện đại, người Đà Nẵng xưa vẫn thường kể cho con cháu nghe về chiếc phà cũ như một lời nhắc trân trọng quãng đường đi lên từ gian khó.\n\n" +
      "Chính sự giao thoa giữa ký ức mộc mạc của bến phà xưa và nhịp sống phóng khoáng của thành phố biển hôm nay đã tạo nên nét duyên riêng cho mảnh đất bên sông Hàn. Chỉ cần đứng lại vài phút trên lan can đá nhìn những con tàu cá quay mũi về bến, nghe gió biển mằn mặn thổi qua và trò chuyện cùng một người dân bản địa hiền hậu, bạn sẽ thấy cả một thời tuổi trẻ của nhiều thế hệ Đà Nẵng hiện lên sống động như mới hôm qua.",
  },
  {
    id: "33333333-3333-4333-8333-333333333309",
    slug: "suong-som-ho-xuan-huong-da-lat",
    title: "Đồi thông sương mù và quán sữa đậu nành ấm bên hồ Xuân Hương",
    category: "LEGEND_MYSTERY",
    originDeclaration: "ORAL_FOLKLORE",
    sourceNote: null,
    locationType: "FUZZY_ZONE",
    lat: 11.9404,
    lng: 108.442,
    unlockRadiusM: BUSINESS_RULES.FUZZY_RADIUS_DEFAULT_M,
    provinceCode: "68",
    wardDisplayName: "Phường Xuân Hương – Đà Lạt",
    placeLabel: "Bờ hồ Xuân Hương · Đà Lạt",
    authorId: SEED_AUTHOR_2,
    authorUsername: "song_huong_dem",
    authorDisplayName: "Tôn Nữ Minh Khuê",
    isFoundingCreator: true,
    reactionCount: 46,
    commentCount: 1,
    publishedAt: "2026-11-22T06:00:00.000Z",
    trendingScore: 92,
    body:
      "Bảy giờ tối ở Đà Lạt, cái lạnh cao nguyên thấm qua lớp áo len dày khiến người đi dạo ven hồ Xuân Hương chỉ muốn tìm ngay một góc bếp than hồng nghi ngút khói bên nồi sữa đậu nành nóng. Giữa màn sương trắng bàng bạc giăng ngang ngọn thông già, có một truyền thuyết nhỏ vẫn được những người bán hàng rong truyền tai nhau suốt mấy chục mùa dã quỳ nở vàng.\n\n" +
      "Chuyện kể rằng vào những đêm sương dày cuối tháng mười một, nếu đi dọc con đường ven hồ từ cầu Ông Đạo lên phía đồi Cù, bạn đôi khi sẽ ngửi thấy mùi nhựa thông tươi quyện cùng mùi hoa hồng cổ thoang thoảng dù xung quanh không hề có vườn hoa nào nở muộn. Người Đà Lạt gọi đó là hơi ấm của ký ức cao nguyên, nơi từng ngôi biệt thự mái ngói phủ rêu đều giữ trong mình câu chuyện về những chuyến tàu răng cưa vượt đèo Ngoạn Mục thuở trước.\n\n" +
      "Cô Lan bán bánh tráng nướng gần quảng trường kể rằng có lần một vị khách lớn tuổi từ xa trở lại, đứng lặng hồi lâu bên bờ hồ nhìn ánh đèn vàng phản chiếu xuống làn nước tĩnh lặng rồi mỉm cười bảo suốt bốn mươi năm xa xứ, ông chỉ nhớ đúng mùi sương lạnh pha hương lá thông sau cơn mưa chiều Đà Lạt. Chỉ cần hít một hơi thật sâu giữa buổi sớm mai tinh khôi nơi phố núi, mọi lo âu dường như lắng xuống theo từng giọt sương rơi trên thảm cỏ xanh.\n\n" +
      "Mỗi mùa hoa anh đào chớm nở ven mặt hồ hay mỗi chiều mưa phùn giăng kín lối đi quanh đồi thông, thành phố cao nguyên Lâm Đồng lại khoác lên mình vẻ trầm tĩnh rất riêng. Những ly sữa đậu nành nóng hổi, ánh than hồng ấm áp và lời kể chậm rãi của người phố núi đã giữ chân bao người lữ khách, khiến ai một lần ghé qua cũng mang theo một góc sương mờ Đà Lạt trong ký ức suốt nhiều năm sau.",
  },
  {
    id: "33333333-3333-4333-8333-333333333310",
    slug: "thuyen-nan-hang-luon-trang-an",
    title: "Nhịp chèo khua đá vôi trong lòng hang sáng Tràng An",
    category: "CULTURE_HISTORY",
    originDeclaration: "REAL_HISTORICAL",
    sourceNote: "Tư liệu Quần thể danh thắng Tràng An – Ninh Bình",
    locationType: "PUBLIC_LANDMARK",
    lat: 20.2506,
    lng: 105.8975,
    unlockRadiusM: BUSINESS_RULES.PUBLIC_LANDMARK_RADIUS_COMMUNE_M,
    provinceCode: "37",
    wardDisplayName: "Phường Hoa Lư",
    placeLabel: "Bến thuyền Tràng An · Hang Luồn",
    authorId: SEED_AUTHOR_1,
    authorUsername: "nguoi_ke_thang_long",
    authorDisplayName: "Trần Gia Bảo",
    isFoundingCreator: true,
    reactionCount: 29,
    commentCount: 0,
    publishedAt: "2026-11-22T09:10:00.000Z",
    trendingScore: 84,
    body:
      "Buổi sáng mùa thu ở vùng đất cố đô Hoa Lư, dòng sông Sào Khê trong vắt tới mức người ngồi trên chiếc thuyền nan nhỏ có thể nhìn rõ từng dải rong đuôi chó uốn lượn dưới đáy nước. Khi mũi thuyền lách qua cửa hang đá vôi mát lạnh, ánh sáng ngoài trời lùi lại sau lưng nhường chỗ cho tiếng giọt nước tí tách rơi từ nhũ đá hàng triệu năm tuổi.\n\n" +
      "Bác lái đò quê gốc Trường Yên đã hơn hai mươi năm đưa khách qua các thung lũng ngập nước kể rằng ngày trước những ngọn núi đá vôi trùng điệp nơi đây chính là tường thành thiên nhiên bảo vệ kinh đô Hoa Lư từ thế kỷ thứ mười. Mỗi vách đá dựng đứng, mỗi cửa hang xuyên thủy đều gắn với lời truyền dạy của cha ông về địa thế hiểm yếu mà hài hòa với thiên nhiên của vùng đất địa linh.\n\n" +
      "Ra khỏi cửa hang tối, trước mắt bỗng mở ra một thung lũng ngập nắng vàng rực với hoa súng tím nở rộ ven bờ lau sậy. Sự tương phản giữa bóng tối mát rượi trong lòng núi và bầu trời xanh thẳm ngoài thung lũng khiến ai lần đầu đặt chân tới Tràng An cũng phải lặng người khâm phục vẻ đẹp kỳ vĩ của non nước Ninh Bình.\n\n" +
      "Mỗi nhịp mái chèo khua nhẹ trên mặt nước phẳng lặng không chỉ đưa người lữ khách đi qua những vòm đá nghìn năm mà còn gợi lại âm hưởng hào hùng của vùng đất cố đô xưa. Từ tiếng chim rừng gọi bầy trên sườn núi đá vôi cho tới mùi thơm của lá dứa ven bờ suối, tất cả hòa quyện thành một khúc trường ca bình yên giúp tâm hồn lắng lại giữa thiên nhiên nguyên sơ của miền Bắc. Những người chèo đò nơi đây vẫn giữ nguyên nếp sống hiền hòa, kể cho khách phương xa nghe từng tích cũ về hang Tối, hang Sáng như đang giữ lửa cho ký ức nghìn năm của quê hương mình.",
  },
  {
    id: "33333333-3333-4333-8333-333333333311",
    slug: "ngon-den-bai-tho-vinh-ha-long",
    title: "Bài thơ khắc trên vách đá dựng nhìn ra vịnh Hạ Long",
    category: "STREET_LIFE",
    originDeclaration: "INSPIRED_FICTION",
    sourceNote: null,
    locationType: "FUZZY_ZONE",
    lat: 20.9505,
    lng: 107.0734,
    unlockRadiusM: BUSINESS_RULES.FUZZY_RADIUS_DEFAULT_M,
    provinceCode: "22",
    wardDisplayName: "Phường Hồng Gai",
    placeLabel: "Chân núi Bài Thơ · Vịnh Hạ Long",
    authorId: SEED_AUTHOR_1,
    authorUsername: "nguoi_ke_thang_long",
    authorDisplayName: "Trần Gia Bảo",
    isFoundingCreator: true,
    reactionCount: 25,
    commentCount: 0,
    publishedAt: "2026-11-22T15:20:00.000Z",
    trendingScore: 81,
    body:
      "Từ con ngõ nhỏ sát chân núi Bài Thơ nhìn ra cửa vịnh, mỗi buổi chiều ngư dân lại tất bật vá lưới bên bến cá Hòn Gai khi những chiếc tàu du lịch cánh buồm nâu từ từ quay mũi trở về bờ. Ngọn núi đá vôi sừng sững giữa lòng thành phố mỏ từ lâu đã trở thành điểm hẹn quen thuộc trong tâm trí bao người dân Quảng Ninh.\n\n" +
      "Người thợ mỏ về hưu ngồi uống nước chè xanh đầu ngõ hay nhắc lại câu chuyện vua Lê Thánh Tông năm xưa tuần du qua vùng biển Đông Bắc, xúc động trước cảnh non nước trùng khơi mà đề thơ lên vách đá. Tên gọi núi Bài Thơ cũng ra đời từ đó, như một dấu ấn văn chương nằm giữa miền than đá cần lao và sóng biển mênh mông.\n\n" +
      "Chiều xuống trên vịnh Hạ Long, mặt biển đổi từ xanh ngọc sang ánh đồng rồi tím thẫm, hàng trăm ánh đèn trên cầu Bãi Cháy bật sáng soi xuống mặt nước bình yên. Ngồi bên bến cảng nghe tiếng sóng vỗ nhè nhẹ vào mạn thuyền gỗ, bạn sẽ cảm nhận rõ nhịp sống vừa hào sảng vừa sâu lắng của vùng đất mỏ anh hùng.\n\n" +
      "Những bậc thang đá dẫn lên sườn núi vẫn còn lưu dấu bước chân của bao thế hệ học sinh, thợ mỏ và thi sĩ ghé lại tìm cảm hứng trước cảnh biển trời bao la. Mỗi khi sương mai bảng lảng quanh các dãy đảo đá vôi ngoài khơi, người dân xóm chài lại rủ nhau uống chén trà nóng bên hiên nhà, kể cho con cháu nghe bài thơ cổ khắc trên vách đá như một lời nhắn nhủ hãy luôn giữ gìn vẻ đẹp thanh bình của vịnh biển di sản. Giữa gió biển lồng lộng và nhịp sống ngày càng nhộn nhịp nơi bến cảng, câu chuyện xưa bên chân núi Bài Thơ vẫn bền bỉ ở lại như ngọn đèn ấm áp soi đường cho thuyền cá trở về mỗi sớm mai.",
  },
  {
    id: "33333333-3333-4333-8333-333333333312",
    slug: "buu-dien-thanh-pho-thu-gui-nam-xua",
    title: "Bức thư viết tay ở bàn gỗ dài Bưu điện Trung tâm Sài Gòn",
    category: "CULTURE_HISTORY",
    originDeclaration: "REAL_HISTORICAL",
    sourceNote: "Tư liệu kiến trúc Bưu điện Thành phố Hồ Chí Minh (1886–1891)",
    locationType: "PUBLIC_LANDMARK",
    lat: 10.7798,
    lng: 106.6999,
    unlockRadiusM: BUSINESS_RULES.PUBLIC_LANDMARK_RADIUS_WARD_M,
    provinceCode: "79",
    wardDisplayName: "Phường Sài Gòn",
    placeLabel: "Bưu điện Trung tâm Thành phố",
    authorId: SEED_AUTHOR_3,
    authorUsername: "sai_gon_ky_uc",
    authorDisplayName: "Nguyễn Hoàng Nam",
    isFoundingCreator: false,
    reactionCount: 44,
    commentCount: 1,
    publishedAt: "2026-11-23T10:00:00.000Z",
    trendingScore: 90,
    body:
      "Dưới mái vòm sắt cao vút phủ lớp sơn vàng kem đặc trưng ngay cạnh công viên rợp bóng sao đen, dãy bàn gỗ dài bóng nước thời gian bên trong Bưu điện Trung tâm vẫn lưu giữ một nhịp sống chậm hiếm hoi giữa lòng Thành phố Hồ Chí Minh. Dù ngày nay tin nhắn điện tử gửi đi chỉ trong chớp mắt, vẫn có những người trẻ ghé vào đây chọn một tấm bưu thiếp giấy dày, nắn nót viết từng dòng chữ tay gửi cho bạn bè phương xa.\n\n" +
      "Hai tấm bản đồ cổ vẽ đường dây điện tín và đường giao thông Nam Kỳ xưa treo trang trọng hai bên hành lang đại sảnh luôn thu hút ánh nhìn tò mò của khách tham quan. Từ cuối thế kỷ mười chín đến tận hôm nay, biết bao cánh thư báo tin đoàn tụ, thư du học sinh gửi về gia đình hay bưu kiện nhỏ ngày giáp Tết đã xuất phát từ chính ô cửa gỗ này.\n\n" +
      "Ông cụ từng nhiều năm làm nghề viết thư thuê bên góc bốt điện thoại gỗ cũ kỹ kể rằng điều ông nhớ nhất không phải nét chữ đẹp hay xấu, mà là ánh mắt rạng rỡ của người nhận khi cầm phong bì có dấu bưu điện đóng mực đỏ ngay ngắn. Giữa một đô thị năng động bậc nhất cả nước, nơi này vẫn đứng đó như bảo tàng sống của những lời yêu thương gửi đi bằng giấy mực chân thành.\n\n" +
      "Khi chiều xuống, ánh nắng nghiêng qua khung cửa kính cao vút rọi lên nền gạch bông cổ điển những mảng sáng ấm áp như trong một thước phim cũ. Nhiều bạn trẻ vẫn thích ngồi lặng lẽ ở cuối chiếc bàn gỗ dài, viết vài dòng gửi về cho cha mẹ ở quê hoặc viết cho chính bản thân mình một năm sau, để rồi bước ra khoảng sân đầy tiếng chim sẻ giữa lòng Sài Gòn với tâm trạng nhẹ nhõm lạ kỳ.",
  },
  {
    id: "33333333-3333-4333-8333-333333333313",
    slug: "tieng-rao-sang-cho-noi-cai-rang",
    title: "Cây bẹo tre và tô hủ tiếu lắc lư trên sóng chợ nổi Cái Răng",
    category: "STREET_LIFE",
    originDeclaration: "ORAL_FOLKLORE",
    sourceNote: null,
    locationType: "FUZZY_ZONE",
    lat: 10.0046,
    lng: 105.7478,
    unlockRadiusM: BUSINESS_RULES.FUZZY_RADIUS_DEFAULT_M,
    provinceCode: "92",
    wardDisplayName: "Phường Cái Răng",
    placeLabel: "Chợ nổi Cái Răng · Sông Cần Thơ",
    authorId: SEED_AUTHOR_3,
    authorUsername: "sai_gon_ky_uc",
    authorDisplayName: "Nguyễn Hoàng Nam",
    isFoundingCreator: false,
    reactionCount: 39,
    commentCount: 0,
    publishedAt: "2026-11-23T06:30:00.000Z",
    trendingScore: 88,
    body:
      "Năm giờ sáng ở ngã ba sông Cần Thơ, khi mặt trời mới ửng hồng sau rặng dừa nước, hàng trăm chiếc ghe bầu chở đầy khóm, dưa hấu, bí đỏ và chôm chôm đã tụ họp đông vui trên mặt sông phù sa đỏ nặng. Không cần bảng hiệu rực rỡ, ghe nào bán món gì chỉ việc treo món ấy lên ngọn cây bẹo tre cao vút trước mũi thuyền để bạn hàng từ xa trông thấy.\n\n" +
      "Thú vị nhất là cảnh những chiếc xuồng ba lá nhỏ len lỏi bán cà phê sữa đá và hủ tiếu nóng hổi ngay trên sóng nước. Cô Sáu bán hủ tiếu hơn ba mươi năm trên khúc sông này có biệt tài đứng vững trên mũi xuồng bồng bềnh mà vẫn chan nước lèo sôi sục đầy ắp không sánh một giọt. Khách ngồi trên ghe lớn đón tô hủ tiếu nghi ngút khói, vắt miếng chanh tươi rồi vừa ăn vừa ngắm ghe xuồng tấp nập qua lại.\n\n" +
      "Chợ nổi Cái Răng không chỉ là nơi trao đổi nông sản trù phú của đồng bằng sông Cửu Long mà còn là nét văn hóa sông nước độc đáo chan chứa nghĩa tình miền Tây. Dù nhiều cây cầu lớn đã nối liền đôi bờ, tiếng máy nổ tành tạch hòa cùng nụ cười hiền hậu của bà con thương hồ mỗi sáng tinh mơ vẫn là hình ảnh khó quên với bất kỳ ai từng xuôi dòng Cửu Long.\n\n" +
      "Khi mặt trời lên cao qua ngọn dừa, từng chiếc ghe chở đầy trái cây miệt vườn tỏa đi khắp các nhánh sông mang theo hương vị ngọt lành của đất phương Nam. Ngồi trên mũi xuồng lắc lư nhìn sóng nước vỗ mạn gỗ, lắng nghe cô bán hàng kể chuyện mấy đời gắn bó cùng con nước lớn ròng ở Cần Thơ, du khách mới thật sự hiểu vì sao chợ nổi Cái Răng vẫn sống bền bỉ trong trái tim người Việt như một ký ức sông nước không gì thay thế được.",
  },
  {
    id: "33333333-3333-4333-8333-333333333314",
    slug: "mui-tau-dem-rung-duoc-dat-mui",
    title: "Rừng đước giữ phù sa nơi tận cùng Đất Mũi Cà Mau",
    category: "CULTURE_HISTORY",
    originDeclaration: "REAL_HISTORICAL",
    sourceNote: "Tư liệu Vườn quốc gia Mũi Cà Mau – tỉnh Cà Mau",
    locationType: "PUBLIC_LANDMARK",
    lat: 8.6061,
    lng: 104.7254,
    unlockRadiusM: BUSINESS_RULES.PUBLIC_LANDMARK_RADIUS_COMMUNE_M,
    provinceCode: "96",
    wardDisplayName: "Xã Đất Mũi",
    placeLabel: "Mũi Cà Mau · Rừng đước ngập mặn",
    authorId: SEED_AUTHOR_4,
    authorUsername: "hai_trinh_ly_son",
    authorDisplayName: "Lê Minh Triết",
    isFoundingCreator: true,
    reactionCount: 36,
    commentCount: 0,
    publishedAt: "2026-11-24T08:20:00.000Z",
    trendingScore: 87,
    body:
      "Đứng trên mũi tàu gỗ hướng về phía biển Tây ở xã Đất Mũi, người ta có thể nhìn thấy những rễ đước tua tủa cắm sâu xuống lớp bùn non đen bóng để giữ từng hạt phù sa bồi đắp cho dải đất tận cùng phía Nam Tổ quốc. Người dân nơi đây vẫn quen gọi cây đước là người lính gác thầm lặng của rừng ngập mặn, bởi cứ nơi nào đước bén rễ thì đất liền lại lấn thêm ra biển.\n\n" +
      "Chú Ba giữ rừng kể rằng mỗi mùa gió chướng thổi mạnh, sóng biển Tây đập ầm ầm vào bãi bồi nhưng chỉ cần qua khỏi hàng đước xanh mướt ngoài mép nước là không gian bên trong lại trở nên êm ả lạ thường. Dưới tán rừng ngập mặn là nơi sinh sôi của cua biển, cá thòi lòi và những đàn cò trắng bay về đậu kín ngọn cây mỗi buổi hoàng hôn rực đỏ chân trời.\n\n" +
      "Không ít du khách từ miền Bắc và miền Trung vượt hàng nghìn cây số tìm về cột mốc tọa độ quốc gia tại Đất Mũi chỉ để tận mắt ngắm cả mặt trời mọc ở biển Đông và mặt trời lặn xuống biển Tây trên cùng một dải đất. Đứng giữa gió biển lồng lộng nơi cực Nam, ai cũng cảm nhận được sợi dây gắn kết bền chặt từ đỉnh Lũng Cú, Hoàng Sa, Trường Sa cho tới Mũi Cà Mau thân thương.\n\n" +
      "Chiều muộn, khói bếp từ những mái nhà sàn ven rạch bốc lên thơm mùi cá thòi lòi nướng muối ớt và nồi canh chua cá dứa nóng hổi. Những câu chuyện về thời khẩn hoang mở cõi phương Nam được các bậc cao niên kể lại bên ấm trà đậm đặc giữa tiếng sóng vỗ rì rào dưới sàn gỗ, nhắc nhở thế hệ trẻ luôn biết ơn bàn tay cần cù và tấm lòng kiên cường đã gìn giữ từng tấc đất rừng đước nơi tận cùng Tổ quốc.",
  },
  {
    id: "33333333-3333-4333-8333-333333333315",
    slug: "anh-den-sat-cau-long-bien-dem-suong",
    title: "Nhịp thép trăm năm và ánh đèn tàu qua cầu Long Biên",
    category: "CULTURE_HISTORY",
    originDeclaration: "REAL_HISTORICAL",
    sourceNote: "Tư liệu cầu Long Biên – Hà Nội, lưu trữ phường Ngọc Thụy",
    locationType: "PUBLIC_LANDMARK",
    lat: 21.0442,
    lng: 105.8594,
    unlockRadiusM: BUSINESS_RULES.PUBLIC_LANDMARK_RADIUS_WARD_M,
    provinceCode: "01",
    wardDisplayName: "Phường Hoàn Kiếm",
    placeLabel: "Cầu Long Biên · Bãi giữa sông Hồng",
    authorId: SEED_AUTHOR_1,
    authorUsername: "nguoi_ke_thang_long",
    authorDisplayName: "Trần Gia Bảo",
    isFoundingCreator: true,
    reactionCount: 47,
    commentCount: 1,
    publishedAt: "2026-11-25T19:40:00.000Z",
    trendingScore: 93,
    body:
      "Mỗi tối muộn, khi chuyến tàu cuối rời ga Gia Lâm rùng mình lăn bánh qua từng thanh tà vẹt gỗ trên cầu Long Biên, ánh đèn pha vàng vọt quét dài qua những giàn thép nâu sẫm in bóng xuống mặt nước sông Hồng cuộn đỏ phù sa. Với người Hà Nội, cây cầu thép hơn một thế kỷ ấy không chỉ là lối qua sông, mà là nhân chứng lặng lẽ giữ trọn ký ức của bao thế hệ đi qua khói lửa và hòa bình.\n\n" +
      "Bà Tư bán ngô nướng đầu cầu phía phường Phúc Xá kể rằng suốt gần bốn mươi năm ngồi bên bếp than hồng dưới chân nhịp cầu cũ, bà thuộc lòng từng tiếng còi tàu lúc năm giờ sáng và lúc mười một giờ đêm. Những đêm gió mùa Đông Bắc tràn về, hơi sương từ bãi giữa bốc lên phủ kín mặt đường xe máy nhỏ hẹp bên trái cầu, khiến ánh đèn vàng từ những gánh hàng rong trông giống như chuỗi hạt hổ phách treo lơ lửng giữa dòng sông rộng.\n\n" +
      "Ngày trước, các bác thợ cầu già vẫn dặn lớp thợ trẻ khi đi kiểm tra đinh tán thép vào sáng sớm phải lắng nghe thật kỹ độ rung của từng nhịp dầm mỗi lúc tàu hàng chạy qua. Có những thanh thép đã chứng kiến bom đạn năm xưa, được hàn gắn lại bằng sự kiên trì và lòng tự hào của bao thế hệ công nhân cầu đường. Người đi xe đạp thong thả qua cầu buổi sớm vẫn hay dừng lại ở khoảng chiếu nghỉ ngắm nhìn vườn chuối xanh mướt dưới bãi giữa, nghe gió sông thổi mát rượi và mùi đất ẩm đặc trưng của đồng bằng Bắc Bộ.\n\n" +
      "Chiều cuối thu, nhiều bạn trẻ tìm lên nhịp cầu cũ để chụp vài tấm ảnh hoàng hôn rực đỏ sau cụm cao ốc phía Tây thành phố. Nhưng chỉ cần nán lại thêm nửa giờ khi phố xá bắt đầu lên đèn, đứng nghe tiếng bánh sắt lăn đều trên thanh ray cũ, bạn sẽ hiểu vì sao cầu Long Biên luôn có một vị trí thiêng liêng không thể thay thế trong trái tim người Thăng Long.",
  },
  {
    id: "33333333-3333-4333-8333-333333333316",
    slug: "bia-tien-si-van-mieu-quoc-tu-giam",
    title: "Bóng muỗm già và lời khấn mùa thi bên hồ Văn Miếu",
    category: "CULTURE_HISTORY",
    originDeclaration: "REAL_HISTORICAL",
    sourceNote: "Tư liệu di tích Quốc gia đặc biệt Văn Miếu – Quốc Tử Giám",
    locationType: "PUBLIC_LANDMARK",
    lat: 21.0282,
    lng: 105.8357,
    unlockRadiusM: BUSINESS_RULES.PUBLIC_LANDMARK_RADIUS_WARD_M,
    provinceCode: "01",
    wardDisplayName: "Phường Văn Miếu – Quốc Tử Giám",
    placeLabel: "Khuê Văn Các · Văn Miếu Quốc Tử Giám",
    authorId: SEED_AUTHOR_1,
    authorUsername: "nguoi_ke_thang_long",
    authorDisplayName: "Trần Gia Bảo",
    isFoundingCreator: true,
    reactionCount: 41,
    commentCount: 1,
    publishedAt: "2026-11-26T07:20:00.000Z",
    trendingScore: 91,
    body:
      "Buổi sáng đầu hạ, tán muỗm cổ thụ trong sân Văn Miếu đổ bóng mát rượi xuống nền gạch bát tràng đỏ au, soi rõ từng đường nét tinh xảo của gác Khuê Văn Các in bóng xuống mặt giếng Thiên Quang phẳng lặng. Trước mỗi mùa thi lớn, nhiều sĩ tử lại tìm về đây dạo bước dưới hàng bia đá rùa đội, lắng nghe tiếng chuông gió rất khẽ vang lên từ mái ngói cổ kính.\n\n" +
      "Ông đồ già ngồi viết chữ thư pháp bên hiên gạch đỏ kể rằng ngày xưa học trò từ các trấn xa về kinh dự thi Hội thường trọ quanh hồ Giám, đêm đêm thắp đèn dầu miệt mài ôn kinh sử bên tiếng dế kêu ngoài vườn trúc. Tám mươi hai tấm bia Tiến sĩ còn lưu giữ tới hôm nay không chỉ ghi danh những bậc hiền tài, mà còn nhắc nhở hậu thế câu nói bất hủ về nguyên khí quốc gia.\n\n" +
      "Một cậu học trò năm nào thi đỗ thủ khoa từng quay lại đứng lặng rất lâu trước sân Đại Thành, kể với thầy hướng dẫn rằng ngày trước khi còn lo âu, em chỉ cần ngồi đọc lại vài dòng văn bia khắc trên đá xanh là thấy lòng mình vững vàng lạ thường. Dưới mái đình cổ tĩnh mịch giữa lòng phố thị náo nhiệt, tiếng xe cộ ngoài đường Quốc Tử Giám dường như dịu hẳn lại, nhường chỗ cho tiếng chim sâu lích rích trên vòm lá xanh.\n\n" +
      "Khi chiều tà buông ánh nắng mật ong lên bức tường vôi cũ, hương trầm thoang thoảng quyện cùng hơi nước mát từ giếng Thiên Quang gợi lên cảm giác trang nghiêm mà gần gũi. Dù thời đại thay đổi với bảng điện tử và sách số, tinh thần hiếu học và lòng biết ơn thầy cô tại ngôi trường đại học đầu tiên của nước Việt vẫn mãi là ngọn đèn sáng soi đường cho bao thế hệ trẻ.",
  },
  {
    id: "33333333-3333-4333-8333-333333333317",
    slug: "tieng-xe-hang-dem-cho-dong-xuan",
    title: "Ánh đèn khuya và mùi quế hồi góc phố chợ Đồng Xuân",
    category: "STREET_LIFE",
    originDeclaration: "ORAL_FOLKLORE",
    sourceNote: null,
    locationType: "FUZZY_ZONE",
    lat: 21.0381,
    lng: 105.8495,
    unlockRadiusM: BUSINESS_RULES.FUZZY_RADIUS_DEFAULT_M,
    provinceCode: "01",
    wardDisplayName: "Phường Hoàn Kiếm",
    placeLabel: "Khu phố cổ · Cổng chợ Đồng Xuân",
    authorId: SEED_AUTHOR_1,
    authorUsername: "nguoi_ke_thang_long",
    authorDisplayName: "Trần Gia Bảo",
    isFoundingCreator: true,
    reactionCount: 38,
    commentCount: 0,
    publishedAt: "2026-11-26T22:10:00.000Z",
    trendingScore: 89,
    body:
      "Khi đồng hồ điểm hai giờ sáng và các con phố cổ quanh hồ Hoàn Kiếm đã chìm vào giấc ngủ sâu, khu vực trước cổng chợ Đồng Xuân lại bừng tỉnh dưới ánh đèn cao áp vàng nhạt. Từng chuyến xe thồ chở đầy rau xanh từ Đông Anh, hoa tươi từ Tây Tựu và gia vị quế hồi từ vùng núi phía Bắc nối đuôi nhau tấp vào lề đường tạo nên một nhịp sống đêm sôi động mà ấm áp tình người.\n\n" +
      "Cô Hoa bán bún thang trong ngõ nhỏ sau lưng chợ kể rằng gánh hàng của mẹ cô truyền lại đã mở hơn ba mươi năm, phục vụ từ những bác bốc xếp vừa xong ca đêm cho tới sinh viên đi chơi khuya tìm bát nước dùng nóng hổi thơm mùi tôm khô và nấm hương. Giữa tiết trời se lạnh cuối năm, hơi nước nghi ngút bốc lên từ nồi nước dùng sôi lăn tăn như sưởi ấm cả một góc phố gạch cũ.\n\n" +
      "Người làm nghề chợ đêm quen nhau qua từng cái gật đầu, từng câu hỏi thăm mùa màng quê nhà và cách chia nhau từng phích nước sôi khi trời trở gió. Dù công việc vất vả từ nửa đêm đến rạng sáng, trên gương mặt những người lao động cần cù ấy luôn ánh lên sự lạc quan mộc mạc của người đất Bắc.\n\n" +
      "Đến khoảng sáu giờ sáng, khi ánh nắng đầu tiên chiếu qua năm vòm cửa đặc trưng của mái chợ Đồng Xuân, phiên chợ đêm vừa kịp thu gọn nhường chỗ cho dòng người đi làm buổi sớm. Ít ai đi ngang qua vào ban ngày biết rằng chính những giờ khắc lặng lẽ trước bình minh ấy đã nuôi sống nhịp thở bền bỉ của khu phố cổ nghìn năm tuổi.",
  },
  {
    id: "33333333-3333-4333-8333-333333333318",
    slug: "tieng-trong-canh-cua-ngo-mon-hue",
    title: "Rêu phong lầu Ngũ Phụng và tiếng gió qua cửa Ngọ Môn",
    category: "CULTURE_HISTORY",
    originDeclaration: "REAL_HISTORICAL",
    sourceNote: "Tư liệu Quần thể Di tích Cố đô Huế – TP. Huế",
    locationType: "PUBLIC_LANDMARK",
    lat: 16.4673,
    lng: 107.5784,
    unlockRadiusM: BUSINESS_RULES.PUBLIC_LANDMARK_RADIUS_WARD_M,
    provinceCode: "46",
    wardDisplayName: "Phường Thuận Hòa",
    placeLabel: "Ngọ Môn · Đại Nội Huế",
    authorId: SEED_AUTHOR_2,
    authorUsername: "song_huong_dem",
    authorDisplayName: "Tôn Nữ Minh Khuê",
    isFoundingCreator: true,
    reactionCount: 55,
    commentCount: 1,
    publishedAt: "2026-11-27T06:40:00.000Z",
    trendingScore: 95,
    body:
      "Buổi sáng tinh sương trước khi mặt trời nhô lên sau dãy Trường Sơn, sương mỏng còn vương trên những viên ngói lưu ly vàng óng của lầu Ngũ Phụng trên đỉnh Ngọ Môn. Đứng bên hồ Thái Dịch nhìn bóng cổng thành uy nghi soi xuống làn nước tĩnh lặng có vài đóa sen hồng nở sớm, người ta dễ cảm nhận được vẻ trầm mặc trang nghiêm của kinh đô xưa.\n\n" +
      "Bác bảo vệ lớn tuổi đã gắn bó với Hoàng thành gần ba chục năm kể rằng vào những buổi chiều mưa tháng mười, tiếng gió lùa qua năm vòm cửa đá xanh nghe trầm bổng như một khúc nhã nhạc xưa vọng lại từ quá khứ. Từng phiến đá thanh lát lối đi qua cầu Trung Đạo vẫn giữ nguyên vết mòn của thời gian và những câu chuyện về các bậc nghệ nhân chạm khắc gỗ sơn son thếp vàng.\n\n" +
      "Trong cuốn sổ tay của một nhà nghiên cứu mỹ thuật từng nhiều tháng ngồi vẽ lại hoa văn rồng mây trên các cột gỗ lim, ông viết rằng mỗi lần nắng chiều xuyên qua khe cửa gỗ hắt ánh vàng lên nền gạch cổ, cả không gian bỗng trở nên sống động lạ thường như vừa bước qua cánh cửa thời gian. Không ồn ào náo nhiệt, vẻ đẹp của Huế nằm ở sự tĩnh lặng sâu thẳm và nét tinh tế trong từng chi tiết nhỏ.\n\n" +
      "Khi màn đêm buông xuống và ánh đèn vàng dịu bật sáng quanh Kỳ Đài và cầu Trường Tiền, bóng Ngọ Môn lại lùi vào khoảng tối yên bình bên dòng sông Hương, lặng lẽ gìn giữ hồn cốt văn hóa miền Trung qua bao thế hệ.",
  },
  {
    id: "33333333-3333-4333-8333-333333333319",
    slug: "tieng-chuong-chua-thien-mu-ben-do-cu",
    title: "Tiếng chuông chùa Thiên Mụ ngân dài trên sóng sông Hương",
    category: "LEGEND_MYSTERY",
    originDeclaration: "ORAL_FOLKLORE",
    sourceNote: null,
    locationType: "PUBLIC_LANDMARK",
    lat: 16.4534,
    lng: 107.545,
    unlockRadiusM: BUSINESS_RULES.PUBLIC_LANDMARK_RADIUS_WARD_M,
    provinceCode: "46",
    wardDisplayName: "Phường Hương Long",
    placeLabel: "Đồi Hà Khê · Chùa Thiên Mụ",
    authorId: SEED_AUTHOR_2,
    authorUsername: "song_huong_dem",
    authorDisplayName: "Tôn Nữ Minh Khuê",
    isFoundingCreator: true,
    reactionCount: 49,
    commentCount: 1,
    publishedAt: "2026-11-27T17:50:00.000Z",
    trendingScore: 92,
    body:
      "Chiều muộn trên đồi Hà Khê, nắng tắt dần sau rặng thông xanh mướt để lại tháp Phước Duyên bảy tầng in bóng rõ nét xuống khúc sông Hương uốn lượn mềm mại. Đúng vào khoảnh khắc ráng chiều nhuộm tím mặt nước, tiếng đại hồng chung từ ngôi cổ tự ngân lên từng hồi trầm ấm, lan xa hàng cây số dọc theo hai bờ lau sậy.\n\n" +
      "Người dân xóm chài Kim Long kể rằng hồi xưa khi đồng hồ chưa phổ biến, cả một vùng ven sông từ Nguyệt Biều đến Vĩ Dạ đều lấy tiếng chuông chùa Thiên Mụ làm mốc đo thời gian trong ngày. Sáng sớm nghe chuông mà thức dậy giong thuyền ra chợ, chiều muộn nghe chuông mà quay mũi thuyền về bến nấu cơm tối quây quần bên gia đình.\n\n" +
      "Chuyện truyền miệng còn nhắc tới đêm mưa bão năm xưa khi một chiếc thuyền nhỏ mất lái giữa dòng nước lớn mù mịt sương đêm. Nhờ nghe đúng tiếng chuông đồng ngân vang đều đặn từ phía ngọn đồi cao, người lái thuyền đã định hướng được bờ bến an toàn mà tránh khỏi ghềnh đá ngầm dưới chân đồi. Tiếng chuông ấy vì thế được bà con coi như tiếng gọi bình an của đất cố đô.\n\n" +
      "Ngày nay, đứng từ bậc đá rêu phong trước cổng tam quan nhìn xuống dòng sông phẳng lặng lúc hoàng hôn, người lữ khách phương xa vẫn nghe rõ hơi thở bình yên của xứ Huế trong từng tiếng gió reo qua tán thông già.",
  },
  {
    id: "33333333-3333-4333-8333-333333333320",
    slug: "anh-den-no-pha-tam-giang-dem-trang",
    title: "Bóng nò sáo và ánh đèn mưu sinh trên phá Tam Giang",
    category: "STREET_LIFE",
    originDeclaration: "INSPIRED_FICTION",
    sourceNote: null,
    locationType: "FUZZY_ZONE",
    lat: 16.531,
    lng: 107.619,
    unlockRadiusM: BUSINESS_RULES.FUZZY_RADIUS_DEFAULT_M,
    provinceCode: "46",
    wardDisplayName: "Phường Thuận An",
    placeLabel: "Đầm Chuồn · Phá Tam Giang",
    authorId: SEED_AUTHOR_2,
    authorUsername: "song_huong_dem",
    authorDisplayName: "Tôn Nữ Minh Khuê",
    isFoundingCreator: true,
    reactionCount: 34,
    commentCount: 0,
    publishedAt: "2026-11-28T05:15:00.000Z",
    trendingScore: 86,
    body:
      "Bốn giờ rưỡi sáng trên đầm Chuồn thuộc hệ đầm phá Tam Giang mênh mông, mặt nước lợ lặng như gương phản chiếu ánh sao khuya còn sót lại trước giờ bình minh. Từ xa nhìn lại, hàng trăm cây sáo tre cắm thẳng tắp trên mặt đầm tạo thành những nét vẽ hình học kỳ ảo, điểm xuyết bằng đốm đèn pin nhỏ xíu trên mũi thuyền của những người đi thăm nò sớm.\n\n" +
      "Chú Bảy chài lưới ở làng An Truyền kể rằng con nước vùng phá có quy luật riêng theo tuần trăng, người dân chài chỉ cần nhìn màu nước và hướng gió nồm là đoán được đêm ấy tôm đất, cá kình về nhiều hay ít. Trên những chòi canh tre dựng giữa mênh mông sóng nước, ấm trà gừng nóng luôn sẵn sàng đón bạn thuyền ghé lại trò chuyện lúc chờ con nước ròng.\n\n" +
      "Khoảnh khắc đẹp nhất ở phá Tam Giang là khi vầng dương đỏ rực từ từ nhô lên sau cồn cát ven biển, nhuộm cả vùng đầm phá rộng lớn thành một tấm thảm vàng cam lấp lánh. Tiếng mái chèo gõ nhẹ vào mạn gỗ hòa cùng tiếng chim sâm cầm bay rợp mặt nước khiến ai từng chứng kiến một lần đều mang theo nỗi nhớ khôn nguôi về miền quê nước lợ xứ Huế.\n\n" +
      "Dù cuộc sống vùng đầm phá còn nhiều vất vả trước mùa mưa bão miền Trung, nụ cười hào sảng và tấm lòng mến khách của bà con ngư dân vẫn khiến bất kỳ ai đặt chân tới nơi đây đều cảm thấy ấm áp như trở về nhà.",
  },
  {
    id: "33333333-3333-4333-8333-333333333321",
    slug: "chuyen-tau-rang-cua-ga-da-lat-co",
    title: "Tiếng còi tàu cổ và mái ngói ba chóp nhà ga Đà Lạt",
    category: "CULTURE_HISTORY",
    originDeclaration: "REAL_HISTORICAL",
    sourceNote: "Tư liệu kiến trúc Ga Đà Lạt – tỉnh Lâm Đồng",
    locationType: "PUBLIC_LANDMARK",
    lat: 11.9417,
    lng: 108.4547,
    unlockRadiusM: BUSINESS_RULES.PUBLIC_LANDMARK_RADIUS_WARD_M,
    provinceCode: "68",
    wardDisplayName: "Phường Lâm Viên – Đà Lạt",
    placeLabel: "Ga Đà Lạt cổ · Đường Quang Trung",
    authorId: SEED_AUTHOR_2,
    authorDisplayName: "Tôn Nữ Minh Khuê",
    authorUsername: "song_huong_dem",
    isFoundingCreator: true,
    reactionCount: 45,
    commentCount: 1,
    publishedAt: "2026-11-28T15:30:00.000Z",
    trendingScore: 91,
    body:
      "Dưới bầu trời xanh ngắt của cao nguyên Lâm Viên, ba chóp mái nhọn mô phỏng đỉnh núi Lang Biang của nhà ga Đà Lạt hiện lên nổi bật cùng khung cửa kính nhiều màu rực rỡ mỗi khi nắng sớm rọi qua. Hơn tám mươi năm trôi qua, nhà ga cổ kính này vẫn giữ nguyên nét duyên dáng của một thời tàu hơi nước vượt đèo dốc ngoạn mục từ đồng bằng lên phố núi.\n\n" +
      "Bác trưởng tàu hưu trí từng gắn bó với tuyến đường sắt răng cưa Trại Mát kể lại rằng ngày xưa, để kéo những toa gỗ nặng trĩu vượt qua độ dốc gắt giữa rừng thông, đầu máy phải bám vào thanh răng thép đặt chính giữa đường ray. Tiếng xình xịch nặng nhọc mà bền bỉ ấy đã từng là nhịp tim nối liền phố núi mù sương với vùng biển Phan Rang đầy nắng gió.\n\n" +
      "Bây giờ mỗi ngày vẫn còn những chuyến tàu du lịch ngắn đưa khách lắc lư qua những thung lũng nhà kính trồng hoa cúc, hoa hồng rực rỡ sắc màu tới Trại Mát. Ngồi trên ghế gỗ đánh bóng trong toa xe cổ nhìn rừng thông lướt chậm qua khung cửa kính, du khách như được sống chậm lại trong một thước phim hoài niệm dịu dàng.\n\n" +
      "Khi sương chiều bắt đầu buông xuống quanh sân ga vắng, mặt đồng hồ lớn trên vách tường vàng cổ kính vẫn chạy đều đặn từng phút như lời hứa giữ mãi ký ức đẹp cho thành phố ngàn hoa.",
  },
  {
    id: "33333333-3333-4333-8333-333333333322",
    slug: "suong-gio-doi-cu-dem-trang-da-lat",
    title: "Bóng thông già bên đồi Cù và quán cà phê đèn dầu phố núi",
    category: "LEGEND_MYSTERY",
    originDeclaration: "ORAL_FOLKLORE",
    sourceNote: null,
    locationType: "FUZZY_ZONE",
    lat: 11.951,
    lng: 108.441,
    unlockRadiusM: BUSINESS_RULES.FUZZY_RADIUS_DEFAULT_M,
    provinceCode: "68",
    wardDisplayName: "Phường Xuân Hương – Đà Lạt",
    placeLabel: "Sườn đồi Cù · Dốc Nhà Làng",
    authorId: SEED_AUTHOR_2,
    authorUsername: "song_huong_dem",
    authorDisplayName: "Tôn Nữ Minh Khuê",
    isFoundingCreator: true,
    reactionCount: 40,
    commentCount: 0,
    publishedAt: "2026-11-29T20:00:00.000Z",
    trendingScore: 88,
    body:
      "Con dốc nhỏ uốn lượn men theo hàng thông cao vút phía sườn đồi Cù vào lúc chín giờ tối vắng lặng tới mức nghe rõ cả tiếng kim thông rơi khẽ trên nền đất ẩm. Ở cuối con dốc có một quán cà phê gỗ nhỏ vẫn giữ thói quen thắp đèn dầu mỗi tối cuối tuần để khách phương xa ngồi sưởi tay bên ly cà phê rang mộc thơm nồng.\n\n" +
      "Anh chủ quán trẻ vốn là người yêu sử địa phương thường kể cho khách nghe về tên gọi đồi Cù xưa, nơi những quả đồi thoai thoải phủ cỏ xanh rì từng là điểm ngắm sương mù đẹp nhất của cả vùng đất cao nguyên. Có những đêm trăng sáng vằng vặc sau cơn mưa rào, thảm sương trắng đọng lại dưới thung lũng trông chẳng khác nào mặt hồ mây bồng bềnh vây quanh các gốc thông cổ thụ.\n\n" +
      "Nhiều vị khách đi một mình từ thành phố lớn lên đây tránh nóng bảo rằng chỉ cần ngồi bên hiên gỗ nghe đĩa nhạc cũ quay chậm rãi, nhìn hơi ấm từ tách trà atisô tan vào không khí se lạnh là mọi áp lực công việc bỗng trở nên nhẹ tênh. Đà Lạt quyến rũ người ta không phải bằng sự hào nhoáng, mà bằng những góc nhỏ trầm lắng đủ để lòng người tự đối thoại với chính mình.\n\n" +
      "Sáng hôm sau khi sương tan, nắng vàng rực rỡ lại tràn qua từng kẽ lá thông đánh thức con dốc nhỏ trở về vẻ tươi tắn tinh khôi đặc trưng của cao nguyên Lâm Đồng.",
  },
  {
    id: "33333333-3333-4333-8333-333333333323",
    slug: "binh-minh-san-may-doi-che-cau-dat",
    title: "Biển mây trắng xóa và hương trà xanh sớm trên đồi chè Cầu Đất",
    category: "STREET_LIFE",
    originDeclaration: "INSPIRED_FICTION",
    sourceNote: null,
    locationType: "FUZZY_ZONE",
    lat: 11.838,
    lng: 108.556,
    unlockRadiusM: BUSINESS_RULES.FUZZY_RADIUS_DEFAULT_M,
    provinceCode: "68",
    wardDisplayName: "Phường Xuân Trường – Đà Lạt",
    placeLabel: "Đồi chè Cầu Đất · Đồi gió cao nguyên",
    authorId: SEED_AUTHOR_2,
    authorUsername: "song_huong_dem",
    authorDisplayName: "Tôn Nữ Minh Khuê",
    isFoundingCreator: true,
    reactionCount: 43,
    commentCount: 0,
    publishedAt: "2026-11-30T05:30:00.000Z",
    trendingScore: 90,
    body:
      "Năm giờ rưỡi sáng trên triền đồi Cầu Đất ở độ cao hơn một nghìn sáu trăm mét, biển mây trắng muốt tràn qua từng luống chè xanh thẫm như những đợt sóng êm ả nối dài tới tận chân trời. Khi tia nắng đầu tiên xuyên qua lớp mây bàng bạc, cả đồi chè bỗng bừng lên sắc xanh ngọc lấp lánh sương mai.\n\n" +
      "Cô Mười hái chè từ thời nhà máy trà cổ còn hoạt động kể rằng mỗi búp chè non hái vào lúc sương vừa tan luôn giữ được vị ngọt thanh và hương thơm nồng nàn nhất của đất đỏ bazan. Tiếng kéo cắt lách tách hòa cùng tiếng cười nói giòn giã của các cô các chị đeo gùi tre tạo nên bức tranh lao động thanh bình trên đỉnh đồi gió lộng.\n\n" +
      "Những người trẻ đi săn mây buổi sớm thường ghé vào căn nhà gỗ ven đồi xin một chén nước chè xanh mới hãm, vừa thổi hơi ấm vừa ngắm từng cánh quạt gió trắng muốt quay chậm rãi giữa biển mây bao la. Giữa thiên nhiên rộng lớn của cao nguyên, con người bỗng thấy mình nhỏ bé lại và học cách trân trọng từng khoảnh khắc bình yên giản dị.\n\n" +
      "Đến trưa khi mây tan hết, bầu trời xanh thẳm mở ra tầm nhìn xa tít tắp về phía những cánh rừng thông nối dài xuống chân đèo, khép lại một buổi sáng đẹp như tranh vẽ ở vùng trà trăm năm tuổi.",
  },
  {
    id: "33333333-3333-4333-8333-333333333324",
    slug: "dong-ho-cua-nam-cho-ben-thanh-dem",
    title: "Tháp đồng hồ cửa Nam chợ Bến Thành và nhịp phố không ngủ",
    category: "CULTURE_HISTORY",
    originDeclaration: "REAL_HISTORICAL",
    sourceNote: "Tư liệu kiến trúc Chợ Bến Thành – TP. Hồ Chí Minh",
    locationType: "PUBLIC_LANDMARK",
    lat: 10.7725,
    lng: 106.698,
    unlockRadiusM: BUSINESS_RULES.PUBLIC_LANDMARK_RADIUS_WARD_M,
    provinceCode: "79",
    wardDisplayName: "Phường Bến Thành",
    placeLabel: "Cửa Nam Chợ Bến Thành",
    authorId: SEED_AUTHOR_3,
    authorUsername: "sai_gon_ky_uc",
    authorDisplayName: "Nguyễn Hoàng Nam",
    isFoundingCreator: false,
    reactionCount: 52,
    commentCount: 1,
    publishedAt: "2026-12-01T18:30:00.000Z",
    trendingScore: 94,
    body:
      "Hơn một trăm năm nay, hình ảnh tháp đồng hồ ba mặt trắng tinh dưới mái ngói đỏ cửa Nam chợ Bến Thành đã trở thành biểu tượng thân quen mỗi khi người ta nhắc tới Thành phố Hồ Chí Minh. Bất kể trưa nắng chang chang hay tối mưa rào bất chợt, giao lộ trước cổng chợ luôn nhộn nhịp dòng xe cộ và bước chân du khách từ khắp năm châu.\n\n" +
      "Chú Tám bán gốm sứ trong sạp nhỏ gần cửa Đông kể rằng ba thế hệ gia đình chú đã buôn bán dưới mái vòm sắt cao rộng của ngôi chợ này từ thời còn chạy tàu điện leng keng trước cửa. Những bức phù điêu gốm sứ Biên Hòa gắn trên bốn cửa chính Đông, Tây, Nam, Bắc không chỉ trang trí cho công trình, mà còn nhắc nhớ sản vật trù phú của vùng đất phương Nam.\n\n" +
      "Đêm xuống, khi các gian hàng bên trong lồng chợ vừa kéo cửa sắt nghỉ ngơi, hai bên vỉa hè lại sáng đèn với những quầy ốc nóng, bánh tráng nướng và nước mía mát lạnh thu hút đông đảo người dân địa phương lẫn khách phương xa. Tiếng mời chào rộn rã bằng đủ thứ tiếng hòa quyện cùng mùi cà phê sữa đá tạo nên bản giao hưởng phố thị rất riêng của Sài Gòn.\n\n" +
      "Dù xung quanh đã mọc lên những ga ngầm hiện đại và các tòa tháp kính cao vút, tháp đồng hồ chợ Bến Thành vẫn đứng vững chãi như trái tim ký ức giữ nhịp thời gian cho đô thị năng động bậc nhất đất nước.",
  },
  {
    id: "33333333-3333-4333-8333-333333333325",
    slug: "khoi-huong-vong-chua-ba-cho-lon",
    title: "Vòng nhang trầm trên mái ngói lưu ly ở khu phố cổ Chợ Lớn",
    category: "LEGEND_MYSTERY",
    originDeclaration: "ORAL_FOLKLORE",
    sourceNote: null,
    locationType: "PUBLIC_LANDMARK",
    lat: 10.7532,
    lng: 106.6612,
    unlockRadiusM: BUSINESS_RULES.PUBLIC_LANDMARK_RADIUS_WARD_M,
    provinceCode: "79",
    wardDisplayName: "Phường Chợ Lớn",
    placeLabel: "Hội quán Tuệ Thành · Khu phố cổ Chợ Lớn",
    authorId: SEED_AUTHOR_3,
    authorUsername: "sai_gon_ky_uc",
    authorDisplayName: "Nguyễn Hoàng Nam",
    isFoundingCreator: false,
    reactionCount: 44,
    commentCount: 1,
    publishedAt: "2026-12-02T14:20:00.000Z",
    trendingScore: 89,
    body:
      "Bước qua cánh cổng gỗ sơn son vào khoảng sân thiên tỉnh của Hội quán Tuệ Thành giữa khu phố cổ Chợ Lớn, nắng trưa Sài Gòn như dịu lại dưới màn khói nhang vòng xoắn ốc treo kín trần nhà. Ánh sáng xiên qua ô giếng trời rọi từng vệt dài lên những bức phù điêu gốm sứ tinh xảo trên bờ nóc mái ngói âm dương hơn hai thế kỷ tuổi.\n\n" +
      "Người giữ đền lớn tuổi kể rằng từ thời những thương thuyền buồm gỗ vượt biển gió mùa cập bến kênh Tàu Hủ, cộng đồng cư dân nơi đây đã gửi gắm ước vọng bình yên trên từng vòng nhang cháy suốt cả tháng trời. Mỗi tấm liễn gỗ khắc chữ vàng và từng đôi lân đá trước sân đều mang theo câu chuyện về tinh thần trọng tín nghĩa, tương trợ nhau trong những ngày đầu lập nghiệp nơi vùng đất mới.\n\n" +
      "Ra khỏi cổng hội quán, rẽ qua vài con hẻm nhỏ lát gạch tàu là tiếng lạch cạch của xe đẩy hủ tiếu mì kéo dài hàng chục năm, mùi thuốc bắc thoang thoảng từ những tiệm gia truyền và những bảng hiệu vẽ tay bằng cọ mực còn giữ nguyên nét cổ điển. Sự giao thoa văn hóa bền chặt qua hàng trăm năm đã tạo cho khu Chợ Lớn một bản sắc trầm ấm không lẫn vào đâu được.\n\n" +
      "Chiều muộn, khi tiếng chuông đồng vang lên báo hiệu giờ đóng cổng chính điện, ánh nắng cuối ngày đậu trên những chậu sứ cổ trước hiên như gói lại trọn vẹn một buổi chiều lắng đọng giữa lòng thành phố phương Nam.",
  },
  {
    id: "33333333-3333-4333-8333-333333333326",
    slug: "gio-song-cot-co-thu-ngu-ben-bach-dang",
    title: "Ánh đèn sông và ký ức cột cờ Thủ Ngữ bên bến Bạch Đằng",
    category: "STREET_LIFE",
    originDeclaration: "REAL_HISTORICAL",
    sourceNote: "Tư liệu di tích Cột cờ Thủ Ngữ – Bến Bạch Đằng, TP. Hồ Chí Minh",
    locationType: "PUBLIC_LANDMARK",
    lat: 10.7712,
    lng: 106.7064,
    unlockRadiusM: BUSINESS_RULES.PUBLIC_LANDMARK_RADIUS_WARD_M,
    provinceCode: "79",
    wardDisplayName: "Phường Sài Gòn",
    placeLabel: "Cột cờ Thủ Ngữ · Bến Bạch Đằng",
    authorId: SEED_AUTHOR_3,
    authorUsername: "sai_gon_ky_uc",
    authorDisplayName: "Nguyễn Hoàng Nam",
    isFoundingCreator: false,
    reactionCount: 39,
    commentCount: 0,
    publishedAt: "2026-12-03T19:15:00.000Z",
    trendingScore: 88,
    body:
      "Ngay tại ngã ba nơi rạch Bến Nghé đổ ra dòng sông Sài Gòn rộng lớn, công trình bát giác mái ngói đỏ của Cột cờ Thủ Ngữ đứng lặng lẽ bên công viên bến Bạch Đằng lộng gió. Ít người dạo mát buổi tối nơi đây biết rằng từ cuối thế kỷ mười chín, đỉnh cột thép cao vút ấy từng là trạm ra hiệu cờ cho tàu bè quốc tế ra vào thương cảng sầm uất nhất phương Nam.\n\n" +
      "Chú Ba từng làm hoa tiêu dẫn tàu trên sông Lòng Tàu kể rằng mỗi khi tàu lớn từ ngoài biển Vũng Tàu tiến vào sông Sài Gòn qua những khúc cua gắt của rừng ngập mặn Cần Giờ, hình bóng cột cờ Thủ Ngữ hiện ra ở khúc quanh cuối cùng luôn mang lại cảm giác nhẹ nhõm lạ thường. Bến Bạch Đằng thuở ấy rợp bóng cờ tàu và tiếng còi hơi vang vọng suốt ngày đêm.\n\n" +
      "Ngày nay, công viên ven sông đã được mở rộng thênh thang với những thảm cỏ xanh mướt và bến buýt đường thủy đưa khách xuôi ngược sông Sài Gòn mỗi ngày. Tối cuối tuần, từng gia đình trải bạt ngồi hóng gió sông, trẻ con chạy nhảy quanh bãi cỏ trong khi ánh đèn từ những con tàu nhà hàng trôi lững lờ phản chiếu lung linh trên mặt nước đen thẫm.\n\n" +
      "Đứng dưới bóng cột cờ trăm năm tuổi nghe tiếng sóng vỗ bờ kè đá, ta dễ cảm nhận được hành trình chuyển mình kỳ diệu của một thương cảng sông nước vươn lên thành đô thị hiện đại.",
  },
  {
    id: "33333333-3333-4333-8333-333333333327",
    slug: "le-khao-le-the-linh-dao-ly-son",
    title: "Tiếng ốc u và lễ khao lề thế lính trên đảo Lý Sơn",
    category: "CULTURE_HISTORY",
    originDeclaration: "REAL_HISTORICAL",
    sourceNote: "Tư liệu Di sản Văn hóa phi vật thể Lễ Khao lề thế lính Hoàng Sa – Quảng Ngãi",
    locationType: "PUBLIC_LANDMARK",
    lat: 15.3806,
    lng: 109.1158,
    unlockRadiusM: BUSINESS_RULES.PUBLIC_LANDMARK_RADIUS_COMMUNE_M,
    provinceCode: "51",
    wardDisplayName: "Đặc khu Lý Sơn",
    placeLabel: "Âm Linh Tự · Đảo Lý Sơn",
    authorId: SEED_AUTHOR_4,
    authorUsername: "hai_trinh_ly_son",
    authorDisplayName: "Lê Minh Triết",
    isFoundingCreator: true,
    reactionCount: 68,
    commentCount: 1,
    publishedAt: "2026-12-04T07:30:00.000Z",
    trendingScore: 98,
    body:
      "Tháng ba âm lịch hằng năm, khi nắng xuân trải vàng trên những ruộng tỏi bậc thang đất đỏ bazan của đảo Lý Sơn, tiếng tù và ốc u lại ngân dài trang nghiêm trước sân Âm Linh Tự hướng mặt ra Biển Đông. Đó là thời khắc bà con các tộc họ trên đảo cử hành Lễ Khao lề thế lính Hoàng Sa để tri ân những người con tiền nhân đã dong buồm vượt sóng giữ biển đảo quê hương.\n\n" +
      "Trên chiếc mô hình thuyền câu làm bằng thân chuối và giấy màu sặc sỡ đặt giữa hương án, người cao niên xếp đủ hình nhân thế mạng, gạo muối, nước ngọt cùng bảy nẹp tre và bảy sợi dây mây giống hệt hành trang xưa kia. Theo sử liệu lưu giữ trong các nhà thờ họ Võ, họ Phạm ở làng An Vĩnh, An Hải, mỗi chuyến ra khơi trên ghe bầu mộc mạc thuở ấy đều đối diện muôn trùng hiểm nguy nơi đầu sóng ngọn gió.\n\n" +
      "Những ngôi mộ gió đắp bằng cát trắng hướng ra phía Hoàng Sa, Trường Sa trên triền đồi ven biển là chứng tích lặng lẽ mà kiêu hãnh về tấm lòng trung nghĩa của người dân đất đảo. Trẻ nhỏ lớn lên trên đảo Lý Sơn đều thuộc nằm lòng câu ca dao truyền đời nhắc về hải trình sáu tháng trời lênh đênh giữ cõi của cha ông.\n\n" +
      "Chiều xuống bên cổng Tò Vò đá núi lửa đen bóng, từng con tàu cá công suất lớn lại nổ máy rẽ sóng hướng về ngư trường truyền thống Hoàng Sa – Trường Sa, viết tiếp bản trường ca giữ biển bền bỉ qua nhiều thế kỷ.",
  },
  {
    id: "33333333-3333-4333-8333-333333333328",
    slug: "anh-den-hai-dang-bay-canh-con-dao",
    title: "Đêm rùa biển lên bãi cát và ngọn hải đăng Hòn Bảy Cạnh Côn Đảo",
    category: "CULTURE_HISTORY",
    originDeclaration: "REAL_HISTORICAL",
    sourceNote: "Tư liệu Vườn quốc gia Côn Đảo và Trạm đèn biển Bảy Cạnh – TP. Hồ Chí Minh",
    locationType: "PUBLIC_LANDMARK",
    lat: 8.6836,
    lng: 106.6061,
    unlockRadiusM: BUSINESS_RULES.PUBLIC_LANDMARK_RADIUS_COMMUNE_M,
    provinceCode: "79",
    wardDisplayName: "Đặc khu Côn Đảo",
    placeLabel: "Hải đăng Bảy Cạnh · Vườn quốc gia Côn Đảo",
    authorId: SEED_AUTHOR_4,
    authorUsername: "hai_trinh_ly_son",
    authorDisplayName: "Lê Minh Triết",
    isFoundingCreator: true,
    reactionCount: 62,
    commentCount: 1,
    publishedAt: "2026-12-05T19:00:00.000Z",
    trendingScore: 96,
    body:
      "Nằm biệt lập trên đỉnh đồi đá phía Đông của Hòn Bảy Cạnh giữa vùng biển Côn Đảo xanh trong, ngọn hải đăng cổ xây từ cuối thế kỷ mười chín vẫn đều đặn quay ánh đèn trắng mỗi đêm, dẫn đường cho tàu thuyền qua lại vùng biển Tây Nam Tổ quốc. Dưới chân ngọn đồi là rừng ngập mặn nguyên sinh và bãi cát trắng mịn nơi những chú rùa biển tìm về đẻ trứng vào mùa hè.\n\n" +
      "Anh kiểm lâm trẻ trực trạm Bảy Cạnh kể rằng những đêm thủy triều lên cao dưới ánh trăng mờ, cả đội thường tắt hết đèn trắng chỉ dùng ánh đèn đỏ dịu nhẹ để chờ rùa mẹ chậm rãi bò lên bãi cát đào ổ. Giữa tiếng sóng vỗ đều đặn và tiếng lá bàng biển xào xạc trong gió khơi, khoảnh khắc hàng trăm chú rùa con nở ra đồng loạt bò hướng về phía ánh sáng lấp lánh của mặt biển khiến ai chứng kiến cũng lặng đi vì xúc động.\n\n" +
      "Từ trên ban công tháp đèn nhìn xuống vào lúc bình minh, cả vịnh Côn Sơn hiện ra với làn nước xanh biếc nhìn thấu tận rạn san hô nhiều màu sắc và dãy núi đá vươn mình giữa đại dương bao la. Côn Đảo hôm nay không chỉ là vùng đất linh thiêng khắc ghi lịch sử bất khuất, mà còn là điểm sáng bảo tồn thiên nhiên biển đảo quý giá của Việt Nam.\n\n" +
      "Khi con tàu kiểm ngư nhổ neo rời bến vào đất liền, vệt sáng trên đỉnh Hòn Bảy Cạnh lại tiếp tục nhiệm vụ thầm lặng của mình giữa biển trời phương Nam bình yên.",
  },
];

function buildSeedStories(): SandboxStoryRecord[] {
  return RAW_SEED_STORIES.map((raw) => {
    const province = PROVINCE_BY_CODE.get(raw.provinceCode);
    const previewCut = cutStoryPreview(raw.body);
    return {
      id: raw.id,
      slug: raw.slug,
      title: raw.title,
      category: raw.category,
      originDeclaration: raw.originDeclaration,
      sourceNote: raw.sourceNote,
      locationType: raw.locationType,
      lat: raw.lat,
      lng: raw.lng,
      unlockRadiusM: raw.unlockRadiusM,
      provinceCode: raw.provinceCode,
      provinceName: province?.name ?? "Việt Nam",
      wardDisplayName: raw.wardDisplayName,
      placeLabel: raw.placeLabel,
      body: raw.body,
      hookPreview: previewCut.previewText,
      wordCount: previewCut.totalWordCount,
      readingTimeSec: previewCut.estimatedReadingSeconds,
      author: {
        id: raw.authorId,
        username: raw.authorUsername,
        display_name: raw.authorDisplayName,
        avatar_url: null,
        is_system_account: false,
        is_founding_creator: raw.isFoundingCreator,
        is_deleted: false,
      },
      publishedAt: raw.publishedAt,
      trendingScore: raw.trendingScore,
      reactionCount: raw.reactionCount,
      commentCount: raw.commentCount,
      hiddenByUser: false,
    };
  });
}

function buildSeedComments(): CommentItem[] {
  return [
    {
      id: "44444444-4444-4444-8444-444444444401",
      story_id: "33333333-3333-4333-8333-333333333301",
      user_id: SEED_AUTHOR_2,
      parent_id: null,
      body: "Sáng sớm đi ngang cửa Ô Quan Chưởng mùa thu đúng là vẫn còn nguyên cảm giác cổ kính của Thăng Long xưa.",
      is_spoiler_zone: false,
      status: "VISIBLE",
      created_at: "2026-11-21T07:30:00.000Z",
      author: {
        id: SEED_AUTHOR_2,
        username: "song_huong_dem",
        display_name: "Tôn Nữ Minh Khuê",
        avatar_url: null,
        is_deleted: false,
      },
    },
    {
      id: "44444444-4444-4444-8444-444444444402",
      story_id: "33333333-3333-4333-8333-333333333301",
      user_id: SEED_AUTHOR_3,
      parent_id: null,
      body: "Chi tiết chiếc đèn bão bên bậc đá làm mình nhớ lại lời ông nội kể về khu phố cổ những năm tám mươi.",
      is_spoiler_zone: true,
      status: "VISIBLE",
      created_at: "2026-11-21T09:15:00.000Z",
      author: {
        id: SEED_AUTHOR_3,
        username: "sai_gon_ky_uc",
        display_name: "Nguyễn Hoàng Nam",
        avatar_url: null,
        is_deleted: false,
      },
    },
    {
      id: "44444444-4444-4444-8444-444444444403",
      story_id: "33333333-3333-4333-8333-333333333303",
      user_id: SEED_AUTHOR_1,
      parent_id: null,
      body: "Điệu hò Huế trong đêm mưa dưới gầm cầu Trường Tiền đọc mà nổi da gà thật sự.",
      is_spoiler_zone: false,
      status: "VISIBLE",
      created_at: "2026-11-22T12:00:00.000Z",
      author: {
        id: SEED_AUTHOR_1,
        username: "nguoi_ke_thang_long",
        display_name: "Trần Gia Bảo",
        avatar_url: null,
        is_deleted: false,
      },
    },
    {
      id: "44444444-4444-4444-8444-444444444404",
      story_id: "33333333-3333-4333-8333-333333333305",
      user_id: SEED_AUTHOR_2,
      parent_id: null,
      body: "Tư liệu về đội Hoàng Sa và ánh đèn biển giữa sóng gió rất chân thực và xúc động.",
      is_spoiler_zone: false,
      status: "VISIBLE",
      created_at: "2026-11-24T08:00:00.000Z",
      author: {
        id: SEED_AUTHOR_2,
        username: "song_huong_dem",
        display_name: "Tôn Nữ Minh Khuê",
        avatar_url: null,
        is_deleted: false,
      },
    },
  ];
}

export function createSandboxState(): SandboxState {
  const welcomeEntry: WalletLedgerEntry = {
    id: "55555555-5555-4555-8555-555555555501",
    currency_type: "DOM_LUA",
    delta_amount: BUSINESS_RULES.WELCOME_BONUS_DOM_LUA,
    balance_after: BUSINESS_RULES.WELCOME_BONUS_DOM_LUA,
    tx_type: "WELCOME_BONUS",
    reference_type: "SYSTEM",
    reference_id: null,
    created_at: "2026-11-20T08:00:00.000Z",
  };

  return {
    user: {
      ...DEFAULT_SANDBOX_USER,
      wallet: {
        dom_lua_balance: BUSINESS_RULES.WELCOME_BONUS_DOM_LUA,
        dom_lua_cap: BUSINESS_RULES.DOM_LUA_BALANCE_CAP,
      },
    },
    walletBalance: BUSINESS_RULES.WELCOME_BONUS_DOM_LUA,
    walletCap: BUSINESS_RULES.DOM_LUA_BALANCE_CAP,
    ledger: [welcomeEntry],
    walletIdempotency: new Map(),
    requestIdempotency: new Map(),
    stories: buildSeedStories(),
    unlocks: new Map(),
    passportStamps: new Map(),
    reactions: new Map(),
    bookmarks: new Map(),
    followingAuthors: new Set([SEED_AUTHOR_1, SEED_AUTHOR_4]),
    blockedUsers: new Map(),
    comments: buildSeedComments(),
    questClaimsToday: new Map(),
    questEligible: new Set(["DAILY_CHECKIN"]),
    streakCurrent: 0,
    lastCheckinDate: null,
    appliedReferralCode: null,
    consents: {
      LOCATION: false,
      PUSH: false,
    },
  };
}

let sharedSandboxState: SandboxState = createSandboxState();

export function getSharedSandboxState(): SandboxState {
  return sharedSandboxState;
}

export function resetSandboxState(): SandboxState {
  sharedSandboxState = createSandboxState();
  return sharedSandboxState;
}

export function resetSharedSandboxState(): SandboxState {
  return resetSandboxState();
}

function syncUserWallet(state: SandboxState): MeProfile {
  state.user = {
    ...state.user,
    wallet: {
      dom_lua_balance: state.walletBalance,
      dom_lua_cap: state.walletCap,
    },
  };
  return state.user;
}

authStore.registerSandboxHandlers({
  getUser: () => syncUserWallet(sharedSandboxState),
  reset: () => {
    resetSharedSandboxState();
  },
  syncUser: (restoredUser) => {
    sharedSandboxState.user = restoredUser;
    sharedSandboxState.walletBalance = restoredUser.wallet.dom_lua_balance;
    sharedSandboxState.walletCap = restoredUser.wallet.dom_lua_cap;
  },
});

/**
 * Hàm duy nhất được phép thay đổi số dư Đốm Lửa trong sandbox cục bộ (AGENTS.md Quy tắc 3).
 * Luôn yêu cầu khóa chống trùng `idempotencyKey`, chặn âm số dư và kẹp trần `DOM_LUA_BALANCE_CAP` (300).
 */
export function applySandboxWalletDelta(
  reason: string,
  delta: number,
  idempotencyKey: string,
  options: {
    readonly state?: SandboxState;
    readonly referenceType?: string | null;
    readonly referenceId?: string | null;
    readonly now?: Date;
  } = {},
): SandboxWalletApplyResult {
  const state = options.state ?? sharedSandboxState;
  const trimmedKey = idempotencyKey.trim();
  if (trimmedKey.length === 0) {
    throw new SandboxApiError({
      code: "IDEMPOTENCY_KEY_REQUIRED",
      httpStatus: 400,
    });
  }

  const cacheKey = `${reason}:${trimmedKey}`;
  const existing = state.walletIdempotency.get(cacheKey);
  if (existing !== undefined) {
    return {
      ...existing,
      idempotent: true,
    };
  }

  if (!Number.isInteger(delta)) {
    throw new SandboxApiError({
      code: "VALIDATION_FAILED",
      httpStatus: 422,
    });
  }

  const rawNext = state.walletBalance + delta;
  if (rawNext < 0) {
    throw new SandboxApiError({
      code: "INSUFFICIENT_BALANCE",
      httpStatus: 402,
      details: {
        required: Math.abs(delta),
        available: state.walletBalance,
      },
    });
  }

  const capped = rawNext > state.walletCap;
  const nextBalance = Math.min(state.walletCap, rawNext);
  const appliedDelta = nextBalance - state.walletBalance;

  state.walletBalance = nextBalance;
  syncUserWallet(state);

  const entry: WalletLedgerEntry = {
    id: generateUuidV4(),
    currency_type: "DOM_LUA",
    delta_amount: appliedDelta,
    balance_after: nextBalance,
    tx_type: reason,
    reference_type: options.referenceType ?? null,
    reference_id: options.referenceId ?? null,
    created_at: (options.now ?? new Date()).toISOString(),
  };

  state.ledger.unshift(entry);

  const result: SandboxWalletApplyResult = {
    balance: nextBalance,
    appliedDelta,
    capped,
    entry,
    idempotent: false,
  };
  state.walletIdempotency.set(cacheKey, result);
  return result;
}

function isStoryVisible(state: SandboxState, story: SandboxStoryRecord): boolean {
  return !story.hiddenByUser && !state.blockedUsers.has(story.author.id);
}

function findStoryByIdOrSlug(state: SandboxState, rawParam: string): SandboxStoryRecord {
  const decoded = decodeURIComponent(rawParam).trim();
  const found = state.stories.find(
    (s) => isStoryVisible(state, s) && (s.id === decoded || s.slug === decoded),
  );
  if (!found) {
    throw new SandboxApiError({
      code: "NOT_FOUND",
      httpStatus: 404,
    });
  }
  return found;
}

function getUnlockStateForViewer(
  state: SandboxState,
  story: SandboxStoryRecord,
): {
  readonly unlockState: "LOCKED" | "UNLOCKED" | "OWN";
  readonly unlockMethod: UnlockMethod | null;
  readonly stampLabel: string | null;
} {
  if (story.author.id === state.user.id) {
    return { unlockState: "OWN", unlockMethod: null, stampLabel: null };
  }
  const unlock = state.unlocks.get(story.id);
  if (unlock !== undefined) {
    return {
      unlockState: "UNLOCKED",
      unlockMethod: unlock.method,
      stampLabel: unlock.stampLabel,
    };
  }
  return { unlockState: "LOCKED", unlockMethod: null, stampLabel: null };
}

function countFieldUnlocksToday(state: SandboxState, now: Date): number {
  const today = getVietnamDateKey(now);
  let count = 0;
  for (const unlock of state.unlocks.values()) {
    if (
      unlock.vnDate === today &&
      (unlock.method === "GPS_DIRECT" || unlock.method === "WALK_BY_POCKET")
    ) {
      count += 1;
    }
  }
  return count;
}

function recordFieldStamp(state: SandboxState, provinceCode: string, nowIso: string): void {
  const existing = state.passportStamps.get(provinceCode);
  if (existing !== undefined) {
    state.passportStamps.set(provinceCode, {
      count: existing.count + 1,
      firstStampedAt: existing.firstStampedAt,
    });
  } else {
    state.passportStamps.set(provinceCode, {
      count: 1,
      firstStampedAt: nowIso,
    });
  }
}

function toStoryPreviewPayload(state: SandboxState, story: SandboxStoryRecord) {
  const viewerUnlock = getUnlockStateForViewer(state, story);
  return {
    id: story.id,
    slug: story.slug,
    title: story.title,
    category: story.category,
    origin_declaration: story.originDeclaration,
    location_type: story.locationType,
    lat: story.lat,
    lng: story.lng,
    unlock_radius_m: story.unlockRadiusM,
    province_code: story.provinceCode,
    province_name: story.provinceName,
    ward_code: null,
    ward_display_name: story.wardDisplayName,
    place_label: story.placeLabel,
    hook_preview: story.hookPreview,
    word_count: story.wordCount,
    reading_time_sec: story.readingTimeSec,
    cover_image_url: null,
    author: story.author,
    reaction_count: story.reactionCount,
    comment_count: story.commentCount,
    published_at: story.publishedAt,
    viewer: {
      unlock_state: viewerUnlock.unlockState,
      unlock_method: viewerUnlock.unlockMethod,
      stamp_label: viewerUnlock.stampLabel,
      my_reaction: state.reactions.get(story.id) ?? null,
      bookmarked: state.bookmarks.has(story.id),
    },
    unlock_options: {
      dom_lua_price: BUSINESS_RULES.UNLOCK_PRICE_DOM_LUA,
    },
  };
}

function toFeedStoryPayload(state: SandboxState, story: SandboxStoryRecord) {
  const viewerUnlock = getUnlockStateForViewer(state, story);
  return {
    id: story.id,
    slug: story.slug,
    title: story.title,
    category: story.category,
    origin_declaration: story.originDeclaration,
    location_type: story.locationType,
    lat: story.lat,
    lng: story.lng,
    unlock_radius_m: story.unlockRadiusM,
    province_code: story.provinceCode,
    province_name: story.provinceName,
    ward_display_name: story.wardDisplayName,
    place_label: story.placeLabel,
    hook_preview_content: story.hookPreview,
    word_count: story.wordCount,
    reading_time_sec: story.readingTimeSec,
    cover_image_url: null,
    author: story.author,
    reaction_count: story.reactionCount,
    comment_count: story.commentCount,
    trending_score: story.trendingScore,
    published_at: story.publishedAt,
    viewer: {
      unlock_state: viewerUnlock.unlockState,
      my_reaction: state.reactions.get(story.id) ?? null,
      bookmarked: state.bookmarks.has(story.id),
      following_author: state.followingAuthors.has(story.author.id),
    },
  };
}

function buildDailyQuestsPayload(state: SandboxState, now: Date = new Date()): DailyQuestsResponse {
  const today = getVietnamDateKey(now);
  const checkinClaimed = state.questClaimsToday.get("DAILY_CHECKIN") ?? 0;
  const readClaimed = state.questClaimsToday.get("READ_COMPLETE") ?? 0;
  const walkClaimed = state.questClaimsToday.get("WALK_BY_SCAN") ?? 0;
  const shareClaimed = state.questClaimsToday.get("SHARE_CARD") ?? 0;

  const quests: QuestState[] = [
    {
      code: "DAILY_CHECKIN",
      title: "Điểm danh bên hiên trà",
      reward_dom_lua: BUSINESS_RULES.QUEST_DAILY_CHECKIN_REWARD,
      daily_limit: 1,
      claimed_today: checkinClaimed,
      eligible: checkinClaimed < 1,
      completed: checkinClaimed >= 1,
    },
    {
      code: "READ_COMPLETE",
      title: "Đọc trọn vẹn 1 câu chuyện",
      reward_dom_lua: BUSINESS_RULES.QUEST_READ_COMPLETE_REWARD,
      daily_limit: 1,
      claimed_today: readClaimed,
      eligible: readClaimed < 1 && state.questEligible.has("READ_COMPLETE"),
      completed: readClaimed >= 1,
    },
    {
      code: "WALK_BY_SCAN",
      title: "Đi ngang bỏ túi thực địa",
      reward_dom_lua: BUSINESS_RULES.QUEST_WALK_BY_SCAN_REWARD,
      daily_limit: 1,
      claimed_today: walkClaimed,
      eligible: walkClaimed < 1 && state.questEligible.has("WALK_BY_SCAN"),
      completed: walkClaimed >= 1,
    },
    {
      code: "SHARE_CARD",
      title: "Chia sẻ thẻ câu chuyện",
      reward_dom_lua: BUSINESS_RULES.QUEST_SHARE_CARD_REWARD,
      daily_limit: 1,
      claimed_today: shareClaimed,
      eligible: shareClaimed < 1 && state.questEligible.has("SHARE_CARD"),
      completed: shareClaimed >= 1,
    },
  ];

  return {
    date: today,
    quests,
    streak: {
      current_streak: state.streakCurrent,
      target_streak: BUSINESS_RULES.QUEST_STREAK_LENGTH_DAYS,
      last_checkin_date: state.lastCheckinDate,
    },
    wallet: {
      dom_lua_balance: state.walletBalance,
      dom_lua_cap: state.walletCap,
    },
  };
}

function buildPassportPayload(state: SandboxState): PassportResponse {
  let visited = 0;
  const provinces: PassportProvince[] = VIETNAM_PROVINCES.map((p) => {
    const stamp = state.passportStamps.get(p.code);
    const stamped = stamp !== undefined && stamp.count > 0;
    if (stamped) visited += 1;
    return {
      province_code: p.code,
      name: p.name,
      stamped,
      count: stamp?.count ?? 0,
      first_stamped_at: stamp?.firstStampedAt ?? null,
    };
  });

  return {
    visited,
    total: 34,
    provinces,
  };
}

function parseMapClusters(state: SandboxState, query: URLSearchParams): MapClustersResponse {
  const zoomRaw = Number(query.get("zoom") ?? "5");
  const zoom = Number.isFinite(zoomRaw) ? zoomRaw : 5;
  const category = query.get("category");
  const sort = query.get("sort") === "new" ? "new" : "hot";

  const bboxRaw = (query.get("bbox") ?? "100,5.5,119.5,24.5").split(",").map(Number);
  const minLng = Number.isFinite(bboxRaw[0]) ? (bboxRaw[0] as number) : 100;
  const minLat = Number.isFinite(bboxRaw[1]) ? (bboxRaw[1] as number) : 5.5;
  const maxLng = Number.isFinite(bboxRaw[2]) ? (bboxRaw[2] as number) : 119.5;
  const maxLat = Number.isFinite(bboxRaw[3]) ? (bboxRaw[3] as number) : 24.5;

  const filtered = state.stories
    .filter((s) => isStoryVisible(state, s))
    .filter((s) => (!category || category === "ALL" ? true : s.category === category))
    .sort((a, b) =>
      sort === "new"
        ? Date.parse(b.publishedAt) - Date.parse(a.publishedAt)
        : b.trendingScore - a.trendingScore,
    );

  if (zoom < 7) {
    const byProvince = new Map<string, number>();
    for (const story of filtered) {
      byProvince.set(story.provinceCode, (byProvince.get(story.provinceCode) ?? 0) + 1);
    }
    const clusters: MapProvinceCluster[] = [];
    for (const [code, count] of byProvince.entries()) {
      const province = PROVINCE_BY_CODE.get(code);
      if (!province) continue;
      clusters.push({
        province_code: code,
        name: province.name,
        story_count: count,
        lat: province.centerLat,
        lng: province.centerLng,
      });
    }
    return { mode: "province", clusters };
  }

  const inBbox = filtered.filter(
    (s) => s.lng >= minLng && s.lng <= maxLng && s.lat >= minLat && s.lat <= maxLat,
  );
  const sourceStories = inBbox.length > 0 ? inBbox : filtered;

  if (zoom < 14) {
    const cellGroups = new Map<
      string,
      { label: string; count: number; latSum: number; lngSum: number }
    >();
    for (const story of sourceStories) {
      const key = `${story.provinceCode}:${story.wardDisplayName}`;
      const prev = cellGroups.get(key);
      if (prev) {
        prev.count += 1;
        prev.latSum += story.lat;
        prev.lngSum += story.lng;
      } else {
        cellGroups.set(key, {
          label: `${story.wardDisplayName} · ${story.provinceName}`,
          count: 1,
          latSum: story.lat,
          lngSum: story.lng,
        });
      }
    }
    const clusters: MapCellCluster[] = Array.from(cellGroups.entries()).map(([key, grp]) => ({
      h3: `sandbox-${key}`,
      story_count: grp.count,
      lat: Number((grp.latSum / grp.count).toFixed(6)),
      lng: Number((grp.lngSum / grp.count).toFixed(6)),
      label: grp.label,
    }));
    return { mode: "cell", clusters };
  }

  const pins: MapPin[] = inBbox.slice(0, 60).map((story) => {
    const viewerUnlock = getUnlockStateForViewer(state, story);
    return {
      id: story.id,
      slug: story.slug,
      title: story.title,
      category: story.category,
      origin_declaration: story.originDeclaration,
      location_type: story.locationType,
      lat: story.lat,
      lng: story.lng,
      unlock_radius_m: story.unlockRadiusM,
      place_label: story.placeLabel,
      ward_display_name: story.wardDisplayName,
      province_code: story.provinceCode,
      unlock_state: viewerUnlock.unlockState,
    };
  });

  return { mode: "pins", pins, truncated: inBbox.length > 60 };
}

function validateGpsFixForSandbox(
  rawBody: Record<string, unknown>,
  nowMs: number,
): { readonly lat: number; readonly lng: number; readonly accuracyM: number } {
  const lat = Number(rawBody.lat);
  const lng = Number(rawBody.lng);
  const accuracyM = Number(rawBody.accuracy_m);

  if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
    throw new SandboxApiError({
      code: "VALIDATION_FAILED",
      httpStatus: 422,
    });
  }

  if (
    !Number.isFinite(accuracyM) ||
    accuracyM < 0 ||
    accuracyM > BUSINESS_RULES.GPS_MAX_ACCEPTED_ACCURACY_M
  ) {
    throw new SandboxApiError({
      code: "GPS_ACCURACY_TOO_LOW",
      httpStatus: 422,
    });
  }

  if (typeof rawBody.timestampMs === "number") {
    if (!isSandboxFixFresh(rawBody.timestampMs, nowMs)) {
      throw new SandboxApiError({
        code: "LOCATION_NOT_TRUSTED",
        httpStatus: 409,
      });
    }
  }

  return { lat, lng, accuracyM };
}

export interface HandleSandboxRequestInput {
  readonly method?: string;
  readonly path: string;
  readonly body?: unknown;
  readonly idempotencyKey?: string;
  readonly state?: SandboxState;
  readonly now?: () => Date;
  readonly onUserChanged?: (user: MeProfile) => void;
}

/**
 * Xử lý toàn bộ endpoint REST của Nghe Kể cục bộ trong chế độ staging sandbox,
 * bảo đảm mọi luật nghiệp vụ (`BUSINESS_RULES`: ví 40/300, mở từ xa 20đ, GPS 100m + 30m,
 * hạn mức 30/ngày, đọc thử 20%, vùng mờ 50m+, từ 250..2500) khớp với API thật.
 */
export async function handleSandboxRequest(
  input: HandleSandboxRequestInput,
): Promise<unknown> {
  const method = (input.method ?? "GET").toUpperCase();
  const state = input.state ?? sharedSandboxState;
  const now = input.now?.() ?? new Date();
  const nowMs = now.getTime();
  const nowIso = now.toISOString();

  const [rawPathname, rawQuery = ""] = input.path.split("?");
  const pathname = (rawPathname ?? "/").startsWith("/") ? (rawPathname ?? "/") : `/${rawPathname}`;
  const query = new URLSearchParams(rawQuery);
  const bodyRecord =
    typeof input.body === "object" && input.body !== null && !Array.isArray(input.body)
      ? (input.body as Record<string, unknown>)
      : {};

  // --- Config & Auth ---
  if (method === "GET" && pathname === "/config") {
    return { review_login: true };
  }

  if (method === "POST" && pathname === "/auth/reviewer-login") {
    const user = syncUserWallet(state);
    return {
      access_token: "sandbox-reviewer-access-token",
      refresh_token: "sandbox-reviewer-refresh-token",
      expires_in: BUSINESS_RULES.JWT_ACCESS_TTL_SECONDS,
      is_new_user: false,
      user,
    };
  }

  if (method === "POST" && pathname === "/auth/logout") {
    return { ok: true };
  }

  // --- Me, Wallet & Passport ---
  if (method === "GET" && pathname === "/me") {
    return syncUserWallet(state);
  }

  if (method === "PATCH" && pathname === "/me") {
    const displayNameRaw = bodyRecord.display_name;
    const bioRaw = bodyRecord.bio;
    if (typeof displayNameRaw === "string") {
      const trimmed = displayNameRaw.trim();
      if (trimmed.length < 2 || trimmed.length > 60) {
        throw new SandboxApiError({ code: "VALIDATION_FAILED", httpStatus: 422 });
      }
      state.user = { ...state.user, display_name: trimmed };
    }
    if (bioRaw === null || typeof bioRaw === "string") {
      const nextBio = bioRaw === null ? null : bioRaw.trim();
      if (nextBio !== null && nextBio.length > 300) {
        throw new SandboxApiError({ code: "VALIDATION_FAILED", httpStatus: 422 });
      }
      state.user = { ...state.user, bio: nextBio };
    }
    const updated = syncUserWallet(state);
    input.onUserChanged?.(updated);
    return updated;
  }

  if (method === "DELETE" && pathname === "/me") {
    const confirmUsername =
      typeof bodyRecord.confirm_username === "string"
        ? bodyRecord.confirm_username.trim().toLowerCase()
        : "";
    const storiesMode = bodyRecord.stories;
    if (
      confirmUsername !== state.user.username.toLowerCase() ||
      (storiesMode !== "remove" && storiesMode !== "anonymize")
    ) {
      throw new SandboxApiError({ code: "VALIDATION_FAILED", httpStatus: 422 });
    }
    if (input.state === undefined) {
      resetSandboxState();
    }
    return { ok: true };
  }

  if (method === "POST" && pathname === "/me/consents") {
    const consentType = bodyRecord.consent_type;
    if (consentType === "LOCATION" || consentType === "PUSH") {
      state.consents[consentType] = bodyRecord.granted === true;
    }
    return { ok: true };
  }

  if (method === "POST" && pathname === "/me/referral/apply") {
    const rawCode = typeof bodyRecord.referral_code === "string" ? bodyRecord.referral_code : "";
    const normalizedCode = rawCode.trim().toUpperCase();
    if (
      normalizedCode.length < 4 ||
      normalizedCode.length > 12 ||
      !/^[A-Z0-9_-]+$/.test(normalizedCode) ||
      normalizedCode === state.user.referral_code.trim().toUpperCase()
    ) {
      throw new SandboxApiError({ code: "VALIDATION_FAILED", httpStatus: 422 });
    }
    state.appliedReferralCode = normalizedCode;
    return { ok: true };
  }

  if (method === "GET" && pathname === "/me/wallet") {
    return {
      dom_lua_balance: state.walletBalance,
      dom_lua_cap: state.walletCap,
    };
  }

  if (method === "GET" && pathname === "/me/wallet/ledger") {
    return {
      items: state.ledger,
      next_cursor: null,
    };
  }

  if (method === "GET" && pathname === "/me/passport") {
    return buildPassportPayload(state);
  }

  if (method === "GET" && pathname === "/me/pocket/ids") {
    const ids = Array.from(state.unlocks.keys()).filter((id) =>
      state.stories.some((s) => s.id === id && isStoryVisible(state, s)),
    );
    const response: PocketIdsResponse = { ids };
    return response;
  }

  if (method === "GET" && pathname === "/me/pocket") {
    const items = Array.from(state.unlocks.values())
      .map((unlock) => {
        const story = state.stories.find((s) => s.id === unlock.storyId);
        if (!story || !isStoryVisible(state, story)) return null;
        return {
          story: {
            id: story.id,
            slug: story.slug,
            title: story.title,
            category: story.category,
            origin_declaration: story.originDeclaration,
            place_label: story.placeLabel,
            ward_display_name: story.wardDisplayName,
            province_code: story.provinceCode,
            author_display_name: story.author.display_name,
            word_count: story.wordCount,
          },
          unlock_method: unlock.method,
          stamp_label: unlock.stampLabel,
          unlocked_at: unlock.unlockedAt,
        };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null)
      .sort((a, b) => Date.parse(b.unlocked_at) - Date.parse(a.unlocked_at));
    const page: PocketPage = { items, next_cursor: null };
    return page;
  }

  if (method === "GET" && pathname === "/me/blocks") {
    return {
      items: Array.from(state.blockedUsers.values()),
      next_cursor: null,
    };
  }

  if (method === "DELETE" && pathname.startsWith("/blocks/")) {
    const userId = decodeURIComponent(pathname.slice("/blocks/".length));
    state.blockedUsers.delete(userId);
    return { ok: true };
  }

  if (method === "POST" && pathname.startsWith("/blocks/")) {
    const userId = decodeURIComponent(pathname.slice("/blocks/".length));
    const authorStory = state.stories.find((s) => s.author.id === userId);
    state.blockedUsers.set(userId, {
      user_id: userId,
      username: authorStory?.author.username ?? "tac_gia",
      display_name: authorStory?.author.display_name ?? "Người kể chuyện",
      blocked_at: nowIso,
    });
    return { ok: true };
  }

  if (method === "GET" && pathname === "/me/bookmarks") {
    const items = state.stories
      .filter((s) => isStoryVisible(state, s) && state.bookmarks.has(s.id))
      .map((s) => ({
        ...toFeedStoryPayload(state, s),
        bookmarked_at: state.bookmarks.get(s.id) ?? nowIso,
      }));
    return { items, next_cursor: null };
  }

  // --- Map & Feed ---
  if (method === "GET" && pathname === "/map/clusters") {
    return parseMapClusters(state, query);
  }

  if (method === "GET" && pathname === "/feed") {
    const tabRaw = query.get("tab");
    const tab = tabRaw === "following" || tabRaw === "trending" ? tabRaw : "nearby";
    const provinceCode = query.get("province_code") ?? "01";
    const limitRaw = query.get("limit");
    const parsedLimit = limitRaw !== null ? Number.parseInt(limitRaw, 10) : Number.NaN;
    const limit = Number.isFinite(parsedLimit) ? Math.max(1, Math.min(50, parsedLimit)) : null;

    let items = state.stories.filter((s) => isStoryVisible(state, s));
    if (tab === "nearby") {
      const sameProvince = items.filter((s) => s.provinceCode === provinceCode);
      items = sameProvince.length > 0 ? sameProvince : items;
      items.sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt));
    } else if (tab === "following") {
      items = items
        .filter((s) => state.followingAuthors.has(s.author.id))
        .sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt));
    } else {
      items.sort((a, b) => b.trendingScore - a.trendingScore);
    }

    const sliced = limit !== null ? items.slice(0, limit) : items;

    return {
      tab,
      province_code: tab === "nearby" ? provinceCode : null,
      items: sliced.map((s) => toFeedStoryPayload(state, s)),
      next_cursor: null,
    };
  }

  // --- Stories Read & Write ---
  if (method === "POST" && pathname === "/stories") {
    const idempotencyKey = input.idempotencyKey?.trim();
    if (!idempotencyKey) {
      throw new SandboxApiError({ code: "IDEMPOTENCY_KEY_REQUIRED", httpStatus: 400 });
    }
    const cachedKey = `POST /stories:${idempotencyKey}`;
    if (state.requestIdempotency.has(cachedKey)) {
      return state.requestIdempotency.get(cachedKey);
    }

    const parsed = CreateStoryInputSchema.safeParse(input.body);
    if (!parsed.success) {
      throw new SandboxApiError({
        code: "VALIDATION_FAILED",
        httpStatus: 422,
        details: { issues: parsed.error.issues },
      });
    }

    const data = parsed.data;
    const words = countWords(data.bodyContent);
    if (words < BUSINESS_RULES.STORY_MIN_WORDS || words > BUSINESS_RULES.STORY_MAX_WORDS) {
      throw new SandboxApiError({
        code: "VALIDATION_FAILED",
        httpStatus: 422,
        details: { word_count: words },
      });
    }

    const tier1 = checkTier1HardRules({
      title: data.title,
      body: data.bodyContent,
      locationType: data.locationType,
    });
    if (tier1.length > 0) {
      throw new SandboxApiError({
        code: "CONTENT_RULE_VIOLATION",
        httpStatus: 422,
        details: { issues: tier1 },
      });
    }

    const fuzzyPin = computeDisplayLocation({
      rawLat: data.lat,
      rawLng: data.lng,
      locationType: data.locationType,
      isWardUrban: data.isWardUrban,
    });
    const province = PROVINCE_BY_CODE.get(data.provinceCode);
    const previewCut = cutStoryPreview(data.bodyContent);
    const newId = generateUuidV4();
    const slugBase = data.title
      .toLowerCase()
      .replace(/[đĐ]/g, "d")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 64);
    const slug = `${slugBase || "cau-chuyen"}-${newId.slice(0, 6)}`;

    const created: SandboxStoryRecord = {
      id: newId,
      slug,
      title: data.title,
      category: data.category,
      originDeclaration: data.originDeclaration,
      sourceNote: data.sourceNote ?? null,
      locationType: data.locationType,
      lat: fuzzyPin.displayLat,
      lng: fuzzyPin.displayLng,
      unlockRadiusM: fuzzyPin.unlockRadiusM,
      provinceCode: data.provinceCode,
      provinceName: province?.name ?? "Việt Nam",
      wardDisplayName: data.wardDisplayName,
      placeLabel: data.placeLabel,
      body: data.bodyContent,
      hookPreview: previewCut.previewText,
      wordCount: previewCut.totalWordCount,
      readingTimeSec: previewCut.estimatedReadingSeconds,
      author: {
        id: state.user.id,
        username: state.user.username,
        display_name: state.user.display_name,
        avatar_url: state.user.avatar_url,
        is_system_account: false,
        is_founding_creator: state.user.is_founding_creator,
        is_deleted: false,
      },
      publishedAt: nowIso,
      trendingScore: 75,
      reactionCount: 0,
      commentCount: 0,
      hiddenByUser: false,
    };

    state.stories.unshift(created);
    const response = {
      id: created.id,
      slug: created.slug,
      status: "PUBLISHED",
      lat: created.lat,
      lng: created.lng,
      unlock_radius_m: created.unlockRadiusM,
      applied_offset_m: fuzzyPin.appliedOffsetM,
    };
    state.requestIdempotency.set(cachedKey, response);
    return response;
  }

  const previewMatch = /^\/stories\/([^/]+)\/preview$/.exec(pathname);
  if (method === "GET" && previewMatch?.[1]) {
    const story = findStoryByIdOrSlug(state, previewMatch[1]);
    return toStoryPreviewPayload(state, story);
  }

  const fullMatch = /^\/stories\/([^/]+)\/full$/.exec(pathname);
  if (method === "GET" && fullMatch?.[1]) {
    const story = findStoryByIdOrSlug(state, fullMatch[1]);
    const viewerUnlock = getUnlockStateForViewer(state, story);
    if (viewerUnlock.unlockState === "LOCKED") {
      throw new SandboxApiError({
        code: "STORY_LOCKED",
        httpStatus: 403,
      });
    }
    return {
      id: story.id,
      body: story.body,
      source_note: story.sourceNote,
    };
  }

  const progressMatch = /^\/stories\/([^/]+)\/progress$/.exec(pathname);
  if (method === "POST" && progressMatch?.[1]) {
    const story = findStoryByIdOrSlug(state, progressMatch[1]);
    const viewerUnlock = getUnlockStateForViewer(state, story);
    if (viewerUnlock.unlockState === "LOCKED") {
      throw new SandboxApiError({ code: "STORY_LOCKED", httpStatus: 403 });
    }
    const maxScrollPct = Number(bodyRecord.max_scroll_pct ?? 0);
    const dwellSeconds = Number(bodyRecord.dwell_seconds ?? 0);
    const completed =
      maxScrollPct >= BUSINESS_RULES.COMPLETE_READ_MIN_SCROLL_PCT ||
      dwellSeconds >= BUSINESS_RULES.COMPLETE_READ_MIN_DWELL_SECONDS;
    if (completed) {
      state.questEligible.add("READ_COMPLETE");
    }
    return { completed };
  }

  const shareMatch = /^\/stories\/([^/]+)\/share-event$/.exec(pathname);
  if (method === "POST" && shareMatch?.[1]) {
    findStoryByIdOrSlug(state, shareMatch[1]);
    state.questEligible.add("SHARE_CARD");
    return { ok: true };
  }

  // --- Reactions, Bookmarks, Follow ---
  const reactionMatch = /^\/stories\/([^/]+)\/reaction$/.exec(pathname);
  if (reactionMatch?.[1]) {
    const story = findStoryByIdOrSlug(state, reactionMatch[1]);
    const current = state.reactions.get(story.id) ?? null;
    if (method === "PUT") {
      const nextType = bodyRecord.reaction_type;
      if (nextType !== "CAPTIVATING" && nextType !== "NOSTALGIC" && nextType !== "CHILLING") {
        throw new SandboxApiError({ code: "VALIDATION_FAILED", httpStatus: 422 });
      }
      if (current === null) {
        story.reactionCount += 1;
      }
      state.reactions.set(story.id, nextType);
      return {
        ok: true,
        reaction_type: nextType,
        reaction_count: story.reactionCount,
      };
    }
    if (method === "DELETE") {
      if (current !== null) {
        story.reactionCount = Math.max(0, story.reactionCount - 1);
      }
      state.reactions.delete(story.id);
      return {
        ok: true,
        reaction_type: null,
        reaction_count: story.reactionCount,
      };
    }
  }

  const bookmarkMatch = /^\/stories\/([^/]+)\/bookmark$/.exec(pathname);
  if (bookmarkMatch?.[1]) {
    const story = findStoryByIdOrSlug(state, bookmarkMatch[1]);
    if (method === "PUT") {
      state.bookmarks.set(story.id, nowIso);
      return { ok: true, bookmarked: true };
    }
    if (method === "DELETE") {
      state.bookmarks.delete(story.id);
      return { ok: true, bookmarked: false };
    }
  }

  const followMatch = /^\/social\/follow\/([^/]+)$/.exec(pathname);
  if (followMatch?.[1]) {
    const targetUserId = decodeURIComponent(followMatch[1]);
    if (method === "PUT") {
      state.followingAuthors.add(targetUserId);
      return { ok: true, following: true };
    }
    if (method === "DELETE") {
      state.followingAuthors.delete(targetUserId);
      return { ok: true, following: false };
    }
  }

  // --- Comments ---
  const commentsMatch = /^\/stories\/([^/]+)\/comments$/.exec(pathname);
  if (commentsMatch?.[1]) {
    const story = findStoryByIdOrSlug(state, commentsMatch[1]);
    const viewerUnlock = getUnlockStateForViewer(state, story);
    const isUnlocked = viewerUnlock.unlockState === "UNLOCKED" || viewerUnlock.unlockState === "OWN";

    if (method === "GET") {
      const zone = query.get("zone") === "spoiler" ? "spoiler" : "public";
      if (zone === "spoiler" && !isUnlocked) {
        throw new SandboxApiError({ code: "STORY_LOCKED", httpStatus: 403 });
      }
      const wantSpoiler = zone === "spoiler";
      const items = state.comments.filter(
        (c) =>
          c.story_id === story.id &&
          c.status === "VISIBLE" &&
          c.is_spoiler_zone === wantSpoiler &&
          !state.blockedUsers.has(c.user_id),
      );
      return { items, next_cursor: null };
    }

    if (method === "POST") {
      const idempotencyKey = input.idempotencyKey?.trim();
      if (!idempotencyKey) {
        throw new SandboxApiError({ code: "IDEMPOTENCY_KEY_REQUIRED", httpStatus: 400 });
      }
      const cachedKey = `POST ${pathname}:${idempotencyKey}`;
      if (state.requestIdempotency.has(cachedKey)) {
        return state.requestIdempotency.get(cachedKey);
      }

      const isSpoilerZone = bodyRecord.is_spoiler_zone !== false;
      if (isSpoilerZone && !isUnlocked) {
        throw new SandboxApiError({ code: "STORY_LOCKED", httpStatus: 403 });
      }

      const rawCommentBody = typeof bodyRecord.body === "string" ? bodyRecord.body.normalize("NFC").trim() : "";
      if (
        rawCommentBody.length === 0 ||
        rawCommentBody.length > BUSINESS_RULES.COMMENT_MAX_CHARS
      ) {
        throw new SandboxApiError({ code: "VALIDATION_FAILED", httpStatus: 422 });
      }

      const issues = checkCommentHardRules(rawCommentBody);
      if (issues.length > 0) {
        throw new SandboxApiError({
          code: "CONTENT_RULE_VIOLATION",
          httpStatus: 422,
          details: { issues },
        });
      }

      const parentId = typeof bodyRecord.parent_id === "string" ? bodyRecord.parent_id : null;
      const createdComment: CommentItem = {
        id: generateUuidV4(),
        story_id: story.id,
        user_id: state.user.id,
        parent_id: parentId,
        body: rawCommentBody,
        is_spoiler_zone: isSpoilerZone,
        status: "VISIBLE",
        created_at: nowIso,
        author: {
          id: state.user.id,
          username: state.user.username,
          display_name: state.user.display_name,
          avatar_url: state.user.avatar_url,
          is_deleted: false,
        },
      };
      state.comments.unshift(createdComment);
      story.commentCount += 1;
      state.requestIdempotency.set(cachedKey, createdComment);
      return createdComment;
    }
  }

  const deleteCommentMatch = /^\/comments\/([^/]+)$/.exec(pathname);
  if (method === "DELETE" && deleteCommentMatch?.[1]) {
    const commentId = decodeURIComponent(deleteCommentMatch[1]);
    state.comments = state.comments.filter((c) => c.id !== commentId);
    return { ok: true };
  }

  const hideCommentMatch = /^\/comments\/([^/]+)\/hide$/.exec(pathname);
  if (method === "POST" && hideCommentMatch?.[1]) {
    const commentId = decodeURIComponent(hideCommentMatch[1]);
    state.comments = state.comments.filter((c) => c.id !== commentId);
    return { ok: true };
  }

  // --- Unlocks (Scan, GPS, Pocket Claim, Remote) ---
  if (method === "POST" && pathname === "/unlocks/scan-nearby") {
    const fix = validateGpsFixForSandbox(bodyRecord, nowMs);
    const usedToday = countFieldUnlocksToday(state, now);
    const remainingToday = Math.max(0, BUSINESS_RULES.DAILY_FREE_POCKET_LIMIT - usedToday);

    const nearby = state.stories
      .filter((s) => isStoryVisible(state, s))
      .map((s) => {
        const distanceM = haversineDistanceM(fix.lat, fix.lng, s.lat, s.lng);
        return { story: s, distanceM };
      })
      .filter(
        ({ story, distanceM }) =>
          distanceM <= story.unlockRadiusM + BUSINESS_RULES.GPS_ACCURACY_BUFFER_M,
      )
      .sort((a, b) => a.distanceM - b.distanceM)
      .slice(0, BUSINESS_RULES.SCAN_NEARBY_LIMIT)
      .map(({ story, distanceM }) => ({
        id: story.id,
        title: story.title,
        category: story.category,
        ward_display_name: story.wardDisplayName,
        place_label: story.placeLabel,
        unlock_radius_m: story.unlockRadiusM,
        distance_m: Math.round(distanceM),
      }));

    const scanRes: ScanNearbyResponse = {
      stories: nearby,
      remaining_today: remainingToday,
      pioneer_cell_open: false,
    };
    return scanRes;
  }

  if (method === "POST" && pathname === "/unlocks/gps") {
    const idempotencyKey = input.idempotencyKey?.trim();
    if (!idempotencyKey) {
      throw new SandboxApiError({ code: "IDEMPOTENCY_KEY_REQUIRED", httpStatus: 400 });
    }
    const cachedKey = `POST /unlocks/gps:${idempotencyKey}`;
    if (state.requestIdempotency.has(cachedKey)) {
      return state.requestIdempotency.get(cachedKey);
    }

    const fix = validateGpsFixForSandbox(bodyRecord, nowMs);
    const storyId = typeof bodyRecord.story_id === "string" ? bodyRecord.story_id : "";
    const story = findStoryByIdOrSlug(state, storyId);

    if (story.author.id === state.user.id) {
      const ownResult: UnlockResult = {
        story: { id: story.id, body: story.body, source_note: story.sourceNote },
        unlock_method: "OWN",
        stamp_label: null,
        already_unlocked: true,
      };
      state.requestIdempotency.set(cachedKey, ownResult);
      return ownResult;
    }

    const existingUnlock = state.unlocks.get(story.id);
    if (existingUnlock !== undefined) {
      const alreadyResult: UnlockResult = {
        story: { id: story.id, body: story.body, source_note: story.sourceNote },
        unlock_method: existingUnlock.method,
        stamp_label: existingUnlock.stampLabel,
        already_unlocked: true,
      };
      state.requestIdempotency.set(cachedKey, alreadyResult);
      return alreadyResult;
    }

    const requiredM = story.unlockRadiusM + BUSINESS_RULES.GPS_ACCURACY_BUFFER_M;
    const distanceM = haversineDistanceM(fix.lat, fix.lng, story.lat, story.lng);
    if (distanceM > requiredM) {
      throw new SandboxApiError({
        code: "OUT_OF_RANGE",
        httpStatus: 409,
        details: {
          distance_m: Math.round(distanceM),
          required_m: requiredM,
        },
      });
    }

    const usedToday = countFieldUnlocksToday(state, now);
    if (usedToday >= BUSINESS_RULES.DAILY_FREE_POCKET_LIMIT) {
      throw new SandboxApiError({
        code: "DAILY_LIMIT_REACHED",
        httpStatus: 429,
      });
    }

    const stampLabel = `Đã thu thập thực địa tại ${story.wardDisplayName} – ${formatVnStampDate(now)}`;
    state.unlocks.set(story.id, {
      storyId: story.id,
      method: "GPS_DIRECT",
      stampLabel,
      unlockedAt: nowIso,
      vnDate: getVietnamDateKey(now),
    });
    recordFieldStamp(state, story.provinceCode, nowIso);
    state.questEligible.add("WALK_BY_SCAN");

    const result: UnlockResult = {
      story: { id: story.id, body: story.body, source_note: story.sourceNote },
      unlock_method: "GPS_DIRECT",
      stamp_label: stampLabel,
      already_unlocked: false,
    };
    state.requestIdempotency.set(cachedKey, result);
    return result;
  }

  if (method === "POST" && pathname === "/unlocks/pocket-claim") {
    const idempotencyKey = input.idempotencyKey?.trim();
    if (!idempotencyKey) {
      throw new SandboxApiError({ code: "IDEMPOTENCY_KEY_REQUIRED", httpStatus: 400 });
    }
    const cachedKey = `POST /unlocks/pocket-claim:${idempotencyKey}`;
    if (state.requestIdempotency.has(cachedKey)) {
      return state.requestIdempotency.get(cachedKey);
    }

    const fix = validateGpsFixForSandbox(bodyRecord, nowMs);
    const storyIds = Array.isArray(bodyRecord.story_ids)
      ? bodyRecord.story_ids.filter((id): id is string => typeof id === "string")
      : [];

    if (storyIds.length === 0 || storyIds.length > BUSINESS_RULES.SCAN_NEARBY_LIMIT) {
      throw new SandboxApiError({ code: "VALIDATION_FAILED", httpStatus: 422 });
    }

    let usedToday = countFieldUnlocksToday(state, now);
    const claimed: string[] = [];
    const skipped: PocketClaimSkippedItem[] = [];

    for (const id of storyIds) {
      const story = state.stories.find((s) => s.id === id && isStoryVisible(state, s));
      if (!story) {
        skipped.push({ story_id: id, reason: "NOT_AVAILABLE" });
        continue;
      }
      if (state.unlocks.has(story.id) || story.author.id === state.user.id) {
        skipped.push({ story_id: id, reason: "ALREADY_UNLOCKED" });
        continue;
      }
      const distanceM = haversineDistanceM(fix.lat, fix.lng, story.lat, story.lng);
      if (distanceM > story.unlockRadiusM + BUSINESS_RULES.GPS_ACCURACY_BUFFER_M) {
        skipped.push({ story_id: id, reason: "OUT_OF_RANGE" });
        continue;
      }
      if (usedToday >= BUSINESS_RULES.DAILY_FREE_POCKET_LIMIT) {
        skipped.push({ story_id: id, reason: "DAILY_LIMIT" });
        continue;
      }

      const stampLabel = `Đã thu thập thực địa tại ${story.wardDisplayName} – ${formatVnStampDate(now)}`;
      state.unlocks.set(story.id, {
        storyId: story.id,
        method: "WALK_BY_POCKET",
        stampLabel,
        unlockedAt: nowIso,
        vnDate: getVietnamDateKey(now),
      });
      recordFieldStamp(state, story.provinceCode, nowIso);
      usedToday += 1;
      claimed.push(story.id);
    }

    if (claimed.length > 0) {
      state.questEligible.add("WALK_BY_SCAN");
    }

    const claimRes: PocketClaimResponse = {
      claimed,
      skipped,
      remaining_today: Math.max(0, BUSINESS_RULES.DAILY_FREE_POCKET_LIMIT - usedToday),
    };
    state.requestIdempotency.set(cachedKey, claimRes);
    return claimRes;
  }

  if (method === "POST" && pathname === "/unlocks/remote") {
    const idempotencyKey = input.idempotencyKey?.trim();
    if (!idempotencyKey) {
      throw new SandboxApiError({ code: "IDEMPOTENCY_KEY_REQUIRED", httpStatus: 400 });
    }
    const cachedKey = `POST /unlocks/remote:${idempotencyKey}`;
    if (state.requestIdempotency.has(cachedKey)) {
      return state.requestIdempotency.get(cachedKey);
    }

    const storyId = typeof bodyRecord.story_id === "string" ? bodyRecord.story_id : "";
    const story = findStoryByIdOrSlug(state, storyId);

    if (story.author.id === state.user.id) {
      const ownRes: RemoteUnlockResponse = {
        story: { id: story.id, body: story.body, source_note: story.sourceNote },
        unlock_method: "OWN",
        stamp_label: null,
        already_unlocked: true,
        balance: state.walletBalance,
      };
      state.requestIdempotency.set(cachedKey, ownRes);
      return ownRes;
    }

    const existing = state.unlocks.get(story.id);
    if (existing !== undefined) {
      const alreadyRes: RemoteUnlockResponse = {
        story: { id: story.id, body: story.body, source_note: story.sourceNote },
        unlock_method: existing.method,
        stamp_label: existing.stampLabel,
        already_unlocked: true,
        balance: state.walletBalance,
      };
      state.requestIdempotency.set(cachedKey, alreadyRes);
      return alreadyRes;
    }

    const walletRes = applySandboxWalletDelta(
      "UNLOCK_SPEND",
      -BUSINESS_RULES.UNLOCK_PRICE_DOM_LUA,
      idempotencyKey,
      { state, referenceType: "STORY", referenceId: story.id, now },
    );

    state.unlocks.set(story.id, {
      storyId: story.id,
      method: "DOM_LUA",
      stampLabel: null,
      unlockedAt: nowIso,
      vnDate: getVietnamDateKey(now),
    });
    input.onUserChanged?.(syncUserWallet(state));

    const res: RemoteUnlockResponse = {
      story: { id: story.id, body: story.body, source_note: story.sourceNote },
      unlock_method: "DOM_LUA",
      stamp_label: null,
      already_unlocked: false,
      balance: walletRes.balance,
    };
    state.requestIdempotency.set(cachedKey, res);
    return res;
  }

  // --- Quests ---
  if (method === "GET" && pathname === "/quests/daily") {
    return buildDailyQuestsPayload(state, now);
  }

  const claimQuestMatch = /^\/quests\/([^/]+)\/claim$/.exec(pathname);
  if (method === "POST" && claimQuestMatch?.[1]) {
    const questCode = decodeURIComponent(claimQuestMatch[1]);
    const idempotencyKey = input.idempotencyKey?.trim() || generateUuidV4();
    const cachedKey = `POST ${pathname}:${idempotencyKey}`;
    if (state.requestIdempotency.has(cachedKey)) {
      return state.requestIdempotency.get(cachedKey);
    }

    const rewardMap: Record<string, number> = {
      DAILY_CHECKIN: BUSINESS_RULES.QUEST_DAILY_CHECKIN_REWARD,
      READ_COMPLETE: BUSINESS_RULES.QUEST_READ_COMPLETE_REWARD,
      WALK_BY_SCAN: BUSINESS_RULES.QUEST_WALK_BY_SCAN_REWARD,
      SHARE_CARD: BUSINESS_RULES.QUEST_SHARE_CARD_REWARD,
    };
    const reward = rewardMap[questCode];
    if (reward === undefined) {
      throw new SandboxApiError({ code: "NOT_FOUND", httpStatus: 404 });
    }

    const claimedToday = state.questClaimsToday.get(questCode) ?? 0;
    if (claimedToday >= 1) {
      throw new SandboxApiError({ code: "QUEST_ALREADY_CLAIMED", httpStatus: 409 });
    }
    if (questCode !== "DAILY_CHECKIN" && !state.questEligible.has(questCode)) {
      throw new SandboxApiError({ code: "QUEST_NOT_ELIGIBLE", httpStatus: 409 });
    }

    const walletRes = applySandboxWalletDelta("QUEST_REWARD", reward, idempotencyKey, {
      state,
      referenceType: "QUEST",
      referenceId: questCode,
      now,
    });
    state.questClaimsToday.set(questCode, claimedToday + 1);

    let bonus: ClaimQuestResponse["bonus"];
    if (questCode === "DAILY_CHECKIN") {
      const today = getVietnamDateKey(now);
      state.streakCurrent = Math.min(
        BUSINESS_RULES.QUEST_STREAK_LENGTH_DAYS,
        state.streakCurrent + 1,
      );
      state.lastCheckinDate = today;

      if (state.streakCurrent >= BUSINESS_RULES.QUEST_STREAK_LENGTH_DAYS) {
        const streakWallet = applySandboxWalletDelta(
          "QUEST_REWARD",
          BUSINESS_RULES.QUEST_STREAK_7_REWARD,
          `${idempotencyKey}:streak7`,
          { state, referenceType: "QUEST", referenceId: "STREAK_7_BONUS", now },
        );
        bonus = {
          code: "STREAK_7_BONUS",
          reward_granted: streakWallet.appliedDelta,
          capped: streakWallet.capped,
        };
      }
    }

    input.onUserChanged?.(syncUserWallet(state));

    const claimResponse: ClaimQuestResponse = {
      reward_granted: walletRes.appliedDelta,
      capped: walletRes.capped,
      balance: state.walletBalance,
      streak: {
        current_streak: state.streakCurrent,
        target_streak: BUSINESS_RULES.QUEST_STREAK_LENGTH_DAYS,
        last_checkin_date: state.lastCheckinDate,
      },
      ...(bonus !== undefined ? { bonus } : {}),
    };
    state.requestIdempotency.set(cachedKey, claimResponse);
    return claimResponse;
  }

  // --- Reports & Analytics ---
  if (method === "POST" && pathname === "/reports") {
    const targetType = bodyRecord.target_type;
    const targetId = typeof bodyRecord.target_id === "string" ? bodyRecord.target_id : "";
    const reasonCode = typeof bodyRecord.reason_code === "string" ? bodyRecord.reason_code : "OTHER";
    let storyAutoHidden = false;
    let commentAutoHidden = false;

    if (targetType === "STORY" && reasonCode === "ABOUT_ME_OR_MY_PLACE") {
      const targetStory = state.stories.find((s) => s.id === targetId);
      if (targetStory) {
        targetStory.hiddenByUser = true;
        storyAutoHidden = true;
      }
    } else if (targetType === "COMMENT") {
      state.comments = state.comments.filter((c) => c.id !== targetId);
      commentAutoHidden = true;
    }

    return {
      id: generateUuidV4(),
      target_type: targetType,
      target_id: targetId,
      reason_code: reasonCode,
      status: "OPEN",
      story_auto_hidden: storyAutoHidden,
      comment_auto_hidden: commentAutoHidden,
      idempotent: false,
      created_at: nowIso,
    };
  }

  if (method === "POST" && pathname === "/analytics/events") {
    return { ok: true };
  }

  throw new SandboxApiError({
    code: "NOT_FOUND",
    httpStatus: 404,
  });
}
