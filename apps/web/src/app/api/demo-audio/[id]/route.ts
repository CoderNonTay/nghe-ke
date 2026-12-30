import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { resolve, sep } from "node:path";
import { Readable } from "node:stream";
import {
  DEFAULT_DEMO_AUDIO_DIR,
  DEMO_AUDIO_ALLOWLIST,
  DEMO_VOICE_CAST_ALT_FILES,
  FALLBACK_PILOT_AUDIO_DIR,
  isPilotEpisodeId,
  isV6HumanAudioId,
  isWspV5AudioId,
  STRICT_AUDIO_ID_REGEX,
  V6_HUMAN_AUDIO_DIR,
  V7_HUMAN_AUDIO_DIR,
  V8_HORROR_AUDIO_DIR,
  V9_STORY_AUDIO_DIR,
  V10_YOUTUBE_HORROR_AUDIO_DIR,
  WSP_V5_DEMO_AUDIO_DIR,
} from "../../../../components/demo/demo-audio-allowlist";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function isDemoAudioEnabled(env: Record<string, string | undefined> = process.env): boolean {
  return env.NODE_ENV !== "production" || env.ENABLE_DEMO_AUDIO === "true";
}

function hasExplicitLocalDirOverride(
  env: Record<string, string | undefined> = process.env,
): boolean {
  return Boolean(
    env.DEMO_AUDIO_DIR?.trim() ||
      env.DEMO_WSP_AUDIO_DIR?.trim() ||
      env.DEMO_V6_AUDIO_DIR?.trim() ||
      env.DEMO_V7_AUDIO_DIR?.trim() ||
      env.DEMO_V8_AUDIO_DIR?.trim() ||
      env.DEMO_V9_AUDIO_DIR?.trim() ||
      env.DEMO_V10_AUDIO_DIR?.trim(),
  );
}

function parseSingleByteRange(
  rangeHeader: string | null,
  totalBytes: number,
): { start: number; end: number } | "invalid" | null {
  if (!rangeHeader) return null;
  const match = /^bytes=(\d*)-(\d*)$/i.exec(rangeHeader.trim());
  if (!match) return "invalid";
  const [, rawStart, rawEnd] = match;
  if (!rawStart && !rawEnd) return "invalid";
  if (totalBytes <= 0) return "invalid";

  let start: number;
  let end: number;

  if (rawStart === "") {
    const suffixLength = Number.parseInt(rawEnd ?? "", 10);
    if (!Number.isSafeInteger(suffixLength) || suffixLength <= 0) return "invalid";
    start = Math.max(totalBytes - suffixLength, 0);
    end = totalBytes - 1;
  } else {
    start = Number.parseInt(rawStart ?? "", 10);
    end = rawEnd === "" ? totalBytes - 1 : Number.parseInt(rawEnd ?? "", 10);
    if (
      !Number.isSafeInteger(start) ||
      !Number.isSafeInteger(end) ||
      start < 0 ||
      start >= totalBytes ||
      end < start
    ) {
      return "invalid";
    }
    end = Math.min(end, totalBytes - 1);
  }

  return { start, end };
}

function resolveSafeAudioPath(baseDir: string, fileName: string): string | null {
  const resolvedDir = resolve(baseDir);
  const targetPath = resolve(resolvedDir, fileName);
  const safePrefix = resolvedDir.endsWith(sep) ? resolvedDir : `${resolvedDir}${sep}`;
  if (!targetPath.startsWith(safePrefix)) {
    return null;
  }
  return targetPath;
}

