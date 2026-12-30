import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { TactilePressable } from "../../components/TactilePressable";
import { type ApiClient, ApiClientError } from "../../lib/api-client";
import { HAIRLINE_WIDTH, RADII, SURFACE_LAYERS } from "../../theme/design-system";
import { useTheme } from "../../theme/ThemeProvider";
import { SealAvatar } from "../profile/SealAvatar";
import { ReportSheet } from "../safety/ReportSheet";
import { CommentComposer, type CommentZone } from "./CommentComposer";

export type { CommentZone };

export interface CommentAuthor {
  readonly id: string;
  readonly username: string;
  readonly display_name: string;
  readonly is_deleted?: boolean;
}

export interface CommentItem {
  readonly id: string;
  readonly story_id: string;
  readonly parent_id: string | null;
  readonly body: string;
  readonly is_spoiler_zone: boolean;
  readonly created_at: string;
  readonly author: CommentAuthor;
}

export interface CommentsPage {
  readonly items: readonly CommentItem[];
  readonly next_cursor: string | null;
}

export interface CommentThread {
  readonly root: CommentItem;
  readonly replies: readonly CommentItem[];
}

/**
 * Người chưa mở khóa CHỈ được truy cập tầng `public`; tầng `spoiler` khóa tuyệt đối (docs/15 S5-03).
 */
export function canAccessCommentZone(
  zone: CommentZone,
  isUnlocked: boolean,
): boolean {
  return zone === "public" || isUnlocked;
}

/**
 * Quyết định có được phép gọi `GET /stories/:id/comments?zone=...` hay không.
 * Khi `zone === "spoiler"` và `isUnlocked === false`, trả `false` để KHÔNG bao giờ gửi request.
 */
export function shouldFetchCommentZone(
  zone: CommentZone,
  isUnlocked: boolean,
): boolean {
  return canAccessCommentZone(zone, isUnlocked);
}

export function buildCommentsPath(
  storyId: string,
  zone: CommentZone,
  cursor?: string | null,
): string {
  const query = new URLSearchParams({ zone });
  if (cursor !== undefined && cursor !== null && cursor.trim().length > 0) {
    query.set("cursor", cursor.trim());
  }
  return `/stories/${encodeURIComponent(storyId)}/comments?${query.toString()}`;
}

/** Gom danh sách bình luận phẳng thành cây tối đa 2 cấp (gốc + trả lời). */
export function groupTwoLevelComments(
  items: readonly CommentItem[],
): CommentThread[] {
  const roots: CommentItem[] = [];
  const repliesByParent = new Map<string, CommentItem[]>();
  const rootIds = new Set<string>();

  for (const item of items) {
    if (item.parent_id === null) {
      roots.push(item);
      rootIds.add(item.id);
    }
  }

  for (const item of items) {
    if (item.parent_id !== null) {
      if (rootIds.has(item.parent_id)) {
        const list = repliesByParent.get(item.parent_id) ?? [];
        list.push(item);
        repliesByParent.set(item.parent_id, list);
      } else {
        roots.push(item);
      }
    }
  }

  return roots.map((root) => ({
    root,
    replies: repliesByParent.get(root.id) ?? [],
  }));
}

function formatCommentDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const day = String(date.getDate()).padStart(2, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const year = date.getFullYear();
  return `${day}/${month}/${year}`;
}

function LockGlyph({ color }: { readonly color: string }) {
  return (
    <View style={lockStyles.wrap}>
      <View style={[lockStyles.shackle, { borderColor: color }]} />
      <View style={[lockStyles.body, { borderColor: color }]} />
    </View>
  );
}

const lockStyles = StyleSheet.create({
  wrap: {
    width: 12,
    height: 13,
    alignItems: "center",
    justifyContent: "center",
  },
  shackle: {
    width: 7,
    height: 5,
    borderTopLeftRadius: 3.5,
    borderTopRightRadius: 3.5,
    borderWidth: 1.4,
    borderBottomWidth: 0,
    marginBottom: -1,
  },
  body: {
    width: 10,
    height: 7,
    borderRadius: 2,
    borderWidth: 1.4,
  },
});

