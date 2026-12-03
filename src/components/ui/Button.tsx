import React from "react";
import { Pressable, StyleProp, StyleSheet, Text, View, ViewStyle } from "react-native";

import { useTheme } from "../../theme/useTheme";

type ButtonVariant = "primary" | "secondary" | "danger" | "ghost" | "outline";

type ButtonSize = "sm" | "md" | "lg";

type ButtonProps = {
  label: string;
  onPress?: () => void;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  variant?: ButtonVariant;
  size?: ButtonSize;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  pill?: boolean;
  pixel?: boolean;
};

export function Button({
  label,
  onPress,
  disabled,
  style,
  variant = "primary",
  size = "md",
  leftIcon,
  rightIcon,
  pill,
  pixel = false
}: ButtonProps) {
  const { colors, radius, typography } = useTheme();

  const sizeStyle = sizeStyles[size];
  const palette = getVariantPalette(variant, colors);
  const isGhost = variant === "ghost";

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: Boolean(disabled) }}
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.base,
        sizeStyle,
        {
          borderRadius: pill ? radius.pill : radius.md,
          backgroundColor: palette.backgroundColor,
          borderColor: palette.borderColor,
          borderWidth: isGhost ? 0 : 2,
          borderBottomWidth: isGhost ? 0 : 4
        },
        disabled ? styles.disabled : null,
        style,
        !isGhost && { borderRadius: radius.md, borderWidth: 1, borderBottomWidth: pressed ? 1 : 4 },
        pressed && !disabled ? { transform: [{ translateY: 3 }], opacity: 0.9 } : null
      ]}
    >
      <View style={styles.row}>
        {leftIcon ? <View style={styles.icon}>{leftIcon}</View> : null}
        <Text style={[styles.label, { color: palette.textColor, fontFamily: pixel ? typography.pixel : typography.title }, pixel && { fontSize: 10, lineHeight: 17 }]}>{label}</Text>
        {rightIcon ? <View style={styles.icon}>{rightIcon}</View> : null}
      </View>
    </Pressable>
  );
}

function getVariantPalette(variant: ButtonVariant, colors: ReturnType<typeof useTheme>["colors"]) {
  if (variant === "secondary") {
    return {
      backgroundColor: colors.surface,
      borderColor: colors.border,
      textColor: colors.text
    };
  }

  if (variant === "danger") {
    return {
      backgroundColor: colors.danger,
      borderColor: colors.primaryShadow,
      textColor: "#FFFFFF"
    };
  }

  if (variant === "ghost") {
    return {
      backgroundColor: "transparent",
      borderColor: "transparent",
      textColor: colors.text
    };
  }

  if (variant === "outline") {
    return {
      backgroundColor: colors.surface,
      borderColor: colors.border,
      textColor: colors.text
    };
  }

  return {
    backgroundColor: colors.primary,
    borderColor: colors.primaryShadow,
    textColor: "#FFFFFF"
  };
}

const sizeStyles = StyleSheet.create({
  sm: {
    paddingVertical: 10,
    paddingHorizontal: 14
  },
  md: {
    paddingVertical: 12,
    paddingHorizontal: 18
  },
  lg: {
    paddingVertical: 14,
    paddingHorizontal: 20
  }
});

const styles = StyleSheet.create({
  base: {
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center"
  },
  disabled: {
    opacity: 0.55
  },
  label: {
    fontWeight: "700",
    fontSize: 14,
    textAlign: "center",
    flexShrink: 1
  },
  row: {
    maxWidth: "100%",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8
  },
  icon: {
    alignItems: "center",
    justifyContent: "center"
  }
});
