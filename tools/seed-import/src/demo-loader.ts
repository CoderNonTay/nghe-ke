import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { applyWalletDelta, type SqlExecutor } from "@nghe-ke/db";
import {
  BUSINESS_RULES,
  type CreateStoryInput,
  CreateStoryInputSchema,
  POLICY_VERSIONS,
  type SocialReactionType,
  type StoryCategory,
} from "@nghe-ke/shared";
import { importSeedStories } from "./importer.js";

const DEFAULT_DATA_DIR = resolve(dirname(fileURLToPath(import.meta.url)), "..", "data");

export const DEMO_BATCH_FILES = [
  "demo-batch-north-central.json",
  "demo-batch-south-islands.json",
  "demo-batch-03-hanoi-redriver.json",
  "demo-batch-04-northern-mountains.json",
  "demo-batch-05-northeast-northcentral.json",
  "demo-batch-06-central-coast.json",
  "demo-batch-07-highlands-southeast.json",
  "demo-batch-08-mekong-delta.json",
  "demo-batch-09-north-folklore-crafts.json",
  "demo-batch-10-redriver-northcentral-life.json",
  "demo-batch-11-central-highlands-life.json",
  "demo-batch-12-south-mekong-life.json",
  "demo-batch-13-north-mountains-mystery.json",
  "demo-batch-14-redriver-northcentral-mystery.json",
  "demo-batch-15-central-highlands-mystery.json",
  "demo-batch-16-south-mekong-mystery.json",
] as const;
export const DEMO_FALLBACK_FILE = "seed-initial-batch.json";

export const DEMO_REVIEWER_USERNAME = "app_reviewer";
export const DEMO_REVIEWER_EMAIL = "reviewer@ngheke.vn";
export const DEMO_REVIEWER_DISPLAY_NAME = "Người Khám Phá Demo";
export const DEMO_REVIEWER_REFERRAL_CODE = "REVIEWER2026";
export const DEMO_REVIEWER_WELCOME_DOM_LUA = 200;
export const DEMO_REVIEWER_WELCOME_IDEMPOTENCY_KEY = "seed-demo:reviewer-welcome-200";

export const DEMO_COMMUNITY_ACCOUNTS = [
  {
    username: "minh_anh_hanoi",
    displayName: "Minh Anh Hà Nội",
    email: "minhanh@demo.ngheke.vn",
    bio: "Thích lang thang phố cũ, ghi lại những câu chuyện bên ly trà đá vỉa hè.",
    referralCode: "MINHANH01",
  },
  {
    username: "hoang_nam_saigon",
    displayName: "Hoàng Nam Sài Gòn",
    email: "hoangnam@demo.ngheke.vn",
    bio: "Mê rong ruổi khắp 34 tỉnh thành nghe người địa phương kể chuyện xưa.",
    referralCode: "HOANGNAM1",
  },
] as const;

const FLAGSHIP_ENGAGEMENT_COUNT = 12;
const TRENDING_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;

const STARTER_PUBLIC_COMMENTS: readonly string[] = [
  "Đọc đoạn mở đầu đã thấy mùi sương sớm và không khí vùng đất này ùa về, lát nữa ghé ngang chắc chắn phải mở khóa đọc trọn vẹn!",
  "Cách kể chậm rãi như nghe người địa phương ngồi bên hiên trà kể chuyện xưa, mới đọc thử vài dòng mà cuốn thật sự.",
  "Hồi trước mình từng đi ngang qua khu này mấy lần mà chưa từng biết phía sau lại có câu chuyện thú vị như vậy.",
  "Giọng văn mộc mạc, rất có hồn đất và tình người. Đánh dấu sẵn để cuối tuần đi thực địa mở khóa miễn phí luôn.",
  "Mới đọc đoạn trích mà tưởng tượng ra ngay cảnh phố xá sáng sớm với tiếng rao quen thuộc, cảm giác hoài niệm ghê.",
  "Mình thích nhất những mẩu chuyện gắn liền với ký ức đô thị như thế này, đọc lên thấy mảnh đất mình đi qua sống động hẳn.",
  "Nghe đồn vùng này nhiều giai thoại hay lắm, đọc phần mở đầu thấy gợi tò mò quá, chuẩn bị dùng Đốm Lửa mở ngay đây.",
  "Đọc xong mấy câu đầu tự dưng muốn xách ba lô lên làm một chuyến về thăm lại nơi này vào dịp lễ tới.",
  "Chi tiết miêu tả không gian và âm thanh rất tinh tế, cảm giác như đang đứng ngay tại chỗ nghe gió thổi ngang tai.",
  "Một góc nhìn vừa gần gũi vừa sâu lắng về miền đất quen, rất mong được đọc thêm nhiều truyện cùng mạch cảm xúc thế này.",
  "Ai từng đi qua đây lúc chiều muộn đọc đoạn mở đầu này chắc chắn sẽ thấy đồng cảm ngay, không khí tả chân thực quá.",
  "Mở bản đồ thấy ghim truyện ngay điểm mình sắp ghé thăm, đọc thử mấy dòng đầu đã thấy xứng đáng chờ tới nơi mở khóa.",
];

