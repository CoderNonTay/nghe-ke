import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Inject,
  Optional,
  Post,
  Req,
  Res,
} from "@nestjs/common";
import type { SqlExecutor } from "@nghe-ke/db";
import {
  ACTOR_RESOLVER,
  type ActorResolver,
  DEFAULT_ACTOR_RESOLVER,
  type HttpRequestLike,
  requireAuthenticatedActor,
  requireUuidHeader,
  SQL_EXECUTOR,
} from "../../common/db.tokens.js";
import { GpsUnlockService } from "./gps-unlock.service.js";
import { PocketService } from "./pocket.service.js";
import { RemoteUnlockService } from "./remote-unlock.service.js";
import { ScanService } from "./scan.service.js";

interface HttpResponseLike {
  setHeader(name: string, value: string): void;
}

/**
 * Các endpoint quét quanh đây, mở khóa thực địa, bỏ túi và mở khóa từ xa
 * (docs/06 mục 5.2 & docs/15 S3-02, S3-03).
 */
@Controller()
export class UnlockController {
  private readonly actorResolver: ActorResolver;

  constructor(
    @Inject(ScanService) private readonly scanService: ScanService,
    @Inject(GpsUnlockService) private readonly gpsUnlock: GpsUnlockService,
    @Inject(PocketService) private readonly pocketService: PocketService,
    @Inject(RemoteUnlockService)
    private readonly remoteUnlock: RemoteUnlockService,
    @Inject(SQL_EXECUTOR) private readonly db: SqlExecutor,
    @Optional() @Inject(ACTOR_RESOLVER) actorResolver?: ActorResolver,
  ) {
    this.actorResolver = actorResolver ?? DEFAULT_ACTOR_RESOLVER;
  }

  @Post("/unlocks/scan-nearby")
  @HttpCode(HttpStatus.OK)
  async scanNearby(
    @Req() req: HttpRequestLike,
    @Body() body: unknown,
    @Res({ passthrough: true }) res: HttpResponseLike,
  ) {
    res.setHeader("Cache-Control", "private, no-store");
    const actor = await requireAuthenticatedActor(
      this.db,
      this.actorResolver,
      req,
    );
    return this.scanService.scanNearby(actor.id, body);
  }

  @Post("/unlocks/gps")
  @HttpCode(HttpStatus.OK)
  async unlockGps(
    @Req() req: HttpRequestLike,
    @Body() body: unknown,
    @Res({ passthrough: true }) res: HttpResponseLike,
  ) {
    res.setHeader("Cache-Control", "private, no-store");
    const actor = await requireAuthenticatedActor(
      this.db,
      this.actorResolver,
      req,
    );
    const idempotencyKey = requireUuidHeader(req, "Idempotency-Key");
    return this.gpsUnlock.unlockByGps(
      { id: actor.id, role: actor.role },
      body,
      idempotencyKey,
    );
  }

  @Post("/unlocks/pocket-claim")
  @HttpCode(HttpStatus.OK)
  async pocketClaim(
    @Req() req: HttpRequestLike,
    @Body() body: unknown,
    @Res({ passthrough: true }) res: HttpResponseLike,
  ) {
    res.setHeader("Cache-Control", "private, no-store");
    const actor = await requireAuthenticatedActor(
      this.db,
      this.actorResolver,
      req,
    );
    const idempotencyKey = requireUuidHeader(req, "Idempotency-Key");
    return this.pocketService.claimPocket(actor.id, body, idempotencyKey);
  }

  @Post("/unlocks/remote")
  @HttpCode(HttpStatus.OK)
  async unlockRemote(
    @Req() req: HttpRequestLike,
    @Body() body: unknown,
    @Res({ passthrough: true }) res: HttpResponseLike,
  ) {
    res.setHeader("Cache-Control", "private, no-store");
    const actor = await requireAuthenticatedActor(
      this.db,
      this.actorResolver,
      req,
    );
    const idempotencyKey = requireUuidHeader(req, "Idempotency-Key");
    return this.remoteUnlock.unlockRemote(
      { id: actor.id, role: actor.role },
      body,
      idempotencyKey,
    );
  }
}
