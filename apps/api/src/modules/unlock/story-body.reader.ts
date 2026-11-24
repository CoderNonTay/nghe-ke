import { Inject, Injectable, Optional } from "@nestjs/common";
import type { SqlExecutor } from "@nghe-ke/db";
import { AppError, type StoryFull, StoryFullSchema } from "@nghe-ke/shared";
import { type Clock, SYSTEM_CLOCK } from "../../common/clock.js";
import {
  CLOCK_TOKEN,
  requireUuidParam,
  SQL_EXECUTOR,
} from "../../common/db.tokens.js";

export interface StoryBodyViewer {
  id: string;
  role: "MEMBER" | "MODERATOR" | "ADMIN";
}

interface StoryBodyQueryRow {
  id: string;
  author_id: string;
  status: string;
  source_note: string | null;
  full_body_content: string | null;
  is_unlocked: boolean;
  is_blocked: boolean;
}

/**
 * Cửa DUY NHẤT đọc bảng `story_bodies` cho người dùng cuối (AGENTS.md Quy tắc 2 & docs/15 S2-04).
 * Quyền truy cập được kiểm tra trong cùng câu truy vấn JOIN `stories` + `story_bodies` + `story_unlocks` + `user_blocks`.
 */
@Injectable()
export class StoryBodyReader {
  private readonly clock: Clock;

  constructor(
    @Inject(SQL_EXECUTOR) private readonly db: SqlExecutor,
    @Optional() @Inject(CLOCK_TOKEN) clock?: Clock,
  ) {
    this.clock = clock ?? SYSTEM_CLOCK;
  }

  async readFor(viewer: StoryBodyViewer, storyId: string): Promise<StoryFull> {
    const normalizedStoryId = requireUuidParam(storyId, "id");
    const normalizedViewerId = requireUuidParam(viewer.id, "viewer_id");

    const res = await this.db.query<StoryBodyQueryRow>(
      `SELECT s.id,
              s.author_id,
              s.status,
              s.source_note,
              b.full_body_content,
              (su.id IS NOT NULL) AS is_unlocked,
              EXISTS (
                SELECT 1
                  FROM user_blocks ub
                 WHERE (ub.blocker_id = $2::uuid AND ub.blocked_id = s.author_id)
                    OR (ub.blocker_id = s.author_id AND ub.blocked_id = $2::uuid)
              ) AS is_blocked
         FROM stories s
         LEFT JOIN story_bodies b ON b.story_id = s.id
         LEFT JOIN story_unlocks su ON su.story_id = s.id AND su.user_id = $2::uuid
        WHERE s.id = $1::uuid
        LIMIT 1`,
      [normalizedStoryId, normalizedViewerId],
    );

    const row = res.rows[0];
    if (!row) {
      throw new AppError("NOT_FOUND", "Không tìm thấy câu chuyện.");
    }

    const isAuthor = row.author_id.toLowerCase() === normalizedViewerId;

    // 1. Chính tác giả: đọc được ở mọi trạng thái trừ REMOVED.
    //    Kiểm trước vai trò ADMIN để Admin tự đọc truyện của mình không sinh bản ghi admin_audit_logs thừa.
    if (isAuthor && row.status !== "REMOVED") {
      if (row.full_body_content === null) {
        throw new AppError("NOT_FOUND", "Không tìm thấy câu chuyện.");
      }
      return StoryFullSchema.parse({
        id: row.id,
        body: row.full_body_content,
        source_note: row.source_note,
      });
    }

    // 2. Admin: đọc toàn văn ở mọi trạng thái (miễn còn bản ghi story_bodies) + ghi nhật ký kiểm toán.
    if (viewer.role === "ADMIN") {
      if (row.full_body_content === null) {
        throw new AppError("NOT_FOUND", "Toàn văn câu chuyện không còn tồn tại.");
      }
      await this.db.query(
        `INSERT INTO admin_audit_logs (actor_id, action, target_type, target_id, detail, created_at)
         VALUES ($1::uuid, 'STORY_BODY_READ', 'STORY', $2::uuid, $3::jsonb, $4::timestamptz)`,
        [
          normalizedViewerId,
          row.id,
          JSON.stringify({ story_status: row.status }),
          this.clock.now().toISOString(),
        ],
      );
      return StoryFullSchema.parse({
        id: row.id,
        body: row.full_body_content,
        source_note: row.source_note,
      });
    }

    if (isAuthor) {
      throw new AppError("NOT_FOUND", "Không tìm thấy câu chuyện.");
    }

    // 3. Chặn hai chiều giữa người xem và tác giả → 404 (trừ Admin đã xử lý ở trên).
    if (row.is_blocked) {
      throw new AppError("NOT_FOUND", "Không tìm thấy câu chuyện.");
    }

    // 4. Đã mở khóa: chỉ đọc được khi truyện đang PUBLISHED.
    if (row.is_unlocked) {
      if (row.status !== "PUBLISHED" || row.full_body_content === null) {
        throw new AppError("NOT_FOUND", "Câu chuyện hiện không khả dụng.");
      }
      return StoryFullSchema.parse({
        id: row.id,
        body: row.full_body_content,
        source_note: row.source_note,
      });
    }

    // 5. Chưa mở khóa: PUBLISHED → 403 STORY_LOCKED; trạng thái khác → 404 để không lộ bản nháp/bài ẩn.
    if (row.status === "PUBLISHED") {
      throw new AppError(
        "STORY_LOCKED",
        "Bạn cần mở khóa câu chuyện này để đọc trọn vẹn.",
      );
    }

    throw new AppError("NOT_FOUND", "Không tìm thấy câu chuyện.");
  }
}