async function findExistingAudioFile(
  id: string,
  primaryFileName: string,
): Promise<{ path: string; size: number } | "invalid_path" | null> {
  const configuredDir = process.env.DEMO_AUDIO_DIR?.trim();
  const configuredWspDir = process.env.DEMO_WSP_AUDIO_DIR?.trim();
  const configuredV6Dir = process.env.DEMO_V6_AUDIO_DIR?.trim();
  const configuredV7Dir = process.env.DEMO_V7_AUDIO_DIR?.trim();
  const configuredV8Dir = process.env.DEMO_V8_AUDIO_DIR?.trim();
  const configuredV9Dir = process.env.DEMO_V9_AUDIO_DIR?.trim();
  const configuredV10Dir = process.env.DEMO_V10_AUDIO_DIR?.trim();
  const v7Dir = configuredV7Dir || V7_HUMAN_AUDIO_DIR;
  const v8Dir = configuredV8Dir || V8_HORROR_AUDIO_DIR;
  const v9Dir = configuredV9Dir || V9_STORY_AUDIO_DIR;
  const latestPriorityDirs = configuredV7Dir
    ? [configuredV7Dir]
    : configuredV8Dir
      ? [configuredV8Dir, v7Dir]
      : configuredV9Dir
        ? [configuredV9Dir, v8Dir, v7Dir]
        : [configuredV10Dir || V10_YOUTUBE_HORROR_AUDIO_DIR, v9Dir, v8Dir, v7Dir];
  const candidateFiles = DEMO_VOICE_CAST_ALT_FILES[id] ?? [primaryFileName];
  const candidateDirs = isV6HumanAudioId(id)
    ? configuredV6Dir
      ? [configuredV6Dir]
      : configuredDir
        ? [configuredDir]
        : [...latestPriorityDirs, V6_HUMAN_AUDIO_DIR]
    : isWspV5AudioId(id)
      ? configuredWspDir
        ? [configuredWspDir]
        : configuredDir
          ? [configuredDir]
          : [...latestPriorityDirs, WSP_V5_DEMO_AUDIO_DIR]
      : configuredDir
        ? [configuredDir]
        : isPilotEpisodeId(id)
          ? [...latestPriorityDirs, DEFAULT_DEMO_AUDIO_DIR, FALLBACK_PILOT_AUDIO_DIR]
          : [DEFAULT_DEMO_AUDIO_DIR];

  for (const dir of candidateDirs) {
    for (const fileName of candidateFiles) {
      const targetPath = resolveSafeAudioPath(dir, fileName);
      if (!targetPath) {
        return "invalid_path";
      }
      try {
        const info = await stat(targetPath);
        if (info.isFile()) {
          return { path: targetPath, size: info.size };
        }
      } catch (err) {
        const code = (err as NodeJS.ErrnoException | null)?.code;
        if (code !== "ENOENT" && code !== "ENOTDIR") {
          throw err;
        }
      }
    }
  }

  return null;
}

function buildNotFoundResponse(): Response {
  return Response.json(
    {
      error: {
        code: "AUDIO_NOT_FOUND",
        message: "Tệp bản mẫu âm thanh đang được hoàn thiện hoặc chưa có trên máy chủ.",
      },
    },
    { status: 404, headers: { "Cache-Control": "no-store" } },
  );
}

