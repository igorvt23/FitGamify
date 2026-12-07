import { getUpcomingWorkouts, getWorkoutDisplayName } from "../src/core/upcomingWorkouts";
import { WorkoutWithExercises } from "../src/types";

function workout(id: string, dateIso: string, extra: Partial<WorkoutWithExercises> = {}): WorkoutWithExercises {
  return {
    id,
    dateIso,
    sessionIndex: 0,
    checkedInAtIso: null,
    templateId: null,
    templateName: null,
    muscleGroup: null,
    notes: "",
    isActive: true,
    exercises: [],
    ...extra
  };
}

// Os 5 treinos criados pelo JARVIS (07 a 11/12) + os 2 antigos de 03/12.
const jarvisWeek = [
  workout("old-1", "2026-12-03", { type: "Antigo 1", checkedInAtIso: "2026-12-03T12:00:00.000Z" }),
  workout("old-2", "2026-12-03", { type: "Antigo 2", sessionIndex: 1 }),
  workout("00c9171a-e191-484f-9693-0981019db5ef", "2026-12-07", { type: "COSTAS & TRAPÉZIO" }),
  workout("4e578f74-fe4b-45e8-85e6-e50e9ff82899", "2026-12-08", { type: "PEITO" }),
  workout("3aae06b7-bbde-4c49-991e-41d243ee24dd", "2026-12-09", { type: "OMBROS & ABDÔMEN" }),
  workout("8157d362-9714-4cea-81d1-a0a2eb7e38f3", "2026-12-10", { type: "PERNAS" }),
  workout("e88fb956-9667-47f7-b85f-4a54b0ba53bc", "2026-12-11", { type: "BRAÇOS & ABDÔMEN" })
];

describe("getUpcomingWorkouts", () => {
  it("mostra os treinos da API dos próximos dias, nas datas certas", () => {
    const result = getUpcomingWorkouts(jarvisWeek, "2026-12-07");
    expect(result.map((day) => [day.dateIso, day.workouts.map((item) => item.type)])).toEqual([
      ["2026-12-08", ["PEITO"]],
      ["2026-12-09", ["OMBROS & ABDÔMEN"]],
      ["2026-12-10", ["PERNAS"]],
      ["2026-12-11", ["BRAÇOS & ABDÔMEN"]]
    ]);
  });

  it("não inclui o treino de hoje (ele já aparece no card principal) nem dias passados", () => {
    const ids = getUpcomingWorkouts(jarvisWeek, "2026-12-07").flatMap((day) => day.workouts.map((item) => item.id));
    expect(ids).not.toContain("00c9171a-e191-484f-9693-0981019db5ef");
    expect(ids).not.toContain("old-2");
  });

  it("ignora treinos inativos e já com check-in", () => {
    const result = getUpcomingWorkouts([
      workout("a", "2026-12-08", { isActive: false }),
      workout("b", "2026-12-08", { checkedInAtIso: "2026-12-08T10:00:00.000Z" }),
      workout("c", "2026-12-08")
    ], "2026-12-07");
    expect(result).toEqual([{ dateIso: "2026-12-08", workouts: [expect.objectContaining({ id: "c" })] }]);
  });

  it("não duplica treinos com o mesmo ID", () => {
    const duplicated = [workout("x", "2026-12-08"), workout("x", "2026-12-08")];
    expect(getUpcomingWorkouts(duplicated, "2026-12-07")[0].workouts).toHaveLength(1);
  });

  it("ordena vários treinos do mesmo dia pelo sessionIndex", () => {
    const result = getUpcomingWorkouts([
      workout("second", "2026-12-08", { sessionIndex: 1 }),
      workout("first", "2026-12-08", { sessionIndex: 0 })
    ], "2026-12-07");
    expect(result[0].workouts.map((item) => item.id)).toEqual(["first", "second"]);
  });

  it("respeita a janela de dias e a virada de mês/ano", () => {
    const sessions = [workout("in", "2027-01-03"), workout("out", "2027-01-15")];
    const ids = getUpcomingWorkouts(sessions, "2026-12-31", 14).flatMap((day) => day.workouts.map((item) => item.id));
    expect(ids).toEqual(["in"]);
  });
});

describe("getWorkoutDisplayName", () => {
  it("prioriza o tipo da API, depois o plano e o grupo muscular", () => {
    expect(getWorkoutDisplayName(workout("a", "2026-12-08", { type: "PEITO", templateName: "Plano" }), "Treino")).toBe("PEITO");
    expect(getWorkoutDisplayName(workout("a", "2026-12-08", { templateName: "Plano" }), "Treino")).toBe("Plano");
    expect(getWorkoutDisplayName(workout("a", "2026-12-08", { muscleGroup: "Costas" }), "Treino")).toBe("Costas");
    expect(getWorkoutDisplayName(workout("a", "2026-12-08", { type: "  " }), "Treino")).toBe("Treino");
  });
});
