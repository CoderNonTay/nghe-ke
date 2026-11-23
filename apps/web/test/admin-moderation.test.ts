import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { ModerationFlagsPanel } from "../src/components/ModerationFlagsPanel";
import {
  buildSampleModerationQueue,
  fetchLiveAdminModerationQueue,
  minimumSafeFuzzyRadiusM,
  submitLiveAdminDecision,
} from "../src/lib/admin-moderation";

describe("@nghe-ke/web — Màn hình duyệt Web Admin hiển thị cờ Tầng 1 & Tầng 1b (TD-22)", () => {
  it("bài mẫu tính trực tiếp cờ Tầng 1b (SOVEREIGNTY, NAMED_PERSON) và luật Tầng 1 (P2 REJECT) từ @nghe-ke/shared", () => {
    const queue = buildSampleModerationQueue();
    expect(queue).toHaveLength(3);

    const sovereigntyStory = queue[0]!;
    expect(sovereigntyStory.tierFlags.tier1Issues).toHaveLength(0);
    expect(sovereigntyStory.tierFlags.sensitiveTopics.map((f) => f.topic)).toContain("SOVEREIGNTY");
    expect(sovereigntyStory.tierFlags.sensitiveTopics.map((f) => f.topic)).toContain("NAMED_PERSON");

    const violationStory = queue[1]!;
    expect(violationStory.tierFlags.tier1Issues.some((i) => i.code === "P2" && i.action === "REJECT")).toBe(true);
    expect(violationStory.tierFlags.sensitiveTopics.map((f) => f.topic)).toContain("DEFAMATION_RISK");
    expect(violationStory.tierFlags.sensitiveTopics.map((f) => f.topic)).toContain("MINOR_IDENTIFIED");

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

  it("minimumSafeFuzzyRadiusM tôn trọng biên an toàn tối thiểu max(200, offset + 50)", () => {
    expect(minimumSafeFuzzyRadiusM(80)).toBe(200);
    expect(minimumSafeFuzzyRadiusM(180)).toBe(230);
  });

  it("fetchLiveAdminModerationQueue và submitLiveAdminDecision gọi đúng endpoint /admin/moderation/* và ánh xạ đủ cờ Tầng 1/1b", async () => {
    const mockFetch = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
      const url = String(input);
      if (url.endsWith("/admin/moderation/queue")) {
        return new Response(JSON.stringify({ items: [{ job_id: "job-99" }] }), { status: 200 });
      }
      if (url.endsWith("/admin/moderation/jobs/job-99")) {
        return new Response(
          JSON.stringify({
            job_id: "job-99",
            story_id: "story-99",
            job_status: "SCORED",
            title: "Chuyện biển đảo",
            full_body_content: "Toàn văn bài viết.",
            province_name: "Khánh Hòa",
            ward_display_name: "Đặc khu Trường Sa",
            place_label: "Đảo Song Tử Tây",
            location_type: "PUBLIC_LANDMARK",
            origin_declaration: "REAL_HISTORICAL",
            category: "CULTURE_HISTORY",
            source_note: "Phóng sự 2025",
            word_count: 300,
            ai_model: "ngheke-moderator",
            ai_verdict: "APPROVE",
            system_decision: "REVIEW",
            ai_scores: null,
            max_similarity: 0.1,
            raw_location: { lat: 11.43, lng: 114.33 },
            display_location: { lat: 11.43, lng: 114.33, unlock_radius_m: 300 },
            tier_flags: {
              tier1_issues: [],
              sensitive_topics: [{ topic: "SOVEREIGNTY", watchCodes: ["L5"], hintVi: "Kiểm tra chủ quyền (L5)." }],
              behavior_flags: { high_paste: false, posts_24h: 1, provinces_24h: 1, multi_province_burst: false },
            },
            similar_stories: [],
            created_at: "2026-11-23T08:00:00.000Z",
          }),
          { status: 200 },
        );
      }
      if (url.endsWith("/admin/moderation/jobs/job-99/decision") && init?.method === "POST") {
        return new Response(
          JSON.stringify({ job_id: "job-99", story_id: "story-99", story_status: "PUBLISHED", ai_agreed: true }),
          { status: 201 },
        );
      }
      return new Response("Not Found", { status: 404 });
    });

    const items = await fetchLiveAdminModerationQueue("https://api.staging.ngheke.vn/", {
      fetchImpl: mockFetch as unknown as typeof fetch,
    });
    expect(items).toHaveLength(1);
    expect(items[0]!.tierFlags.sensitiveTopics[0]!.hintVi).toBe("Kiểm tra chủ quyền (L5).");

    const decision = await submitLiveAdminDecision(
      "https://api.staging.ngheke.vn",
      { jobId: "job-99", verdict: "APPROVE", note: "Đã kiểm tra hợp lệ." },
      { fetchImpl: mockFetch as unknown as typeof fetch },
    );
    expect(decision.story_status).toBe("PUBLISHED");
    expect(mockFetch).toHaveBeenCalledTimes(3);
  });
});