const STARTER_SPOILER_COMMENTS: readonly string[] = [
  "Đọc trọn vẹn đến đoạn kết mới thấy hết cái duyên của câu chuyện, nhất là chi tiết cuối nghe vừa ấm áp vừa bùi ngùi.",
  "Mở khóa xong đọc một lèo không rời mắt. Cảm ơn tác giả đã gìn giữ lát cắt ký ức quý giá này cho thế hệ đi sau.",
  "Phần sau điểm cắt đúng là linh hồn của cả bài viết, nhiều chi tiết địa phương mà chỉ người gắn bó lâu năm mới kể ra được.",
  "Cảm giác đọc xong câu cuối xong ngẩng lên nhìn khung cảnh ngoài đời thật sự rất đặc biệt, như chạm vào một lớp thời gian cũ.",
  "Mình đã thử mở khóa và hoàn toàn bất ngờ với nhịp chuyển ở nửa sau, nhẹ nhàng mà đọng lại trong lòng rất lâu.",
  "Chi tiết kết bài khiến mình nhớ ngay những câu chuyện ông bà hay kể ngày nhỏ mỗi dịp trời trở gió, đọc mà rưng rưng.",
  "Đoạn cao trào ở phần sau được tiết chế rất khéo, không phô trương nhưng đủ làm người đọc phải dừng lại suy ngẫm một lúc.",
  "Mở khóa đọc trọn bài mới thấy từng chi tiết nhỏ ở đoạn đầu đều có chủ ý cả, khép lại rất tròn trịa và giàu dư vị.",
  "Bản đồ truyện hay nhất là những bài thế này: đọc hết rồi lần sau đi ngang qua nơi đó ánh mắt nhìn mọi thứ cũng khác hẳn.",
  "Nửa sau có nhiều thông tin văn hóa bản địa rất hay mà trước giờ tìm trên mạng ít thấy nhắc kỹ như vậy.",
  "Không khí ở đoạn cuối vừa lắng đọng vừa gợi nhiều suy tưởng, đọc vào buổi tối yên tĩnh càng thấm hơn nữa.",
  "Rất mừng vì đã mở khóa để đọc trọn vẹn, câu chuyện giản dị nhưng lưu lại một cảm giác bình yên hiếm có giữa nhịp sống vội.",
];

export interface LoadedDemoStoryBatch {
  stories: CreateStoryInput[];
  sourceFiles: string[];
  usedFallback: boolean;
  hasCompleteDemoBatches: boolean;
}

export interface SeedDemoAccountSummary {
  userId: string;
  username: string;
  email: string;
  displayName: string;
  domLuaBalance: number;
}

export interface SeedDemoEnvironmentResult {
  storyCount: number;
  importedCount: number;
  provinceCount: number;
  usedFallback: boolean;
  hasCompleteDemoBatches: boolean;
  sourceFiles: string[];
  reviewer: SeedDemoAccountSummary;
  communityUsers: Array<{ userId: string; username: string; displayName: string }>;
  seededFlagshipCount: number;
  starterReactionsCount: number;
  starterCommentsCount: number;
  trendingUpdatedCount: number;
}

interface PublishedStoryRow {
  id: string;
  slug: string;
  category: StoryCategory;
  ward_display_name: string;
}

