import { randomUUID } from "node:crypto";
import {
  type BackfillEmbeddingCandidate,
  BUSINESS_RULES,
  type LeasedModerationJob,
  type ModerationAiOutput,
} from "@nghe-ke/shared";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  HttpWorkerApiClient,
  type WorkerApiClient,
  WorkerApiError,
} from "../src/api-client.js";
import {
  createDefaultOllamaClient,
  runWorkerCycle,
  startWorkerLoop,
  type WorkerCycleResult,
  type WorkerOllamaClient,
} from "../src/worker.js";

const SAMPLE_VECTOR = Array.from(
  { length: BUSINESS_RULES.EMBEDDING_DIMENSIONS },
  (_, i) => (i === 0 ? 1 : 0),
);

const CLEAN_SCORES: ModerationAiOutput = {
  detected_issues: [],
  privacy_defamation_risk: "LOW",
  safety_legal_score: 95,
  local_grounding_score: 86,
  ai_slop_fabrication_probability: 12,
  suggested_category: "CULTURE_HISTORY",
  suggested_origin_declaration: "ORAL_FOLKLORE",
  verdict: "APPROVE",
  reason_for_author: "Câu chuyện có chi tiết địa phương tốt và tuân thủ quy tắc cộng đồng.",
  note_for_moderator: "",
};

const SILENT_LOGGER: Pick<Console, "log" | "warn" | "error"> = {
  log: () => undefined,
  warn: () => undefined,
  error: () => undefined,
};

function makeLeasedJob(overrides: {
  jobId?: string;
  storyId?: string;
  title?: string;
  body?: string;
  wordCount?: number;
} = {}): LeasedModerationJob {
  return {
    job_id: overrides.jobId ?? randomUUID(),
    story_id: overrides.storyId ?? randomUUID(),
    attempts: 1,
    input: {
      title: overrides.title ?? "Chuyện xưa phố cổ bên sông",
      body:
        overrides.body ??
        "Chiều thu ven bờ sông Hoài, đèn lồng gỗ soi bóng xuống mặt nước yên bình quanh chợ cũ.",
      word_count: overrides.wordCount ?? 350,
      province_name: "Đà Nẵng",
      ward_display_name: "Phường Hội An",
      location_type: "FUZZY_ZONE",
      origin_declaration: "ORAL_FOLKLORE",
      category: "CULTURE_HISTORY",
      source_note: null,
      telemetry: {
        paste_ratio: 0.12,
        compose_minutes: 14,
        posts_24h: 1,
        provinces_24h: 1,
      },
    },
  };
}

