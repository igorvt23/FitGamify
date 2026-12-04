import { MuscleGroup, WorkoutWithExercises } from "../types";

export const MUSCLE_GROUPS: MuscleGroup[] = [
  "chest",
  "back",
  "shoulders",
  "biceps",
  "triceps",
  "forearms",
  "abs",
  "glutes",
  "quadriceps",
  "hamstrings",
  "calves"
];

const MUSCLE_ALIASES: Record<MuscleGroup, string[]> = {
  chest: ["peito", "peitoral", "chest", "pectoral"],
  back: ["costas", "dorsal", "back", "espalda"],
  shoulders: ["ombro", "shoulder", "hombro"],
  biceps: ["biceps"],
  triceps: ["triceps"],
  forearms: ["antebraco", "forearm", "antebrazo"],
  abs: ["abdomen", "abdominal", "abs", "core"],
  glutes: ["gluteo", "gluteos", "glutes"],
  quadriceps: ["quadriceps", "quad", "cuadriceps", "pernas", "legs", "piernas"],
  hamstrings: ["posterior de coxa", "isquiotibiais", "hamstring", "femoral"],
  calves: ["panturrilha", "panturrilhas", "calf", "calves", "gemelos"]
};

const LEG_GROUPS: MuscleGroup[] = ["glutes", "quadriceps", "hamstrings", "calves"];

export function isMuscleGroup(value: unknown): value is MuscleGroup {
  return typeof value === "string" && MUSCLE_GROUPS.includes(value as MuscleGroup);
}
/** Counts distinct trained sessions per muscle, so multiple exercises in one session do not inflate the map. */
export function countMuscleSessionsForDate(sessions: WorkoutWithExercises[], dateIso: string) {
  const counts = Object.fromEntries(MUSCLE_GROUPS.map((muscle) => [muscle, 0])) as Record<MuscleGroup, number>;

  for (const session of sessions) {
    if (session.dateIso !== dateIso) continue;

    const hasCheckIn = Boolean(session.checkedInAtIso);
    const trainedExercises = session.exercises.filter((exercise) => hasCheckIn || exercise.isCompleted);
    if (trainedExercises.length === 0) continue;

    const trainedMuscles = new Set<MuscleGroup>();
    for (const exercise of trainedExercises) {
      if (isMuscleGroup(exercise.targetMuscle)) trainedMuscles.add(exercise.targetMuscle);
    }

    // Older sessions have no per-exercise target; their saved plan group remains a useful fallback.
    if (trainedMuscles.size === 0) {
      for (const muscle of inferMusclesFromLegacyGroup(session.muscleGroup)) trainedMuscles.add(muscle);
    }

    for (const muscle of trainedMuscles) counts[muscle] += 1;
  }

  return counts;
}

export function getMuscleFillOpacity(sessionCount: number) {
  return sessionCount <= 0 ? 0.12 : Math.min(1, 0.38 + (Math.min(sessionCount, 3) - 1) * 0.31);
}

function inferMusclesFromLegacyGroup(group: string | null) {
  if (!group) return [];
  const normalizedGroup = group.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const result = MUSCLE_GROUPS.filter((muscle) =>
    MUSCLE_ALIASES[muscle].some((alias) => normalizedGroup.includes(alias.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()))
  );
  return result.some((muscle) => LEG_GROUPS.includes(muscle)) && /\b(pernas|legs|piernas)\b/.test(normalizedGroup)
    ? [...new Set([...result, ...LEG_GROUPS])]
    : result;
}
