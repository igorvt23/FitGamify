import { applyWorkoutPatch, handleJarvisApi, normalizeCreateWorkout } from "../src/server/jarvisApi";
import { CloudBackupPayload, WorkoutWithExercises } from "../src/types";
import { mergeWorkoutBackups } from "../src/core/mergeBackup";

const emptyPayload = (workouts: WorkoutWithExercises[] = []): CloudBackupPayload => ({
  workouts,
  achievements: [],
  profile: null,
  scheduleMode: "sequence",
  templates: [],
  templateExercises: [],
  exerciseLibrary: []
});

describe("JARVIS workout API", () => {
  it("normalizes an API workout without creating an XP check-in", () => {
    const workout = normalizeCreateWorkout({
      date: "2026-12-01",
      type: "Peito",
      duration_minutes: 45,
      notes: "Série leve",
      exercises: [{
        name: "Supino",
        rep_scheme: "1x8",
        weight_kg: 40,
        target_muscle: "chest",
        sets: [{ target_reps: 8, actual_reps: 8, difficulty: "medium" }]
      }]
    }, 0, "2026-12-01T15:00:00.000Z");

    expect(workout.dateIso).toBe("2026-12-01");
    expect(workout.durationMinutes).toBe(45);
    expect(workout.isActive).toBe(true);
    expect(workout.checkedInAtIso).toBeNull();
    expect(workout.exercises[0].setLogs[0].actualReps).toBe(8);
  });

  it("rejects invalid dates, durations, and attempts to reactivate a workout", () => {
    expect(() => normalizeCreateWorkout({
      date: "2026-02-30", type: "Peito", duration_minutes: 45, exercises: [{ name: "Supino" }]
    }, 0)).toThrow("date não é uma data válida.");
    expect(() => normalizeCreateWorkout({
      date: "2026-02-28", type: "Peito", duration_minutes: 0, exercises: [{ name: "Supino" }]
    }, 0)).toThrow("duration_minutes");
    expect(() => normalizeCreateWorkout({
      date: "2026-02-28", type: "Peito", duration_minutes: "45", exercises: [{ name: "Supino" }]
    }, 0)).toThrow("duration_minutes");

    const workout = normalizeCreateWorkout({
      date: "2026-02-28", type: "Peito", duration_minutes: 45, exercises: [{ name: "Supino" }]
    }, 0);
    expect(() => applyWorkoutPatch(workout, { is_active: true })).toThrow("só permite inativar");
    expect(applyWorkoutPatch(workout, { is_active: false }).isActive).toBe(false);
  });

  it("returns JSON 401 for a wrong bearer token and never reaches Firestore", async () => {
    const previousToken = process.env.JARVIS_API_TOKEN;
    const previousUid = process.env.JARVIS_OWNER_UID;
    process.env.JARVIS_API_TOKEN = "a".repeat(64);
    process.env.JARVIS_OWNER_UID = "igor-fixed-uid";
    let status = 0;
    let body: unknown;
    const request = {
      method: "GET",
      url: "/api/jarvis/workouts?from=2026-01-01&to=2026-01-31",
      headers: { authorization: "Bearer wrong-token" }
    } as Parameters<typeof handleJarvisApi>[0];
    const response = {
      setHeader: () => undefined,
      status(code: number) { status = code; return this; },
      json(value: unknown) { body = value; }
    } as unknown as Parameters<typeof handleJarvisApi>[1];

    try {
      await handleJarvisApi(request, response);
      expect(status).toBe(401);
      expect(body).toEqual({ error: "Bearer token ausente ou inválido." });
    } finally {
      if (previousToken === undefined) delete process.env.JARVIS_API_TOKEN;
      else process.env.JARVIS_API_TOKEN = previousToken;
      if (previousUid === undefined) delete process.env.JARVIS_OWNER_UID;
      else process.env.JARVIS_OWNER_UID = previousUid;
    }
  });

  it("refuses DELETE and requires PATCH for inactivation", async () => {
    const previousToken = process.env.JARVIS_API_TOKEN;
    const previousUid = process.env.JARVIS_OWNER_UID;
    process.env.JARVIS_API_TOKEN = "b".repeat(64);
    process.env.JARVIS_OWNER_UID = "igor-fixed-uid";
    let status = 0;
    let body: unknown;
    const request = {
      method: "DELETE",
      url: "/api/jarvis/workouts/example-id",
      headers: { authorization: `Bearer ${process.env.JARVIS_API_TOKEN}` }
    } as Parameters<typeof handleJarvisApi>[0];
    const response = {
      setHeader: () => undefined,
      status(code: number) { status = code; return this; },
      json(value: unknown) { body = value; }
    } as unknown as Parameters<typeof handleJarvisApi>[1];

    try {
      await handleJarvisApi(request, response);
      expect(status).toBe(405);
      expect(body).toEqual({ error: "Exclusão não é permitida. Use PATCH com is_active=false para inativar." });
    } finally {
      if (previousToken === undefined) delete process.env.JARVIS_API_TOKEN;
      else process.env.JARVIS_API_TOKEN = previousToken;
      if (previousUid === undefined) delete process.env.JARVIS_OWNER_UID;
      else process.env.JARVIS_OWNER_UID = previousUid;
    }
  });
});

