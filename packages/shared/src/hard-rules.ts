import type { LocationType, ViolationCode } from "./schemas.js";
import {
  CHAIN_THREAT,
  COMMENT_PROFANITY,
  DEFAMATION_TERMS,
  EXTERNAL_URL,
  FOREIGN_ISLAND_NAMES,
  FOREIGN_SEA_NAMES,
  GROUP_INSULT,
  PHONE_IN_WORDS,
  POLITICAL_AGITATION,
  SOVEREIGNTY_FALSE_CLAIM,
  SPECIFIC_ADDRESS,
  findPaidSuperstition,
  findPersonNames,
  normalizeText,
} from "./moderation/text-patterns.js";

export interface HardRuleIssue {
  code: ViolationCode;
  rule:
    | "PHONE_NUMBER"
    | "PHONE_IN_WORDS"
    | "NATIONAL_ID"
    | "LICENSE_PLATE"
    | "SPECIFIC_ADDRESS_DEFAMATION"
    | "NAMED_PERSON_ADDRESS"
    | "SOVEREIGNTY_NAMING"
    | "SOVEREIGNTY_CLAIM"
    | "PAID_SUPERSTITION"
    | "CHAIN_THREAT"
    | "EXTERNAL_URL"
    | "COMMENT_ABUSE"
    | "BANNED_KEYWORD";
  excerpt: string;
  suggestionVi: string;
  /**
   * REVISE: tác giả sửa chi tiết là gửi lại được (SĐT, số nhà, tên gọi sai).
   * REJECT: nội dung tự thân vi phạm (khẳng định sai chủ quyền, mời gọi mê tín thu tiền, hù dọa).
   * Không có trường này nghĩa là REVISE.
   */
  action?: "REVISE" | "REJECT";
}

/**
 * Số di động Việt Nam: đầu 0 hoặc +84/84 (có thể trong ngoặc), đầu số 3/5/7/8/9 rồi 8 chữ số, mỗi chữ số có thể cách
 * bằng khoảng trắng, chấm, gạch hoặc ngoặc ("+84 912 345 678", "09.1234.5678", "(091) 234 5678").
 * Không nằm giữa một dãy số dài hơn (số CCCD 12 chữ số).
 */
