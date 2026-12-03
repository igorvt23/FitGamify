import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";

import { useTheme } from "../../theme/useTheme";
import { useI18n } from "../../i18n";

export function StatusBanner({ message, onDismiss }: { message: string; onDismiss: () => void }) {
  const { colors, typography } = useTheme();
  const { t } = useI18n();
  if (!message) { return null; }
  return (
    <View accessibilityLiveRegion="polite" style={[styles.banner, { backgroundColor: colors.surfaceAlt, borderColor: colors.border }]}>
      <Text style={{ flex: 1, color: colors.text, fontFamily: typography.body, lineHeight: 22 }}>{message}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel={t("ui.dismiss")} onPress={onDismiss} style={styles.close}>
        <MaterialCommunityIcons name="close" size={20} color={colors.text} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: { position: "absolute", bottom: 16, left: 16, right: 16, borderWidth: 3, borderRadius: 4, padding: 14, gap: 8, flexDirection: "row", alignItems: "center", zIndex: 10, elevation: 8 },
  close: { width: 44, height: 44, alignItems: "center", justifyContent: "center" }
});