async function tryProxyUpstreamAudio(
  request: Request,
  id: string,
): Promise<Response | null> {
  const apiBase = process.env.NEXT_PUBLIC_API_BASE_URL?.trim();
  if (!apiBase) {
    return null;
  }

  const upstreamUrl = `${apiBase.replace(/\/+$/, "")}/audio/stream/${encodeURIComponent(id)}`;
  const forwardHeaders = new Headers();
  const rangeHeader = request.headers.get("range");
  if (rangeHeader) {
    forwardHeaders.set("range", rangeHeader);
  }

  try {
    const upstreamRes = await fetch(upstreamUrl, {
      method: "GET",
      headers: forwardHeaders,
      signal: AbortSignal.timeout(8000),
    });

    if (upstreamRes.status === 416) {
      const headers = new Headers();
      const contentRange = upstreamRes.headers.get("content-range");
      if (contentRange) headers.set("Content-Range", contentRange);
      headers.set("Accept-Ranges", "bytes");
      headers.set("Cache-Control", "no-store");
      return new Response(null, { status: 416, headers });
    }

    if (upstreamRes.status !== 200 && upstreamRes.status !== 206) {
      return null;
    }

    const headers = new Headers();
    headers.set("Content-Type", upstreamRes.headers.get("content-type") ?? "audio/mp4");
    const contentLength = upstreamRes.headers.get("content-length");
    if (contentLength) headers.set("Content-Length", contentLength);
    const contentRange = upstreamRes.headers.get("content-range");
    if (contentRange) headers.set("Content-Range", contentRange);
    headers.set("Accept-Ranges", upstreamRes.headers.get("accept-ranges") ?? "bytes");
    headers.set("Cache-Control", "private, max-age=300");

    return new Response(upstreamRes.body, {
      status: upstreamRes.status,
      headers,
    });
  } catch {
    return null;
  }
}

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
): Promise<Response> {
  if (!isDemoAudioEnabled()) {
    return Response.json(
      { error: { code: "NOT_FOUND", message: "Bản mẫu âm thanh chỉ mở trên môi trường thử nghiệm." } },
      { status: 404, headers: { "Cache-Control": "no-store" } },
    );
  }

  const { id } = await context.params;
  if (
    typeof id !== "string" ||
    !STRICT_AUDIO_ID_REGEX.test(id) ||
    !Object.hasOwn(DEMO_AUDIO_ALLOWLIST, id)
  ) {
    return Response.json(
      {
        error: {
          code: "INVALID_AUDIO_ID",
          message: "Mã âm thanh không nằm trong danh sách cho phép.",
        },
      },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  const primaryFileName = DEMO_AUDIO_ALLOWLIST[id];
  if (!primaryFileName) {
    return Response.json(
      { error: { code: "INVALID_AUDIO_ID", message: "Mã âm thanh không hợp lệ." } },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  try {
    const located = await findExistingAudioFile(id, primaryFileName);
    if (located === "invalid_path") {
      return Response.json(
        { error: { code: "INVALID_PATH", message: "Đường dẫn tệp không hợp lệ." } },
        { status: 400, headers: { "Cache-Control": "no-store" } },
      );
    }

    if (!located) {
      if (!hasExplicitLocalDirOverride()) {
        const proxied = await tryProxyUpstreamAudio(request, id);
        if (proxied) {
          return proxied;
        }
      }
      return buildNotFoundResponse();
    }

    const totalBytes = located.size;
    const rangeResult = parseSingleByteRange(request.headers.get("range"), totalBytes);
    if (rangeResult === "invalid") {
      return new Response(null, {
        status: 416,
        headers: {
          "Content-Range": `bytes */${totalBytes}`,
          "Accept-Ranges": "bytes",
          "Cache-Control": "no-store",
        },
      });
    }

    const contentType = located.path.endsWith(".wav") ? "audio/wav" : "audio/mp4";

    if (rangeResult) {
      const sliceLength = rangeResult.end - rangeResult.start + 1;
      const nodeStream = createReadStream(located.path, {
        start: rangeResult.start,
        end: rangeResult.end,
      });
      const webStream = Readable.toWeb(nodeStream) as ReadableStream<Uint8Array>;
      return new Response(webStream, {
        status: 206,
        headers: {
          "Content-Type": contentType,
          "Content-Length": String(sliceLength),
          "Content-Range": `bytes ${rangeResult.start}-${rangeResult.end}/${totalBytes}`,
          "Accept-Ranges": "bytes",
          "Cache-Control": "private, max-age=300",
        },
      });
    }

    const nodeStream = createReadStream(located.path);
    const webStream = Readable.toWeb(nodeStream) as ReadableStream<Uint8Array>;
    return new Response(webStream, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Content-Length": String(totalBytes),
        "Accept-Ranges": "bytes",
        "Cache-Control": "private, max-age=300",
      },
    });
  } catch {
    return Response.json(
      { error: { code: "AUDIO_READ_ERROR", message: "Không thể đọc tệp bản mẫu âm thanh." } },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}
