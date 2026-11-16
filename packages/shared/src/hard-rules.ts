import type { LocationType, ViolationCode } from "./schemas.js";

export interface HardRuleIssue {
  code: ViolationCode;
  rule:
    | "PHONE_NUMBER"
    | "NATIONAL_ID"
    | "LICENSE_PLATE"
    | "SPECIFIC_ADDRESS_DEFAMATION"
    | "BANNED_KEYWORD";
  excerpt: string;
  suggestionVi: string;
}

const VN_PHONE_REGEX = /(?:\+84|84|0)(?:3|5|7|8|9)\d(?:[\s.-]?\d){7}\b/g;
const VN_CCCD_REGEX = /\b0\d{11}\b/g;
const VN_PLATE_REGEX = /\b\d{2}[A-ZĐ]{1,2}\d?[-.\s]?\d{3}[.\s]?\d{2}\b/gi;
const HOUSE_NUMBER_REGEX =
  /\b(?:số\s+nhà|nhà\s+số|căn\s+số|ki[- ]?ốt\s+số|tiệm\s+số)\s*\d+[A-Za-z0-9/]*\b/gi;
const NEGATIVE_RUMOR_KEYWORDS =
  /(?:ma\s+ám|treo\s+cổ|án\s+mạng|giết\s+người|lừa\s+đảo|trốn\s+nợ|ngoại\s+tình|bùa\s+ngải|chết\s+oan|quỷ\s+ám)/i;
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
  const combined = `${params.title}\n${params.body}`;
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
    for (const m of houseMatches) {
      issues.push({
        code: NEGATIVE_RUMOR_KEYWORDS.test(combined) ? "P2" : "P1",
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
      excerpt: m[0],
      suggestionVi: "Nghe Kể không cho phép mời gọi xem bói, cúng giải hạn thu tiền hoặc trục lợi mê tín.",
    });
  }

  return issues;
}
