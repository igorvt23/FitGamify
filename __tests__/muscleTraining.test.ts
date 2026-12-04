import { countMuscleSessionsForDate, getMuscleFillOpacity } from "../src/core/muscleTraining";
import { MuscleGroup, WorkoutWithExercises } from "../src/types";

function buildSession(params: {
  dateIso?: string;
  checkedIn?: boolean;
  muscles?: Array<MuscleGroup | null>;
  completed?: boolean;
  muscleGroup?: string | null;
}): WorkoutWithExercises {
  return {
    id: "session",
    dateIso: params.dateIso ?? "2026-12-04",
    sessionIndex: 0,
    checkedInAtIso: params.checkedIn ? "2026-12-04T12:00:00.000Z" : null,
    templateId: null,
    templateName: "Treino",
    muscleGroup: params.muscleGroup ?? null,
    notes: null,
    exercises: (params.muscles ?? []).map((targetMuscle, index) => ({
      id: `exercise-${index}`,
      name: "Exercicio",
      repScheme: "3x10",
      plannedWeightKg: 0,
      weightKg: 0,
      intensity: 5,
      anxietyLevel: null,
      isCompleted: params.completed ?? false,
      imageKey: "dumbbell",
      setLogs: [],
      targetMuscle
    }))
  };
}

describe("muscle training map", () => {
  it("counts one exposure per muscle in each session and only for today", () => {
    const counts = countMuscleSessionsForDate([
      buildSession({ muscles: ["chest", "chest", "shoulders"], completed: true }),
      buildSession({ muscles: ["chest"], checkedIn: true }),
      buildSession({ muscles: ["back"], checkedIn: true, dateIso: "2026-12-03" }),
      buildSession({ muscles: ["back"] })
    ], "2026-12-04");

    expect(counts.chest).toBe(2);
    expect(counts.shoulders).toBe(1);
    expect(counts.back).toBe(0);
  });

  it("uses the saved workout group for older sessions without target muscles", () => {
    const counts = countMuscleSessionsForDate([
      buildSession({ muscles: [null, null], checkedIn: true, muscleGroup: "Peito e Triceps" }),
      buildSession({ muscles: [null], checkedIn: true, muscleGroup: "Pernas" })
    ], "2026-12-04");

    expect(counts.chest).toBe(1);
    expect(counts.triceps).toBe(1);
    expect(counts.glutes).toBe(1);
    expect(counts.quadriceps).toBe(1);
    expect(counts.hamstrings).toBe(1);
    expect(counts.calves).toBe(1);
  });

  it("increases fill through the third session and then saturates", () => {
    expect(getMuscleFillOpacity(0)).toBeLessThan(getMuscleFillOpacity(1));
    expect(getMuscleFillOpacity(1)).toBeLessThan(getMuscleFillOpacity(2));
    expect(getMuscleFillOpacity(2)).toBeLessThan(getMuscleFillOpacity(3));
    expect(getMuscleFillOpacity(3)).toBe(getMuscleFillOpacity(6));
  });
});