export interface TwoTierCommentsProps {
  readonly storyId: string;
  readonly isUnlocked: boolean;
  readonly isStoryAuthor?: boolean;
  readonly currentUserId?: string | null;
  readonly spoilerCountHint?: number;
  readonly initialZone?: CommentZone;
  readonly apiClient?: Pick<ApiClient, "request">;
  readonly onFetchComments?: (
    storyId: string,
    zone: CommentZone,
    cursor?: string | null,
  ) => Promise<CommentsPage>;
  readonly onRequestUnlock?: () => void;
  readonly onRequirePhoneVerification?: () => void;
}

/**
 * Khu vực bình luận 2 tầng chống lộ kết (docs/07 mục 3.3, docs/15 S5-03):
 * - Tầng 1: Cảm nhận chung (`public`) — ai cũng xem được.
 * - Tầng 2: Bàn luận sau khi đọc (`spoiler`) — khi `isUnlocked === false`, hiện khung khóa mời mở truyện
 *   và TUYỆT ĐỐI KHÔNG gọi API lấy bình luận tầng `spoiler`.
 */
export function TwoTierComments({
  storyId,
  isUnlocked,
  isStoryAuthor = false,
  currentUserId = null,
  spoilerCountHint,
  initialZone = "public",
  apiClient,
  onFetchComments,
  onRequestUnlock,
  onRequirePhoneVerification,
}: TwoTierCommentsProps) {
  const { colors, typography, isDark, mode } = useTheme();
  const layers = SURFACE_LAYERS[mode];
  const [activeZone, setActiveZone] = useState<CommentZone>(initialZone);
  const [items, setItems] = useState<readonly CommentItem[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [replyTo, setReplyTo] = useState<{
    readonly id: string;
    readonly authorName: string;
  } | null>(null);
  const [reportTarget, setReportTarget] = useState<CommentItem | null>(null);

  const primaryButtonTextColor = isDark ? colors.background : "#FFFFFF";
  const zoneAccessible = shouldFetchCommentZone(activeZone, isUnlocked);

  const loadComments = useCallback(
    async (zone: CommentZone, cursor: string | null, append: boolean) => {
      if (!shouldFetchCommentZone(zone, isUnlocked)) {
        return;
      }

      if (append) {
        setLoadingMore(true);
      } else {
        setLoading(true);
      }
      setErrorMessage(null);

      try {
        let page: CommentsPage;
        if (onFetchComments !== undefined) {
          page = await onFetchComments(storyId, zone, cursor);
        } else if (apiClient !== undefined) {
          page = await apiClient.request<CommentsPage>(
            buildCommentsPath(storyId, zone, cursor),
            {
              method: "GET",
              auth: zone === "spoiler" || currentUserId !== null,
            },
          );
        } else {
          page = { items: [], next_cursor: null };
        }

        setItems((prev) => {
          if (!append) return page.items;
          const seen = new Set(prev.map((c) => c.id));
          const merged = [...prev];
          for (const entry of page.items) {
            if (!seen.has(entry.id)) {
              seen.add(entry.id);
              merged.push(entry);
            }
          }
          return merged;
        });
        setNextCursor(page.next_cursor);
      } catch (error) {
        setErrorMessage(
          error instanceof ApiClientError
            ? error.userMessage
            : "Chưa tải được bình luận lúc này. Bạn thử lại nhé.",
        );
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [apiClient, currentUserId, isUnlocked, onFetchComments, storyId],
  );

  useEffect(() => {
    setReplyTo(null);
    if (!zoneAccessible) {
      setItems([]);
      setNextCursor(null);
      setErrorMessage(null);
      return;
    }
    void loadComments(activeZone, null, false);
  }, [activeZone, loadComments, zoneAccessible]);

  const handleDeleteComment = async (commentId: string) => {
    if (apiClient === undefined) return;
    try {
      await apiClient.request(`/comments/${encodeURIComponent(commentId)}`, {
        method: "DELETE",
        auth: true,
      });
      setItems((prev) => prev.filter((item) => item.id !== commentId));
    } catch (error) {
      setErrorMessage(
        error instanceof ApiClientError
          ? error.userMessage
          : "Chưa xóa được bình luận lúc này.",
      );
    }
  };

  const handleHideComment = async (commentId: string) => {
    if (apiClient === undefined) return;
    try {
      await apiClient.request(
        `/comments/${encodeURIComponent(commentId)}/hide`,
        {
          method: "POST",
          auth: true,
        },
      );
      setItems((prev) => prev.filter((item) => item.id !== commentId));
    } catch (error) {
      setErrorMessage(
        error instanceof ApiClientError
          ? error.userMessage
          : "Chưa ẩn được bình luận lúc này.",
      );
    }
  };

  const threads = groupTwoLevelComments(items);

  const renderCommentCard = (comment: CommentItem, isReply: boolean) => {
    const authorName = comment.author.is_deleted
      ? "Người kể ẩn danh"
      : comment.author.display_name;
    const isOwnComment =
      currentUserId !== null && comment.author.id === currentUserId;

    return (
      <View
        key={comment.id}
        style={[
          styles.commentCard,
          isReply ? styles.replyCard : null,
          {
            backgroundColor: colors.surface,
            borderColor: layers.hairline,
          },
        ]}
      >
        <View style={styles.commentHeader}>
          <SealAvatar displayName={authorName} size={32} variant="paper" />
          <View style={styles.commentAuthorMeta}>
            <Text style={[typography.bodySemiBold, { color: colors.textPrimary }]}>
              {authorName}
            </Text>
            <Text style={[typography.caption, { color: colors.textMuted }]}>
              {formatCommentDate(comment.created_at)}
            </Text>
          </View>
        </View>

        <Text style={[typography.body, { color: colors.textPrimary }]}>
          {comment.body}
        </Text>

        <View style={styles.commentActions}>
          <TactilePressable
            accessibilityLabel={`Trả lời bình luận của ${authorName}`}
            accessibilityRole="button"
            feedback="tint"
            onPress={() =>
              setReplyTo({
                id: comment.parent_id ?? comment.id,
                authorName,
              })
            }
            style={styles.inlineAction}
          >
            <Text style={[typography.caption, { color: colors.primaryAccessible }]}>
              Trả lời
            </Text>
          </TactilePressable>

          {isOwnComment ? (
            <TactilePressable
              accessibilityLabel="Xóa bình luận của bạn"
              accessibilityRole="button"
              feedback="tint"
              onPress={() => {
                void handleDeleteComment(comment.id);
              }}
              style={styles.inlineAction}
            >
              <Text style={[typography.caption, { color: colors.alertMystery }]}>
                Xóa
              </Text>
            </TactilePressable>
          ) : (
            <TactilePressable
              accessibilityLabel={`Báo cáo bình luận của ${authorName}`}
              accessibilityRole="button"
              feedback="tint"
              onPress={() => setReportTarget(comment)}
              style={styles.inlineAction}
            >
              <Text style={[typography.caption, { color: colors.textMuted }]}>
                Báo cáo
              </Text>
            </TactilePressable>
          )}

          {isStoryAuthor && !isOwnComment ? (
            <TactilePressable
              accessibilityLabel={`Ẩn bình luận của ${authorName}`}
              accessibilityRole="button"
              feedback="tint"
              onPress={() => {
                void handleHideComment(comment.id);
              }}
              style={styles.inlineAction}
            >
              <Text style={[typography.caption, { color: colors.textMuted }]}>
                Ẩn bình luận
              </Text>
            </TactilePressable>
          ) : null}
        </View>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <Text style={[typography.subheading, { color: colors.textPrimary }]}>
        Trò chuyện bên hiên trà
      </Text>

      <View
        accessibilityRole="tablist"
        style={[
          styles.tabBar,
          { backgroundColor: colors.surface, borderColor: layers.hairline },
        ]}
      >
        <TactilePressable
          accessibilityLabel="Cảm nhận chung"
          accessibilityRole="tab"
          accessibilityState={{ selected: activeZone === "public" }}
          onPress={() => setActiveZone("public")}
          style={[
            styles.tabButton,
            activeZone === "public"
              ? { backgroundColor: colors.primaryAccessible }
              : null,
          ]}
        >
          <Text
            style={[
              typography.label,
              {
                color:
                  activeZone === "public"
                    ? primaryButtonTextColor
                    : colors.textPrimary,
              },
            ]}
          >
            Cảm nhận chung
          </Text>
        </TactilePressable>

        <TactilePressable
          accessibilityLabel={`Bàn luận sau khi đọc${isUnlocked ? "" : ", cần mở khóa"}`}
          accessibilityRole="tab"
          accessibilityState={{ selected: activeZone === "spoiler" }}
          onPress={() => setActiveZone("spoiler")}
          style={[
            styles.tabButton,
            activeZone === "spoiler"
              ? { backgroundColor: colors.primaryAccessible }
              : null,
          ]}
        >
          {!isUnlocked ? (
            <LockGlyph
              color={
                activeZone === "spoiler"
                  ? primaryButtonTextColor
                  : colors.textMuted
              }
            />
          ) : null}
          <Text
            style={[
              typography.label,
              {
                color:
                  activeZone === "spoiler"
                    ? primaryButtonTextColor
                    : colors.textPrimary,
              },
            ]}
          >
            Bàn luận sau khi đọc
          </Text>
        </TactilePressable>
      </View>

      {!zoneAccessible ? (
        <View
          style={[
            styles.lockedCard,
            { backgroundColor: colors.surface, borderColor: layers.hairline },
          ]}
        >
          <View style={styles.lockedTitleRow}>
            <LockGlyph color={colors.alertMystery} />
            <Text style={[typography.subheading, { color: colors.textPrimary }]}>
              Khu vực chống lộ kết truyện
            </Text>
          </View>
          <Text style={[typography.body, { color: colors.textMuted }]}>
            {spoilerCountHint !== undefined && spoilerCountHint > 0
              ? `Hãy mở khóa câu chuyện để tham gia bàn luận chi tiết cùng ${spoilerCountHint} độc giả khác.`
              : "Hãy mở khóa câu chuyện để đọc trọn vẹn và tham gia bàn luận sâu sau khi đọc mà không sợ lộ kết."}
          </Text>
          {onRequestUnlock !== undefined ? (
            <TactilePressable
              accessibilityLabel="Mở khóa câu chuyện để xem bàn luận"
              accessibilityRole="button"
              onPress={onRequestUnlock}
              style={[
                styles.unlockButton,
                { backgroundColor: colors.primaryAccessible },
              ]}
            >
              <Text
                style={[typography.button, { color: primaryButtonTextColor }]}
              >
                Mở khóa câu chuyện
              </Text>
            </TactilePressable>
          ) : null}
        </View>
      ) : (
        <View style={styles.zoneContent}>
          <CommentComposer
            apiClient={apiClient}
            isUnlocked={isUnlocked}
            onCancelReply={() => setReplyTo(null)}
            onRequirePhoneVerification={onRequirePhoneVerification}
            onSubmitted={() => {
              void loadComments(activeZone, null, false);
            }}
            replyTo={replyTo}
            storyId={storyId}
            zone={activeZone}
          />

          {loading ? (
            <View style={styles.centerBox}>
              <ActivityIndicator color={colors.primaryAccessible} size="small" />
              <Text style={[typography.caption, { color: colors.textMuted }]}>
                Đang tải bình luận...
              </Text>
            </View>
          ) : errorMessage !== null ? (
            <View style={styles.centerBox}>
              <Text
                accessibilityRole="alert"
                style={[typography.caption, { color: colors.alertMystery }]}
              >
                {errorMessage}
              </Text>
              <TactilePressable
                accessibilityLabel="Thử tải lại bình luận"
                accessibilityRole="button"
                onPress={() => {
                  void loadComments(activeZone, null, false);
                }}
                style={[
                  styles.retryButton,
                  { borderColor: layers.hairline, backgroundColor: colors.surface },
                ]}
              >
                <Text style={[typography.label, { color: colors.primaryAccessible }]}>
                  Thử lại
                </Text>
              </TactilePressable>
            </View>
          ) : threads.length === 0 ? (
            <View
              style={[
                styles.emptyBox,
                { backgroundColor: colors.surface, borderColor: layers.hairline },
              ]}
            >
              <Text style={[typography.body, { color: colors.textMuted }]}>
                {activeZone === "spoiler"
                  ? "Chưa có bàn luận nào sau khi đọc. Bạn mở lời trước nhé!"
                  : "Chưa có cảm nhận chung nào. Chia sẻ ấn tượng đầu tiên của bạn nhé!"}
              </Text>
            </View>
          ) : (
            <View style={styles.list}>
              {threads.map((thread) => (
                <View key={thread.root.id} style={styles.threadGroup}>
                  {renderCommentCard(thread.root, false)}
                  {thread.replies.map((reply) => renderCommentCard(reply, true))}
                </View>
              ))}

              {nextCursor !== null ? (
                <TactilePressable
                  accessibilityLabel="Xem thêm bình luận"
                  accessibilityRole="button"
                  disabled={loadingMore}
                  onPress={() => {
                    void loadComments(activeZone, nextCursor, true);
                  }}
                  style={[
                    styles.loadMoreButton,
                    {
                      backgroundColor: colors.surface,
                      borderColor: layers.hairline,
                    },
                  ]}
                >
                  {loadingMore ? (
                    <ActivityIndicator
                      color={colors.primaryAccessible}
                      size="small"
                    />
                  ) : (
                    <Text
                      style={[
                        typography.label,
                        { color: colors.primaryAccessible },
                      ]}
                    >
                      Xem thêm bình luận
                    </Text>
                  )}
                </TactilePressable>
              ) : null}
            </View>
          )}
        </View>
      )}

      <ReportSheet
        apiClient={apiClient}
        onClose={() => setReportTarget(null)}
        targetId={reportTarget?.id ?? ""}
        targetTitle={reportTarget?.body.slice(0, 80)}
        targetType="COMMENT"
        visible={reportTarget !== null}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 14,
  },
  tabBar: {
    flexDirection: "row",
    borderRadius: RADII.full,
    borderCurve: "continuous",
    borderWidth: HAIRLINE_WIDTH,
    padding: 4,
    gap: 4,
  },
  tabButton: {
    flex: 1,
    minHeight: 44,
    borderRadius: RADII.full,
    borderCurve: "continuous",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 10,
    gap: 6,
  },
  lockedCard: {
    borderRadius: RADII.lg,
    borderCurve: "continuous",
    borderWidth: HAIRLINE_WIDTH,
    padding: 18,
    gap: 12,
  },
  lockedTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  unlockButton: {
    minHeight: 48,
    borderRadius: RADII.full,
    borderCurve: "continuous",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 18,
    marginTop: 4,
  },
  zoneContent: {
    gap: 14,
  },
  centerBox: {
    alignItems: "center",
    paddingVertical: 16,
    gap: 10,
  },
  retryButton: {
    minHeight: 44,
    borderRadius: RADII.full,
    borderCurve: "continuous",
    borderWidth: HAIRLINE_WIDTH,
    paddingHorizontal: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyBox: {
    borderRadius: RADII.md,
    borderCurve: "continuous",
    borderWidth: HAIRLINE_WIDTH,
    padding: 16,
  },
  list: {
    gap: 12,
  },
  threadGroup: {
    gap: 8,
  },
  commentCard: {
    borderRadius: RADII.md,
    borderCurve: "continuous",
    borderWidth: HAIRLINE_WIDTH,
    padding: 14,
    gap: 8,
  },
  replyCard: {
    marginLeft: 20,
  },
  commentHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  commentAuthorMeta: {
    flex: 1,
    gap: 2,
  },
  commentActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
    marginTop: 2,
  },
  inlineAction: {
    minHeight: 44,
    justifyContent: "center",
    paddingHorizontal: 4,
  },
  loadMoreButton: {
    minHeight: 44,
    borderRadius: RADII.full,
    borderCurve: "continuous",
    borderWidth: HAIRLINE_WIDTH,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
  },
});