function makeBackfillCandidate(overrides: {
  storyId?: string;
  title?: string;
  body?: string;
} = {}): BackfillEmbeddingCandidate {
  return {
    story_id: overrides.storyId ?? randomUUID(),
    title: overrides.title ?? "Truyện đã qua đường dự phòng cloud",
    body: overrides.body ?? "Nội dung bài đã được duyệt tay cần bổ sung vector bge-m3.",
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("@nghe-ke/moderator — S4-04 vòng lặp 2 pha (3 bước) VRAM-safe, Pha 2B Jev & bù embedding", () => {
  it("chạy đúng thứ tự: Pha 1 embed toàn lô → xả bge-m3 → Pha 2A + Pha 2B Jev (chỉ khi D1=APPROVE, gửi tier_flags) → xả LLM", async () => {
    const backfill = makeBackfillCandidate();
    const shortJob = makeLeasedJob({ title: "Bài ngắn 400 từ", wordCount: 400 });
    const longJob = makeLeasedJob({ title: "Bài dài 2.100 từ", wordCount: 2100 });

    const events: string[] = [];
    const seenChatBodies: Array<{
      model: string;
      logprobs?: boolean;
      top_logprobs?: number;
      options: { temperature: number; num_ctx: number; num_predict?: number };
      format?: { required?: string[] };
      messages: Array<{ role: string; content: string }>;
    }> = [];
    const seenSecretHeaders: string[] = [];
    const submittedPayloads: Array<{ job_id: string; tier_flags?: string[] }> = [];

    const fetchStub = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
      const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
      const headers = (init?.headers ?? {}) as Record<string, string>;
      const parsedBody = init?.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : {};

      if (url.endsWith("/internal/moderation-worker/lease-batch")) {
        seenSecretHeaders.push(headers["X-Worker-Secret-Key"] ?? "");
        events.push("api:lease-batch");
        return new Response(
          JSON.stringify({ jobs: [shortJob, longJob], backfill_embeddings: [backfill] }),
          { status: 200 },
        );
      }

      if (url.endsWith("/api/embed")) {
        const text = String(parsedBody.input ?? "");
        const tag = text.includes(backfill.title)
          ? "backfill"
          : text.includes(shortJob.input.title)
            ? "short"
            : "long";
        events.push(`ollama:embed:${String(parsedBody.model)}:${tag}`);
        return new Response(JSON.stringify({ embeddings: [SAMPLE_VECTOR] }), { status: 200 });
      }

      if (url.endsWith("/internal/moderation-worker/similarity")) {
        seenSecretHeaders.push(headers["X-Worker-Secret-Key"] ?? "");
        const storyId = String(parsedBody.story_id);
        const hasJobId = "job_id" in parsedBody;
        if (storyId === backfill.story_id) {
          expect(hasJobId).toBe(false);
          events.push("api:similarity:backfill");
          return new Response(JSON.stringify({ max_similarity: 0, top: [] }), { status: 200 });
        }
        if (storyId === shortJob.story_id) {
          expect(parsedBody.job_id).toBe(shortJob.job_id);
          events.push("api:similarity:short");
          return new Response(JSON.stringify({ max_similarity: 0.14, top: [] }), { status: 200 });
        }
        expect(parsedBody.job_id).toBe(longJob.job_id);
        events.push("api:similarity:long");
        return new Response(
          JSON.stringify({
            max_similarity: 0.95,
            top: [{ story_id: randomUUID(), similarity: 0.95 }],
          }),
          { status: 200 },
        );
      }

      if (url.endsWith("/api/generate")) {
        expect(parsedBody.keep_alive).toBe(0);
        events.push(`ollama:unload:${String(parsedBody.model)}:keep_alive=0`);
        return new Response(JSON.stringify({ done: true }), { status: 200 });
      }

      if (url.endsWith("/api/chat")) {
        const chatBody = parsedBody as {
          model: string;
          logprobs?: boolean;
          top_logprobs?: number;
          options: { temperature: number; num_ctx: number; num_predict?: number };
          format?: { required?: string[] };
          messages: Array<{ role: string; content: string }>;
        };
        seenChatBodies.push(chatBody);
        const lastMsg = chatBody.messages.at(-1)?.content ?? "";
        const tag = lastMsg.includes(shortJob.input.title) ? "short" : "long";
        if (chatBody.logprobs) {
          events.push(`ollama:jev:${chatBody.model}:${tag}:ctx=${chatBody.options.num_ctx}`);
          // Trả xác suất rủi ro cao cho shortJob để kiểm chứng worker gửi `tier_flags: ["calibration_uncertain"]`.
          return new Response(
            JSON.stringify({
              message: { content: "B" },
              prompt_eval_count: 420,
              logprobs: [
                {
                  token: "B",
                  logprob: Math.log(0.85),
                  top_logprobs: [
                    { token: "B", logprob: Math.log(0.85) },
                    { token: "A", logprob: Math.log(0.1) },
                    { token: "C", logprob: Math.log(0.05) },
                  ],
                },
              ],
            }),
            { status: 200 },
          );
        }
        events.push(`ollama:chat:${chatBody.model}:${tag}:ctx=${chatBody.options.num_ctx}`);
        return new Response(
          JSON.stringify({
            message: { content: JSON.stringify(CLEAN_SCORES) },
            prompt_eval_count: tag === "short" ? 2100 : 5400,
          }),
          { status: 200 },
        );
      }

      if (url.endsWith("/internal/moderation-worker/submit-result")) {
        seenSecretHeaders.push(headers["X-Worker-Secret-Key"] ?? "");
        const jobId = String(parsedBody.job_id);
        submittedPayloads.push({
          job_id: jobId,
          ...(Array.isArray(parsedBody.tier_flags) ? { tier_flags: parsedBody.tier_flags as string[] } : {}),
        });
        const tag = jobId === shortJob.job_id ? "short" : "long";
        events.push(`api:submit-result:${tag}`);
        return new Response(
          JSON.stringify({
            job_id: jobId,
            story_id: tag === "short" ? shortJob.story_id : longJob.story_id,
            decision: tag === "short" ? "REVIEW" : "REJECT",
            story_status: tag === "short" ? "PENDING_MODERATION" : "REJECTED",
          }),
          { status: 200 },
        );
      }

      throw new Error(`URL không mong đợi trong test: ${url}`);
    });

    vi.stubGlobal("fetch", fetchStub);

    const apiClient = new HttpWorkerApiClient({
      apiBaseUrl: "http://api.local:4000",
      sharedSecret: "secret-64-chars-test-key",
      fetchFn: fetchStub as unknown as typeof fetch,
    });
    const ollama = createDefaultOllamaClient("http://ollama.local:11434");

    const cycle = await runWorkerCycle({
      apiClient,
      ollama,
      workerId: "founder-gpu-node",
      embeddingModel: "bge-m3",
      llmModel: "ngheke-moderator",
      logger: SILENT_LOGGER,
    });

    expect(cycle).toEqual({
      leasedCount: 2,
      backfilledCount: 1,
      scoredCount: 2,
      submittedCount: 2,
      skippedTruncatedCount: 0,
      conflictCount: 0,
      failedCount: 0,
      hadWork: true,
    });

    // Kiểm tra CHÍNH XÁC thứ tự Pha 1 → xả bge-m3 → Pha 2A (short) → Pha 2B Jev (short, D1=APPROVE) →
    // submit-result (kèm tier_flags) → Pha 2A (long, max_similarity=0.95 → D1=REJECT nên BỎ QUA Pha 2B!) → xả LLM!
    expect(events).toEqual([
      "api:lease-batch",
      "ollama:embed:bge-m3:backfill",
      "api:similarity:backfill",
      "ollama:embed:bge-m3:short",
      "api:similarity:short",
      "ollama:embed:bge-m3:long",
      "api:similarity:long",
      "ollama:unload:bge-m3:keep_alive=0",
      "ollama:chat:ngheke-moderator:short:ctx=8192",
      "ollama:jev:ngheke-moderator:short:ctx=8192",
      "api:submit-result:short",
      "ollama:chat:ngheke-moderator:long:ctx=12288",
      "api:submit-result:long",
      "ollama:unload:ngheke-moderator:keep_alive=0",
    ]);

    // Kiểm tra mọi yêu cầu API đều mang đúng X-Worker-Secret-Key.
    expect(seenSecretHeaders.length).toBe(6);
    expect(seenSecretHeaders.every((h) => h === "secret-64-chars-test-key")).toBe(true);

    // Kiểm tra 3 lượt /api/chat: Pha 2A (short) → Pha 2B Jev (short, không format) → Pha 2A (long, bỏ qua Pha 2B vì trùng 0.95)
    expect(seenChatBodies).toHaveLength(3);
    expect(seenChatBodies[0]?.options).toEqual({ temperature: 0, num_ctx: 8192 });
    expect(seenChatBodies[0]?.format?.required).toHaveLength(10);
    expect(seenChatBodies[0]?.messages.at(-1)?.content).toContain("0.14");

    expect(seenChatBodies[1]?.logprobs).toBe(true);
    expect(seenChatBodies[1]?.top_logprobs).toBe(20);
    expect(seenChatBodies[1]?.format).toBeUndefined();
    expect(seenChatBodies[1]?.options).toEqual({ temperature: 0, num_ctx: 8192, num_predict: 1 });

    expect(seenChatBodies[2]?.options).toEqual({ temperature: 0, num_ctx: 12288 });
    expect(seenChatBodies[2]?.messages.at(-1)?.content).toContain("0.95");

    expect(submittedPayloads).toEqual([
      { job_id: shortJob.job_id, tier_flags: ["calibration_uncertain"] },
      { job_id: longJob.job_id },
    ]);
  });

  it("chặn nộp kết quả (KHÔNG gọi submit-result) khi prompt_eval_count > num_ctx - 512 và vẫn xử lý bài còn lại + xả VRAM", async () => {
    const truncatedJob = makeLeasedJob({ title: "Bài bị cắt ngữ cảnh", wordCount: 900 });
    const okJob = makeLeasedJob({ title: "Bài bình thường phía sau", wordCount: 400 });
    const submittedJobIds: string[] = [];
    const unloadedModels: string[] = [];

    const fetchStub = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
      const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
      const body = init?.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : {};

      if (url.endsWith("/internal/moderation-worker/lease-batch")) {
        return new Response(
          JSON.stringify({ jobs: [truncatedJob, okJob], backfill_embeddings: [] }),
          { status: 200 },
        );
      }
      if (url.endsWith("/api/embed")) {
        return new Response(JSON.stringify({ embeddings: [SAMPLE_VECTOR] }), { status: 200 });
      }
      if (url.endsWith("/internal/moderation-worker/similarity")) {
        return new Response(JSON.stringify({ max_similarity: 0.05, top: [] }), { status: 200 });
      }
      if (url.endsWith("/api/generate")) {
        unloadedModels.push(String(body.model));
        return new Response(JSON.stringify({ done: true }), { status: 200 });
      }
      if (url.endsWith("/api/chat")) {
        const msgs = body.messages as Array<{ content: string }>;
        const isTruncated = (msgs.at(-1)?.content ?? "").includes(truncatedJob.input.title);
        // 8192 - 512 = 7680 → 7800 vượt trần cắt ngữ cảnh!
        return new Response(
          JSON.stringify({
            message: { content: JSON.stringify(CLEAN_SCORES) },
            prompt_eval_count: isTruncated ? 7800 : 1900,
          }),
          { status: 200 },
        );
      }
      if (url.endsWith("/internal/moderation-worker/submit-result")) {
        submittedJobIds.push(String(body.job_id));
        return new Response(
          JSON.stringify({
            job_id: body.job_id,
            story_id: okJob.story_id,
            decision: "REVIEW",
            story_status: "PENDING_MODERATION",
          }),
          { status: 200 },
        );
      }
      throw new Error(`Unexpected URL: ${url}`);
    });
    vi.stubGlobal("fetch", fetchStub);

    const apiClient = new HttpWorkerApiClient({
      apiBaseUrl: "http://api.local:4000",
      sharedSecret: "secret-key",
      fetchFn: fetchStub as unknown as typeof fetch,
    });
    const ollama = createDefaultOllamaClient("http://ollama.local:11434");

    const summary = await runWorkerCycle({
      apiClient,
      ollama,
      logger: SILENT_LOGGER,
    });

    expect(summary.skippedTruncatedCount).toBe(1);
    expect(summary.submittedCount).toBe(1);
    expect(submittedJobIds).toEqual([okJob.job_id]);
    expect(submittedJobIds).not.toContain(truncatedJob.job_id);
    expect(unloadedModels).toEqual(["bge-m3", "ngheke-moderator"]);
  });

  it("xử lý an toàn ca biên: lô rỗng, chỉ có backfill, mock Ollama trả promptTokens sát trần, xung đột 409 và lỗi embed vẫn xả bge-m3", async () => {
    // 1. Hàng đợi trống: KHÔNG gọi Ollama hay xả VRAM thừa.
    const unloadEmpty = vi.fn(async () => undefined);
    const emptyRes = await runWorkerCycle({
      apiClient: {
        leaseBatch: vi.fn(async () => ({ jobs: [], backfill_embeddings: [] })),
        submitSimilarity: vi.fn(),
        submitResult: vi.fn(),
      },
      ollama: {
        embed: vi.fn(),
        score: vi.fn(),
        unload: unloadEmpty,
      },
      logger: SILENT_LOGGER,
    });
    expect(emptyRes.hadWork).toBe(false);
    expect(unloadEmpty).not.toHaveBeenCalled();

    // 2. Chỉ có backfill (không có job chấm điểm): chỉ chạy Pha 1 + xả bge-m3, KHÔNG nạp/xả LLM.
    const backfillOnly = makeBackfillCandidate();
    const scoreFn = vi.fn();
    const unloadBackfillOnly = vi.fn(async () => undefined);
    const bfSummary = await runWorkerCycle({
      apiClient: {
        leaseBatch: vi.fn(async () => ({ jobs: [], backfill_embeddings: [backfillOnly] })),
        submitSimilarity: vi.fn(async () => ({ max_similarity: 0, top: [] })),
        submitResult: vi.fn(),
      },
      ollama: {
        embed: vi.fn(async () => SAMPLE_VECTOR),
        score: scoreFn,
        unload: unloadBackfillOnly,
      },
      logger: SILENT_LOGGER,
    });
    expect(bfSummary.backfilledCount).toBe(1);
    expect(scoreFn).not.toHaveBeenCalled();
    expect(unloadBackfillOnly).toHaveBeenCalledTimes(1);
    expect(unloadBackfillOnly).toHaveBeenCalledWith("bge-m3");

    // 3. Lỗi embed ở bài 1, bài 2 trả promptTokens > 12288 - 512 (không tự ném lỗi), bài 3 nhận 409 khi submit-result.
    const jobFailEmbed = makeLeasedJob({ title: "Bài lỗi embed", wordCount: 300 });
    const jobLongTruncated = makeLeasedJob({ title: "Bài dài vượt trần", wordCount: 2200 });
    const jobConflict = makeLeasedJob({ title: "Bài hết hạn lease", wordCount: 500 });

    const submitMock = vi.fn(async (params: { jobId: string }) => {
      if (params.jobId === jobConflict.job_id) {
        throw new WorkerApiError(409, "/submit-result", "Lease expired");
      }
      return {
        job_id: params.jobId,
        story_id: jobConflict.story_id,
        decision: "REVIEW" as const,
        story_status: "PENDING_MODERATION" as const,
      };
    });
    const unloadEdge = vi.fn(async () => undefined);

    const apiMock: WorkerApiClient = {
      leaseBatch: vi.fn(async () => ({
        jobs: [jobFailEmbed, jobLongTruncated, jobConflict],
        backfill_embeddings: [],
      })),
      submitSimilarity: vi.fn(async () => ({ max_similarity: 0.1, top: [] })),
      submitResult: submitMock,
    };

    const ollamaMock: WorkerOllamaClient = {
      embed: vi.fn(async (text: string) => {
        if (text.includes(jobFailEmbed.input.title)) {
          throw new Error("bge-m3 timeout");
        }
        return SAMPLE_VECTOR;
      }),
      score: vi.fn(async (input) => ({
        output: CLEAN_SCORES,
        latencyMs: 1200,
        // 12288 - 512 = 11776 → 11800 phải bị worker chặn không gọi submitResult!
        promptTokens: input.title === jobLongTruncated.input.title ? 11800 : 2000,
        rawContent: JSON.stringify(CLEAN_SCORES),
      })),
      unload: unloadEdge,
    };

    const edgeSummary = await runWorkerCycle({
      apiClient: apiMock,
      ollama: ollamaMock,
      logger: SILENT_LOGGER,
    });

    expect(edgeSummary).toEqual({
      leasedCount: 3,
      backfilledCount: 0,
      scoredCount: 1,
      submittedCount: 0,
      skippedTruncatedCount: 1,
      conflictCount: 1,
      failedCount: 1,
      hadWork: true,
    });
    // submitResult CHỈ được gọi cho jobConflict (không gọi cho jobFailEmbed hay jobLongTruncated).
    expect(submitMock).toHaveBeenCalledTimes(1);
    expect(submitMock.mock.calls[0]?.[0].jobId).toBe(jobConflict.job_id);
    // Cả 2 pha đều xả VRAM đúng thứ tự.
    expect(unloadEdge.mock.calls).toEqual([["bge-m3"], ["ngheke-moderator"]]);
  });

  it("HttpWorkerApiClient tự gắn prefix /api/v1/internal/moderation-worker và không lặp /api/v1; startWorkerLoop ngủ backoff khi lỗi hoặc không có tiến triển", async () => {
    const calledUrls: string[] = [];
    const mockFetch = vi.fn(async (input: string | URL | Request) => {
      const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
      calledUrls.push(url);
      return new Response(JSON.stringify({ jobs: [], backfill_embeddings: [] }), { status: 200 });
    });

    const c1 = new HttpWorkerApiClient({
      apiBaseUrl: "https://api.ngheke.vn",
      sharedSecret: "secret-key",
      fetchFn: mockFetch as unknown as typeof fetch,
    });
    const c2 = new HttpWorkerApiClient({
      apiBaseUrl: "https://api.ngheke.vn/api/v1",
      sharedSecret: "secret-key",
      fetchFn: mockFetch as unknown as typeof fetch,
    });
    const c3 = new HttpWorkerApiClient({
      apiBaseUrl: "https://api.ngheke.vn/api/v1/",
      sharedSecret: "secret-key",
      fetchFn: mockFetch as unknown as typeof fetch,
    });

    await c1.leaseBatch({ workerId: "w1" });
    await c2.leaseBatch({ workerId: "w2" });
    await c3.leaseBatch({ workerId: "w3" });

    expect(calledUrls).toEqual([
      "https://api.ngheke.vn/api/v1/internal/moderation-worker/lease-batch",
      "https://api.ngheke.vn/api/v1/internal/moderation-worker/lease-batch",
      "https://api.ngheke.vn/api/v1/internal/moderation-worker/lease-batch",
    ]);

    // startWorkerLoop: ngủ backoff khi failedCount > 0 hoặc scoredCount + backfilledCount === 0 (chống tight loop 0ms).
    const ac = new AbortController();
    const sleeps: number[] = [];
    const scriptedCycles: WorkerCycleResult[] = [
      // 1. Có việc nhưng tất cả lỗi (failedCount > 0) → ngủ 1x (1000ms)
      {
        leasedCount: 1,
        backfilledCount: 0,
        scoredCount: 0,
        submittedCount: 0,
        skippedTruncatedCount: 0,
        conflictCount: 0,
        failedCount: 1,
        hadWork: true,
      },
      // 2. Có việc nhưng không chấm/backfill được bài nào (scored + backfilled === 0) → ngủ 2x (2000ms)
      {
        leasedCount: 1,
        backfilledCount: 0,
        scoredCount: 0,
        submittedCount: 0,
        skippedTruncatedCount: 1,
        conflictCount: 0,
        failedCount: 0,
        hadWork: true,
      },
      // 3. Có việc và thành công (failedCount === 0, scoredCount > 0) → KHÔNG ngủ và reset backoff
      {
        leasedCount: 1,
        backfilledCount: 0,
        scoredCount: 1,
        submittedCount: 1,
        skippedTruncatedCount: 0,
        conflictCount: 0,
        failedCount: 0,
        hadWork: true,
      },
      // 4. Lỗi lại sau khi reset → ngủ lại từ 1x (1000ms) rồi dừng
      {
        leasedCount: 1,
        backfilledCount: 0,
        scoredCount: 1,
        submittedCount: 0,
        skippedTruncatedCount: 0,
        conflictCount: 0,
        failedCount: 1,
        hadWork: true,
      },
    ];
    let idx = 0;

    await startWorkerLoop({
      idleSleepMs: 1_000,
      signal: ac.signal,
      pollFn: async () => {
        const next = scriptedCycles[idx++];
        if (!next) {
          ac.abort();
          return null;
        }
        return next;
      },
      sleepFn: async (ms) => {
        sleeps.push(ms);
        if (idx >= scriptedCycles.length) {
          ac.abort();
        }
      },
    });

    expect(sleeps).toEqual([1_000, 2_000, 1_000]);
  });
});