function deterministicUuid(seedKey: string): string {
  const bytes = createHash("sha256").update(seedKey, "utf8").digest().subarray(0, 16);
  // Đặt bit phiên bản (v5) và biến thể RFC 4122 để luôn hợp lệ với kiểu uuid PostgreSQL.
  bytes[6] = ((bytes[6] ?? 0) & 0x0f) | 0x50;
  bytes[8] = ((bytes[8] ?? 0) & 0x3f) | 0x80;
  const hex = bytes.toString("hex");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`;
}

function pickStarterReaction(category: StoryCategory, readerIndex: number): SocialReactionType {
  if (category === "LEGEND_MYSTERY") {
    return readerIndex % 2 === 0 ? "CHILLING" : "CAPTIVATING";
  }
  if (category === "STREET_LIFE") {
    return readerIndex % 2 === 0 ? "NOSTALGIC" : "CAPTIVATING";
  }
  return readerIndex % 2 === 0 ? "CAPTIVATING" : "NOSTALGIC";
}

function readJsonStoryArray(filePath: string): unknown[] {
  const parsed: unknown = JSON.parse(readFileSync(filePath, "utf8"));
  if (!Array.isArray(parsed)) {
    throw new Error(`Tệp dữ liệu truyện phải là mảng JSON: ${filePath}`);
  }
  return parsed;
}

/**
 * Đọc và hợp nhất bộ truyện demo 34 tỉnh/thành (`demo-batch-north-central.json` + `demo-batch-south-islands.json`),
 * tự động lùi về `seed-initial-batch.json` nếu các tệp demo chưa được sinh.
 * Kiểm tra hợp lệ từng phần tử bằng `CreateStoryInputSchema`.
 */
export function loadDemoStoryBatch(dataDir: string = DEFAULT_DATA_DIR): LoadedDemoStoryBatch {
  const existingDemoFiles = DEMO_BATCH_FILES.filter((fileName) =>
    existsSync(join(dataDir, fileName)),
  );

  const usedFallback = existingDemoFiles.length === 0;
  const hasCompleteDemoBatches = existingDemoFiles.length === DEMO_BATCH_FILES.length;
  const selectedFiles: string[] = usedFallback ? [DEMO_FALLBACK_FILE] : [...existingDemoFiles];

  const rawItems: unknown[] = [];
  for (const fileName of selectedFiles) {
    const filePath = join(dataDir, fileName);
    if (!existsSync(filePath)) {
      throw new Error(`Không tìm thấy tệp truyện mẫu: ${filePath}`);
    }
    rawItems.push(...readJsonStoryArray(filePath));
  }

  const stories: CreateStoryInput[] = rawItems.map((item, idx) => {
    const validated = CreateStoryInputSchema.safeParse(item);
    if (!validated.success) {
      const titleHint =
        item && typeof item === "object" && "title" in item
          ? String((item as { title?: unknown }).title ?? "")
          : "";
      throw new Error(
        `Truyện mẫu vị trí #${idx + 1}${titleHint ? ` ("${titleHint}")` : ""} không hợp lệ: ${validated.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ")}`,
      );
    }
    return validated.data;
  });

  return {
    stories,
    sourceFiles: selectedFiles,
    usedFallback,
    hasCompleteDemoBatches,
  };
}

