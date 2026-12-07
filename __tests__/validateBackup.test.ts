import { validateBackupPayload } from "../src/core/validateBackup";

function valid() {
  return { workouts: [], achievements: [], profile: null, templates: [], templateExercises: [], exerciseLibrary: [], scheduleMode: "sequence" };
}

describe("external backup validation", () => {
  it("accepts an empty backup and does not mutate it", () => {
    const payload = valid();
    const before = JSON.stringify(payload);
    expect(() => validateBackupPayload(payload)).not.toThrow();
    expect(JSON.stringify(payload)).toBe(before);
  });

  it.each([
    { ...valid(), workouts: [{ id: "1", dateIso: "2026-12-03", exercises: null }] },
    { ...valid(), templates: [{ id: "same", name: "A", muscleGroup: "Legs" }, { id: "same", name: "B", muscleGroup: "Arms" }] },
    { ...valid(), templateExercises: [{ id: "1", templateId: "missing", exerciseName: "Squat" }] },
    { ...valid(), templates: [{ id: "1", name: "A", muscleGroup: "Legs" }], templateExercises: [{ id: "2", templateId: "1", exerciseName: "Squat", targetMuscle: "unknown" }] },
    { ...valid(), profile: { id: "1", displayName: "User", currentStreak: NaN } },
    { ...valid(), exerciseLibrary: [{ id: "1", name: { sql: "invalid" }, imageKey: "test", createdAtIso: "2026-12-03" }] },
    { ...valid(), workouts: [{ id: "1", dateIso: "2026-12-03", exercises: [{ id: "1", name: "Squat", imageKey: "test", weightKg: Infinity, intensity: 5, isCompleted: false }] }] },
    { ...valid(), workouts: [{ id: "1", dateIso: "2026-12-03", exercises: [{ id: "1", name: "Squat", imageKey: "test", weightKg: 10, intensity: 5, isCompleted: false, setLogs: [null] }] }] },
    { ...valid(), workoutReminderSettings: { enabled: true, hour: 20, minute: 0, weekdays: [7] } },
    { ...valid(), waterReminderSettings: { enabled: true, intervalMinutes: 45, startHour: 8, endHour: 20 } },
    { ...valid(), avatar: "unknown-monkey" },
    { ...valid(), theme: "neon" },
    { ...valid(), language: "fr" }
  ])("rejects invalid nested data before import: %#", (payload) => {
    expect(() => validateBackupPayload(payload)).toThrow("Backup invalido");
  });

  it("keeps legacy defaults for optional template scheduling fields", () => {
    const payload = { ...valid(), templates: [{ id: "1", name: "A", muscleGroup: "Legs", weekday: 1 }], templateExercises: [{ id: "2", templateId: "1", exerciseName: "Squat", sets: 4, reps: 10 }] };
    expect(() => validateBackupPayload(payload)).not.toThrow();
  });
});
