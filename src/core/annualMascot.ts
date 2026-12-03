import { WorkoutWithExercises, FitnessGoal } from "../types";
import { normalizeFitnessGoal } from "./fitnessGoal";
import { OFFENSIVE_DAYS_PER_LEVEL } from "./offensiveLevels";

export const ANNUAL_MASCOT_FRAME_COUNT = 53;
export const ANNUAL_MASCOT_COLUMNS = 8;
const DAY_MILLISECONDS = 24 * 60 * 60 * 1000;

export type AnnualMascotEvolution = {
  goal: FitnessGoal;
  stage: number;
  trainingDays: number;
  yearNumber: number;
};

export function getAnnualMascotEvolution(
  sessions: WorkoutWithExercises[],
  selectedGoal: FitnessGoal | string | null | undefined,
  now = new Date()
): AnnualMascotEvolution {
  const firstCheckIn = getFirstCheckIn(sessions, now);
  if (!firstCheckIn) {
    return { goal: normalizeFitnessGoal(selectedGoal), stage: 1, trainingDays: 0, yearNumber: 1 };
  }

  const yearIndex = getYearIndex(firstCheckIn, now);
  const yearStart = getAnniversary(firstCheckIn, yearIndex);
  const nextYearStart = getAnniversary(firstCheckIn, yearIndex + 1);
  const trainingDays = countCheckInDays(sessions, yearStart, nextYearStart, now);

  return {
    goal: yearIndex === 0 ? normalizeFitnessGoal(selectedGoal) : "maintain",
    stage: Math.min(ANNUAL_MASCOT_FRAME_COUNT, Math.floor(trainingDays / OFFENSIVE_DAYS_PER_LEVEL) + 1),
    trainingDays,
    yearNumber: yearIndex + 1
  };
}

export function getAnnualMascotFrameCell(stage: number) {
  const safeStage = Number.isFinite(stage)
    ? Math.max(1, Math.min(ANNUAL_MASCOT_FRAME_COUNT, Math.floor(stage)))
    : 1;
  const index = safeStage - 1;
  return {
    column: index % ANNUAL_MASCOT_COLUMNS,
    row: Math.floor(index / ANNUAL_MASCOT_COLUMNS)
  };
}

function getFirstCheckIn(sessions: WorkoutWithExercises[], now: Date) {
  let firstCheckIn: Date | undefined;
  for (const session of sessions) {
    const time = Date.parse(session.checkedInAtIso ?? "");
    if (Number.isFinite(time) && time <= now.getTime() && (!firstCheckIn || time < firstCheckIn.getTime())) {
      firstCheckIn = new Date(time);
    }
  }
  return firstCheckIn;
}

function getYearIndex(firstCheckIn: Date, now: Date) {
  let yearIndex = Math.max(0, now.getUTCFullYear() - firstCheckIn.getUTCFullYear());
  while (yearIndex > 0 && getAnniversary(firstCheckIn, yearIndex).getTime() > now.getTime()) yearIndex -= 1;
  while (getAnniversary(firstCheckIn, yearIndex + 1).getTime() <= now.getTime()) yearIndex += 1;
  return yearIndex;
}

function getAnniversary(firstCheckIn: Date, yearOffset: number) {
  const targetYear = firstCheckIn.getUTCFullYear() + yearOffset;
  const month = firstCheckIn.getUTCMonth();
  const day = Math.min(firstCheckIn.getUTCDate(), new Date(Date.UTC(targetYear, month + 1, 0)).getUTCDate());
  return new Date(Date.UTC(
    targetYear,
    month,
    day,
    firstCheckIn.getUTCHours(),
    firstCheckIn.getUTCMinutes(),
    firstCheckIn.getUTCSeconds(),
    firstCheckIn.getUTCMilliseconds()
  ));
}

function countCheckInDays(sessions: WorkoutWithExercises[], start: Date, end: Date, now: Date) {
  const days = new Set<number>();
  for (const session of sessions) {
    const time = Date.parse(session.checkedInAtIso ?? "");
    if (Number.isFinite(time) && time >= start.getTime() && time < end.getTime() && time <= now.getTime()) {
      days.add(Math.floor(time / DAY_MILLISECONDS));
    }
  }
  return days.size;
}
