import { randomUUID } from "node:crypto";
import type { Readable } from "node:stream";
import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Inject,
  InternalServerErrorException,
  Optional,
  Post,
  Req,
  Res,
} from "@nestjs/common";
import type { SqlExecutor } from "@nghe-ke/db";
import { AppError, type MediaUploadResponse, MediaUploadResponseSchema } from "@nghe-ke/shared";
import type { Clock } from "../../common/clock.js";
import {
  ACTOR_RESOLVER,
  type ActorResolver,
  CLOCK_TOKEN,
  DEFAULT_ACTOR_RESOLVER,
  type HttpRequestLike,
  requireAuthenticatedActor,
  SQL_EXECUTOR,
} from "../../common/db.tokens.js";
import {
  InMemoryRateLimiter,
  RATE_LIMITER_TOKEN,
  type RateLimiter,
  type RateLimitPolicy,
} from "../auth/rate-limiter.js";
import {
  InMemoryMediaObjectStore,
  MAX_MEDIA_UPLOAD_BYTES,
  MEDIA_IMAGE_PROCESSOR_TOKEN,
  MEDIA_STORE_TOKEN,
  type MediaImageProcessor,
  type MediaObjectStore,
  SafeBinaryMetadataStripper,
} from "./media-stripper.js";

export { type MediaUploadResponse, MediaUploadResponseSchema };

export const MEDIA_UPLOAD_RATE_LIMIT: RateLimitPolicy = {
  group: "media-upload",
  limit: 20,
  windowMs: 60_000,
};

interface HttpResponseLike {
  setHeader(name: string, value: string): void;
}

interface ReadableHttpRequest extends HttpRequestLike {
  readableEnded?: boolean;
  on?: Readable["on"];
  destroy?: Readable["destroy"];
}

const STREAM_IDLE_TIMEOUT_MS = 10_000;
const MULTIPART_OVERHEAD_BYTES = 64 * 1024;
const BASE64_BODY_REGEX = /^[A-Za-z0-9+/=\s]+$/;

function getSingleHeader(req: HttpRequestLike, name: string): string {
  const raw = req.headers[name.toLowerCase()];
  if (Array.isArray(raw)) return raw[0] ?? "";
  return raw ?? "";
}

async function readStreamWithLimit(req: ReadableHttpRequest, maxBytes: number): Promise<Buffer> {
  if (typeof req.on !== "function" || req.readableEnded) {
    throw new AppError("VALIDATION_FAILED", "Thiếu dữ liệu ảnh tải lên.");
  }

  return new Promise<Buffer>((resolve, reject) => {
    const chunks: Buffer[] = [];
    let bufferedBytes = 0;
    let totalReceivedBytes = 0;
    let settled = false;
    let idleTimer: ReturnType<typeof setTimeout> | null = null;

    const clearIdleTimer = () => {
      if (idleTimer !== null) {
        clearTimeout(idleTimer);
        idleTimer = null;
      }
    };

    const finishError = (err: Error) => {
      if (settled) return;
      settled = true;
      clearIdleTimer();
      reject(err);
    };

    const finishOk = (buf: Buffer) => {
      if (settled) return;
      settled = true;
      clearIdleTimer();
      resolve(buf);
    };

    const resetIdleTimer = () => {
      clearIdleTimer();
      idleTimer = setTimeout(() => {
        chunks.length = 0;
        req.destroy?.();
        finishError(new AppError("VALIDATION_FAILED", "Hết thời gian chờ đọc dữ liệu ảnh tải lên."));
      }, STREAM_IDLE_TIMEOUT_MS);
      idleTimer.unref?.();
    };

    resetIdleTimer();

    req.on?.("data", (chunk: unknown) => {
      if (settled) return;
      resetIdleTimer();
      const part = Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk));
      totalReceivedBytes += part.length;
      if (totalReceivedBytes > maxBytes) {
        chunks.length = 0;
        req.destroy?.();
        finishError(
          new AppError("VALIDATION_FAILED", "Kích thước ảnh vượt quá giới hạn tối đa 2 MB."),
        );
        return;
      }
      chunks.push(part);
      bufferedBytes += part.length;
    });

    req.on?.("end", () => {
      if (bufferedBytes === 0) {
        finishError(new AppError("VALIDATION_FAILED", "Thiếu dữ liệu ảnh tải lên."));
        return;
      }
      finishOk(Buffer.concat(chunks, bufferedBytes));
    });

    req.on?.("aborted", () => {
      finishError(new AppError("VALIDATION_FAILED", "Kết nối tải ảnh bị gián đoạn."));
    });

    req.on?.("close", () => {
      if (!settled && !req.readableEnded) {
        finishError(new AppError("VALIDATION_FAILED", "Kết nối tải ảnh đã đóng trước khi hoàn tất."));
      }
    });

    req.on?.("error", () => {
      finishError(new AppError("VALIDATION_FAILED", "Không thể đọc dữ liệu ảnh tải lên."));
    });
  });
}

