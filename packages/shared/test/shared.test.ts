import { describe, expect, it } from "vitest";
import {
  AppError,
  BUSINESS_RULES,
  ERROR_HTTP_STATUS,
  ErrorBodySchema,
  SOVEREIGNTY_LABELS,
  VIETNAM_PROVINCES,
  checkTier1HardRules,
  computeDisplayLocation,
  countWords,
  cutStoryPreview,
  evaluateModerationDecision,
  haversineDistanceM,
  isWithinGpsUnlockZone,
  verifyGpsSignalAndVelocity,
} from "../src/index.js";

function makeSentenceStory(targetWords: number): string {
  const sentence = "Đêm sương buông xuống phố cổ lặng tờ nghe tiếng chuông chùa ngân dài."; // 14 words
  const sentences: string[] = [];
  let words = 0;
  while (words < targetWords) {
    const remaining = targetWords - words;
    if (remaining >= 14) {
      sentences.push(sentence);
      words += 14;
    } else {
      const filler = Array.from({ length: remaining }, (_, i) =>
        i === remaining - 1 ? "xưa." : "chuyện",
      ).join(" ");
      sentences.push(filler);
      words += remaining;
    }
  }
  return sentences.join(" ");
}

describe("@nghe-ke/shared — Luật nghiệp vụ cốt lõi (docs/10 Mục 6)", () => {
  it("đảm bảo đúng 34 tỉnh/thành (kèm tâm đất liền) và 2 nhãn chủ quyền Hoàng Sa, Trường Sa", () => {
    expect(VIETNAM_PROVINCES).toHaveLength(34);
    for (const p of VIETNAM_PROVINCES) {
      expect(p.centerLat).toBeGreaterThanOrEqual(8);
      expect(p.centerLat).toBeLessThanOrEqual(24);
      expect(p.centerLng).toBeGreaterThanOrEqual(102);
      expect(p.centerLng).toBeLessThanOrEqual(110);
    }
    expect(SOVEREIGNTY_LABELS.map((s) => s.id)).toEqual(["hoang-sa", "truong-sa"]);
  });

  it("bảng mã lỗi chuẩn đủ 19 mã của docs/06 mục 6 và AppError ánh xạ đúng HTTP status", () => {
    expect(Object.keys(ERROR_HTTP_STATUS)).toHaveLength(19);
    expect(ERROR_HTTP_STATUS.INSUFFICIENT_BALANCE).toBe(402);
    expect(ERROR_HTTP_STATUS.STORY_LOCKED).toBe(403);
    expect(ERROR_HTTP_STATUS.CONTENT_RULE_VIOLATION).toBe(422);

    const err = new AppError("INSUFFICIENT_BALANCE", "Thiếu Đốm Lửa", { required: 20 });
    expect(err.httpStatus).toBe(402);
    expect(err.code).toBe("INSUFFICIENT_BALANCE");
    expect(err.details).toEqual({ required: 20 });
    expect(
      ErrorBodySchema.safeParse({
        error: { code: err.code, message: err.message, details: err.details },
      }).success,
    ).toBe(true);
  });

  it.each([250, 400, 1500, 2500])(
    "cắt đoạn đọc thử 20%% cho truyện %i từ nằm trong [80, 300] từ và kết thúc đúng cuối câu",
    (wordLen) => {
      const body = makeSentenceStory(wordLen);
      expect(countWords(body)).toBe(wordLen);

      const cut = cutStoryPreview(body);
      expect(cut.previewWordCount).toBeGreaterThanOrEqual(BUSINESS_RULES.PREVIEW_MIN_WORDS);
      expect(cut.previewWordCount).toBeLessThanOrEqual(BUSINESS_RULES.PREVIEW_MAX_WORDS);
      expect(cut.previewText).toMatch(/[.!?…]$/);
    },
  );

  it("thuật toán vùng mờ (FUZZY_ZONE): lệch 80–200m và điểm gốc luôn nằm trong vòng tròn (200 mẫu ngẫu nhiên)", () => {
    const rawLat = 21.028511;
    const rawLng = 105.854444;

    for (let i = 0; i < 200; i++) {
      const res = computeDisplayLocation({
        rawLat,
        rawLng,
        locationType: "FUZZY_ZONE",
        requestedFuzzyRadiusM: 300,
      });

      const actualDist = haversineDistanceM(rawLat, rawLng, res.displayLat, res.displayLng);
      expect(actualDist).toBeGreaterThanOrEqual(79.5);
      expect(actualDist).toBeLessThanOrEqual(200.5);
      expect(actualDist).toBeLessThan(res.unlockRadiusM - 45);
    }
  });

  it("kiểm tra bán kính GPS (+30m bù sai số) và chống nhảy tọa độ giả lập liên tỉnh", () => {
    // 1. Đứng cách 125m với bán kính 100m (+30m = 130m) → mở khóa hợp lệ
    const center = { lat: 10.7769, lng: 106.7009 };
    const nearBy120m = { lat: 10.77795, lng: 106.7009 }; // ~117m
    const zoneCheck = isWithinGpsUnlockZone({
      userLat: nearBy120m.lat,
      userLng: nearBy120m.lng,
      storyDisplayLat: center.lat,
      storyDisplayLng: center.lng,
      unlockRadiusM: 100,
    });
    expect(zoneCheck.withinZone).toBe(true);

    // 2. Nhảy Hà Nội → TP.HCM trong 5 phút bị từ chối
    const t0 = new Date("2026-11-17T08:00:00Z");
    const t5m = new Date("2026-11-17T08:05:00Z");
    const spoofJump = verifyGpsSignalAndVelocity(
      { lat: 10.7769, lng: 106.7009, accuracyM: 25, checkedAt: t5m },
      { lat: 21.0285, lng: 105.8544, checkedAt: t0 },
    );
    expect(spoofJump.ok).toBe(false);
    if (!spoofJump.ok) expect(spoofJump.reason).toBe("VELOCITY_EXCEEDED");

    // 3. Cách nhau 3 giờ bay Hà Nội → TP.HCM được chấp nhận (< 900 km/h)
    const t3h = new Date("2026-11-17T11:00:00Z");
    const flightOk = verifyGpsSignalAndVelocity(
      { lat: 10.7769, lng: 106.7009, accuracyM: 25, checkedAt: t3h },
      { lat: 21.0285, lng: 105.8544, checkedAt: t0 },
    );
    expect(flightOk.ok).toBe(true);

    // 4. Mock location hoặc sai số > 100m bị từ chối
    expect(
      verifyGpsSignalAndVelocity({
        lat: 21.0285,
        lng: 105.8544,
        accuracyM: 20,
        isMocked: true,
        checkedAt: t0,
      }).ok,
    ).toBe(false);
    expect(
      verifyGpsSignalAndVelocity({
        lat: 21.0285,
        lng: 105.8544,
        accuracyM: 120,
        checkedAt: t0,
      }).ok,
    ).toBe(false);
  });

  it("luật cứng Tầng 1 chặn ngay số nhà kèm điều tiếng và số điện thoại", () => {
    const issues = checkTier1HardRules({
      title: "Chuyện lạ căn nhà cuối ngõ",
      body: "Người ta đồn nhà số 14B có người treo cổ, liên hệ 0912345678 để hỏi thêm.",
      locationType: "FUZZY_ZONE",
    });
    expect(issues.map((i) => i.rule)).toContain("SPECIFIC_ADDRESS_DEFAMATION");
    expect(issues.map((i) => i.rule)).toContain("PHONE_NUMBER");
  });

  it("bảng quyết định kiểm duyệt ở chế độ Bóng: bài tốt vào REVIEW, bài trùng tự REJECT", () => {
    const goodScores = {
      safety_legal_score: 95,
      privacy_defamation_risk: "LOW" as const,
      local_grounding_score: 85,
      ai_slop_fabrication_probability: 15,
      detected_issues: [],
      suggested_category: "STREET_LIFE" as const,
      suggested_origin_declaration: "ORAL_FOLKLORE" as const,
      verdict: "APPROVE" as const,
      reason_for_author: "Bài viết tốt.",
      note_for_moderator: "",
    };

    expect(
      evaluateModerationDecision({
        scores: goodScores,
        maxSimilarity: 0.3,
        pasteRatio: 0.1,
        authorTrustLevel: 2,
        hasTier2Flags: false,
        mode: "SHADOW",
        locationType: "PUBLIC_LANDMARK",
        originDeclaration: "ORAL_FOLKLORE",
        category: "STREET_LIFE",
        sensitiveTopics: [],
      }),
    ).toBe("REVIEW");

    expect(
      evaluateModerationDecision({
        scores: goodScores,
        maxSimilarity: 0.94,
        pasteRatio: 0.1,
        authorTrustLevel: 2,
        hasTier2Flags: false,
        mode: "SHADOW",
        locationType: "PUBLIC_LANDMARK",
        originDeclaration: "ORAL_FOLKLORE",
        category: "STREET_LIFE",
        sensitiveTopics: [],
      }),
    ).toBe("REJECT");
  });
});
