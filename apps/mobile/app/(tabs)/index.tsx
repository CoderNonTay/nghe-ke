import React from "react";
import { Text, View } from "react-native";
import { SOVEREIGNTY_LABELS, VIETNAM_PROVINCES } from "@nghe-ke/shared";
import { VI_STRINGS } from "../../src/i18n/vi";
import { THEME_TOKENS } from "../../src/theme/tokens";

/**
 * Khung 5 Tab chuẩn Mạng xã hội Kể chuyện (S0-05 & docs/07 Mục 2):
 * 1. Bản Đồ · 2. Dòng Chảy · 3. Kể Chuyện · 4. Túi Ký Ức · 5. Hộ Chiếu (34 tỉnh/thành)
 * Không hiển thị bất kỳ mục Xu Vàng / VIP / Ngọc Kể nào ở Phase 1A (CLAUDE.md Quy tắc 6).
 */
export default function MapHomeTab() {
  return (
    <View
      style={{
        flex: 1,
        backgroundColor: THEME_TOKENS.night.background,
        padding: 24,
        justifyContent: "center",
      }}
    >
      <Text style={{ color: THEME_TOKENS.night.primaryAccent, fontSize: 14, fontWeight: "600" }}>
        {VI_STRINGS.appName} • Phase 1A
      </Text>
      <Text style={{ color: THEME_TOKENS.night.textPrimary, fontSize: 24, marginTop: 8 }}>
        Bản đồ {VIETNAM_PROVINCES.length} tỉnh/thành Việt Nam
      </Text>
      <Text style={{ color: THEME_TOKENS.night.secondaryField, fontSize: 14, marginTop: 12 }}>
        Lớp nhãn chủ quyền luôn bật: {SOVEREIGNTY_LABELS.map((s) => s.nameVi).join(" • ")}
      </Text>
    </View>
  );
}
