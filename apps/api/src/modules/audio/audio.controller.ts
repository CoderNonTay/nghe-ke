import { createReadStream } from "node:fs";
import {
  Controller,
  Get,
  Inject,
  Optional,
  Param,
  Req,
  Res,
} from "@nestjs/common";
import type { SqlExecutor } from "@nghe-ke/db";
import {
  ACTOR_RESOLVER,
  type ActorResolver,
  DEFAULT_ACTOR_RESOLVER,
  type HttpRequestLike,
  resolveOptionalAuthenticatedActor,
  SQL_EXECUTOR,
} from "../../common/db.tokens.js";
import { AudioService, parseSingleByteRange } from "./audio.service.js";

interface StreamRequestLike extends HttpRequestLike {
  headers: Record<string, string | string[] | undefined>;
}

interface StreamResponseLike {
  headersSent?: boolean;
  status(code: number): StreamResponseLike;
  setHeader(name: string, value: string): void;
  json(body: unknown): void;
  end(): void;
  on?(event: string, listener: () => void): void;
}

@Controller()
export class AudioController {
  private readonly actorResolver: ActorResolver;

  constructor(
    @Inject(AudioService) private readonly audioService: AudioService,
    @Inject(SQL_EXECUTOR) private readonly db: SqlExecutor,
    @Optional() @Inject(ACTOR_RESOLVER) actorResolver?: ActorResolver,
  ) {
    this.actorResolver = actorResolver ?? DEFAULT_ACTOR_RESOLVER;
  }

  @Get("/audio/catalog")
  getCatalog(@Res({ passthrough: true }) res: StreamResponseLike) {
    res.setHeader("Cache-Control", "public, max-age=300");
    return this.audioService.getCatalog();
  }

  @Get("/stories/:idOrSlug/audio-meta")
  async getStoryAudioMeta(
    @Param("idOrSlug") idOrSlug: string,
    @Req() req: HttpRequestLike,
    @Res({ passthrough: true }) res: StreamResponseLike,
  ) {
    res.setHeader("Vary", "Authorization");
    const actor = await resolveOptionalAuthenticatedActor(
      this.db,
      this.actorResolver,
      req,
    );
    if (actor) {
      res.setHeader("Cache-Control", "private, no-store");
    } else {
      res.setHeader("Cache-Control", "public, max-age=60");
    }
    return this.audioService.getStoryAudioMeta(idOrSlug, actor);
  }

  @Get("/audio/stream/:id")
  async streamAudio(
    @Param("id") id: string,
    @Req() req: StreamRequestLike,
    @Res() res: StreamResponseLike,
  ): Promise<void> {
    if (!this.audioService.isAudioStreamingEnabled()) {
      res.setHeader("Cache-Control", "no-store");
      res.status(404).json({
        error: {
          code: "NOT_FOUND",
          message: "Bản mẫu âm thanh chỉ mở trên môi trường thử nghiệm.",
          details: {},
        },
      });
      return;
    }

    const primaryFileName = this.audioService.validateAudioId(id);
    if (!primaryFileName) {
      res.setHeader("Cache-Control", "no-store");
      res.status(400).json({
        error: {
          code: "INVALID_AUDIO_ID",
          message: "Mã âm thanh không nằm trong danh sách cho phép.",
          details: {},
        },
      });
      return;
    }

    let located: Awaited<ReturnType<AudioService["locateAudioFile"]>>;
    try {
      located = await this.audioService.locateAudioFile(id, primaryFileName);
    } catch {
      res.setHeader("Cache-Control", "no-store");
      res.status(500).json({
        error: {
          code: "AUDIO_READ_ERROR",
          message: "Không thể đọc tệp bản mẫu âm thanh.",
          details: {},
        },
      });
      return;
    }

    if (located === "invalid_path") {
      res.setHeader("Cache-Control", "no-store");
      res.status(400).json({
        error: {
          code: "INVALID_PATH",
          message: "Đường dẫn tệp âm thanh không hợp lệ.",
          details: {},
        },
      });
      return;
    }

    if (!located) {
      res.setHeader("Cache-Control", "no-store");
      res.status(404).json({
        error: {
          code: "AUDIO_NOT_FOUND",
          message: "Tệp bản mẫu âm thanh đang được hoàn thiện hoặc chưa có trên máy chủ.",
          details: {},
        },
      });
      return;
    }

    const rawRange = req.headers.range;
    const rangeHeader = Array.isArray(rawRange) ? rawRange[0] : rawRange;
    const rangeResult = parseSingleByteRange(rangeHeader, located.size);

    if (rangeResult.kind === "invalid") {
      res.setHeader("Content-Range", `bytes */${located.size}`);
      res.setHeader("Accept-Ranges", "bytes");
      res.setHeader("Cache-Control", "no-store");
      res.status(416).end();
      return;
    }

    const isPartial = rangeResult.kind === "range";
    const start = isPartial ? rangeResult.start : 0;
    const end = isPartial ? rangeResult.end : Math.max(0, located.size - 1);
    const contentLength = located.size === 0 ? 0 : end - start + 1;

    res.setHeader("Content-Type", located.contentType);
    res.setHeader("Accept-Ranges", "bytes");
    res.setHeader("Content-Length", String(contentLength));
    res.setHeader("Cache-Control", "private, max-age=300");
    if (isPartial) {
      res.setHeader("Content-Range", `bytes ${start}-${end}/${located.size}`);
      res.status(206);
    } else {
      res.status(200);
    }

    if (located.size === 0) {
      res.end();
      return;
    }

    await new Promise<void>((resolveStream) => {
      const fileStream = createReadStream(
        located.path,
        isPartial ? { start, end } : undefined,
      );

      let settled = false;
      const finish = () => {
        if (settled) return;
        settled = true;
        resolveStream();
      };

      res.on?.("close", () => {
        fileStream.destroy();
        finish();
      });

      fileStream.on("error", () => {
        if (!res.headersSent) {
          res.setHeader("Cache-Control", "no-store");
          res.status(500).json({
            error: {
              code: "AUDIO_READ_ERROR",
              message: "Không thể phát luồng âm thanh.",
              details: {},
            },
          });
        } else {
          res.end();
        }
        finish();
      });

      fileStream.on("end", finish);
      fileStream.pipe(res as unknown as NodeJS.WritableStream);
    });
  }
}
