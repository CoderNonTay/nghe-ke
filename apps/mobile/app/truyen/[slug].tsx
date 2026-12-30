import { useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { TactilePressable } from "../../src/components/TactilePressable";
import { parseStoryPreview, type StoryPreview } from "../../src/features/story/useReaderPrefs";
import { analyticsQueue } from "../../src/lib/analytics-queue";
import { ApiClientError, getSharedApiClient } from "../../src/lib/api-client";
import { authStore } from "../../src/lib/auth-store";
import { HAIRLINE_WIDTH, RADII, SURFACE_LAYERS } from "../../src/theme/design-system";
import { useTheme } from "../../src/theme/ThemeProvider";

/** Chuẩn hóa tham số `slug` nhận từ Universal Link / App Link `ngheke://truyen/[slug]`. */
export function normalizeStorySlugParam(
  raw: string | readonly string[] | undefined,
): string | null {
  const first = Array.isArray(raw) ? raw[0] : raw;
  if (typeof first !== "string") return null;
  const trimmed = first.trim();
  if (trimmed.length === 0 || trimmed.length > 140) return null;
  return trimmed;
}

/** Đường dẫn API công khai đổi `slug` sang bản đọc thử 20% + `id` (docs/15 S6-02). */
export function buildPreviewBySlugPath(slug: string): string {
  return `/stories/${encodeURIComponent(slug.trim())}/preview`;
}

/**
 * Định tuyến Deep Link `/truyen/[slug]` (docs/15 S6-02):
 * - Gọi `GET /stories/:slug/preview` qua `getSharedApiClient()` (chạy thông suốt cả API LAN lẫn sandbox/guest offline).
 * - Đổi `slug` sang `id` rồi điều hướng sang màn hình đọc `/story/[id]`.
 */
export default function StorySlugDeepLinkScreen() {
  const params = useLocalSearchParams<{ slug?: string | string[] }>();
  const router = useRouter();
  const { colors, typography, isDark, mode } = useTheme();
  const layers = SURFACE_LAYERS[mode];
  const slug = normalizeStorySlugParam(params.slug);

  const [loading, setLoading] = useState(true);
  const [preview, setPreview] = useState<StoryPreview | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const primaryButtonTextColor = isDark ? colors.background : "#FFFFFF";
  const apiClient = getSharedApiClient();

  const resolveSlug = useCallback(async () => {
    if (slug === null) {
      setLoading(false);
      setErrorMessage("Liên kết câu chuyện không hợp lệ.");
      return;
    }

    setLoading(true);
    setErrorMessage(null);

    try {
      const data = await apiClient.request<StoryPreview>(
        buildPreviewBySlugPath(slug),
        {
          method: "GET",
          auth: authStore.getAccessToken() !== null,
          parse: parseStoryPreview,
        },
      );

      setPreview(data);
      analyticsQueue.track("preview_viewed", {
        story_id: data.id,
        source: "share",
      });

      router.replace(`/story/${encodeURIComponent(data.id)}` as never);
    } catch (error) {
      setErrorMessage(
        error instanceof ApiClientError
          ? error.userMessage
          : "Không mở được câu chuyện lúc này. Bạn kiểm tra lại mạng rồi thử lại nhé.",
      );
    } finally {
      setLoading(false);
    }
  }, [apiClient, router, slug]);

  useEffect(() => {
    void resolveSlug();
  }, [resolveSlug]);

  return (
    <SafeAreaView
      style={[styles.safeArea, { backgroundColor: colors.background }]}
    >
      <ScrollView contentContainerStyle={styles.container}>
        {loading ? (
          <View style={styles.centerBox}>
            <ActivityIndicator color={colors.primaryAccessible} size="large" />
            <Text style={[typography.body, { color: colors.textMuted }]}>
              Đang mở câu chuyện...
            </Text>
          </View>
        ) : preview !== null ? (
          <View
            style={[
              styles.card,
              { backgroundColor: colors.surface, borderColor: layers.hairline },
            ]}
          >
            <Text style={[typography.label, { color: colors.primaryAccessible }]}>
              {preview.place_label} · {preview.ward_display_name},{" "}
              {preview.province_name}
            </Text>
            <Text style={[typography.storyTitle, { color: colors.textPrimary }]}>
              {preview.title}
            </Text>
            <Text style={[typography.storyBody, { color: colors.textPrimary }]}>
              {preview.hook_preview}
            </Text>

            <TactilePressable
              accessibilityLabel="Mở truyện trong trình đọc"
              accessibilityRole="button"
              onPress={() =>
                router.replace(
                  `/story/${encodeURIComponent(preview.id)}` as never,
                )
              }
              style={[
                styles.primaryButton,
                { backgroundColor: colors.primaryAccessible },
              ]}
            >
              <Text
                style={[typography.button, { color: primaryButtonTextColor }]}
              >
                Tiếp tục đọc truyện
              </Text>
            </TactilePressable>
          </View>
        ) : (
          <View
            style={[
              styles.card,
              { backgroundColor: colors.surface, borderColor: layers.hairline },
            ]}
          >
            <Text style={[typography.heading, { color: colors.textPrimary }]}>
              Chưa mở được câu chuyện
            </Text>
            <Text
              accessibilityRole="alert"
              style={[typography.body, { color: colors.textMuted }]}
            >
              {errorMessage ??
                "Không tìm thấy câu chuyện này, có thể truyện đã được gỡ hoặc tạm ẩn."}
            </Text>

            <View style={styles.actions}>
              {slug !== null ? (
                <TactilePressable
                  accessibilityLabel="Thử mở lại câu chuyện"
                  accessibilityRole="button"
                  onPress={() => {
                    void resolveSlug();
                  }}
                  style={[
                    styles.secondaryButton,
                    {
                      backgroundColor: colors.background,
                      borderColor: layers.hairline,
                    },
                  ]}
                >
                  <Text
                    style={[
                      typography.button,
                      { color: colors.primaryAccessible },
                    ]}
                  >
                    Thử lại
                  </Text>
                </TactilePressable>
              ) : null}

              <TactilePressable
                accessibilityLabel="Quay lại Bản Đồ Nghe Kể"
                accessibilityRole="button"
                onPress={() => router.replace("/(tabs)" as never)}
                style={[
                  styles.primaryButton,
                  { backgroundColor: colors.primaryAccessible },
                ]}
              >
                <Text
                  style={[typography.button, { color: primaryButtonTextColor }]}
                >
                  Về Bản Đồ
                </Text>
              </TactilePressable>
            </View>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  container: {
    flexGrow: 1,
    justifyContent: "center",
    padding: 20,
  },
  centerBox: {
    alignItems: "center",
    gap: 12,
  },
  card: {
    borderRadius: RADII.lg,
    borderCurve: "continuous",
    borderWidth: HAIRLINE_WIDTH,
    padding: 20,
    gap: 14,
  },
  actions: {
    flexDirection: "row",
    gap: 12,
    marginTop: 4,
  },
  secondaryButton: {
    flex: 1,
    minHeight: 48,
    borderRadius: RADII.full,
    borderCurve: "continuous",
    borderWidth: HAIRLINE_WIDTH,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryButton: {
    flex: 1,
    minHeight: 48,
    borderRadius: RADII.full,
    borderCurve: "continuous",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
  },
});
