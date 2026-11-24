import { Controller, Get, Inject, Optional, Req } from "@nestjs/common";
import type { SqlExecutor } from "@nghe-ke/db";
import { type PassportResponse, PassportResponseSchema } from "@nghe-ke/shared";
import {
  ACTOR_RESOLVER,
  type ActorResolver,
  DEFAULT_ACTOR_RESOLVER,
  type HttpRequestLike,
  requireAuthenticatedActor,
  SQL_EXECUTOR,
} from "../../common/db.tokens.js";

interface PassportRow {
  province_code: string;
  name: string;
  count: number;
  first_stamped_at: string | Date | null;
}

/**
 * Hộ chiếu Vùng Đất — lưới 34 tỉnh/thành chỉ dành riêng cho chủ tài khoản (docs/06 mục 5.1 & docs/15 S3-06).
 * Chỉ mở khóa thực địa (`GPS_DIRECT`, `WALK_BY_POCKET`) mới đóng dấu; không có endpoint công khai theo `username`.
 */
@Controller()
export class PassportController {
  private readonly actorResolver: ActorResolver;

  constructor(
    @Inject(SQL_EXECUTOR) private readonly db: SqlExecutor,
    @Optional() @Inject(ACTOR_RESOLVER) actorResolver?: ActorResolver,
  ) {
    this.actorResolver = actorResolver ?? DEFAULT_ACTOR_RESOLVER;
  }

  @Get("/me/passport")
  async getPassport(@Req() req: HttpRequestLike): Promise<PassportResponse> {
    const actor = await requireAuthenticatedActor(this.db, this.actorResolver, req);
    const res = await this.db.query<PassportRow>(
      `SELECT p.code AS province_code,
              p.name,
              COALESCE(x.n, 0)::int AS count,
              x.first_at AS first_stamped_at
         FROM provinces p
         LEFT JOIN (
           SELECT s.province_code,
                  count(*)::int AS n,
                  min(u.unlocked_at) AS first_at
             FROM story_unlocks u
             JOIN stories s ON s.id = u.story_id
            WHERE u.user_id = $1::uuid
              AND u.unlock_method IN ('GPS_DIRECT', 'WALK_BY_POCKET')
            GROUP BY s.province_code
         ) x ON x.province_code = p.code
        ORDER BY p.code ASC`,
      [actor.id],
    );

    const provinces = res.rows.map((row) => {
      const count = Number(row.count);
      const firstStampedAt = row.first_stamped_at
        ? row.first_stamped_at instanceof Date
          ? row.first_stamped_at.toISOString()
          : new Date(row.first_stamped_at).toISOString()
        : null;
      return {
        province_code: row.province_code,
        name: row.name,
        stamped: count > 0,
        count,
        first_stamped_at: firstStampedAt,
      };
    });

    const visited = provinces.filter((p) => p.stamped).length;
    return PassportResponseSchema.parse({
      visited,
      total: 34,
      provinces,
    });
  }
}