async function seedDemoAccounts(
  db: SqlExecutor,
  now: Date,
): Promise<{
  reviewer: SeedDemoAccountSummary;
  communityUsers: Array<{ userId: string; username: string; displayName: string }>;
}> {
  const nowIso = now.toISOString();

  return db.transaction(async (tx) => {
    // 1. Tài khoản Người Khám Phá Demo khớp hoàn toàn với `AuthService.loginAsReviewer`
    //    (username = 'app_reviewer', email = 'reviewer@ngheke.vn', role = 'MEMBER' theo CHECK constraint).
    const reviewerRes = await tx.query<{
      id: string;
      username: string;
      email: string;
      display_name: string;
    }>(
      `INSERT INTO users (
         username,
         display_name,
         email,
         bio,
         role,
         status,
         is_creator,
         phone_verified_at,
         age_confirmed_at,
         referral_code,
         created_at
       )
       VALUES (
         $1,
         $2,
         $3,
         $4,
         'MEMBER',
         'ACTIVE',
         true,
         $5::timestamptz,
         $5::timestamptz,
         $6,
         $5::timestamptz
       )
       ON CONFLICT (username) DO UPDATE
         SET email = EXCLUDED.email,
             display_name = EXCLUDED.display_name,
             bio = EXCLUDED.bio,
             role = 'MEMBER',
             status = 'ACTIVE',
             is_creator = true,
             posting_suspended_until = NULL,
             deleted_at = NULL,
             phone_verified_at = COALESCE(users.phone_verified_at, EXCLUDED.phone_verified_at),
             age_confirmed_at = COALESCE(users.age_confirmed_at, EXCLUDED.age_confirmed_at)
       RETURNING id, username, email, display_name`,
      [
        DEMO_REVIEWER_USERNAME,
        DEMO_REVIEWER_DISPLAY_NAME,
        DEMO_REVIEWER_EMAIL,
        "Tài khoản trải nghiệm bản đồ kể chuyện Nghe Kể ở chế độ Demo cục bộ.",
        nowIso,
        DEMO_REVIEWER_REFERRAL_CODE,
      ],
    );
    const reviewerRow = reviewerRes.rows[0];
    if (!reviewerRow) {
      throw new Error("Không thể khởi tạo tài khoản demo app_reviewer.");
    }

    await tx.query(
      `INSERT INTO wallets (user_id, dom_lua_balance, updated_at)
       VALUES ($1::uuid, 0, $2::timestamptz)
       ON CONFLICT (user_id) DO NOTHING`,
      [reviewerRow.id, nowIso],
    );

    // Quy tắc 3 AGENTS.md: mọi thay đổi số dư đi qua `wallet_apply` kèm idempotencyKey.
    const reviewerBalance = await applyWalletDelta(tx, {
      userId: reviewerRow.id,
      currency: "DOM_LUA",
      delta: DEMO_REVIEWER_WELCOME_DOM_LUA,
      txType: "ADMIN_ADJUST",
      referenceType: "USER",
      referenceId: reviewerRow.id,
      idempotencyKey: DEMO_REVIEWER_WELCOME_IDEMPOTENCY_KEY,
    });

    const existingConsents = await tx.query<{ cnt: number }>(
      `SELECT count(*)::int AS cnt FROM user_consents WHERE user_id = $1::uuid`,
      [reviewerRow.id],
    );
    if ((existingConsents.rows[0]?.cnt ?? 0) === 0) {
      await tx.query(
        `INSERT INTO user_consents (user_id, consent_type, policy_version, granted, created_at)
         VALUES ($1::uuid, 'TERMS', $2, true, $4::timestamptz),
                ($1::uuid, 'PRIVACY', $3, true, $4::timestamptz)`,
        [reviewerRow.id, POLICY_VERSIONS.TERMS, POLICY_VERSIONS.PRIVACY, nowIso],
      );
    }

    // 2. Hai tài khoản độc giả cộng đồng để tạo tương tác tự nhiên trên 12 truyện tiêu biểu.
    const communityUsers: Array<{ userId: string; username: string; displayName: string }> = [];
    for (const acc of DEMO_COMMUNITY_ACCOUNTS) {
      const userRes = await tx.query<{ id: string; username: string; display_name: string }>(
        `INSERT INTO users (
           username,
           display_name,
           email,
           bio,
           role,
           status,
           is_creator,
           phone_verified_at,
           age_confirmed_at,
           referral_code,
           created_at
         )
         VALUES (
           $1,
           $2,
           $3,
           $4,
           'MEMBER',
           'ACTIVE',
           false,
           $5::timestamptz,
           $5::timestamptz,
           $6,
           $5::timestamptz
         )
         ON CONFLICT (username) DO UPDATE
           SET display_name = EXCLUDED.display_name,
               email = EXCLUDED.email,
               bio = EXCLUDED.bio,
               status = 'ACTIVE',
               deleted_at = NULL,
               phone_verified_at = COALESCE(users.phone_verified_at, EXCLUDED.phone_verified_at),
               age_confirmed_at = COALESCE(users.age_confirmed_at, EXCLUDED.age_confirmed_at)
         RETURNING id, username, display_name`,
        [acc.username, acc.displayName, acc.email, acc.bio, nowIso, acc.referralCode],
      );
      const userRow = userRes.rows[0];
      if (!userRow) {
        throw new Error(`Không thể khởi tạo tài khoản cộng đồng ${acc.username}.`);
      }

      await tx.query(
        `INSERT INTO wallets (user_id, dom_lua_balance, updated_at)
         VALUES ($1::uuid, 0, $2::timestamptz)
         ON CONFLICT (user_id) DO NOTHING`,
        [userRow.id, nowIso],
      );

      await applyWalletDelta(tx, {
        userId: userRow.id,
        currency: "DOM_LUA",
        delta: BUSINESS_RULES.WELCOME_BONUS_DOM_LUA,
        txType: "WELCOME_BONUS",
        referenceType: "USER",
        referenceId: userRow.id,
        idempotencyKey: `seed-demo:welcome:${acc.username}`,
      });

      communityUsers.push({
        userId: userRow.id,
        username: userRow.username,
        displayName: userRow.display_name,
      });
    }

    return {
      reviewer: {
        userId: reviewerRow.id,
        username: reviewerRow.username,
        email: reviewerRow.email,
        displayName: reviewerRow.display_name,
        domLuaBalance: reviewerBalance,
      },
      communityUsers,
    };
  });
}

