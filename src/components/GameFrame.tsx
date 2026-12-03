import React from "react";
import { Image, StyleSheet, Text, View } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";

import { useAppContext } from "../state/AppContext";
import { useTheme } from "../theme/useTheme";
import { useResponsiveLayout } from "./ResponsiveLayout";

// eslint-disable-next-line @typescript-eslint/no-require-imports
const MASCOT = require("../img/monkey-transparent.png");

export function GameFrame({ children }: { children: React.ReactNode }) {
  const { profile, authUser } = useAppContext();
  const { colors, typography } = useTheme();
  const { isWeb, isTablet } = useResponsiveLayout();
  if (!isWeb || !authUser) {
    return <View style={{ flex: 1 }}>{children}</View>;
  }
  return (
    <View style={[styles.outer, { backgroundColor: colors.surfaceMuted }]}>
      <View style={[styles.frame, { backgroundColor: colors.background }]}>
        <View style={[styles.header, { borderColor: colors.border, backgroundColor: colors.surface }]}>
          <View style={styles.brand}>
            <Image source={MASCOT} style={styles.mascot} resizeMode="contain" accessibilityLabel="FitGamify" />
            <Text style={{ color: colors.primaryStrong, fontFamily: typography.pixel, fontSize: isTablet ? 17 : 12 }}>FitGamify</Text>
          </View>
          <View style={[styles.player, { backgroundColor: colors.surfaceAlt, borderColor: colors.border }]}>
            <MaterialCommunityIcons name="star-four-points" color={colors.primaryStrong} size={20} />
            {isTablet && <Text numberOfLines={1} style={{ color: colors.text, fontFamily: typography.title, maxWidth: 180 }}>{profile?.displayName}</Text>}
            <Text style={{ color: colors.text, fontFamily: typography.title }}>🔥 {profile?.currentStreak ?? 0}</Text>
          </View>
        </View>
        <View style={styles.main}>{children}</View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  outer: { flex: 1 },
  frame: { flex: 1, width: "100%", maxWidth: 1600, alignSelf: "center" },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 16, paddingHorizontal: 20, paddingVertical: 12, borderBottomWidth: 1 },
  brand: { flexDirection: "row", alignItems: "center", gap: 12 },
  mascot: { width: 42, height: 42 },
  player: { flexDirection: "row", alignItems: "center", gap: 10, borderWidth: 1, padding: 10, borderRadius: 12 },
  main: { flex: 1, minWidth: 0 }
});
