import {
  findNextStoryClues,
  type LanternTrail,
  type NextStoryClue,
  type RetentionStoryInput,
} from "@nghe-ke/shared";
import { useMemo } from "react";
import { StyleSheet, Text, View } from "react-native";
import { TactilePressable } from "../../components/TactilePressable";
import { HAIRLINE_WIDTH } from "../../theme/design-system";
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
 * Cụm manh mối nối mạch đọc dạng hàng phẳng ngăn cách đường kẻ mảnh sau khi mở khóa.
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
  const palette = isDark ? THEME_TOKENS.night : THEME_TOKENS.day;
  const textPrimary = themeSpec?.textPrimary ?? palette.textPrimary;
  const textMuted = themeSpec?.textMuted ?? palette.textMuted;
  const borderColor = themeSpec?.border ?? palette.border;
  const accentColor = themeSpec?.accent ?? palette.primaryAccessible;
  const fieldColor = themeSpec?.secondaryField ?? palette.secondaryField;

  return (
    <View
      accessibilityLabel="Manh mối tiếp theo gần đây"
      style={[styles.section, { borderTopColor: borderColor }]}
    >
      <Text style={[TYPOGRAPHY.subheading, { color: textPrimary }]}>
        Đọc tiếp gần đây
      </Text>

      <View>
        {clues.map((clue) => {
          const compassText = formatClueCompassLabel(clue);
          const provinceText =
            clue.story.province_name ?? `Tỉnh mã ${clue.story.province_code}`;
          const statusNote = clue.isNextTrailStop
            ? "Chặng kế tiếp"
            : clue.isUnilluminatedProvince
              ? "Tỉnh chưa sáng đèn"
              : provinceText;

          return (
            <TactilePressable
              accessibilityHint="Chạm để mở câu chuyện tiếp theo"
              accessibilityLabel={`${clue.story.title}, ${compassText}`}
              accessibilityRole="button"
              feedback="tint"
              key={clue.story.id}
              onPress={() => onSelectStory(clue.story)}
              style={[styles.clueRow, { borderTopColor: borderColor }]}
            >
              <Text
                numberOfLines={1}
                style={[TYPOGRAPHY.caption, styles.tabularNums, { color: clue.isUnilluminatedProvince ? fieldColor : accentColor }]}
              >
                {compassText} · {statusNote}
              </Text>

              <Text style={[TYPOGRAPHY.subheading, { color: textPrimary }]}>
                {clue.story.title}
              </Text>

              <Text numberOfLines={1} style={[TYPOGRAPHY.caption, { color: textMuted }]}>
                {getCategoryEditorialLabel(clue.story.category)} ·{" "}
                {clue.story.place_label ?? provinceText}
              </Text>
            </TactilePressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    borderTopWidth: HAIRLINE_WIDTH,
    paddingTop: 18,
    gap: 8,
  },
  clueRow: {
    borderTopWidth: HAIRLINE_WIDTH,
    paddingVertical: 14,
    gap: 4,
  },
  tabularNums: {
    fontVariant: ["tabular-nums"],
  },
});
