export type WaterReminderSettings = { enabled: boolean; intervalMinutes: number; startHour: number; endHour: number };
export const DEFAULT_WATER_REMINDER: WaterReminderSettings = { enabled: false, intervalMinutes: 120, startHour: 8, endHour: 20 };

export function validateWaterReminder(settings: WaterReminderSettings) {
  if (typeof settings.enabled !== "boolean" || ![60, 120, 180, 240].includes(settings.intervalMinutes)
    || !Number.isInteger(settings.startHour) || !Number.isInteger(settings.endHour)
    || settings.startHour < 0 || settings.endHour > 23 || settings.startHour >= settings.endHour) {
    throw new Error("Use início e fim entre 0 e 23 horas, com fim após início, e intervalo de 1 a 4 horas.");
  }
}

export function waterReminderSlots(settings: WaterReminderSettings) {
  validateWaterReminder(settings);
  const slots: { hour: number; minute: number }[] = [];
  if (!settings.enabled) return slots;
  for (let minuteOfDay = settings.startHour * 60; minuteOfDay <= settings.endHour * 60; minuteOfDay += settings.intervalMinutes) {
    slots.push({ hour: Math.floor(minuteOfDay / 60), minute: minuteOfDay % 60 });
  }
  return slots;
}
