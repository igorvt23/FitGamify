import { WeeklyTrainingChoice, WeeklyTrainingPlan, WorkoutWithExercises } from "../types";

export function calendarDate(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export function weekStartDate(date = new Date()) {
  // Calendar arithmetic at noon preserves the local week across clock/DST changes.
  const monday = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 12);
  monday.setDate(monday.getDate() - (monday.getDay() + 6) % 7);
  return calendarDate(monday);
}

function parseCalendarDate(raw: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) throw new Error("Data semanal inválida.");
  const [year, month, day] = raw.split("-").map(Number);
  const date = new Date(year, month - 1, day, 12);
  if (calendarDate(date) !== raw) throw new Error("Data semanal inválida.");
  return date;
}

export function validateWeeklyChoice(value: WeeklyTrainingChoice) {
  if (!value || !["count", "weekdays"].includes(value.mode) || !Number.isInteger(value.daysPerWeek)
    || value.daysPerWeek < 1 || value.daysPerWeek > 7 || !Array.isArray(value.weekdays)
    || value.weekdays.some((day) => !Number.isInteger(day) || day < 0 || day > 6)
    || new Set(value.weekdays).size !== value.weekdays.length
    || (value.mode === "count" ? value.weekdays.length !== 0 : value.weekdays.length !== value.daysPerWeek)) {
    throw new Error("Escolha de 1 a 7 dias ou selecione os dias da semana, sem repetir.");
  }
}

export function validateWeeklyPlans(plans: WeeklyTrainingPlan[]) {
  if (!Array.isArray(plans) || plans.length > 5200) throw new Error("Histórico semanal inválido.");
  const weeks = new Set<string>();
  for (const plan of plans) {
    validateWeeklyChoice(plan);
    const date = parseCalendarDate(plan.weekStart);
    if (date.getDay() !== 1 || weeks.has(plan.weekStart) || typeof plan.selectedAtIso !== "string" || !Number.isFinite(Date.parse(plan.selectedAtIso))) throw new Error("Histórico semanal inválido.");
    weeks.add(plan.weekStart);
  }
}

export function effectiveWeeklyPlan(plans: WeeklyTrainingPlan[], date = new Date()) {
  const week = weekStartDate(date);
  let selected: WeeklyTrainingPlan | null = null;
  for (const plan of plans) {
    if (plan.weekStart <= week && (!selected || plan.weekStart > selected.weekStart)) selected = plan;
  }
  return selected;
}

export function firstWeeklyPlan(plans: WeeklyTrainingPlan[]) {
  return plans.reduce<WeeklyTrainingPlan | null>((first, plan) => !first || plan.weekStart < first.weekStart ? plan : first, null);
}

export function weeklyTarget(plan: WeeklyTrainingChoice, firstPlan: WeeklyTrainingPlan | null, date = new Date()) {
  if (!firstPlan || weekStartDate(date) !== firstPlan.weekStart) return plan.daysPerWeek;
  const selectedDate = new Date(firstPlan.selectedAtIso);
  if (weekStartDate(selectedDate) !== firstPlan.weekStart) return plan.daysPerWeek;
  const firstDayIndex = (selectedDate.getDay() + 6) % 7;
  return plan.mode === "count" ? Math.min(plan.daysPerWeek, 7 - firstDayIndex)
    : plan.weekdays.filter((day) => (day + 6) % 7 >= firstDayIndex).length;
}

export function weeklyTrainingProgress(plan: WeeklyTrainingChoice, sessions: WorkoutWithExercises[], date = new Date(), firstPlan: WeeklyTrainingPlan | null = null) {
  const week = weekStartDate(date);
  const days = new Map<string, number>();
  for (const session of sessions) {
    if (session.isActive === false) continue;
    const checkIn = new Date(session.checkedInAtIso ?? "");
    if (!Number.isFinite(checkIn.getTime()) || checkIn > date || weekStartDate(checkIn) !== week) continue;
    // Chosen weekdays guide the routine; swapping a workout day still fulfills the weekly count.
    days.set(calendarDate(checkIn), checkIn.getDay());
  }
  const target = weeklyTarget(plan, firstPlan, date);
  return { completed: days.size, target, achieved: target > 0 && days.size >= target, completedWeekdays: [...days.values()] };
}

export function nextWeekDate(date = new Date()) {
  const next = parseCalendarDate(weekStartDate(date));
  next.setDate(next.getDate() + 7);
  next.setHours(0, 0, 0, 0);
  return next;
}

export function weeklyOffensive(plans: WeeklyTrainingPlan[], sessions: WorkoutWithExercises[], now = new Date()) {
  const currentWeek = weekStartDate(now);
  const ordered = plans.filter((plan) => plan.weekStart <= currentWeek).sort((first, second) => first.weekStart.localeCompare(second.weekStart));
  if (!ordered.length) return { days: 0, completedWeeks: 0 };
  const weeklyDays = new Map<string, Set<string>>();
  for (const session of sessions) {
    if (session.isActive === false) continue;
    const date = new Date(session.checkedInAtIso ?? "");
    if (!Number.isFinite(date.getTime()) || date > now) continue;
    const week = weekStartDate(date);
    if (!weeklyDays.has(week)) weeklyDays.set(week, new Set());
    weeklyDays.get(week)!.add(calendarDate(date));
  }
  const currentDays = weeklyDays.get(currentWeek)?.size ?? 0;
  let days = currentDays;
  const currentTarget = weeklyTarget(ordered[ordered.length - 1], ordered[0], now);
  let completedWeeks = currentTarget > 0 && currentDays >= currentTarget ? 1 : 0;
  let planIndex = ordered.length - 1;
  const cursor = parseCalendarDate(currentWeek);
  cursor.setDate(cursor.getDate() - 7);
  // Walk backward only through fulfilled weeks; a gap ends the streak immediately.
  for (let week = calendarDate(cursor); week >= ordered[0].weekStart; cursor.setDate(cursor.getDate() - 7), week = calendarDate(cursor)) {
    while (planIndex > 0 && ordered[planIndex].weekStart > week) planIndex -= 1;
    const completed = weeklyDays.get(week)?.size ?? 0;
    const target = weeklyTarget(ordered[planIndex], ordered[0], cursor);
    if (completed < target) break;
    days += completed;
    if (target > 0) completedWeeks += 1;
  }
  return { days, completedWeeks };
}