function extractMultipartFileBuffer(rawBody: Buffer, contentType: string): Buffer {
  const boundaryMatch = /boundary=(?:"([^"]+)"|([^;\s]+))/i.exec(contentType);
  const boundary = boundaryMatch?.[1] ?? boundaryMatch?.[2];
  if (!boundary) {
    throw new AppError("VALIDATION_FAILED", "Thiếu ranh giới multipart/form-data hợp lệ.");
  }

  const delimiter = Buffer.from(`--${boundary}`, "utf8");
  const headerSep = Buffer.from("\r\n\r\n", "utf8");

  let cursor = rawBody.indexOf(delimiter);
  while (cursor !== -1) {
    const partStart = cursor + delimiter.length;
    if (
      partStart + 2 <= rawBody.length &&
      rawBody[partStart] === 0x2d &&
      rawBody[partStart + 1] === 0x2d
    ) {
      break;
    }

    const nextBoundary = rawBody.indexOf(delimiter, partStart);
    if (nextBoundary === -1) break;

    const headerEnd = rawBody.indexOf(headerSep, partStart);
    if (headerEnd !== -1 && headerEnd < nextBoundary) {
      const headersText = rawBody.subarray(partStart, headerEnd).toString("utf8");
      const contentStart = headerEnd + headerSep.length;
      let contentEnd = nextBoundary;
      if (
        contentEnd >= contentStart + 2 &&
        rawBody[contentEnd - 2] === 0x0d &&
        rawBody[contentEnd - 1] === 0x0a
      ) {
        contentEnd -= 2;
      }

      if (/filename=|name="(?:file|image|avatar|cover)"/i.test(headersText)) {
        const fileSlice = rawBody.subarray(contentStart, contentEnd);
        if (fileSlice.length > MAX_MEDIA_UPLOAD_BYTES) {
          throw new AppError("VALIDATION_FAILED", "Kích thước ảnh vượt quá giới hạn tối đa 2 MB.");
        }
        if (fileSlice.length === 0) {
          throw new AppError("VALIDATION_FAILED", "Tệp ảnh tải lên đang rỗng.");
        }
        return Buffer.from(fileSlice);
      }
    }

    cursor = nextBoundary;
  }

  throw new AppError("VALIDATION_FAILED", "Không tìm thấy tệp ảnh trong dữ liệu multipart.");
}

function decodeBase64UploadBody(body: unknown): Buffer {
  if (!body || typeof body !== "object") {
    throw new AppError("VALIDATION_FAILED", "Dữ liệu ảnh JSON không hợp lệ.");
  }
  const rec = body as Record<string, unknown>;
  const raw =
    typeof rec.data_base64 === "string"
      ? rec.data_base64
      : typeof rec.image_base64 === "string"
        ? rec.image_base64
        : typeof rec.data === "string"
          ? rec.data
          : null;

  if (!raw || raw.trim().length === 0) {
    throw new AppError(
      "VALIDATION_FAILED",
      "Thiếu trường data_base64 chứa nội dung ảnh tải lên.",
    );
  }

  const stripped = raw.trim().replace(/^data:[^;]+;base64,/i, "").replace(/\s+/g, "");
  if (!stripped || !BASE64_BODY_REGEX.test(stripped) || stripped.length % 4 === 1) {
    throw new AppError("VALIDATION_FAILED", "Chuỗi base64 của ảnh không hợp lệ.");
  }

  // Ước lượng nhanh trước khi giải mã để chặn payload quá lớn sớm.
  const estimatedBytes = Math.floor((stripped.length * 3) / 4);
  if (estimatedBytes > MAX_MEDIA_UPLOAD_BYTES + 4) {
    throw new AppError("VALIDATION_FAILED", "Kích thước ảnh vượt quá giới hạn tối đa 2 MB.");
  }

  const decoded = Buffer.from(stripped, "base64");
  if (decoded.length === 0) {
    throw new AppError("VALIDATION_FAILED", "Dữ liệu ảnh tải lên đang rỗng.");
  }
  if (decoded.length > MAX_MEDIA_UPLOAD_BYTES) {
    throw new AppError("VALIDATION_FAILED", "Kích thước ảnh vượt quá giới hạn tối đa 2 MB.");
  }
  return decoded;
}

/**
 * Endpoint tải ảnh đại diện & ảnh bìa đi qua API để xóa toàn bộ EXIF/GPS trước khi lưu R2
 * (AGENTS.md Quy tắc 10, docs/06 mục 5.3 & docs/15 S5-05).
 * Không bao giờ cấp URL ký sẵn (presigned URL) để client tải thẳng lên kho lưu trữ.
 */
@Controller()
export class MediaUploadController {
  private readonly actorResolver: ActorResolver;
  private readonly imageProcessor: MediaImageProcessor;
  private readonly mediaStore: MediaObjectStore;
  private readonly rateLimiter: RateLimiter;