describe("backup merge for external API writes", () => {
  it("preserves API-created workouts when the app pushes its older local snapshot", () => {
    const oldWorkoutOne = normalizeCreateWorkout({
      date: "2026-12-03", type: "Pernas", duration_minutes: 90, exercises: [{ name: "Agachamento" }]
    }, 0, "2026-12-03T15:00:00.000Z");
    const oldWorkoutTwo = normalizeCreateWorkout({
      date: "2026-12-03", type: "Costas", duration_minutes: 90, exercises: [{ name: "Remada" }]
    }, 1, "2026-12-03T16:00:00.000Z");
    const apiWorkout = normalizeCreateWorkout({
      date: "2026-12-01", type: "Peito", duration_minutes: 45, exercises: [{ name: "Supino" }]
    }, 0, "2026-12-01T15:00:00.000Z");
    const merged = mergeWorkoutBackups(
      emptyPayload([oldWorkoutOne, oldWorkoutTwo]),
      emptyPayload([oldWorkoutOne, oldWorkoutTwo, apiWorkout])
    );
    const workoutIds = merged.workouts.map((item) => item.id);
    expect(workoutIds).toHaveLength(3);
    expect(new Set(workoutIds).size).toBe(3);
    expect(workoutIds).toContain(oldWorkoutOne.id);
    expect(workoutIds).toContain(oldWorkoutTwo.id);
    expect(workoutIds).toContain(apiWorkout.id);
  });

  it("merges the five API workouts for their dates without duplicating older sessions", () => {
    const oldWorkouts = [
      normalizeCreateWorkout({ date: "2026-12-03", type: "Treino antigo A", duration_minutes: 90, exercises: [{ name: "A" }] }, 0),
      normalizeCreateWorkout({ date: "2026-12-03", type: "Treino antigo B", duration_minutes: 90, exercises: [{ name: "B" }] }, 1)
    ];
    const apiWorkouts = [
      ["2026-12-07", "COSTAS & TRAPÉZIO"],
      ["2026-12-08", "PEITO"],
      ["2026-12-09", "OMBROS & ABDÔMEN"],
      ["2026-12-10", "PERNAS"],
      ["2026-12-11", "BRAÇOS & ABDÔMEN"]
    ].map(([date, type], sessionIndex) => normalizeCreateWorkout({
      date, type, duration_minutes: 90, exercises: [{ name: "Exercício" }]
    }, sessionIndex));

    const merged = mergeWorkoutBackups(emptyPayload(oldWorkouts), emptyPayload([...oldWorkouts, ...apiWorkouts]));
    expect(merged.workouts.map((workout) => workout.dateIso)).toEqual([
      "2026-12-03", "2026-12-03", "2026-12-07", "2026-12-08", "2026-12-09", "2026-12-10", "2026-12-11"
    ]);
    expect(new Set(merged.workouts.map((workout) => workout.id)).size).toBe(7);
  });

  it("keeps soft inactivation even when an older app snapshot says active", () => {
    const workout = normalizeCreateWorkout({
      date: "2026-12-01", type: "Peito", duration_minutes: 45, exercises: [{ name: "Supino" }]
    }, 0, "2026-12-01T15:00:00.000Z");
    const stale = { ...workout, isActive: true, updatedAtIso: "2026-12-01T16:00:00.000Z" };
    const inactive = { ...workout, isActive: false, updatedAtIso: "2026-12-01T15:30:00.000Z" };
    const merged = mergeWorkoutBackups(emptyPayload([stale]), emptyPayload([inactive]));
    expect(merged.workouts[0].isActive).toBe(false);
  });
});