async function seedFlagshipCommunityActivity(
  db: SqlExecutor,
  flagshipStories: PublishedStoryRow[],
  communityUsers: Array<{ userId: string; username: string; displayName: string }>,
  now: Date,
): Promise<{ reactionsCount: number; commentsCount: number; trendingUpdatedCount: number }> {
  const firstReader = communityUsers[0];
  const secondReader = communityUsers[1];
  if (!firstReader || !secondReader || flagshipStories.length === 0) {
    return { reactionsCount: 0, commentsCount: 0, trendingUpdatedCount: 0 };
  }

  let reactionsCount = 0;
  let commentsCount = 0;

  await db.transaction(async (tx) => {
    for (let idx = 0; idx < flagshipStories.length; idx += 1) {
      const story = flagshipStories[idx];
      if (!story) continue;

      const primaryReader = idx % 2 === 0 ? firstReader : secondReader;
      const secondaryReader = idx % 2 === 0 ? secondReader : firstReader;

      // Dấu thời gian rải tự nhiên trong 36 giờ gần nhất (nằm gọn trong cửa sổ thịnh hành 7 ngày).
      const baseTimeMs = now.getTime() - (idx + 1) * 90 * 60 * 1000;
      const unlockTimeIso = new Date(baseTimeMs - 20 * 60 * 1000).toISOString();
      const readTimeIso = new Date(baseTimeMs - 10 * 60 * 1000).toISOString();
      const reactionTimeIso = new Date(baseTimeMs - 5 * 60 * 1000).toISOString();
      const publicCommentTimeIso = new Date(baseTimeMs).toISOString();
      const spoilerCommentTimeIso = new Date(baseTimeMs + 12 * 60 * 1000).toISOString();

      // Biểu cảm từ cả hai độc giả cộng đồng (dùng đúng SocialReactionTypeSchema: CAPTIVATING | NOSTALGIC | CHILLING).
      const reactionReaders = idx < 8 ? [primaryReader, secondaryReader] : [primaryReader];
      for (let rIdx = 0; rIdx < reactionReaders.length; rIdx += 1) {
        const reader = reactionReaders[rIdx];
        if (!reader) continue;
        const reactionType = pickStarterReaction(story.category, idx + rIdx);
        await tx.query(
          `INSERT INTO story_reactions (user_id, story_id, reaction_type, created_at)
           VALUES ($1::uuid, $2::uuid, $3::varchar, $4::timestamptz)
           ON CONFLICT (user_id, story_id) DO NOTHING`,
          [reader.userId, story.id, reactionType, reactionTimeIso],
        );
      }

      // Tạo mức độ tương tác phân tầng tự nhiên cho bảng tin Thịnh hành:
      // - Top 4 truyện: cả 2 độc giả mở khóa + đọc trọn vẹn
      // - 4 truyện kế: cả 2 độc giả mở khóa, 1 độc giả đọc trọn vẹn
      // - 4 truyện cuối: 1 độc giả mở khóa + đọc trọn vẹn
      const unlockReaders = idx < 8 ? [primaryReader, secondaryReader] : [primaryReader];
      const completeReadReaders = idx < 4 ? [primaryReader, secondaryReader] : [primaryReader];
      const stampLabel = `Đã thu thập thực địa tại ${story.ward_display_name}`.slice(0, 120);

      for (const reader of unlockReaders) {
        await tx.query(
          `INSERT INTO story_unlocks (user_id, story_id, unlock_method, amount_paid, stamp_label, unlocked_at)
           VALUES ($1::uuid, $2::uuid, 'SYSTEM_GRANT', 0, $3, $4::timestamptz)
           ON CONFLICT (user_id, story_id) DO NOTHING`,
          [reader.userId, story.id, stampLabel, unlockTimeIso],
        );
      }

      for (const reader of completeReadReaders) {
        await tx.query(
          `INSERT INTO reading_progress (user_id, story_id, max_scroll_pct, dwell_seconds, completed_at, updated_at)
           VALUES ($1::uuid, $2::uuid, 100, 135, $3::timestamptz, $3::timestamptz)
           ON CONFLICT (user_id, story_id) DO NOTHING`,
          [reader.userId, story.id, readTimeIso],
        );
      }

      // 1 bình luận tầng công khai (hiện ngay ở phần đọc thử trước khi mở khóa)
      // + 1 bình luận tầng bàn luận sâu (hiện ngay khi mở khóa truyện).
      const publicCommentBody =
        STARTER_PUBLIC_COMMENTS[idx % STARTER_PUBLIC_COMMENTS.length] ??
        "Đọc đoạn mở đầu thấy không khí vùng đất này thật gần gũi và lôi cuốn.";
      const spoilerCommentBody =
        STARTER_SPOILER_COMMENTS[idx % STARTER_SPOILER_COMMENTS.length] ??
        "Mở khóa đọc trọn vẹn mới thấy hết cái duyên của câu chuyện này.";

      const publicCommentId = deterministicUuid(
        `demo-comment:public:${story.slug}:${secondaryReader.username}`,
      );
      const spoilerCommentId = deterministicUuid(
        `demo-comment:spoiler:${story.slug}:${primaryReader.username}`,
      );

      await tx.query(
        `INSERT INTO comments (id, story_id, user_id, parent_id, body, is_spoiler_zone, status, created_at)
         VALUES ($1::uuid, $2::uuid, $3::uuid, NULL, $4, false, 'VISIBLE', $5::timestamptz)
         ON CONFLICT (id) DO NOTHING`,
        [publicCommentId, story.id, secondaryReader.userId, publicCommentBody, publicCommentTimeIso],
      );

      await tx.query(
        `INSERT INTO comments (id, story_id, user_id, parent_id, body, is_spoiler_zone, status, created_at)
         VALUES ($1::uuid, $2::uuid, $3::uuid, NULL, $4, true, 'VISIBLE', $5::timestamptz)
         ON CONFLICT (id) DO NOTHING`,
        [spoilerCommentId, story.id, primaryReader.userId, spoilerCommentBody, spoilerCommentTimeIso],
      );

      // Đồng bộ lại các bộ đếm công khai trên bảng `stories` từ số dòng thực tế.
      await tx.query(
        `UPDATE stories s
            SET reaction_count = (SELECT count(*)::int FROM story_reactions WHERE story_id = s.id),
                comment_count = (SELECT count(*)::int FROM comments WHERE story_id = s.id AND status = 'VISIBLE'),
                unlock_count = (SELECT count(*)::int FROM story_unlocks WHERE story_id = s.id),
                complete_read_count = (SELECT count(*)::int FROM reading_progress WHERE story_id = s.id AND completed_at IS NOT NULL)
          WHERE s.id = $1::uuid`,
        [story.id],
      );
    }

    const totalCountsRes = await tx.query<{ reactions_count: number; comments_count: number }>(
      `SELECT (SELECT count(*)::int FROM story_reactions) AS reactions_count,
              (SELECT count(*)::int FROM comments WHERE status = 'VISIBLE') AS comments_count`,
    );
    reactionsCount = Number(totalCountsRes.rows[0]?.reactions_count ?? 0);
    commentsCount = Number(totalCountsRes.rows[0]?.comments_count ?? 0);
  });

  // Tính lại `trending_score` theo đúng công thức của `TrendingJob` (docs/15 S5-01).
  const windowStartIso = new Date(now.getTime() - TRENDING_WINDOW_MS).toISOString();
  const trendingRes = await db.query<{ n: number }>(
    `WITH recent_reads AS (
        SELECT story_id, count(DISTINCT user_id) AS c
          FROM reading_progress
         WHERE completed_at >= $1::timestamptz
         GROUP BY story_id
     ),
     recent_unlocks AS (
        SELECT story_id, count(DISTINCT user_id) AS c
          FROM story_unlocks
         WHERE unlocked_at >= $1::timestamptz
         GROUP BY story_id
     ),
     recent_comments AS (
        SELECT story_id, count(DISTINCT user_id) AS c
          FROM comments
         WHERE status = 'VISIBLE' AND created_at >= $1::timestamptz
         GROUP BY story_id
     ),
     recent_reactions AS (
        SELECT story_id, count(DISTINCT user_id) AS c
          FROM story_reactions
         WHERE created_at >= $1::timestamptz
         GROUP BY story_id
     ),
     updated AS (
        UPDATE stories s
           SET trending_score = (
                 COALESCE(r.c, 0) * 3
                 + COALESCE(u.c, 0) * 2
                 + COALESCE(cm.c, 0) * 2
                 + COALESCE(rx.c, 0) * 1
               )::double precision
          FROM (SELECT id FROM stories WHERE status = 'PUBLISHED') pub
          LEFT JOIN recent_reads     r  ON r.story_id  = pub.id
          LEFT JOIN recent_unlocks   u  ON u.story_id  = pub.id
          LEFT JOIN recent_comments  cm ON cm.story_id = pub.id
          LEFT JOIN recent_reactions rx ON rx.story_id = pub.id
         WHERE s.id = pub.id
           AND s.trending_score IS DISTINCT FROM (
                 COALESCE(r.c, 0) * 3
                 + COALESCE(u.c, 0) * 2
                 + COALESCE(cm.c, 0) * 2
                 + COALESCE(rx.c, 0) * 1
               )::double precision
        RETURNING 1
     )
     SELECT count(*)::int AS n FROM updated`,
    [windowStartIso],
  );

  return {
    reactionsCount,
    commentsCount,
    trendingUpdatedCount: Number(trendingRes.rows[0]?.n ?? 0),
  };
}

