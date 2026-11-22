import { BUSINESS_RULES } from "./business-rules.js";

export interface PreviewCutResult {
  previewText: string;
  previewWordCount: number;
  totalWordCount: number;
  estimatedReadingSeconds: number;
}

/**
 * Đếm từ tiếng Việt/Latin tách theo khoảng trắng chuẩn hóa.
 */
export function countWords(text: string): number {
  const normalized = text.trim();
  if (!normalized) return 0;
  return normalized.split(/\s+/).length;
}

/**
 * Cắt đoạn đọc thử miễn phí 20% tổng số từ, giới hạn trong [80, 300] từ,
 * ưu tiên ngắt đúng cuối câu (. ! ? …) hoặc cuối đoạn gần nhất mà không bao giờ vượt 300 từ.
 * Tham chiếu: PRD Mục 2.1 & docs/10 Mục 6.
 */
export function cutStoryPreview(fullBody: string): PreviewCutResult {
  const cleaned = fullBody.replace(/\r\n/g, "\n").trim();
  const tokens = cleaned ? cleaned.split(/\s+/) : [];
  const totalWordCount = tokens.length;

  const estimatedReadingSeconds = Math.max(
    1,
    Math.ceil((totalWordCount / BUSINESS_RULES.READING_SPEED_WPM) * 60),
  );

  if (totalWordCount === 0) {
    return {
      previewText: "",
      previewWordCount: 0,
      totalWordCount: 0,
      estimatedReadingSeconds: 0,
    };
  }

  const rawTarget = Math.round(totalWordCount * BUSINESS_RULES.PREVIEW_RATIO);
  const targetWords = Math.min(
    totalWordCount,
    Math.max(
      Math.min(BUSINESS_RULES.PREVIEW_MIN_WORDS, totalWordCount),
      Math.min(BUSINESS_RULES.PREVIEW_MAX_WORDS, rawTarget),
    ),
  );

  // Tìm ranh giới câu (. ! ? … hoặc xuống dòng) nằm trong khoảng [minWords, maxAllowedWords]
  // Chốt chặn bổ sung (docs/15): đoạn đọc thử không vượt 50% tổng độ dài truyện (với truyện >= 160 từ)
  const halfCap =
    totalWordCount >= BUSINESS_RULES.PREVIEW_MIN_WORDS * 2
      ? Math.floor(totalWordCount * BUSINESS_RULES.PREVIEW_MAX_STORY_FRACTION)
      : totalWordCount;
  const maxBound = Math.min(BUSINESS_RULES.PREVIEW_MAX_WORDS, halfCap, totalWordCount);
  const minBound = Math.min(BUSINESS_RULES.PREVIEW_MIN_WORDS, maxBound);

  // Duyệt từng vị trí từ trong văn bản gốc để giữ nguyên dấu xuống dòng
  const wordRegex = /\S+/g;
  const spans: Array<{ start: number; end: number; token: string }> = [];
  let match = wordRegex.exec(cleaned);
  while (match !== null) {
    spans.push({
      start: match.index,
      end: match.index + match[0].length,
      token: match[0],
    });
    match = wordRegex.exec(cleaned);
  }

  const isSentenceEnd = (wordIndex: number): boolean => {
    const span = spans[wordIndex];
    if (!span) return false;
    if (/[.!?…]["'”’)\]]*$/.test(span.token)) return true;
    const nextSpan = spans[wordIndex + 1];
    if (!nextSpan) return true;
    const between = cleaned.slice(span.end, nextSpan.start);
    return between.includes("\n");
  };

  let chosenCount = targetWords;
  let foundBoundary = false;

  // 1. Ưu tiên tìm cuối câu gần nhất tiến về phía trước nhưng không quá maxBound
  const forwardLimit = Math.min(maxBound, targetWords + 35);
  for (let i = targetWords - 1; i < forwardLimit; i++) {
    if (isSentenceEnd(i)) {
      chosenCount = i + 1;
      foundBoundary = true;
      break;
    }
  }

  // 2. Nếu chưa gặp cuối câu, lùi về phía sau nhưng không thấp hơn minBound
  if (!foundBoundary) {
    for (let i = targetWords - 2; i >= minBound - 1; i--) {
      if (isSentenceEnd(i)) {
        chosenCount = i + 1;
        foundBoundary = true;
        break;
      }
    }
  }

  chosenCount = Math.min(maxBound, Math.max(minBound, chosenCount));
  const lastSpan = spans[chosenCount - 1];
  let previewText = lastSpan ? cleaned.slice(0, lastSpan.end).trim() : cleaned;
  if (!foundBoundary && chosenCount < totalWordCount && !/[.!?…]$/.test(previewText)) {
    previewText = `${previewText}…`;
  }

  return {
    previewText,
    previewWordCount: countWords(previewText),
    totalWordCount,
    estimatedReadingSeconds,
  };
}
