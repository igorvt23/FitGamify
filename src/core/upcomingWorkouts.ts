import { WorkoutWithExercises } from "../types";

export const UPCOMING_WORKOUTS_WINDOW_DAYS = 14;

export type UpcomingWorkoutDay = {
  dateIso: string;
  workouts: WorkoutWithExercises[];
};

/**
 * Treinos planejados para os próximos dias (a partir de amanhã), agrupados por data.
 *
 * Regras:
 * - só treinos ativos e ainda sem check-in;
 * - janela de `windowDays` dias a partir de amanhã (o treino de hoje já aparece no card principal);
 * - ordenados por data e depois por `sessionIndex`;
 * - IDs repetidos são ignorados, para nunca duplicar um treino na lista.
 */
export function getUpcomingWorkouts(
  sessions: WorkoutWithExercises[],
  todayIso: string,
  windowDays = UPCOMING_WORKOUTS_WINDOW_DAYS
): UpcomingWorkoutDay[] {
  const lastDateIso = addDaysIso(todayIso, windowDays);
  const seen = new Set<string>();
  const byDate = new Map<string, WorkoutWithExercises[]>();

  for (const session of sessions) {
    if (seen.has(session.id)) continue;
    if (session.isActive === false || session.checkedInAtIso) continue;
    if (session.dateIso <= todayIso || session.dateIso > lastDateIso) continue;
    seen.add(session.id);
    const list = byDate.get(session.dateIso) ?? [];
    list.push(session);
    byDate.set(session.dateIso, list);
  }

  return [...byDate.entries()]
    .sort(([first], [second]) => first.localeCompare(second))
    .map(([dateIso, workouts]) => ({
      dateIso,
      workouts: [...workouts].sort((first, second) => first.sessionIndex - second.sessionIndex)
    }));
}

/** Nome exibido do treino: tipo informado pela API, nome do plano ou grupo muscular. */
export function getWorkoutDisplayName(workout: WorkoutWithExercises, fallback: string) {
  return workout.type?.trim() || workout.templateName?.trim() || workout.muscleGroup?.trim() || fallback;
}

function addDaysIso(dateIso: string, days: number) {
  const [year, month, day] = dateIso.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day + days));
  return date.toISOString().slice(0, 10);
}