  constructor(
    @Inject(SQL_EXECUTOR) private readonly db: SqlExecutor,
    @Optional() @Inject(ACTOR_RESOLVER) actorResolver?: ActorResolver,
    @Optional() @Inject(MEDIA_IMAGE_PROCESSOR_TOKEN) imageProcessor?: MediaImageProcessor,
    @Optional() @Inject(MEDIA_STORE_TOKEN) mediaStore?: MediaObjectStore,
    @Optional() @Inject(RATE_LIMITER_TOKEN) rateLimiter?: RateLimiter,
    @Optional() @Inject(CLOCK_TOKEN) clock?: Clock,
  ) {
    if (!mediaStore && process.env.NODE_ENV === "production") {
      throw new Error(
        "Thiếu cấu hình MEDIA_STORE_TOKEN (kho lưu trữ đối tượng R2) trong môi trường production.",
      );
    }
    this.actorResolver = actorResolver ?? DEFAULT_ACTOR_RESOLVER;
    this.imageProcessor = imageProcessor ?? new SafeBinaryMetadataStripper();
    this.mediaStore = mediaStore ?? new InMemoryMediaObjectStore();
    this.rateLimiter = rateLimiter ?? new InMemoryRateLimiter(clock);
  }

  private getMediaStore(): MediaObjectStore {
    if (
      process.env.NODE_ENV === "production" &&
      this.mediaStore instanceof InMemoryMediaObjectStore
    ) {
      throw new InternalServerErrorException(
        "Kho lưu trữ ảnh (MEDIA_STORE_TOKEN) chưa được cấu hình cho môi trường production.",
      );
    }
    return this.mediaStore;
  }

  private async extractUploadBuffer(req: ReadableHttpRequest, body: unknown): Promise<Buffer> {
    if (Buffer.isBuffer(body)) {
      if (body.length > MAX_MEDIA_UPLOAD_BYTES) {
        throw new AppError("VALIDATION_FAILED", "Kích thước ảnh vượt quá giới hạn tối đa 2 MB.");
      }
      return body;
    }

    const contentType = getSingleHeader(req, "content-type").toLowerCase();
    if (contentType.includes("application/json")) {
      return decodeBase64UploadBody(body);
    }

    if (contentType.includes("multipart/form-data")) {
      const rawMultipart = await readStreamWithLimit(
        req,
        MAX_MEDIA_UPLOAD_BYTES + MULTIPART_OVERHEAD_BYTES,
      );
      return extractMultipartFileBuffer(rawMultipart, getSingleHeader(req, "content-type"));
    }

    return readStreamWithLimit(req, MAX_MEDIA_UPLOAD_BYTES);
  }

  @Post("/media/avatar")
  @HttpCode(HttpStatus.OK)
  async uploadAvatar(
    @Req() req: ReadableHttpRequest,
    @Body() body: unknown,
    @Res({ passthrough: true }) res: HttpResponseLike,
  ): Promise<MediaUploadResponse> {
    res.setHeader("Cache-Control", "private, no-store");
    const actor = await requireAuthenticatedActor(this.db, this.actorResolver, req);
    this.rateLimiter.assertAllowed(MEDIA_UPLOAD_RATE_LIMIT, actor.id);
    const store = this.getMediaStore();
    const rawBuffer = await this.extractUploadBuffer(req, body);
    const processed = await this.imageProcessor.process(rawBuffer);

    const key = `avatars/${randomUUID()}.${processed.extension}`;
    const stored = await store.putObject({
      key,
      body: processed.buffer,
      contentType: processed.contentType,
    });

    await this.db.query(
      `UPDATE users
          SET avatar_url = $2
        WHERE id = $1::uuid
          AND status = 'ACTIVE'`,
      [actor.id, stored.url],
    );

    return MediaUploadResponseSchema.parse({
      url: stored.url,
      format: processed.format,
      content_type: processed.contentType,
      size_bytes: processed.sizeBytes,
    });
  }

  @Post("/media/cover")
  @HttpCode(HttpStatus.OK)
  async uploadCover(
    @Req() req: ReadableHttpRequest,
    @Body() body: unknown,
    @Res({ passthrough: true }) res: HttpResponseLike,
  ): Promise<MediaUploadResponse> {
    res.setHeader("Cache-Control", "private, no-store");
    const actor = await requireAuthenticatedActor(this.db, this.actorResolver, req);
    this.rateLimiter.assertAllowed(MEDIA_UPLOAD_RATE_LIMIT, actor.id);
    const store = this.getMediaStore();
    const rawBuffer = await this.extractUploadBuffer(req, body);
    const processed = await this.imageProcessor.process(rawBuffer);

    const key = `covers/${randomUUID()}.${processed.extension}`;
    const stored = await store.putObject({
      key,
      body: processed.buffer,
      contentType: processed.contentType,
    });

    return MediaUploadResponseSchema.parse({
      url: stored.url,
      format: processed.format,
      content_type: processed.contentType,
      size_bytes: processed.sizeBytes,
    });
  }
}
