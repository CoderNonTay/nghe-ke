import React from "react";
import { Text, View } from "react-native";
import { THEME_TOKENS } from "../../src/theme/tokens";

export default function MemoryPocketTab() {
  return (
    <View style={{ flex: 1, backgroundColor: THEME_TOKENS.day.background, padding: 24, justifyContent: "center" }}>
      <Text style={{ color: THEME_TOKENS.day.textPrimary, fontSize: 22 }}>
        Túi Ký Ức Ngoại Tuyến & Trạm Đốm Lửa
      </Text>
    </View>
  );
}
