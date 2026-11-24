import { Inject, Injectable } from "@nestjs/common";
import { AppError } from "@nghe-ke/shared";
import {
  type ActorResolver,
  DEFAULT_ACTOR_RESOLVER,
  type HttpRequestLike,
} from "../../common/db.tokens.js";
import { TokenService } from "./token.service.js";

const BEARER_REGEX = /^Bearer\s+(\S+)$/i;

/**
 * Bộ phân giải định danh người dùng từ `Authorization: Bearer <JWT>` (docs/15 S1-02).
 * - Khi có header `Authorization`: chỉ chấp nhận JWT HS256 hợp lệ; sai định dạng / sai chữ ký / hết hạn
 *   sẽ NÉM thẳng `AppError("UNAUTHENTICATED")` (tuyệt đối không nuốt thành `null` để Mobile kích hoạt `/auth/refresh`).
 * - Khi KHÔNG có header `Authorization`: chỉ fallback sang `DEFAULT_ACTOR_RESOLVER` (`x-test-user-id`)
 *   trong môi trường test (`NODE_ENV=test` hoặc `VITEST=true`); ngoài test trả `null` (fail-closed).
 */
@Injectable()
export class JwtActorResolver implements ActorResolver {
  constructor(@Inject(TokenService) private readonly tokenService: TokenService) {}

  async resolveUserId(req: HttpRequestLike): Promise<string | null> {
    const rawHeader = req.headers.authorization ?? req.headers.Authorization;
    const hasAuthHeader =
      rawHeader !== undefined && (!Array.isArray(rawHeader) || rawHeader.length > 0);

    if (hasAuthHeader) {
      const authValue = (Array.isArray(rawHeader) ? rawHeader[0] : rawHeader)?.trim() ?? "";
      const match = BEARER_REGEX.exec(authValue);
      const token = match?.[1];
      if (!token) {
        throw new AppError(
          "UNAUTHENTICATED",
          "Header Authorization không đúng định dạng Bearer <token>.",
        );
      }

      const payload = this.tokenService.verifyAccessToken(token);
      return payload.sub;
    }

    const isTestEnv = process.env.NODE_ENV === "test" || process.env.VITEST === "true";
    if (isTestEnv) {
      return DEFAULT_ACTOR_RESOLVER.resolveUserId(req);
    }

    return null;
  }
}
