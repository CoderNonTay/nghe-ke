import { BUSINESS_RULES } from "@nghe-ke/shared";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { AdminModerationWorkbench } from "../src/components/AdminModerationWorkbench";
import { ModerationFlagsPanel } from "../src/components/ModerationFlagsPanel";
import {
  buildSampleModerationQueue,
  CALIBRATION_FLAG_DESCRIPTIONS,
  fetchLiveAdminModerationJobDetail,
  fetchLiveAdminModerationQueue,
  isValidAdjustedFuzzyRadius,
  minimumSafeFuzzyRadiusM,
  submitLiveAdminDecision,
  suggestViolationCode,
  VIOLATION_CODE_OPTIONS,
} from "../src/lib/admin-moderation";

describe("@nghe-ke/web — Màn hình duyệt Web Admin hiển thị cờ Tầng 1 & Tầng 1b (TD-22 & TECH-P0-15)", () => {
  it("bài mẫu tính trực tiếp cờ Tầng 1b (SOVEREIGNTY, NAMED_PERSON) và luật Tầng 1 (P2 REJECT) từ @nghe-ke/shared", () => {
    const queue = buildSampleModerationQueue();
    expect(queue).toHaveLength(3);

    const sovereigntyStory = queue[0]!;
    expect(sovereigntyStory.tierFlags.tier1Issues).toHaveLength(0);
    expect(sovereigntyStory.tierFlags.sensitiveTopics.map((f) => f.topic)).toContain("SOVEREIGNTY");
    expect(sovereigntyStory.tierFlags.sensitiveTopics.map((f) => f.topic)).toContain("NAMED_PERSON");

    const violationStory = queue[1]!;
    expect(
      violationStory.tierFlags.tier1Issues.some((i) => i.code === "P2" && i.action === "REJECT"),
    ).toBe(true);
    expect(violationStory.tierFlags.sensitiveTopics.map((f) => f.topic)).toContain("DEFAMATION_RISK");
    expect(violationStory.tierFlags.sensitiveTopics.map((f) => f.topic)).toContain(
      "MINOR_IDENTIFIED",
    );

    const cleanStory = queue[2]!;
    expect(cleanStory.tierFlags.tier1Issues).toHaveLength(0);
    expect(cleanStory.tierFlags.sensitiveTopics).toHaveLength(0);
  });

  it("ModerationFlagsPanel render đầy đủ luật Tầng 1 (mã, action, đoạn trích) và cờ Tầng 1b kèm hintVi", () => {
    const sample = buildSampleModerationQueue()[1]!;
    const html = renderToStaticMarkup(
      ModerationFlagsPanel({
        tier1Issues: sample.tierFlags.tier1Issues,
        sensitiveTopics: sample.tierFlags.sensitiveTopics,
        behaviorFlags: sample.tierFlags.behaviorFlags,
        maxSimilarity: sample.maxSimilarity,
      }),
    );

    expect(html).toContain("Luật cứng Tầng 1");
    expect(html).toContain("REJECT · P2 · SPECIFIC_ADDRESS_DEFAMATION");
    expect(html).toContain("Cờ chủ đề nhạy cảm Tầng 1b");
    expect(html).toContain("DEFAMATION_RISK");
    expect(html).toContain("MINOR_IDENTIFIED");
    for (const flag of sample.tierFlags.sensitiveTopics) {
      expect(html).toContain(flag.hintVi);
    }
  });

  it("minimumSafeFuzzyRadiusM và isValidAdjustedFuzzyRadius cưỡng chế biên an toàn appliedOffsetM + FUZZY_SAFETY_MARGIN_M (50m)", () => {
    expect(minimumSafeFuzzyRadiusM(0)).toBe(BUSINESS_RULES.FUZZY_RADIUS_MIN_M);
    expect(minimumSafeFuzzyRadiusM(80)).toBe(BUSINESS_RULES.FUZZY_RADIUS_MIN_M);
    expect(minimumSafeFuzzyRadiusM(180)).toBe(180 + BUSINESS_RULES.FUZZY_SAFETY_MARGIN_M);
    expect(minimumSafeFuzzyRadiusM(480)).toBe(BUSINESS_RULES.FUZZY_RADIUS_MAX_M);

    expect(isValidAdjustedFuzzyRadius(220, 180)).toBe(false);
    expect(isValidAdjustedFuzzyRadius(230, 180)).toBe(true);
    expect(isValidAdjustedFuzzyRadius(510, 180)).toBe(false);
  });

  it("TECH-P0-15: fetchLiveAdminModerationQueue chỉ gọi đúng 1 request /queue (KHÔNG fan-out /jobs/:id), chỉ lazy-load 1 bài theo selectedId kèm appliedOffsetM thật & AbortController", async () => {
    const calledUrls: string[] = [];
    const seenSignals: Array<AbortSignal | null | undefined> = [];

    const mockFetch = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
      const url = String(input);
      calledUrls.push(url);
      seenSignals.push(init?.signal);

      if (url.endsWith("/admin/moderation/queue")) {
        return new Response(
          JSON.stringify({
            items: Array.from({ length: 10 }, (_, idx) => ({
              job_id: `job-${idx + 1}`,
              story_id: `story-${idx + 1}`,
              job_status: "SCORED",
              title: `Chuyện chờ duyệt số ${idx + 1}`,
              province_name: "Hà Nội",
              ward_display_name: "Phường Hoàn Kiếm",
              location_type: "FUZZY_ZONE",
              origin_declaration: "ORAL_FOLKLORE",
              category: "STREET_LIFE",
              word_count: 320,
              ai_model: "ngheke-moderator",
              ai_verdict: "APPROVE",
              system_decision: "REVIEW",
              max_similarity: 0.1,
              tier_flags: {
                tier1_issues: [],
                sensitive_topics: [
                  { topic: "SOVEREIGNTY", watchCodes: ["L5"], hintVi: "Kiểm tra chủ quyền (L5)." },
                ],
                behavior_flags: {
                  high_paste: false,
                  posts_24h: 1,
                  provinces_24h: 1,
                  multi_province_burst: false,
                },
              },
              created_at: "2026-11-23T08:00:00.000Z",
            })),
          }),
          { status: 200 },
        );
      }

      if (url.endsWith("/admin/moderation/jobs/job-3")) {
        return new Response(
          JSON.stringify({
            job_id: "job-3",
            story_id: "story-3",
            job_status: "SCORED",
            title: "Chuyện chờ duyệt số 3",
            full_body_content: "Toàn văn bài viết số 3.",
            province_name: "Hà Nội",
            ward_display_name: "Phường Hoàn Kiếm",
            place_label: "Khu vực phố cổ",
            location_type: "FUZZY_ZONE",
            origin_declaration: "ORAL_FOLKLORE",
            category: "STREET_LIFE",
            source_note: null,
            word_count: 320,
            ai_model: "ngheke-moderator",
            ai_verdict: "APPROVE",
            system_decision: "REVIEW",
            ai_scores: null,
            max_similarity: 0.1,
            raw_location: { lat: 21.0315, lng: 105.8522 },
            display_location: {
              lat: 21.0324,
              lng: 105.8511,
              unlock_radius_m: 300,
              applied_offset_m: 185,
            },
            tier_flags: {
              tier1_issues: [],
              sensitive_topics: [
                { topic: "SOVEREIGNTY", watchCodes: ["L5"], hintVi: "Kiểm tra chủ quyền (L5)." },
              ],
              behavior_flags: {
                high_paste: false,
                posts_24h: 1,
                provinces_24h: 1,
                multi_province_burst: false,
              },
            },
            similar_stories: [],
            created_at: "2026-11-23T08:00:00.000Z",
          }),
          { status: 200 },
        );
      }

      if (url.endsWith("/admin/moderation/jobs/job-3/decision") && init?.method === "POST") {
        return new Response(
          JSON.stringify({
            job_id: "job-3",
            story_id: "story-3",
            story_status: "PUBLISHED",
            ai_agreed: true,
          }),
          { status: 201 },
        );
      }

      return new Response("Not Found", { status: 404 });
    });

    // 1. Nạp danh sách 10 bài → CHỈ đúng 1 request `/queue`, 0 request `/jobs/:id`!
    const summaries = await fetchLiveAdminModerationQueue("https://api.staging.ngheke.vn/", {
      fetchImpl: mockFetch as unknown as typeof fetch,
    });
    expect(summaries).toHaveLength(10);
    expect(calledUrls).toEqual(["https://api.staging.ngheke.vn/admin/moderation/queue"]);

    // 2. Chỉ khi Admin chọn `job-3` → mới gọi 1 request `/jobs/job-3` kèm AbortSignal và đọc đúng `appliedOffsetM = 185`
    const controller = new AbortController();
    const detail = await fetchLiveAdminModerationJobDetail("https://api.staging.ngheke.vn/", "job-3", {
      fetchImpl: mockFetch as unknown as typeof fetch,
      signal: controller.signal,
    });
    expect(detail.displayLocation.appliedOffsetM).toBe(185);
    expect(minimumSafeFuzzyRadiusM(detail.displayLocation.appliedOffsetM)).toBe(235);
    expect(detail.tierFlags.sensitiveTopics[0]?.hintVi).toBe("Kiểm tra chủ quyền (L5).");
    expect(seenSignals[1]).toBe(controller.signal);

    // 3. Chặn gửi `adjustedRadiusM` thấp hơn `appliedOffsetM + 50m` (220 < 235) ngay ở client trước khi gọi API
    await expect(
      submitLiveAdminDecision(
        "https://api.staging.ngheke.vn",
        {
          jobId: "job-3",
          verdict: "APPROVE",
          note: "Thử bán kính vi phạm",
          adjustedRadiusM: 220,
          appliedOffsetM: detail.displayLocation.appliedOffsetM,
        },
        { fetchImpl: mockFetch as unknown as typeof fetch },
      ),
    ).rejects.toThrow("235 m");

    // 4. Bán kính hợp lệ (240 >= 235) → gửi thành công
    const decision = await submitLiveAdminDecision(
      "https://api.staging.ngheke.vn",
      {
        jobId: "job-3",
        verdict: "APPROVE",
        note: "Đã kiểm tra hợp lệ.",
        adjustedRadiusM: 240,
        appliedOffsetM: detail.displayLocation.appliedOffsetM,
      },
      { fetchImpl: mockFetch as unknown as typeof fetch },
    );
    expect(decision.story_status).toBe("PUBLISHED");
    expect(calledUrls).toEqual([
      "https://api.staging.ngheke.vn/admin/moderation/queue",
      "https://api.staging.ngheke.vn/admin/moderation/jobs/job-3",
      "https://api.staging.ngheke.vn/admin/moderation/jobs/job-3/decision",
    ]);
  });

  it("hỗ trợ proxy cùng origin /api/admin/moderation, dự phòng Haversine khi API thiếu applied_offset_m, và fail-closed khi isProductionUnconfigured=true", async () => {
    const calledUrls: string[] = [];
    const proxyFetch = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
      const url = String(input);
      calledUrls.push(url);
      if (url === "/api/admin/moderation/queue") {
        return new Response(
          JSON.stringify({
            items: [{ job_id: "job-proxy-1", title: "Chuyện qua proxy", province_name: "Hà Nội" }],
          }),
          { status: 200 },
        );
      }
      if (url === "/api/admin/moderation/jobs/job-proxy-1") {
        return new Response(
          JSON.stringify({
            job_id: "job-proxy-1",
            story_id: "story-proxy-1",
            job_status: "SCORED",
            title: "Chuyện qua proxy",
            full_body_content: "Toàn văn bài viết qua proxy cùng origin.",
            province_name: "Hà Nội",
            ward_display_name: "Phường Hoàn Kiếm",
            place_label: "Phố cổ",
            location_type: "FUZZY_ZONE",
            origin_declaration: "ORAL_FOLKLORE",
            category: "STREET_LIFE",
            source_note: null,
            word_count: 320,
            ai_model: "ngheke-moderator",
            ai_verdict: "APPROVE",
            system_decision: "REVIEW",
            ai_scores: null,
            max_similarity: 0.05,
            raw_location: { lat: 21.0315, lng: 105.8522 },
            display_location: { lat: 21.0328, lng: 105.8511, unlock_radius_m: 300 },
            tier_flags: { tier1_issues: [], sensitive_topics: [], behavior_flags: {} },
            similar_stories: [],
            created_at: "2026-11-24T08:00:00.000Z",
          }),
          { status: 200 },
        );
      }
      if (url === "/api/admin/moderation/jobs/job-proxy-1/decision" && init?.method === "POST") {
        return new Response(
          JSON.stringify({
            job_id: "job-proxy-1",
            story_id: "story-proxy-1",
            story_status: "PUBLISHED",
            ai_agreed: true,
          }),
          { status: 201 },
        );
      }
      return new Response("Not Found", { status: 404 });
    });

    const summaries = await fetchLiveAdminModerationQueue("/api/admin/moderation", {
      fetchImpl: proxyFetch as unknown as typeof fetch,
    });
    expect(summaries).toHaveLength(1);
    expect(summaries[0]?.title).toBe("Chuyện qua proxy");

    const detail = await fetchLiveAdminModerationJobDetail("/api/admin/moderation", "job-proxy-1", {
      fetchImpl: proxyFetch as unknown as typeof fetch,
    });
    // Haversine giữa (21.0315, 105.8522) và (21.0328, 105.8511) ~184m → không bao giờ bị gán cứng 0!
    expect(detail.displayLocation.appliedOffsetM).toBeGreaterThan(150);
    expect(minimumSafeFuzzyRadiusM(detail.displayLocation.appliedOffsetM)).toBeGreaterThan(200);

    const decision = await submitLiveAdminDecision(
      "/api/admin/moderation",
      { jobId: "job-proxy-1", verdict: "APPROVE", note: "Hợp lệ" },
      { fetchImpl: proxyFetch as unknown as typeof fetch },
    );
    expect(decision.story_status).toBe("PUBLISHED");
    expect(calledUrls).toEqual([
      "/api/admin/moderation/queue",
      "/api/admin/moderation/jobs/job-proxy-1",
      "/api/admin/moderation/jobs/job-proxy-1/decision",
    ]);

    const failClosedHtml = renderToStaticMarkup(
      React.createElement(AdminModerationWorkbench, {
        initialItems: [],
        apiBaseUrl: null,
        isProductionUnconfigured: true,
      }),
    );
    expect(failClosedHtml).toContain('role="alert"');
    expect(failClosedHtml).toContain("API_INTERNAL_BASE_URL");
    expect(failClosedHtml).not.toContain("Ngọn hải đăng trên đảo Song Tử Tây");
  });

  it("PS-01 & PS-03: hiển thị cờ Jev calibration_uncertain / fallback_uncalibrated và bắt buộc reason_code (P1..Q5) khi REVISE / REJECT", async () => {
    // 1. ModerationFlagsPanel render đủ 2 cờ leo thang Pha 2B kèm mô tả tiếng Việt
    const sample = buildSampleModerationQueue()[1];
    expect(sample).toBeDefined();
    if (!sample) return;

    const flagsHtml = renderToStaticMarkup(
      ModerationFlagsPanel({
        tier1Issues: sample.tierFlags.tier1Issues,
        sensitiveTopics: sample.tierFlags.sensitiveTopics,
        calibrationFlags: ["calibration_uncertain", "fallback_uncalibrated"],
        behaviorFlags: sample.tierFlags.behaviorFlags,
        maxSimilarity: null,
      }),
    );
    expect(flagsHtml).toContain("calibration_uncertain");
    expect(flagsHtml).toContain(CALIBRATION_FLAG_DESCRIPTIONS.calibration_uncertain);
    expect(flagsHtml).toContain("fallback_uncalibrated");
    expect(flagsHtml).toContain(CALIBRATION_FLAG_DESCRIPTIONS.fallback_uncalibrated);

    // 2. Workbench render <select id="admin-reason-code"> đủ 16 mã P1..Q5 và tự gợi ý mã đầu tiên
    expect(VIOLATION_CODE_OPTIONS).toHaveLength(16);
    expect(suggestViolationCode(sample)).toBe("P2");

    const workbenchHtml = renderToStaticMarkup(
      React.createElement(AdminModerationWorkbench, {
        initialItems: [sample],
        apiBaseUrl: null,
      }),
    );
    expect(workbenchHtml).toContain('id="admin-reason-code"');
    expect(workbenchHtml).toContain('for="admin-reason-code"');
    expect(workbenchHtml).toContain('value="P1"');
    expect(workbenchHtml).toContain('value="Q5"');

    // 3. Ánh xạ cờ Jev/fallback từ API và bắt buộc gửi `reason_code` khi REVISE/REJECT
    let capturedBody: Record<string, unknown> | null = null;
    const mockFetch = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
      const url = String(input);
      if (url.endsWith("/admin/moderation/jobs/job-jev-1")) {
        return new Response(
          JSON.stringify({
            job_id: "job-jev-1",
            story_id: "story-jev-1",
            job_status: "SCORED",
            title: "Truyện có cờ Jev",
            full_body_content: "Nội dung bài viết.",
            province_name: "Hà Nội",
            ward_display_name: "Phường Hoàn Kiếm",
            place_label: "Phố cổ",
            location_type: "FUZZY_ZONE",
            origin_declaration: "ORAL_FOLKLORE",
            category: "STREET_LIFE",
            source_note: null,
            word_count: 300,
            ai_model: "ngheke-moderator",
            ai_verdict: "APPROVE",
            system_decision: "REVIEW",
            ai_scores: null,
            max_similarity: 0.09,
            raw_location: { lat: 21.03, lng: 105.85 },
            display_location: { lat: 21.03, lng: 105.85, unlock_radius_m: 300, applied_offset_m: 120 },
            tier_flags: {
              tier1_issues: [],
              sensitive_topics: [],
              calibration_flags: ["calibration_uncertain"],
              is_fallback: true,
              behavior_flags: { high_paste: false, posts_24h: 1, provinces_24h: 1, multi_province_burst: false },
            },
            similar_stories: [],
            created_at: "2026-11-30T04:00:00.000Z",
          }),
          { status: 200 },
        );
      }
      if (url.endsWith("/admin/moderation/jobs/job-jev-1/decision") && init?.method === "POST") {
        capturedBody = JSON.parse(String(init.body ?? "{}")) as Record<string, unknown>;
        return new Response(
          JSON.stringify({
            job_id: "job-jev-1",
            story_id: "story-jev-1",
            story_status: "NEEDS_REVISION",
            ai_agreed: false,
          }),
          { status: 201 },
        );
      }
      return new Response("Not Found", { status: 404 });
    });

    const detail = await fetchLiveAdminModerationJobDetail("https://api.ngheke.vn", "job-jev-1", {
      fetchImpl: mockFetch as unknown as typeof fetch,
    });
    expect(detail.tierFlags.calibrationFlags).toEqual([
      "calibration_uncertain",
      "fallback_uncalibrated",
    ]);

    // Thiếu reasonCode khi REVISE / REJECT → chặn ngay ở client, KHÔNG gọi fetch
    await expect(
      submitLiveAdminDecision(
        "https://api.ngheke.vn",
        { jobId: "job-jev-1", verdict: "REVISE", note: "Cần bỏ số nhà." },
        { fetchImpl: mockFetch as unknown as typeof fetch },
      ),
    ).rejects.toThrow("P1..Q5");

    await expect(
      submitLiveAdminDecision(
        "https://api.ngheke.vn",
        { jobId: "job-jev-1", verdict: "REJECT", note: "Bôi nhọ cá nhân." },
        { fetchImpl: mockFetch as unknown as typeof fetch },
      ),
    ).rejects.toThrow("P1..Q5");

    // Có reasonCode chuẩn → gửi `reason_code: "P1"` đúng schema API
    const decision = await submitLiveAdminDecision(
      "https://api.ngheke.vn",
      { jobId: "job-jev-1", verdict: "REVISE", reasonCode: "P1", note: "Vui lòng bỏ số nhà." },
      { fetchImpl: mockFetch as unknown as typeof fetch },
    );
    expect(decision.story_status).toBe("NEEDS_REVISION");
    expect(capturedBody).toMatchObject({
      verdict: "REVISE",
      reason_code: "P1",
      note: "Vui lòng bỏ số nhà.",
    });
  });
});
