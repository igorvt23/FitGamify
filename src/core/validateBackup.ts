import { CloudBackupPayload } from "../types";
import { validateWeeklyPlans } from "./weeklyTraining";
import { AVATARS } from "./community";
import { validateWaterReminder } from "./hydration";
import type { WaterReminderSettings } from "./hydration";
import { isMuscleGroup } from "./muscleTraining";

function record(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
const text = (value: unknown) => typeof value === "string";
const finite = (value: unknown) => typeof value === "number" && Number.isFinite(value);
const optionalNumber = (value: unknown) => value == null || finite(value);
const optionalMuscle = (value: unknown) => value == null || isMuscleGroup(value);

/** Valida dados externos antes de qualquer DELETE; regras de cálculo continuam no banco atual. */
export function validateBackupPayload(value: unknown): asserts value is CloudBackupPayload {
  const fail = () => { throw new Error("Backup invalido. Os dados locais foram preservados."); };
  if (!record(value) || !["workouts", "achievements", "templates", "templateExercises", "exerciseLibrary"].every((key) => Array.isArray(value[key]))) {
    fail();
  }
  const payload = value as Record<string, unknown>;
  if (payload.weeklyTrainingPlans != null) {
    try { validateWeeklyPlans(payload.weeklyTrainingPlans as NonNullable<CloudBackupPayload["weeklyTrainingPlans"]>); } catch { fail(); }
  }
  if (payload.scheduleMode != null && !["sequence", "weekday"].includes(payload.scheduleMode as string)) { fail(); }
  const rows = (key: string) => payload[key] as unknown[];
  const uniqueIds = (items: unknown[]) => {
    const ids = new Set<string>();
    for (const item of items) {
      if (!record(item) || !text(item.id) || !item.id || ids.has(item.id as string)) { fail(); }
      ids.add((item as Record<string, unknown>).id as string);
    }
  };
  for (const key of ["workouts", "achievements", "templates", "templateExercises", "exerciseLibrary"]) { uniqueIds(rows(key)); }
  const exerciseIds = new Set<string>();
  for (const entry of rows("workouts")) {
    const workout = entry as Record<string, unknown>;
    const invalidType = workout.type != null && (!text(workout.type) || (workout.type as string).length > 100);
    const invalidDuration = workout.durationMinutes != null && (!Number.isInteger(workout.durationMinutes) || (workout.durationMinutes as number) < 1 || (workout.durationMinutes as number) > 1440);
    const invalidUpdatedAt = workout.updatedAtIso != null && (!text(workout.updatedAtIso) || !Number.isFinite(Date.parse(workout.updatedAtIso as string)));
    if (!text(workout.dateIso) || !Array.isArray(workout.exercises) ||
        invalidType || invalidDuration ||
        (workout.isActive != null && typeof workout.isActive !== "boolean") ||
        invalidUpdatedAt) { fail(); }
    for (const entryExercise of workout.exercises as unknown[]) {
      if (!record(entryExercise) || !text(entryExercise.id) || !entryExercise.id || exerciseIds.has(entryExercise.id as string)) { fail(); }
      const exercise = entryExercise as Record<string, unknown>;
      exerciseIds.add(exercise.id as string);
      if (!text(exercise.name) || !text(exercise.imageKey) || !finite(exercise.weightKg) || !finite(exercise.intensity) ||
          !optionalNumber(exercise.plannedWeightKg) || !optionalNumber(exercise.anxietyLevel) ||
          !optionalMuscle(exercise.targetMuscle) || typeof exercise.isCompleted !== "boolean") { fail(); }
      if (exercise.setLogs != null && (!Array.isArray(exercise.setLogs) || exercise.setLogs.some((set) =>
        !record(set) || !finite(set.targetReps) || !optionalNumber(set.actualReps) ||
        (set.difficulty != null && !["easy", "medium", "hard"].includes(set.difficulty as string))))) { fail(); }
    }
  }
  for (const entry of rows("templates")) {
    const item = entry as Record<string, unknown>;
    if (!text(item.name) || !text(item.muscleGroup) || !optionalNumber(item.orderIndex) ||
        (item.assignedWeekdays != null && (!Array.isArray(item.assignedWeekdays) || item.assignedWeekdays.some((day) => !Number.isInteger(day) || day < 0 || day > 6)))) { fail(); }
  }
  const templateIds = new Set(rows("templates").map((item) => (item as Record<string, unknown>).id));
  for (const entry of rows("templateExercises")) {
    const item = entry as Record<string, unknown>;
    if (!templateIds.has(item.templateId) || !text(item.exerciseName) || !optionalNumber(item.defaultWeightKg) ||
        !optionalMuscle(item.targetMuscle)) { fail(); }
  }
  for (const entry of rows("achievements")) {
    const item = entry as Record<string, unknown>;
    if (!["first_checkin", "streak_3", "streak_7", "streak_14", "streak_30", "workout_10", "workout_25", "workout_50"].includes(item.code as string) ||
        !text(item.title) || !text(item.detail) || !text(item.unlockedAtIso)) { fail(); }
  }
  for (const entry of rows("exerciseLibrary")) {
    const item = entry as Record<string, unknown>;
    if (!text(item.name) || !text(item.imageKey) || !text(item.createdAtIso)) { fail(); }
  }
  if (payload.profile != null) {
    const profile = payload.profile;
    if (!record(profile) || !text(profile.id) || !text(profile.displayName) || !finite(profile.currentStreak) ||
        !optionalNumber(profile.age) || !optionalNumber(profile.heightCm) || !optionalNumber(profile.weightKg)) { fail(); }
  }
  if (payload.workoutReminderSettings != null) {
    const reminder = payload.workoutReminderSettings;
    if (!record(reminder) || typeof reminder.enabled !== "boolean" || !finite(reminder.hour) || !finite(reminder.minute) ||
        !Array.isArray(reminder.weekdays) || reminder.weekdays.some((day) => !Number.isInteger(day) || day < 0 || day > 6)) { fail(); }
  }
  if (payload.waterReminderSettings != null) {
    try { validateWaterReminder(payload.waterReminderSettings as WaterReminderSettings); } catch { fail(); }
  }
  if (payload.avatar !== undefined && payload.avatar !== null && !AVATARS.includes(payload.avatar as typeof AVATARS[number])) { fail(); }
  if (payload.theme !== undefined && !["light", "dark", "system"].includes(payload.theme as string)) { fail(); }
  if (payload.language !== undefined && !["pt-BR", "en", "es"].includes(payload.language as string)) { fail(); }
}
