import { effectiveWeeklyPlan, nextWeekDate, validateWeeklyChoice, validateWeeklyPlans, weeklyTrainingProgress, weekStartDate, weeklyOffensive, weeklyTarget } from "../src/core/weeklyTraining";
import { WeeklyTrainingPlan, WorkoutWithExercises } from "../src/types";

const now = new Date(2026, 11, 3, 20);
const plan: WeeklyTrainingPlan = { mode: "count", daysPerWeek: 3, weekdays: [], weekStart: "2026-11-30", selectedAtIso: new Date(2026, 10, 30).toISOString() };
const workout = (date: Date | null) => ({ checkedInAtIso: date?.toISOString() ?? null } as WorkoutWithExercises);

it("uses Monday through Sunday across month/year boundaries", () => {
  expect(weekStartDate(now)).toBe("2026-11-30");
  expect(weekStartDate(new Date(2027, 0, 3))).toBe("2026-12-28");
  expect(weekStartDate(new Date(2027, 0, 4))).toBe("2027-01-04");
  expect(nextWeekDate(now).getDate()).toBe(7);
  expect(nextWeekDate(now).getHours()).toBe(0);
});
it("counts distinct completed days, ignoring future, unfinished and other-week sessions", () => {
  const sessions = [workout(new Date(2026, 10, 30, 10)), workout(new Date(2026, 10, 30, 12)), workout(new Date(2026, 11, 2)), workout(new Date(2026, 11, 4)), workout(null), workout(new Date(2026, 10, 20))];
  expect(weeklyTrainingProgress(plan, sessions, now)).toMatchObject({ completed: 2, target: 3, achieved: false });
});
it("allows swapping planned days and counts extra days without inflating same-day sessions", () => {
  const sessions = [workout(new Date(2026, 10, 30, 10)), workout(new Date(2026, 11, 1)), workout(new Date(2026, 11, 2))];
  expect(weeklyTrainingProgress({ mode: "weekdays", daysPerWeek: 2, weekdays: [1, 3] }, sessions, now)).toMatchObject({ completed: 3, achieved: true });
});
it("carries the latest plan forward without rewriting historical weeks", () => {
  const next = { ...plan, weekStart: "2026-12-07", daysPerWeek: 2 };
  expect(effectiveWeeklyPlan([next, plan], now)).toBe(plan);
  expect(effectiveWeeklyPlan([plan, next], new Date(2026, 11, 15))).toBe(next);
  expect(effectiveWeeklyPlan([plan], new Date(2026, 10, 1))).toBeNull();
});
it.each([
  { mode: "count", daysPerWeek: 0, weekdays: [] },
  { mode: "count", daysPerWeek: 8, weekdays: [] },
  { mode: "count", daysPerWeek: 3, weekdays: [1] },
  { mode: "weekdays", daysPerWeek: 2, weekdays: [1, 1] },
  { mode: "weekdays", daysPerWeek: 1, weekdays: [8] }
])("rejects invalid weekly choices", (value) => expect(() => validateWeeklyChoice(value as never)).toThrow());
it("rejects duplicate weeks and invalid calendar dates", () => {
  expect(() => validateWeeklyPlans([plan, plan])).toThrow();
  expect(() => validateWeeklyPlans([{ ...plan, weekStart: "2026-02-30" }])).toThrow();
  expect(() => validateWeeklyPlans([{ ...plan, weekStart: "2026-12-01" }])).toThrow();
});

it("preserves three offensive days across rest and into the next week", () => {
  const sessions = [30, 32, 34].map((day) => workout(new Date(2026, 10, day, 10)));
  expect(weeklyOffensive([plan], sessions, new Date(2026, 11, 7))).toEqual({ days: 3, completedWeeks: 1 });
  const nextWorkout = workout(new Date(2026, 11, 7, 10));
  expect(weeklyOffensive([plan], [...sessions, nextWorkout], new Date(2026, 11, 8))).toEqual({ days: 4, completedWeeks: 1 });
});
it("only resets after an incomplete week ends", () => {
  const sessions = [workout(new Date(2026, 10, 30, 10)), workout(new Date(2026, 11, 2, 10))];
  expect(weeklyOffensive([plan], sessions, new Date(2026, 11, 6, 20)).days).toBe(2);
  expect(weeklyOffensive([plan], sessions, new Date(2026, 11, 7)).days).toBe(0);
});
it("counts every extra training day and keeps each past week's own target", () => {
  const sessions = Array.from({ length: 7 }, (_, index) => workout(new Date(2026, 10, 30 + index, 10)));
  const harderNextWeek = { ...plan, weekStart: "2026-12-07", daysPerWeek: 7 };
  expect(weeklyOffensive([plan, harderNextWeek], sessions, new Date(2026, 11, 7))).toEqual({ days: 7, completedWeeks: 1 });
});
it("does not let an easier new target retroactively fix a missed past week", () => {
  const next = { ...plan, weekStart: "2026-12-07", daysPerWeek: 1 };
  const sessions = [workout(new Date(2026, 10, 30, 10)), workout(new Date(2026, 11, 7, 10))];
  expect(weeklyOffensive([plan, next], sessions, new Date(2026, 11, 8))).toEqual({ days: 1, completedWeeks: 1 });
});

it("adapts the first count goal to remaining days without changing the saved choice", () => {
  const first = { ...plan, daysPerWeek: 5, selectedAtIso: new Date(2026, 11, 3, 12).toISOString() };
  expect(weeklyTarget(first, first, now)).toBe(4);
  expect(weeklyTarget(first, first, new Date(2026, 11, 7))).toBe(5);
  expect(first.daysPerWeek).toBe(5);
});
it("adapts chosen weekdays to the ones still ahead in the first week", () => {
  const first = { ...plan, mode: "weekdays" as const, daysPerWeek: 5, weekdays: [1, 2, 3, 4, 5] as const, selectedAtIso: new Date(2026, 11, 3, 12).toISOString() };
  const mutable = { ...first, weekdays: [...first.weekdays] };
  expect(weeklyTrainingProgress(mutable, [], now, mutable).target).toBe(2);
  const sessions = [workout(new Date(2026, 11, 3, 14)), workout(new Date(2026, 11, 4, 14))];
  expect(weeklyOffensive([mutable], sessions, new Date(2026, 11, 7))).toEqual({ days: 2, completedWeeks: 1 });
  expect(weeklyTarget(mutable, mutable, new Date(2026, 11, 7))).toBe(5);
});
it("does not force unscheduled days or award a free completed week when starting after the last chosen day", () => {
  const first = { ...plan, mode: "weekdays" as const, daysPerWeek: 1, weekdays: [1] as const, selectedAtIso: new Date(2026, 11, 6, 12).toISOString() };
  const mutable = { ...first, weekdays: [...first.weekdays] };
  expect(weeklyTrainingProgress(mutable, [], new Date(2026, 11, 6, 15), mutable)).toMatchObject({ target: 0, achieved: false });
  expect(weeklyOffensive([mutable], [], new Date(2026, 11, 7))).toEqual({ days: 0, completedWeeks: 0 });
});
