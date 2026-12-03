import { Platform } from "react-native";
import * as Notifications from "expo-notifications";
import { WaterReminderSettings, waterReminderSlots } from "../core/hydration";

const PREFIX = "fitgamify-water-";
let pending: Promise<unknown> = Promise.resolve();
export function applyWaterReminders(settings: WaterReminderSettings, askPermission = false): Promise<void> {
  const operation = pending.catch(() => undefined).then(() => scheduleWaterReminders(settings, askPermission));
  pending = operation;
  return operation;
}
async function scheduleWaterReminders(settings: WaterReminderSettings, askPermission: boolean) {
  const slots = waterReminderSlots(settings);
  if (Platform.OS === "web") return;
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(scheduled.filter((item) => item.identifier.startsWith(PREFIX)).map((item) => Notifications.cancelScheduledNotificationAsync(item.identifier)));
  if (!settings.enabled) return;
  let permission = await Notifications.getPermissionsAsync();
  if (!permission.granted && askPermission) permission = await Notifications.requestPermissionsAsync();
  if (!permission.granted) {
    if (askPermission) throw new Error("Permita notificações para ativar o lembrete de água.");
    return;
  }
  await Promise.all(slots.map((slot) => Notifications.scheduleNotificationAsync({
    identifier: `${PREFIX}${slot.hour}-${slot.minute}`,
    content: { title: "Pausa para água", body: "Que tal uma pausa para beber água?", ...(Platform.OS === "android" && { sound: "default" }) },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, ...slot }
  })));
}
