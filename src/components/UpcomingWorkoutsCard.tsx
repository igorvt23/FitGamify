import React, { useMemo } from "react";
import { StyleSheet, Text, View } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";

import { getUpcomingWorkouts, getWorkoutDisplayName } from "../core/upcomingWorkouts";
import { useI18n } from "../i18n";
import { useAppContext } from "../state/AppContext";
import { useTheme } from "../theme/useTheme";
import { Card } from "./ui/Card";

function localTodayIso() {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function formatDateLabel(dateIso: string, language: string) {
  const [year, month, day] = dateIso.split("-").map(Number);
  const date = new Date(year, month - 1, day);
  try {
    return date.toLocaleDateString(language, { weekday: "short", day: "2-digit", month: "2-digit" });
  } catch {
    return `${String(day).padStart(2, "0")}/${String(month).padStart(2, "0")}`;
  }
}

/** Lista os treinos já planejados para os próximos dias (inclusive os criados pela API do JARVIS). */
export function UpcomingWorkoutsCard() {
  const { t } = useI18n();
  const { colors, typography } = useTheme();
  const { sessions, language } = useAppContext();
  const todayIso = localTodayIso();
  const days = useMemo(() => getUpcomingWorkouts(sessions, todayIso), [sessions, todayIso]);

  if (days.length === 0) {
    return null;
  }

  return (
    <Card style={{ backgroundColor: colors.surface }}>
      <View style={styles.header}>
        <MaterialCommunityIcons name="calendar-clock" size={20} color={colors.primary} />
        <Text style={[styles.title, { color: colors.text, fontFamily: typography.title }]}>{t("workout.upcomingTitle")}</Text>
      </View>
      {days.map((day) => (
        <View key={day.dateIso} style={styles.day} testID={`upcoming-${day.dateIso}`}>
          <Text style={[styles.date, { color: colors.textMuted, fontFamily: typography.body }]}>
            {formatDateLabel(day.dateIso, language)}
          </Text>
          {day.workouts.map((workout) => (
            <View key={workout.id} style={[styles.row, { borderColor: colors.border }]}>
              <Text style={[styles.name, { color: colors.text, fontFamily: typography.title }]} numberOfLines={1}>
                {getWorkoutDisplayName(workout, t("workout.upcomingFallbackName"))}
              </Text>
              <Text style={[styles.meta, { color: colors.textMuted, fontFamily: typography.body }]}>
                {t("workout.exerciseCount", { count: workout.exercises.length })}
                {workout.durationMinutes ? ` · ${t("workout.upcomingDuration", { minutes: workout.durationMinutes })}` : ""}
              </Text>
            </View>
          ))}
        </View>
      ))}
    </Card>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: "row", alignItems: "center", gap: 8 },
  title: { fontSize: 16, fontWeight: "700" },
  day: { gap: 6 },
  date: { fontSize: 12, textTransform: "uppercase" },
  row: { borderWidth: 1, borderRadius: 10, paddingVertical: 8, paddingHorizontal: 12, gap: 2 },
  name: { fontSize: 14, fontWeight: "700" },
  meta: { fontSize: 12 }
});
