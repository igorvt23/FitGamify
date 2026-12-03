import React from "react";
import { View } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { ScreenLayout } from "../components/ResponsiveLayout";
import { WeeklyTrainingCard } from "../components/WeeklyTrainingCard";
import { Button } from "../components/ui/Button";
import { useTheme } from "../theme/useTheme";

export function WeeklyTrainingScreen() {
  const navigation = useNavigation();
  const { colors } = useTheme();
  return <ScreenLayout style={{ backgroundColor: colors.background }} contentContainerStyle={{ padding: 20 }}>
    <View style={{ width: "100%", maxWidth: 760, alignSelf: "center", gap: 16 }}>
    <Button label="Voltar" variant="ghost" onPress={() => navigation.goBack()} />
    <WeeklyTrainingCard />
    </View>
  </ScreenLayout>;
}
