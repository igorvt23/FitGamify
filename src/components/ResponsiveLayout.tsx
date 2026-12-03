import React from "react";
import { Platform, ScrollView, ScrollViewProps, StyleSheet, View, ViewProps, useWindowDimensions } from "react-native";

export function useResponsiveLayout() {
  const { width } = useWindowDimensions();
  const isWeb = Platform.OS === "web";
  return { isWeb, isDesktop: isWeb && width >= 1100, isTablet: width >= 700, width };
}

export function ScreenLayout({ contentContainerStyle, children, ...props }: ScrollViewProps) {
  const { isWeb, isDesktop } = useResponsiveLayout();
  return (
    <ScrollView {...props} keyboardShouldPersistTaps="handled">
      <View style={[styles.content, contentContainerStyle, isWeb && styles.webContent, isDesktop && styles.desktopContent, { paddingBottom: 32 }]}>
        {children}
      </View>
    </ScrollView>
  );
}

export function ResponsiveGrid({ children, style, ...props }: ViewProps) {
  return <View {...props} style={[styles.grid, style]}>{children}</View>;
}

export function ResponsivePanel({ children, style, ...props }: ViewProps) {
  const { isTablet } = useResponsiveLayout();
  return <View {...props} style={[styles.panel, isTablet && styles.widePanel, style]}>{children}</View>;
}

const styles = StyleSheet.create({
  content: { width: "100%", alignSelf: "center" },
  webContent: { maxWidth: 1200 },
  desktopContent: { paddingHorizontal: 28, paddingVertical: 28 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 20, alignItems: "flex-start" },
  panel: { width: "100%", minWidth: 0, gap: 16 },
  widePanel: { width: "47%", flexGrow: 1, flexShrink: 1 }
});
