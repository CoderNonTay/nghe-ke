import {
  findNextStoryClues,
  type LanternTrail,
  type NextStoryClue,
  type RetentionStoryInput,
} from "@nghe-ke/shared";
import { useMemo } from "react";
import { StyleSheet, Text, View } from "react-native";
import { PerspectiveCard3D } from "../../components/PerspectiveCard3D";
import { resolveCategoryAccent } from "../../lib/story-artwork";
import {
  ELEVATION,
  HAIRLINE_WIDTH,
  MONOGRAPH_METRICS,
  RADII,
  SURFACE_LAYERS,
} from "../../theme/design-system";
import { THEME_TOKENS } from "../../theme/tokens";
import { TYPOGRAPHY } from "../../theme/typography";
import { getCategoryEditorialLabel, type ReaderThemeSpec } from "./useReaderPrefs";

export interface NextStoryBreadcrumbsProps {
  readonly anchorStory: RetentionStoryInput;
  readonly candidates: readonly RetentionStoryInput[];
  readonly activeTrail?: LanternTrail<RetentionStoryInput> | null;
  readonly illuminatedProvinces?: ReadonlySet<string> | readonly string[];
  readonly limit?: number;
  readonly themeSpec?: ReaderThemeSpec;
  readonly onSelectStory: (story: RetentionStoryInput) => void;
}

/** Định dạng chuỗi la bàn chuẩn cho manh mối tiếp theo (VD: `"320 m · Đông Bắc"`). */
export function formatClueCompassLabel(
  clue: Pick<NextStoryClue, "distanceLabel" | "compassDirectionVi">,
): string {
  return `${clue.distanceLabel} · ${clue.compassDirectionVi}`;
}

/** Tính danh sách manh mối nối mạch đọc từ `findNextStoryClues` (chỉ dùng tọa độ hiển thị công khai). */
export function buildNextStoryBreadcrumbItems(params: {
  readonly anchorStory: RetentionStoryInput;
  readonly candidates: readonly RetentionStoryInput[];
  readonly activeTrail?: LanternTrail<RetentionStoryInput> | null;
  readonly illuminatedProvinces?: ReadonlySet<string> | readonly string[];
  readonly limit?: number;
}): readonly NextStoryClue<RetentionStoryInput>[] {
  return findNextStoryClues(
    params.anchorStory,
    params.candidates,
    params.activeTrail,
    params.limit ?? 3,
    params.illuminatedProvinces,
  );
}

/**
 * Cụm manh mối nối mạch đọc sau khi mở khóa (`docs/07` mục 3.3 & 4.1):
 * - Chỉ hiển thị khi câu chuyện hiện tại đã mở khóa (`UNLOCKED` hoặc `OWN`).
 * - Gợi ý 2–3 truyện tiếp theo kèm hướng la bàn (`"320 m · Đông Bắc"`), chặng cung đường hoặc tỉnh chưa sáng đèn.
 */
