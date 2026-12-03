import React from "react";
import { StyleProp, StyleSheet, View, ViewStyle } from "react-native";

import { useTheme } from "../../theme/useTheme";

type CardProps = {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  variant?: "default" | "muted" | "accent";
};

export function Card({ children, style, variant = "default" }: CardProps) {
  const { colors, radius } = useTheme();

  const backgroundColor =
    variant === "muted" ? colors.surfaceMuted : variant === "accent" ? colors.surfaceAlt : colors.surfaceRaised;
  const borderWidth = variant === "accent" ? 2 : 1;

  return (
    <View
      style={[
        styles.base,
        {
          backgroundColor,
          borderColor: colors.border,
          borderRadius: radius.lg,
          borderWidth,
          shadowColor: "#080E20",
          shadowOpacity: 0.22,
          shadowRadius: 8,
          shadowOffset: { width: 0, height: 4 },
          elevation: 4
        },
        style,
        { borderRadius: radius.lg, borderWidth }
      ]}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    padding: 16,
    gap: 10
  }
});
