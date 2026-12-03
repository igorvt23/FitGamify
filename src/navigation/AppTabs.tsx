import React from "react";
import { Keyboard, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { BottomTabBar, BottomTabBarProps, createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { WorkoutScreen } from "../screens/WorkoutScreen";
import { DashboardScreen } from "../screens/DashboardScreen";
import { AchievementsScreen } from "../screens/AchievementsScreen";
import { SettingsScreen } from "../screens/SettingsScreen";
import { PlansScreen } from "../screens/PlansScreen";
import { useTheme } from "../theme/useTheme";
import { useI18n } from "../i18n";
import { useResponsiveLayout } from "../components/ResponsiveLayout";

type TabParamList = {
  Workout: undefined;
  Plans: undefined;
  Dashboard: undefined;
  Achievements: undefined;
  Settings: undefined;
};
const Tab = createBottomTabNavigator<TabParamList>();

const BOTTOM_ROUTES = ["Plans", "Dashboard", "Workout", "Achievements", "Settings"] as const;
const TAB_ICONS = {
  Plans: "calendar-edit-outline", Dashboard: "chart-box-outline", Workout: "home-variant-outline",
  Achievements: "trophy-outline", Settings: "cog-outline"
} as const;

function ArcadeTabBar({ state, descriptors, navigation, insets }: BottomTabBarProps) {
  const { colors, typography } = useTheme();
  const { t } = useI18n();
  const { width } = useResponsiveLayout();
  const [keyboardVisible, setKeyboardVisible] = React.useState(false);
  React.useEffect(() => {
    const show = Keyboard.addListener("keyboardDidShow", () => setKeyboardVisible(true));
    const hide = Keyboard.addListener("keyboardDidHide", () => setKeyboardVisible(false));
    return () => { show.remove(); hide.remove(); };
  }, []);
  if (keyboardVisible && Platform.OS !== "web") return null;
  return (
    <View style={[styles.dockSpace, { backgroundColor: colors.background, paddingBottom: Math.max(insets.bottom, 10) }]}>
      <View accessibilityRole="tablist" style={[styles.dock, { backgroundColor: colors.tabBar, borderColor: colors.border }]}>
        {BOTTOM_ROUTES.map((name) => {
          const route = state.routes.find((item) => item.name === name)!;
          const selected = state.routes[state.index].key === route.key;
          const home = name === "Workout";
          const key = name === "Plans" ? "plans" : name === "Dashboard" ? (width < 360 ? "dashboardShort" : "dashboard")
            : name === "Achievements" ? (width < 360 ? "achievementsShort" : "achievements") : name === "Settings" ? "settings" : "home";
          const color = selected ? colors.primaryStrong : colors.textMuted;
          return (
            <Pressable key={route.key} accessibilityRole="tab" accessibilityState={{ selected }}
              accessibilityLabel={home ? t("tab.home") : descriptors[route.key].options.title}
              onPress={() => {
                const event = navigation.emit({ type: "tabPress", target: route.key, canPreventDefault: true });
                if (!selected && !event.defaultPrevented) navigation.navigate(route.name, route.params);
              }}
              onLongPress={() => navigation.emit({ type: "tabLongPress", target: route.key })}
              style={({ pressed }) => [styles.tab, pressed && { opacity: 0.7 }]}>
              <View style={home ? [styles.home, { backgroundColor: colors.primary, borderColor: colors.background, shadowColor: colors.primary }]
                : [styles.icon, selected && { backgroundColor: colors.primarySoft }]}>
                <MaterialCommunityIcons name={TAB_ICONS[name]} size={home ? 28 : 23} color={home ? "#FFFFFF" : color} />
              </View>
              <Text numberOfLines={1} style={[styles.label, { color, fontFamily: typography.title }, home && styles.homeLabel]}>{t(`tab.${key}`)}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export function AppTabs() {
  const { colors, typography } = useTheme();
  const { t } = useI18n();
  const { isDesktop, width } = useResponsiveLayout();
  const insets = useSafeAreaInsets();
  const icon = (name: React.ComponentProps<typeof MaterialCommunityIcons>["name"]) =>
    ({ color, size }: { color: string; size: number }) => <MaterialCommunityIcons name={name} size={size} color={color} />;

  return (
    <Tab.Navigator initialRouteName="Workout" tabBar={(props) => isDesktop ? <BottomTabBar {...props} /> : <ArcadeTabBar {...props} />} screenOptions={{
      headerShown: false,
      tabBarPosition: isDesktop ? "left" : "bottom",
      tabBarShowLabel: true,
      tabBarLabelPosition: isDesktop ? "beside-icon" : "below-icon",
      tabBarActiveTintColor: colors.primaryStrong,
      tabBarInactiveTintColor: colors.textMuted,
      tabBarActiveBackgroundColor: colors.primarySoft,
      tabBarLabelStyle: { fontFamily: typography.title, fontSize: isDesktop ? 15 : 11 },
      tabBarItemStyle: { borderRadius: 12, margin: isDesktop ? 6 : 3, minHeight: 52 },
      tabBarStyle: isDesktop ? {
        width: 224, minWidth: 224, maxWidth: 224, flexBasis: 224, backgroundColor: colors.tabBar, borderRightWidth: 1, borderColor: colors.border,
        borderTopWidth: 0, paddingTop: 24, paddingHorizontal: 8
      } : {
        backgroundColor: colors.tabBar, borderTopWidth: 1, borderColor: colors.border,
        height: 76 + insets.bottom, paddingBottom: Math.max(insets.bottom, 6), paddingTop: 6
      },
      tabBarHideOnKeyboard: true
    }}>
      <Tab.Screen name="Workout" component={WorkoutScreen} options={{ title: t("tab.workout"), tabBarIcon: icon("dumbbell") }} />
      <Tab.Screen name="Plans" component={PlansScreen} options={{ title: t("tab.plans"), tabBarIcon: icon("calendar-edit") }} />
      <Tab.Screen name="Dashboard" component={DashboardScreen} options={{ title: t("tab.dashboard"), tabBarLabel: t(width < 360 ? "tab.dashboardShort" : "tab.dashboard"), tabBarAccessibilityLabel: t("tab.dashboard"), tabBarIcon: icon("chart-line") }} />
      <Tab.Screen name="Achievements" component={AchievementsScreen} options={{ title: t("tab.achievements"), tabBarLabel: t(width < 360 ? "tab.achievementsShort" : "tab.achievements"), tabBarAccessibilityLabel: t("tab.achievements"), tabBarIcon: icon("trophy-award") }} />
      <Tab.Screen name="Settings" component={SettingsScreen} options={{ title: t("tab.settings"), tabBarIcon: icon("cog-outline") }} />
    </Tab.Navigator>
  );
}

const styles = StyleSheet.create({
  dockSpace: { paddingTop: 22, paddingHorizontal: 12 },
  dock: { flexDirection: "row", borderWidth: 1, borderRadius: 24, height: 70, maxWidth: 700, width: "100%", alignSelf: "center", paddingHorizontal: 4 },
  tab: { flex: 1, minWidth: 0, minHeight: 48, alignItems: "center", justifyContent: "center", gap: 2 },
  icon: { width: 42, height: 32, alignItems: "center", justifyContent: "center", borderRadius: 12 },
  label: { fontSize: 10, maxWidth: "100%" },
  home: { width: 64, height: 64, borderRadius: 24, borderWidth: 6, alignItems: "center", justifyContent: "center", marginTop: -27, shadowOpacity: 0.25, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 5 },
  homeLabel: { marginTop: 0 }
});