export function NextStoryBreadcrumbs({
  anchorStory,
  candidates,
  activeTrail = null,
  illuminatedProvinces,
  limit = 3,
  themeSpec,
  onSelectStory,
}: NextStoryBreadcrumbsProps) {
  const clues = useMemo(
    () =>
      buildNextStoryBreadcrumbItems({
        anchorStory,
        candidates,
        activeTrail,
        illuminatedProvinces,
        limit,
      }),
    [activeTrail, anchorStory, candidates, illuminatedProvinces, limit],
  );

  if (clues.length === 0) {
    return null;
  }

  const isDark = themeSpec?.isDark ?? false;
  const styleMode: "night" | "day" = isDark ? "night" : "day";
  const layers = SURFACE_LAYERS[styleMode];
  const palette = isDark ? THEME_TOKENS.night : THEME_TOKENS.day;
  const textPrimary = themeSpec?.textPrimary ?? palette.textPrimary;
  const textMuted = themeSpec?.textMuted ?? palette.textMuted;
  const surfaceColor = themeSpec?.surface ?? palette.surface;
  const borderColor = themeSpec?.border ?? layers.hairline;
  const accentColor = themeSpec?.accent ?? palette.primaryAccessible;
  const fieldColor = themeSpec?.secondaryField ?? palette.secondaryField;

  return (
    <View
      accessibilityLabel="Manh mối tiếp theo gần đây"
      style={[
        styles.section,
        {
          borderTopColor: borderColor,
        },
      ]}
    >
      <View style={styles.headerRow}>
        <Text style={[TYPOGRAPHY.caption, styles.eyebrow, { color: accentColor }]}>
          MANH MỐI TIẾP THEO GẦN ĐÂY
        </Text>
        <Text style={[TYPOGRAPHY.subheading, { color: textPrimary }]}>
          Nối mạch hành trình địa chí
        </Text>
      </View>

      <View style={styles.cardsColumn}>
        {clues.map((clue) => {
          const catAccent = resolveCategoryAccent(clue.story.category, styleMode);
          const compassText = formatClueCompassLabel(clue);
          const provinceText =
            clue.story.province_name ?? `Tỉnh mã ${clue.story.province_code}`;

          return (
            <PerspectiveCard3D
              accessibilityHint="Chạm để mở câu chuyện tiếp theo"
              accessibilityLabel={`${clue.story.title}, ${compassText}`}
              accessibilityRole="button"
              contentStyle={styles.cardInner}
              key={clue.story.id}
              maxTiltDeg={4}
              onPress={() => onSelectStory(clue.story)}
              style={[
                styles.clueCard,
                ELEVATION.card,
                {
                  backgroundColor: surfaceColor,
                  borderColor,
                },
              ]}
              styleMode={styleMode}
            >
              <View
                pointerEvents="none"
                style={[styles.categoryStripe, { backgroundColor: catAccent }]}
              />

              <View style={styles.clueTopRow}>
                <Text
                  numberOfLines={1}
                  style={[TYPOGRAPHY.caption, styles.tabularNums, { color: accentColor }]}
                >
                  {compassText}
                </Text>

                {clue.isNextTrailStop ? (
                  <View
                    style={[
                      styles.badge,
                      {
                        backgroundColor: layers.amberTint,
                        borderColor: layers.amberBorder,
                      },
                    ]}
                  >
                    <Text style={[TYPOGRAPHY.caption, { color: accentColor }]}>
                      Chặng kế tiếp
                    </Text>
                  </View>
                ) : clue.isUnilluminatedProvince ? (
                  <View
                    style={[
                      styles.badge,
                      {
                        backgroundColor: layers.jadeTint,
                        borderColor: layers.jadeBorder,
                      },
                    ]}
                  >
                    <Text style={[TYPOGRAPHY.caption, { color: fieldColor }]}>
                      Tỉnh chưa sáng đèn
                    </Text>
                  </View>
                ) : (
                  <Text numberOfLines={1} style={[TYPOGRAPHY.caption, { color: textMuted }]}>
                    {provinceText}
                  </Text>
                )}
              </View>

              <Text numberOfLines={2} style={[TYPOGRAPHY.subheading, { color: textPrimary }]}>
                {clue.story.title}
              </Text>

              <View style={styles.clueMetaRow}>
                <Text numberOfLines={1} style={[TYPOGRAPHY.caption, { color: catAccent }]}>
                  {getCategoryEditorialLabel(clue.story.category)}
                </Text>
                <Text numberOfLines={1} style={[TYPOGRAPHY.caption, { color: textMuted }]}>
                  · {clue.story.place_label ?? provinceText}
                </Text>
              </View>
            </PerspectiveCard3D>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    borderTopWidth: HAIRLINE_WIDTH,
    paddingTop: 16,
    gap: 12,
  },
  headerRow: {
    gap: 2,
  },
  eyebrow: {
    letterSpacing: 0.5,
  },
  cardsColumn: {
    gap: 10,
  },
  clueCard: {
    borderRadius: RADII.lg,
    borderCurve: "continuous",
    borderWidth: 1,
  },
  cardInner: {
    position: "relative",
    paddingLeft: 18,
    paddingRight: 14,
    paddingVertical: 14,
    gap: 6,
  },
  categoryStripe: {
    position: "absolute",
    left: 0,
    top: 12,
    bottom: 12,
    width: MONOGRAPH_METRICS.categoryStripeWidth,
    borderTopRightRadius: 2,
    borderBottomRightRadius: 2,
  },
  clueTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  badge: {
    borderRadius: RADII.full,
    borderWidth: 1,
    paddingHorizontal: 9,
    paddingVertical: 2,
  },
  clueMetaRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 4,
  },
  tabularNums: {
    fontVariant: ["tabular-nums"],
  },
});
