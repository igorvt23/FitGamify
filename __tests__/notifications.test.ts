import { Platform } from "react-native";
import * as Notifications from "expo-notifications";

import { applyWorkoutReminderSchedule, setupNotifications } from "../src/services/notifications";

jest.mock("react-native", () => ({ Platform: { OS: "web" } }));
jest.mock("expo-notifications", () => ({
  setNotificationHandler: jest.fn(),
  getPermissionsAsync: jest.fn(),
  requestPermissionsAsync: jest.fn(),
  setNotificationChannelAsync: jest.fn().mockResolvedValue(undefined),
  getAllScheduledNotificationsAsync: jest.fn().mockResolvedValue([]),
  cancelScheduledNotificationAsync: jest.fn().mockResolvedValue(undefined),
  scheduleNotificationAsync: jest.fn().mockResolvedValue("reminder"),
  AndroidImportance: { HIGH: 4 },
  SchedulableTriggerInputTypes: { WEEKLY: "weekly" }
}));

describe("notification startup", () => {
  beforeEach(() => jest.clearAllMocks());

  it("does not request web permissions or schedule native reminders", async () => {
    Object.assign(Platform, { OS: "web" });
    await setupNotifications();
    await applyWorkoutReminderSchedule({ enabled: true, hour: 20, minute: 0, weekdays: [1] }, "pt-BR");
    expect(Notifications.getPermissionsAsync).not.toHaveBeenCalled();
    expect(Notifications.requestPermissionsAsync).not.toHaveBeenCalled();
    expect(Notifications.getAllScheduledNotificationsAsync).not.toHaveBeenCalled();
    expect(Notifications.scheduleNotificationAsync).not.toHaveBeenCalled();
  });

  it("preserves Android permissions, channel creation and weekly reminders", async () => {
    Object.assign(Platform, { OS: "android" });
    (Notifications.getPermissionsAsync as jest.Mock).mockResolvedValue({ granted: false });
    (Notifications.requestPermissionsAsync as jest.Mock).mockResolvedValue({ granted: true });
    await setupNotifications();
    expect(Notifications.requestPermissionsAsync).toHaveBeenCalledTimes(1);
    expect(Notifications.setNotificationChannelAsync).toHaveBeenCalledWith("fitgamify-reminders", expect.any(Object));

    await applyWorkoutReminderSchedule({ enabled: true, hour: 20, minute: 0, weekdays: [1] }, "pt-BR");
    expect(Notifications.scheduleNotificationAsync).toHaveBeenCalledWith(expect.objectContaining({
      identifier: "fitgamify-weekly-reminder-1",
      trigger: { type: "weekly", weekday: 2, hour: 20, minute: 0 }
    }));
  });

  it("does not schedule reminders when native permission is denied", async () => {
    Object.assign(Platform, { OS: "ios" });
    (Notifications.getPermissionsAsync as jest.Mock).mockResolvedValue({ granted: false });
    (Notifications.requestPermissionsAsync as jest.Mock).mockResolvedValue({ granted: false });
    await applyWorkoutReminderSchedule({ enabled: true, hour: 20, minute: 0, weekdays: [1] }, "pt-BR");
    expect(Notifications.scheduleNotificationAsync).not.toHaveBeenCalled();
  });
});