/**
 * Khởi tạo toàn bộ dữ liệu cho môi trường Demo cục bộ (idempotent):
 * 1. Nạp bộ truyện 34 tỉnh/thành (hoặc bộ dự phòng) qua `importSeedStories`.
 * 2. Tạo tài khoản `app_reviewer` (200 Đốm Lửa qua `wallet_apply`) + 2 tài khoản cộng đồng.
 * 3. Gắn biểu cảm, bình luận công khai & sau mở khóa cho 12 truyện tiêu biểu.
 * 4. Làm mới `map_province_clusters` và tính `trending_score` ban đầu.
 */
export async function seedDemoEnvironment(
  db: SqlExecutor,
  options?: { dataDir?: string; now?: Date },
): Promise<SeedDemoEnvironmentResult> {
  const now = options?.now ?? new Date();
  const batch = loadDemoStoryBatch(options?.dataDir);
  const importRes = await importSeedStories(db, batch.stories);

  const { reviewer, communityUsers } = await seedDemoAccounts(db, now);

  const publishedRes = await db.query<PublishedStoryRow>(
    `SELECT id, slug, category, ward_display_name
       FROM stories
      WHERE status = 'PUBLISHED'
      ORDER BY created_at ASC, slug ASC`,
  );
  const flagshipStories = publishedRes.rows.slice(0, FLAGSHIP_ENGAGEMENT_COUNT);
  const communityStats = await seedFlagshipCommunityActivity(
    db,
    flagshipStories,
    communityUsers,
    now,
  );

  await db.query(`REFRESH MATERIALIZED VIEW CONCURRENTLY map_province_clusters`);

  const statsRes = await db.query<{ story_count: number; province_count: number }>(
    `SELECT count(*)::int AS story_count,
            count(DISTINCT province_code)::int AS province_count
       FROM stories
      WHERE status = 'PUBLISHED'`,
  );
  const stats = statsRes.rows[0];

  return {
    storyCount: Number(stats?.story_count ?? publishedRes.rows.length),
    importedCount: importRes.importedCount,
    provinceCount: Number(stats?.province_count ?? 0),
    usedFallback: batch.usedFallback,
    hasCompleteDemoBatches: batch.hasCompleteDemoBatches,
    sourceFiles: batch.sourceFiles,
    reviewer,
    communityUsers,
    seededFlagshipCount: flagshipStories.length,
    starterReactionsCount: communityStats.reactionsCount,
    starterCommentsCount: communityStats.commentsCount,
    trendingUpdatedCount: communityStats.trendingUpdatedCount,
  };
}