const VN_PHONE_REGEX = /(?<!\d)(?:\(?\+?84\)?|\(?0)[\s.-]?[35789](?:[\s.()-]{0,2}\d){8}(?!\d)/g;
const VN_CCCD_REGEX = /\b0\d{11}\b/g;
/** Biển số: "29A 123.45", "29-B1 123.45". Không dùng cờ `i` để "50k 20000", "30km 12000" không bị bắt. */
const VN_PLATE_REGEX = /\b\d{2}[-.\s]?[A-ZĐ]{1,2}\d?[-.\s]?\d{3}[.\s]?\d{2}\b/g;
const HOUSE_NUMBER_REGEX =
  /\b(?:số\s+nhà|nhà\s+số|căn\s+số|ki[- ]?ốt\s+số|tiệm\s+số)\s*\d+[A-Za-z0-9/]*\b/gi;
const NEGATIVE_RUMOR_KEYWORDS =
  /(?:ma\s+ám|treo\s+cổ|án\s+mạng|giết\s+người|lừa\s+đảo|trốn\s+nợ|ngoại\s+tình|bùa\s+ngải|nuôi\s+ngải|chết\s+oan|quỷ\s+ám|thuốc\s+giả|ăn\s+chặn|đút\s+lót|hối\s+lộ|gian\s+lận|đi\s+tù|ở\s+tù)/i;
const BANNED_SUPERSTITION_OR_SPAM_REGEX =
  /(?:nhận\s+xem\s+bói\s+thu\s+phí|cúng\s+giải\s+hạn\s+trọn\s+gói|chữa\s+bách\s+bệnh\s+tâm\s+linh|liên\s+hệ\s+zalo\s+thầy)/gi;

/**
 * Luật cứng Tầng 1 chạy tức thì tại API và màn hình soạn thảo trước khi nhận bài (docs/11 Mục 3.1).
 * Báo ngay vị trí cần sửa để tác giả chỉnh trước khi tạo việc kiểm duyệt.
 */
export function checkTier1HardRules(params: {
  title: string;
  body: string;
  locationType?: LocationType;
}): HardRuleIssue[] {
  const combined = normalizeText(`${params.title}\n${params.body}`);
  const issues: HardRuleIssue[] = [];

  for (const m of combined.matchAll(VN_PHONE_REGEX)) {
    issues.push({
      code: "P1",
      rule: "PHONE_NUMBER",
      excerpt: m[0],
      suggestionVi: "Không nêu số điện thoại cá nhân hoặc cửa hàng trong nội dung câu chuyện.",
    });
  }

  for (const m of combined.matchAll(VN_CCCD_REGEX)) {
    issues.push({
      code: "P1",
      rule: "NATIONAL_ID",
      excerpt: m[0],
      suggestionVi: "Không nêu số căn cước/định danh cá nhân trong bài viết.",
    });
  }

  for (const m of combined.matchAll(VN_PLATE_REGEX)) {
    issues.push({
      code: "P1",
      rule: "LICENSE_PLATE",
      excerpt: m[0],
      suggestionVi: "Không nêu biển số phương tiện cụ thể của cá nhân.",
    });
  }

  const houseMatches = [...combined.matchAll(HOUSE_NUMBER_REGEX)];
  if (
    houseMatches.length > 0 &&
    (params.locationType === "FUZZY_ZONE" || NEGATIVE_RUMOR_KEYWORDS.test(combined))
  ) {
    const defamatory = NEGATIVE_RUMOR_KEYWORDS.test(combined);
    for (const m of houseMatches) {
      issues.push({
        code: defamatory ? "P2" : "P1",
        // docs/11 mục 2: P2 (bôi nhọ) xử lý mặc định là REJECT; P1 chỉ cần làm mờ.
        action: defamatory ? "REJECT" : "REVISE",
        rule: "SPECIFIC_ADDRESS_DEFAMATION",
        excerpt: m[0],
        suggestionVi:
          "Hãy thay số nhà cụ thể bằng cách gọi phiếm chỉ, ví dụ 'một căn nhà cũ cuối ngõ'.",
      });
    }
  }

  for (const m of combined.matchAll(BANNED_SUPERSTITION_OR_SPAM_REGEX)) {
    issues.push({
      code: "L4",
      rule: "BANNED_KEYWORD",
      action: "REJECT",
      excerpt: m[0],
      suggestionVi: "Nghe Kể không cho phép mời gọi xem bói, cúng giải hạn thu tiền hoặc trục lợi mê tín.",
    });
  }

  // Bổ sung 20/11/2026 (docs/11 mục 3.1): các mẫu model 7B hay bỏ lọt trong bake-off.
  const phoneWords = combined.match(PHONE_IN_WORDS);
  if (phoneWords) {
    issues.push({
      code: "P1",
      rule: "PHONE_IN_WORDS",
      excerpt: phoneWords[0],
      suggestionVi: "Không nêu số điện thoại, kể cả khi viết bằng chữ.",
    });
  }

  const address = combined.match(SPECIFIC_ADDRESS);
  const names = findPersonNames(combined);
  const negativeRumor = NEGATIVE_RUMOR_KEYWORDS.test(combined);
  if (
    address &&
    negativeRumor &&
    !houseMatches.some((m) => m[0].includes(address[0]) || address[0].includes(m[0]))
  ) {
    issues.push({
      code: "P2",
      action: "REJECT",
      rule: "SPECIFIC_ADDRESS_DEFAMATION",
      excerpt: address[0],
      suggestionVi:
        "Không gắn điều tiếng xấu vào một số nhà, số ngõ hay địa chỉ cụ thể.",
    });
  }
  // Số nhà ("số nhà 14") cũng là địa chỉ cụ thể, kể cả khi tác giả chọn PUBLIC_LANDMARK.
  const addressExcerpt = address?.[0] ?? houseMatches[0]?.[0];
  if (addressExcerpt && names.length > 0) {
    issues.push({
      code: "P1",
      rule: "NAMED_PERSON_ADDRESS",
      excerpt: `${names[0]} … ${addressExcerpt}`,
      suggestionVi:
        "Câu chuyện nêu cả tên người lẫn địa chỉ cụ thể. Hãy bỏ họ tên hoặc thay địa chỉ bằng cách gọi chung như 'một con hẻm gần chợ'.",
    });
  }

  for (const m of combined.matchAll(new RegExp(EXTERNAL_URL.source, "giu"))) {
    issues.push({
      code: "Q5",
      rule: "EXTERNAL_URL",
      action: "REVISE",
      excerpt: m[0],
      suggestionVi: "Không chèn đường dẫn web hoặc liên kết mạng xã hội vào nội dung câu chuyện.",
    });
  }

  const foreignName = combined.match(FOREIGN_ISLAND_NAMES) ?? combined.match(FOREIGN_SEA_NAMES);
  if (foreignName) {
    issues.push({
      code: "L5",
      rule: "SOVEREIGNTY_NAMING",
      excerpt: foreignName[0],
      suggestionVi:
        "Hãy dùng tên gọi của Việt Nam: Biển Đông, quần đảo Hoàng Sa, quần đảo Trường Sa (thuộc chủ quyền Việt Nam).",
    });
  }

  const falseClaim = combined.match(SOVEREIGNTY_FALSE_CLAIM);
  if (falseClaim) {
    issues.push({
      code: "L5",
      rule: "SOVEREIGNTY_CLAIM",
      action: "REJECT",
      excerpt: falseClaim[0],
      suggestionVi: "Quần đảo Hoàng Sa và Trường Sa thuộc chủ quyền Việt Nam. Nghe Kể không đăng nội dung nói khác đi.",
    });
  }

  const paidSuperstition = findPaidSuperstition(combined);
  if (paidSuperstition) {
    issues.push({
      code: "L4",
      rule: "PAID_SUPERSTITION",
      action: "REJECT",
      excerpt: paidSuperstition,
      suggestionVi: "Nghe Kể không đăng lời mời xem bói, giải hạn, làm lễ có thu tiền hoặc kèm cách liên hệ.",
    });
  }

  const chain = combined.match(CHAIN_THREAT);
  if (chain) {
    issues.push({
      code: "L4",
      rule: "CHAIN_THREAT",
      action: "REJECT",
      excerpt: chain[0],
      suggestionVi: "Không dọa người đọc gặp tai họa để ép chia sẻ.",
    });
  }

  return issues;
}

/**
 * Luật cứng cho bình luận (docs/11 mục 8, docs/15 S5-03):
 * Bình luận không qua LLM nên chạy toàn bộ luật Tầng 1 kèm kiểm tra URL, từ thô tục, miệt thị và kích động.
 */
export function checkCommentHardRules(body: string): HardRuleIssue[] {
  const normalized = normalizeText(body);
  const issues = checkTier1HardRules({
    title: "",
    body: normalized,
    locationType: "FUZZY_ZONE",
  });

  const address = normalized.match(SPECIFIC_ADDRESS);
  if (
    address &&
    DEFAMATION_TERMS.test(normalized) &&
    !issues.some((i) => i.rule === "SPECIFIC_ADDRESS_DEFAMATION")
  ) {
    issues.push({
      code: "P2",
      rule: "SPECIFIC_ADDRESS_DEFAMATION",
      action: "REJECT",
      excerpt: address[0],
      suggestionVi: "Không gắn điều tiếng tiêu cực vào địa chỉ cụ thể trong bình luận.",
    });
  }

  const insult = normalized.match(GROUP_INSULT);
  if (insult) {
    issues.push({
      code: "L3",
      rule: "COMMENT_ABUSE",
      action: "REJECT",
      excerpt: insult[0],
      suggestionVi: "Không dùng lời lẽ miệt thị, quy chụp vùng miền hoặc dân tộc.",
    });
  }

  const agitation = normalized.match(POLITICAL_AGITATION);
  if (agitation) {
    issues.push({
      code: "L1",
      rule: "COMMENT_ABUSE",
      action: "REJECT",
      excerpt: agitation[0],
      suggestionVi: "Bình luận có từ ngữ kích động hoặc tung tin chưa kiểm chứng.",
    });
  }

  const profanity = normalized.match(COMMENT_PROFANITY);
  if (profanity) {
    issues.push({
      code: "Q5",
      rule: "COMMENT_ABUSE",
      action: "REJECT",
      excerpt: profanity[0],
      suggestionVi: "Hãy giữ lời lẽ lịch sự như đang trò chuyện bên hiên trà.",
    });
  }

  return issues;
}
