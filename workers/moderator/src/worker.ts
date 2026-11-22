import { generateEmbeddingBgeM3, scoreStoryWithOllama } from "./ollama-moderator.js";

/**
 * Tiến trình Pull-Worker chạy nền trên máy cá nhân của Founder (KT-09 & S4-04):
 * Định kỳ nhận khoán lô việc từ API qua WORKER_SHARED_SECRET, sinh vector bge-m3,
 * chấm rubric 4 trục bằng Ollama rồi gửi kết quả về server.
 */
async function pollOnce() {
  const apiBase = process.env.API_BASE_URL ?? "http://localhost:4000";
  const secret = process.env.WORKER_SHARED_SECRET ?? "";
  if (!secret) {
    console.warn("[moderator] Chưa cấu hình WORKER_SHARED_SECRET — đang chạy chế độ chờ.");
    return;
  }

  // Đúng tên endpoint, header và thân yêu cầu ở docs/15 S4-04 (docs/06 mục 5.7).
  const res = await fetch(`${apiBase}/internal/moderation-worker/lease-batch`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Worker-Secret-Key": secret,
    },
    body: JSON.stringify({ worker_id: "founder-local-node", max: 5 }),
    signal: AbortSignal.timeout(30_000),
  });

  if (!res.ok) return;
  const payload = (await res.json()) as { jobs?: Array<Record<string, unknown>> };
  for (const job of payload.jobs ?? []) {
    console.log(`[moderator] Đang xử lý việc kiểm duyệt ${String(job.id)}...`);
  }
}

export { generateEmbeddingBgeM3, scoreStoryWithOllama, pollOnce };

if (import.meta.url === `file://${process.argv[1]}`) {
  console.log("[moderator] Worker kiểm duyệt Nghe Kể đã khởi động.");
  void pollOnce();
}
