import React from "react";
import { Image, Platform, ScrollView, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useTheme } from "../theme/useTheme";
import { ThemeColors } from "../theme/tokens";

// eslint-disable-next-line @typescript-eslint/no-require-imports
const WEB_MASCOT = require("../img/monkey-transparent.png");
// eslint-disable-next-line @typescript-eslint/no-require-imports
const APP_LOGO = require("../img/logo_fitgamify.png");

export function getAuthPalette(colors: ThemeColors) {
  return {
    screen: colors.background, title: colors.text, subtitle: colors.textMuted,
    cardBg: colors.surface, cardBorder: colors.border, cardShadow: "#080E20",
    inputBg: colors.inputBg, inputBorder: colors.border, placeholder: colors.textMuted,
    label: colors.text, primaryButton: colors.primary, primaryButtonBorder: colors.primaryShadow
  };
}

export const authWebStyles = StyleSheet.create({
  passwordRow: Platform.OS === "web" ? { flexDirection: "column" } : {},
  card: {
    borderWidth: 1,
    borderRadius: 20,
    paddingHorizontal: 24,
    paddingVertical: 24,
    gap: 12,
    shadowOpacity: 0.2,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 }
  }
});

type AuthLayoutProps = {
  title: string;
  subtitle: string;
  backgroundColor: string;
  titleColor: string;
  subtitleColor: string;
  children: React.ReactNode;
};

export function AuthLayout({ title, subtitle, backgroundColor, titleColor, subtitleColor, children }: AuthLayoutProps) {
  const { typography } = useTheme();
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const isWeb = Platform.OS === "web";
  const isDesktop = isWeb && width >= 900;

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor }}
      contentContainerStyle={[
        styles.container,
        { paddingTop: Math.max(insets.top + 16, 30) },
        isWeb && styles.webContainer
      ]}
      keyboardShouldPersistTaps="handled"
    >
      <View style={[styles.content, isWeb && styles.webContent, isDesktop && styles.desktopContent]}>
        <View style={[styles.hero, isDesktop && styles.desktopHero]}>
          <Image
            source={isWeb ? WEB_MASCOT : APP_LOGO}
            style={isWeb ? (isDesktop ? styles.desktopMascot : styles.webMascot) : styles.nativeLogo}
            resizeMode="contain"
            accessibilityLabel="FitGamify"
          />
          {isWeb && <Text style={[styles.brand, { color: titleColor, fontFamily: typography.pixel }]}>FitGamify</Text>}
          <Text style={[
            styles.title,
            { color: titleColor, fontFamily: typography.heading },
            isWeb && styles.webTitle,
            isDesktop && styles.desktopTitle
          ]}>{title}</Text>
          <Text style={[styles.subtitle, { color: subtitleColor, fontFamily: typography.body }]}>{subtitle}</Text>
        </View>
        <View style={[styles.form, isDesktop && styles.desktopForm]}>{children}</View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { paddingHorizontal: 26, paddingBottom: 36 },
  content: { gap: 18 },
  webContainer: { flexGrow: 1, justifyContent: "center", paddingHorizontal: 20, paddingVertical: 36 },
  webContent: { width: "100%", maxWidth: 460, alignSelf: "center", gap: 28 },
  desktopContent: { maxWidth: 960, flexDirection: "row", alignItems: "center", gap: 72 },
  hero: { alignItems: "center", gap: 10 },
  desktopHero: { flex: 1, minWidth: 0, gap: 16 },
  nativeLogo: { width: 138, height: 158 },
  webMascot: { width: 100, height: 100 },
  desktopMascot: { width: 210, height: 210, marginBottom: 8 },
  brand: { fontSize: 16, letterSpacing: 1 },
  title: { fontSize: 44, fontWeight: "900", textAlign: "center", lineHeight: 50 },
  webTitle: { fontSize: 30, lineHeight: 36 },
  desktopTitle: { fontSize: 40, lineHeight: 46 },
  subtitle: { fontSize: 16, textAlign: "center", lineHeight: 24 },
  form: { width: "100%" },
  desktopForm: { width: 420 }
});
