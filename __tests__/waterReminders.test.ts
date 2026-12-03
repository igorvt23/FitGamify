import { Platform } from "react-native";
import * as Notifications from "expo-notifications";
import { DEFAULT_WATER_REMINDER, validateWaterReminder, waterReminderSlots } from "../src/core/hydration";
import { applyWaterReminders } from "../src/services/waterNotifications";

jest.mock("react-native", () => ({ Platform: { OS: "web" } }));
jest.mock("expo-notifications", () => ({
  getPermissionsAsync: jest.fn(), requestPermissionsAsync: jest.fn(),
  getAllScheduledNotificationsAsync: jest.fn(), cancelScheduledNotificationAsync: jest.fn().mockResolvedValue(undefined),
  scheduleNotificationAsync: jest.fn().mockResolvedValue("water"), SchedulableTriggerInputTypes: { DAILY: "daily" }
}));
const settings = { ...DEFAULT_WATER_REMINDER, enabled: true };
beforeEach(() => {
  jest.clearAllMocks();
  Object.assign(Platform, { OS: "android" });
  (Notifications.getPermissionsAsync as jest.Mock).mockResolvedValue({ granted: true });
  (Notifications.getAllScheduledNotificationsAsync as jest.Mock).mockResolvedValue([{ identifier: "fitgamify-water-8-0" }, { identifier: "fitgamify-weekly-reminder-1" }]);
});
it("defaults to disabled and validates intervals and quiet hours", () => {
  expect(waterReminderSlots(DEFAULT_WATER_REMINDER)).toEqual([]);
  expect(waterReminderSlots(settings)).toHaveLength(7);
  expect(waterReminderSlots(settings).at(-1)).toEqual({ hour: 20, minute: 0 });
  expect(() => validateWaterReminder({ ...settings, intervalMinutes: 5 })).toThrow();
  expect(() => validateWaterReminder({ ...settings, startHour: 22, endHour: 8 })).toThrow();
  expect(() => validateWaterReminder({ ...settings, endHour: 24 })).toThrow();
});
it("never calls native scheduling on web", async () => {
  Object.assign(Platform, { OS: "web" });
  await applyWaterReminders(settings, true);
  expect(Notifications.getPermissionsAsync).not.toHaveBeenCalled();
  expect(Notifications.scheduleNotificationAsync).not.toHaveBeenCalled();
});
it("only cancels water reminders and schedules bounded daily slots", async () => {
  await applyWaterReminders(settings);
  expect(Notifications.cancelScheduledNotificationAsync).toHaveBeenCalledTimes(1);
  expect(Notifications.cancelScheduledNotificationAsync).toHaveBeenCalledWith("fitgamify-water-8-0");
  expect(Notifications.scheduleNotificationAsync).toHaveBeenCalledTimes(7);
  expect(Notifications.requestPermissionsAsync).not.toHaveBeenCalled();
});
it("does not request permission at startup, and reports denial on explicit activation", async () => {
  (Notifications.getPermissionsAsync as jest.Mock).mockResolvedValue({ granted: false });
  (Notifications.requestPermissionsAsync as jest.Mock).mockResolvedValue({ granted: false });
  await applyWaterReminders(settings);
  expect(Notifications.requestPermissionsAsync).not.toHaveBeenCalled();
  await expect(applyWaterReminders(settings, true)).rejects.toThrow("Permita");
  expect(Notifications.scheduleNotificationAsync).not.toHaveBeenCalled();
});
it("disabling only cancels, including after an earlier rejected operation", async () => {
  await applyWaterReminders(DEFAULT_WATER_REMINDER);
  expect(Notifications.getPermissionsAsync).not.toHaveBeenCalled();
  expect(Notifications.scheduleNotificationAsync).not.toHaveBeenCalled();
});
