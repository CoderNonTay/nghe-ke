import React from "react";
import { Text, View } from "react-native";
import { VIETNAM_PROVINCES } from "@nghe-ke/shared";
import { THEME_TOKENS } from "../../src/theme/tokens";

export default function ProfilePassportTab() {
  return (
    <View style={{ flex: 1, backgroundColor: THEME_TOKENS.day.background, padding: 24, justifyContent: "center" }}>
      <Text style={{ color: THEME_TOKENS.day.textPrimary, fontSize: 22 }}>
        Hộ Chiếu Vùng Đất (0/{VIETNAM_PROVINCES.length} tỉnh/thành đã đặt chân)
      </Text>
    </View>
  );
}
