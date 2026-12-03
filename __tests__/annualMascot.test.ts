import { readFileSync } from "fs";
import { join } from "path";
import {
  ANNUAL_MASCOT_FRAME_COUNT,
  getAnnualMascotEvolution,
  getAnnualMascotFrameCell
} from "../src/core/annualMascot";
import { WorkoutWithExercises } from "../src/types";

const ANNUAL_SHEETS = ["fat-year1.png", "skinny-year1.png", "in-shape-year1.png"];
const workout = (checkedInAtIso: string) => ({ checkedInAtIso } as WorkoutWithExercises);

function dailyWorkouts(start: string, count: number) {
  const startTime = Date.parse(start);
  return Array.from({ length: count }, (_, index) => workout(new Date(startTime + index * 86_400_000).toISOString()));
}

describe("quadros do mascote anual", () => {
  it("usa o objetivo escolhido durante os primeiros 12 meses", () => {
    const evolution = getAnnualMascotEvolution(
      [workout("2025-03-10T12:00:00.000Z"), workout("2025-03-17T12:00:00.000Z")],
      "gain",
      new Date("2025-03-17T13:00:00.000Z")
    );
    expect(evolution).toEqual({ goal: "gain", stage: 1, trainingDays: 2, yearNumber: 1 });
  });

  it("conta dias únicos do ciclo atual e avança a cada sete check-ins", () => {
    const sessions = [
      ...dailyWorkouts("2025-03-10T12:00:00.000Z", 7),
      workout("2025-03-16T18:00:00.000Z"),
      workout("2025-03-18T12:00:00.000Z")
    ];
    const evolution = getAnnualMascotEvolution(sessions, "lose", new Date("2025-03-17T13:00:00.000Z"));
    expect(evolution).toEqual({ goal: "lose", stage: 2, trainingDays: 7, yearNumber: 1 });
  });

  it("troca para em forma no aniversário de 12 meses e reinicia no nível 1", () => {
    const evolution = getAnnualMascotEvolution(
      [workout("2025-03-10T12:00:00.000Z"), workout("2026-03-10T12:00:00.000Z")],
      "lose",
      new Date("2026-03-10T12:00:00.000Z")
    );
    expect(evolution).toEqual({ goal: "maintain", stage: 1, trainingDays: 1, yearNumber: 2 });
  });

  it("mantém a última pose no fim do primeiro ciclo e depois reinicia em forma", () => {
    const sessions = dailyWorkouts("2025-01-01T12:00:00.000Z", 364);
    expect(getAnnualMascotEvolution(sessions, "gain", new Date("2025-12-31T23:00:00.000Z"))).toMatchObject({
      goal: "gain", stage: 53, trainingDays: 364, yearNumber: 1
    });
    expect(getAnnualMascotEvolution(sessions, "gain", new Date("2026-01-01T12:00:00.000Z"))).toMatchObject({
      goal: "maintain", stage: 1, trainingDays: 0, yearNumber: 2
    });
  });

  it("usa o aniversário de calendário, inclusive para um primeiro check-in em ano bissexto", () => {
    const sessions = [workout("2024-02-29T08:00:00.000Z")];
    expect(getAnnualMascotEvolution(sessions, "gain", new Date("2025-02-27T08:00:00.000Z")).yearNumber).toBe(1);
    expect(getAnnualMascotEvolution(sessions, "gain", new Date("2025-02-28T08:00:00.000Z")).yearNumber).toBe(2);
  });

  it("sem check-ins começa no quadro 1 do objetivo atual", () => {
    expect(getAnnualMascotEvolution([], "lose", new Date("2026-12-03T12:00:00.000Z"))).toEqual({
      goal: "lose", stage: 1, trainingDays: 0, yearNumber: 1
    });
  });

  it("localiza os estágios em ordem por linha", () => {
    expect(getAnnualMascotFrameCell(1)).toEqual({ column: 0, row: 0 });
    expect(getAnnualMascotFrameCell(8)).toEqual({ column: 7, row: 0 });
    expect(getAnnualMascotFrameCell(9)).toEqual({ column: 0, row: 1 });
    expect(getAnnualMascotFrameCell(53)).toEqual({ column: 4, row: 6 });
  });

  it("limita valores inválidos e acima do último quadro", () => {
    expect(getAnnualMascotFrameCell(0)).toEqual({ column: 0, row: 0 });
    expect(getAnnualMascotFrameCell(Number.NaN)).toEqual({ column: 0, row: 0 });
    expect(getAnnualMascotFrameCell(99)).toEqual({ column: 4, row: 6 });
  });

  it("usa 53 células únicas do mosaico de 8 por 7", () => {
    const cells = Array.from({ length: ANNUAL_MASCOT_FRAME_COUNT }, (_, index) => {
      const cell = getAnnualMascotFrameCell(index + 1);
      return `${cell.column}:${cell.row}`;
    });
    expect(new Set(cells).size).toBe(ANNUAL_MASCOT_FRAME_COUNT);
  });

  it.each(ANNUAL_SHEETS)("mantém a imagem %s em PNG RGBA com grade anual", (filename) => {
    const png = readFileSync(join(__dirname, "../src/img/annual_mascot", filename));
    expect(png.subarray(1, 4).toString()).toBe("PNG");
    expect(png.readUInt32BE(16)).toBe(1341);
    expect(png.readUInt32BE(20)).toBe(1173);
    expect(png[25]).toBe(6);
  });
});
