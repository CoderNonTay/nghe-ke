import { VIETNAM_PROVINCES } from "@nghe-ke/shared";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useTheme } from "../../theme/ThemeProvider";
import { THEME_TOKENS } from "../../theme/tokens";

/** Tổng số tỉnh/thành hợp lệ tại Việt Nam (34 tỉnh/thành, không còn cấp huyện — AGENTS.md Quy tắc 7). */
export const PASSPORT_TOTAL_PROVINCES = VIETNAM_PROVINCES.length;

/** Thông báo quyền riêng tư bắt buộc hiển thị trên Hộ chiếu Vùng Đất (docs/15 S3-06). */
export const PASSPORT_PRIVACY_NOTE =
  "Chỉ hiển thị riêng với bạn — danh sách tỉnh/thành đã đặt chân không công khai với bất kỳ ai khác.";

/** Bản ghi tỉnh/thành khớp phản hồi `GET /me/passport` (docs/15 S3-06). */
export interface PassportProvinceEntry {
  readonly province_code: string;
  readonly name: string;
  readonly stamped: boolean;
  readonly count: number;
  readonly first_stamped_at: string | null;
}

export interface PassportCellItem {
  readonly provinceCode: string;
  readonly name: string;
  readonly unitType: "TINH" | "THANH_PHO";
  readonly mergedFrom: string | null;
  readonly stamped: boolean;
  readonly count: number;
  readonly firstStampedAt: string | null;
}

export interface PassportGridData {
  readonly visited: number;
  readonly total: number;
  readonly cells: readonly PassportCellItem[];
}

/**
 * Dựng dữ liệu lưới đúng 34 tỉnh/thành từ `VIETNAM_PROVINCES` kết hợp dấu mộc thực địa từ `GET /me/passport`.
 * Chỉ những tỉnh có `stamped === true` và `count > 0` (từ mở khóa GPS / Đi ngang bỏ túi) mới sáng dấu mộc.
 */
export function buildPassportGridData(
  entries: readonly PassportProvinceEntry[] = [],
): PassportGridData {
  const byCode = new Map<string, PassportProvinceEntry>();
  for (const entry of entries) {
    byCode.set(entry.province_code, entry);
  }

  const cells: PassportCellItem[] = VIETNAM_PROVINCES.map((province) => {
    const match = byCode.get(province.code);
    const count = match && Number.isFinite(match.count) ? Math.max(0, Math.floor(match.count)) : 0;
    const stamped = Boolean(match?.stamped && count > 0);
    return {
      provinceCode: province.code,
      name: province.name,
      unitType: province.unitType,
      mergedFrom: province.mergedFrom,
      stamped,
      count: stamped ? count : 0,
      firstStampedAt: stamped ? (match?.first_stamped_at ?? null) : null,
    };
  });

  const visited = cells.filter((cell) => cell.stamped).length;
  return {
    visited,
    total: VIETNAM_PROVINCES.length,
    cells,
  };
}

export interface PassportGridProps {
  readonly entries?: readonly PassportProvinceEntry[];
  readonly onSelectProvince?: (cell: PassportCellItem) => void;
}

/**
 * Lưới Hộ chiếu Vùng Đất gồm đúng 34 tỉnh/thành Việt Nam (docs/07 mục 4, docs/15 S3-06).
 * - Chỉ chủ tài khoản mới xem được (không có chế độ xem công khai hộ chiếu người khác).
 * - Tỉnh nào đã mở khóa thực địa (GPS / Đi ngang bỏ túi) sẽ sáng con dấu mộc đỏ kiểu triện xưa.
 */
export function PassportGrid({ entries = [], onSelectProvince }: PassportGridProps) {
  const { colors, typography, isDark } = useTheme();
  const grid = buildPassportGridData(entries);
  const sealColor = isDark ? colors.alertMystery : THEME_TOKENS.day.alertMystery;
  const stampedBg = isDark ? "rgba(239, 68, 68, 0.1)" : "rgba(153, 27, 27, 0.05)";

  return (
    <View style={styles.container}>
      <View
        style={[
          styles.summaryCard,
          {
            backgroundColor: colors.surface,
            borderColor: colors.border,
          },
        ]}
      >
        <Text style={[typography.heading, { color: colors.textPrimary }]}>
          Hộ Chiếu Vùng Đất
        </Text>
        <Text style={[typography.subheading, { color: colors.primaryAccessible }]}>
          {grid.visited}/{grid.total} tỉnh/thành đã đặt chân
        </Text>
        <Text style={[typography.caption, { color: colors.textMuted }]}>
          {PASSPORT_PRIVACY_NOTE}
        </Text>
        <Text style={[typography.caption, { color: colors.textMuted }]}>
          Chỉ những câu chuyện mở khóa thực địa tại chỗ mới đóng dấu mộc tỉnh/thành. Mở từ xa bằng
          Đốm Lửa không đóng dấu.
        </Text>
      </View>

      <View style={styles.grid}>
        {grid.cells.map((cell) => {
          const unitPrefix = cell.unitType === "THANH_PHO" ? "TP." : "Tỉnh";
          return (
            <Pressable
              accessibilityLabel={`${unitPrefix} ${cell.name}: ${
                cell.stamped ? `đã đóng dấu với ${cell.count} truyện` : "chưa đặt chân"
              }`}
              accessibilityRole="button"
              key={cell.provinceCode}
              onPress={() => onSelectProvince?.(cell)}
              style={[
                styles.cell,
                {
                  backgroundColor: cell.stamped ? stampedBg : colors.surface,
                  borderColor: cell.stamped ? sealColor : colors.border,
                },
              ]}
            >
              <View style={styles.cellTopRow}>
                <Text style={[typography.caption, { color: colors.textMuted }]}>
                  {unitPrefix}
                </Text>
                {cell.stamped ? (
                  <View style={[styles.miniSeal, { borderColor: sealColor }]}>
                    <Text
                      style={[
                        styles.miniSealText,
                        {
                          color: sealColor,
                          fontFamily: THEME_TOKENS.fonts.serifBold,
                        },
                      ]}
                    >
                      DẤU
                    </Text>
                  </View>
                ) : null}
              </View>

              <Text
                numberOfLines={2}
                style={[
                  typography.bodySemiBold,
                  { color: cell.stamped ? sealColor : colors.textPrimary },
                ]}
              >
                {cell.name}
              </Text>

              <Text
                style={[
                  typography.caption,
                  { color: cell.stamped ? colors.textPrimary : colors.textMuted },
                ]}
              >
                {cell.stamped ? `${cell.count} truyện thực địa` : "Chưa có dấu mộc"}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 16,
  },
  summaryCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    gap: 6,
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    gap: 10,
  },
  cell: {
    width: "48%",
    minHeight: 96,
    borderRadius: 14,
    borderWidth: 1,
    padding: 12,
    justifyContent: "space-between",
    gap: 6,
  },
  cellTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 6,
  },
  miniSeal: {
    borderWidth: 1,
    borderRadius: 4,
    paddingHorizontal: 5,
    paddingVertical: 1,
    transform: [{ rotate: "-8deg" }],
  },
  miniSealText: {
    fontSize: 9,
    lineHeight: 12,
    letterSpacing: 0.8,
  },
});
