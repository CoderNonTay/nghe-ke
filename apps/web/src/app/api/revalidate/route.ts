import { createHash, timingSafeEqual } from "node:crypto";
import { revalidatePath } from "next/cache";

const MAX_REVALIDATE_PATHS = 50;
const MAX_REVALIDATE_PATH_LENGTH = 200;
const ALLOWED_STORY_REVALIDATE_PATH = /^\/truyen\/[a-z0-9-]+(?:\/opengraph-image)?$/;
const STORY_PAGE_ONLY_REVALIDATE_PATH = /^\/truyen\/([a-z0-9-]+)$/;
const ALLOWED_PLACE_REVALIDATE_PATH = /^\/tinh\/[a-z0-9-]+(?:\/[a-z0-9-]+)?$/;
const VALID_SLUG_PATTERN = /^[a-z0-9-]+$/;

function expandStoryOpenGraphPaths(paths: readonly string[]): string[] {
  const expanded = new Set<string>();
  for (const path of paths) {
    expanded.add(path);
    const storyMatch = path.match(STORY_PAGE_ONLY_REVALIDATE_PATH);
    if (storyMatch?.[1]) {
      expanded.add(`/truyen/${storyMatch[1]}/opengraph-image`);
    }
  }
  return Array.from(expanded);
}

function isAllowedRevalidatePath(path: string): boolean {
  return (
    path.length > 0 &&
    path.length <= MAX_REVALIDATE_PATH_LENGTH &&
    (ALLOWED_STORY_REVALIDATE_PATH.test(path) || ALLOWED_PLACE_REVALIDATE_PATH.test(path))
  );
}

function safeSecretEqual(expected: string, provided: string): boolean {
  const expectedDigest = createHash("sha256").update(expected, "utf8").digest();
  const providedDigest = createHash("sha256").update(provided, "utf8").digest();
  return timingSafeEqual(expectedDigest, providedDigest);
}

function jsonResponse(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    },
  });
}

function extractValidatedPaths(
  payload: unknown,
): { ok: true; paths: string[] } | { ok: false; message: string } {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return { ok: false, message: "Thân yêu cầu JSON phải là một đối tượng hợp lệ." };
  }

  const obj = payload as Record<string, unknown>;
  const rawCandidates: string[] = [];

  if (obj.path !== undefined) {
    if (typeof obj.path !== "string") {
      return { ok: false, message: "Trường path phải là chuỗi ký tự hợp lệ." };
    }
    rawCandidates.push(obj.path.trim());
  }

  if (obj.slug !== undefined) {
    if (typeof obj.slug !== "string") {
      return { ok: false, message: "Trường slug phải là chuỗi ký tự hợp lệ." };
    }
    const slug = obj.slug.trim();
    if (!VALID_SLUG_PATTERN.test(slug)) {
      return {
        ok: false,
        message: "Trường slug chỉ chấp nhận ký tự thường [a-z0-9-].",
      };
    }
    rawCandidates.push(`/truyen/${slug}`);
  }

  if (obj.paths !== undefined) {
    if (!Array.isArray(obj.paths)) {
      return { ok: false, message: "Trường paths phải là một mảng các chuỗi đường dẫn." };
    }
    if (obj.paths.length > MAX_REVALIDATE_PATHS) {
      return {
        ok: false,
        message: `Mỗi yêu cầu chỉ cho phép làm mới tối đa ${MAX_REVALIDATE_PATHS} đường dẫn.`,
      };
    }
    for (const item of obj.paths) {
      if (typeof item !== "string") {
        return { ok: false, message: "Mọi phần tử trong mảng paths phải là chuỗi ký tự." };
      }
      rawCandidates.push(item.trim());
    }
  }

  if (rawCandidates.length === 0) {
    return { ok: false, message: "Cần cung cấp ít nhất một đường dẫn hợp lệ để làm mới." };
  }

  if (rawCandidates.length > MAX_REVALIDATE_PATHS) {
    return {
      ok: false,
      message: `Mỗi yêu cầu chỉ cho phép làm mới tối đa ${MAX_REVALIDATE_PATHS} đường dẫn.`,
    };
  }

  for (const path of rawCandidates) {
    if (!isAllowedRevalidatePath(path)) {
      return {
        ok: false,
        message:
          "Chỉ cho phép làm mới đường dẫn chữ thường /truyen/<slug>(/opengraph-image)? hoặc /tinh/<tinh>(/<phuong>)? (tối đa 200 ký tự).",
      };
    }
  }

  return { ok: true, paths: expandStoryOpenGraphPaths(rawCandidates) };
}

/**
 * Webhook nội bộ làm mới đệm ISR khi truyện đổi trạng thái (S6-01).
 * Fail-closed khi chưa cấu hình `WEB_REVALIDATE_SECRET`; so sánh hằng thời gian bằng `timingSafeEqual`.
 */
export async function POST(request: Request): Promise<Response> {
  const expectedSecret = process.env.WEB_REVALIDATE_SECRET?.trim() ?? "";
  const providedSecret = request.headers.get("x-revalidate-secret") ?? "";

  if (!expectedSecret || !providedSecret || !safeSecretEqual(expectedSecret, providedSecret)) {
    return jsonResponse(
      {
        error: {
          code: "UNAUTHENTICATED",
          message: "Khóa xác thực làm mới đệm không hợp lệ.",
          details: {},
        },
      },
      401,
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonResponse(
      {
        error: {
          code: "VALIDATION_FAILED",
          message: "Thân yêu cầu JSON không hợp lệ.",
          details: {},
        },
      },
      400,
    );
  }

  const validation = extractValidatedPaths(body);
  if (!validation.ok) {
    return jsonResponse(
      {
        error: {
          code: "VALIDATION_FAILED",
          message: validation.message,
          details: {},
        },
      },
      400,
    );
  }

  for (const path of validation.paths) {
    revalidatePath(path);
  }

  return jsonResponse({ ok: true, revalidated: validation.paths }, 200);
}
