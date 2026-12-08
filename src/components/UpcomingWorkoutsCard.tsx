import React, { useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";

import { getUpcomingWorkouts, getWorkoutDisplayName } from "../core/upcomingWorkouts";
import { useI18n } from "../i18n";
import { useAppContext } from "../state/AppContext";
import { useTheme } from "../theme/useTheme";
import { Button } from "./ui/Button";
import { Card } from "./ui/Card";

export function localTodayIso() {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export function formatDateLabel(dateIso: string, language: string) {
  const [year, month, day] = dateIso.split("-").map(Number);
  const date = new Date(year, month - 1, day);
  try {
    return date.toLocaleDateString(language, { weekday: "short", day: "2-digit", month: "2-digit" });
  } catch {
    return `${String(day).padStart(2, "0")}/${String(month).padStart(2, "0")}`;
  }
}

type Props = {
  /** Mostra o botão "Fazer hoje" em cada treino, que traz o treino futuro para hoje. */
  allowStartToday?: boolean;
  /** Permite expandir cada treino para ver os exercícios. */
  expandable?: boolean;
  /** Texto exibido quando não há treinos futuros (sem ele o card some). */
  emptyText?: string;
  /** Título do card (padrão: "Próximos treinos"). */
  title?: string;
  /** Texto de apoio abaixo do título. */
  subtitle?: string;
};

/** Lista os treinos já planejados para os próximos dias (inclusive os criados pela API do JARVIS). */
export function UpcomingWorkoutsCard({ allowStartToday = false, expandable = false, emptyText, title, subtitle }: Props) {
  const { t } = useI18n();
  const { colors, typography } = useTheme();
  const { sessions, language, moveWorkoutToDate } = useAppContext();
  const todayIso = localTodayIso();
  const days = useMemo(() => getUpcomingWorkouts(sessions, todayIso), [sessions, todayIso]);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  if (days.length === 0 && !emptyText) {
    return null;
  }

  const startToday = async (sessionId: string) => {
    if (busyId) return;
    setBusyId(sessionId);
    try {
      await moveWorkoutToDate(sessionId, todayIso);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <Card style={{ backgroundColor: colors.surface }}>
      <View style={styles.header}>
        <MaterialCommunityIcons name="calendar-clock" size={20} color={colors.primary} />
        <Text style={[styles.title, { color: colors.text, fontFamily: typography.title }]}>{title ?? t("workout.upcomingTitle")}</Text>
      </View>
      {subtitle && days.length > 0 ? (
        <Text style={[styles.meta, { color: colors.textMuted, fontFamily: typography.body }]}>{subtitle}</Text>
      ) : null}
      {days.length === 0 ? (
        <Text style={{ color: colors.textMuted, fontFamily: typography.body }}>{emptyText}</Text>
      ) : null}
      {days.map((day) => (
        <View key={day.dateIso} style={styles.day} testID={`upcoming-${day.dateIso}`}>
          <Text style={[styles.date, { color: colors.textMuted, fontFamily: typography.body }]}>
            {formatDateLabel(day.dateIso, language)}
          </Text>
          {day.workouts.map((workout) => {
            const expanded = expandable && expandedId === workout.id;
            return (
              <View key={workout.id} style={[styles.row, { borderColor: colors.border }]}>
                <View style={styles.rowMain}>
                  <Pressable
                    disabled={!expandable}
                    accessibilityRole={expandable ? "button" : undefined}
                    accessibilityState={expandable ? { expanded } : undefined}
                    onPress={() => setExpandedId((current) => (current === workout.id ? null : workout.id))}
                    style={styles.rowText}
                  >
                    <Text style={[styles.name, { color: colors.text, fontFamily: typography.title }]} numberOfLines={1}>
                      {getWorkoutDisplayName(workout, t("workout.upcomingFallbackName"))}
                    </Text>
                    <Text style={[styles.meta, { color: colors.textMuted, fontFamily: typography.body }]}>
                      {t("workout.exerciseCount", { count: workout.exercises.length })}
                      {workout.durationMinutes ? ` · ${t("workout.upcomingDuration", { minutes: workout.durationMinutes })}` : ""}
                    </Text>
                    {expandable ? (
                      <View style={styles.toggleRow}>
                        <MaterialCommunityIcons name={expanded ? "chevron-up" : "chevron-down"} size={14} color={colors.textMuted} />
                        <Text style={[styles.meta, { color: colors.textMuted, fontFamily: typography.body }]}>
                          {expanded ? t("workout.hideExercises") : t("workout.showExercises")}
                        </Text>
                      </View>
                    ) : null}
                  </Pressable>
                  {allowStartToday ? (
                    <Button
                      label={busyId === workout.id ? "..." : t("workout.doToday")}
                      size="sm"
                      disabled={Boolean(busyId)}
                      onPress={() => void startToday(workout.id)}
                    />
                  ) : null}
                </View>
                {expanded ? (
                  <View style={[styles.exerciseList, { borderColor: colors.border }]}>
                    {workout.exercises.length === 0 ? (
                      <Text style={[styles.meta, { color: colors.textMuted, fontFamily: typography.body }]}>{t("plans.noExercises")}</Text>
                    ) : (
                      workout.exercises.map((exercise, index) => (
                        <Text key={exercise.id} style={[styles.meta, { color: colors.text, fontFamily: typography.body }]}>
                          {index + 1}. {exercise.name} — {exercise.repScheme}
                          {exercise.plannedWeightKg ? ` · ${exercise.plannedWeightKg} kg` : ""}
                        </Text>
                      ))
                    )}
                  </View>
                ) : null}
              </View>
            );
          })}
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
  row: { borderWidth: 1, borderRadius: 10, paddingVertical: 8, paddingHorizontal: 12, gap: 6 },
  rowMain: { flexDirection: "row", alignItems: "center", gap: 10 },
  rowText: { flex: 1, gap: 2 },
  toggleRow: { flexDirection: "row", alignItems: "center", gap: 4 },
  exerciseList: { borderTopWidth: 1, paddingTop: 6, gap: 4 },
  name: { fontSize: 14, fontWeight: "700" },
  meta: { fontSize: 12 }
});
