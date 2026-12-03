import React, { createContext, useContext, useEffect, useRef, useState } from "react";
import { Platform, Text, View } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { DEFAULT_WATER_REMINDER, WaterReminderSettings, validateWaterReminder, waterReminderSlots } from "../core/hydration";
import { applyWaterReminders } from "../services/waterNotifications";
import { useAppContext } from "./AppContext";
import { useTheme } from "../theme/useTheme";
import { StatusBanner } from "../components/ui/StatusBanner";
import { Card } from "../components/ui/Card";
import { Button } from "../components/ui/Button";
import { Input } from "../components/ui/Input";
import { getWaterReminderPreference, saveWaterReminderPreference } from "../db/database";

const WaterContext = createContext<{ settings: WaterReminderSettings; save: (settings: WaterReminderSettings) => Promise<void>; ready: boolean } | null>(null);

export function HydrationProvider({ children }: { children: React.ReactNode }) {
  const { authUser, cloudDataRevision, requestCloudSync } = useAppContext();
  const uid = authUser?.id;
  const activeUid = useRef(uid); activeUid.current = uid;
  const [settings, setSettings] = useState(DEFAULT_WATER_REMINDER);
  const [ready, setReady] = useState(false);
  const [notice, setNotice] = useState("");
  const lastNotice = useRef("");
  useEffect(() => {
    let active = true;
    setReady(false); setNotice(""); setSettings(DEFAULT_WATER_REMINDER);
    void (async () => {
      const stored = uid ? await getWaterReminderPreference(uid) : null;
      let next = DEFAULT_WATER_REMINDER;
      if (stored) {
        next = stored;
      } else if (uid) {
        const legacyKey = `fitgamify-water:${uid}`;
        const raw = await AsyncStorage.getItem(legacyKey);
        if (raw) {
          try {
            const parsed = JSON.parse(raw);
            validateWaterReminder(parsed);
            next = parsed;
            await saveWaterReminderPreference(uid, parsed);
            await AsyncStorage.removeItem(legacyKey).catch(() => undefined);
            requestCloudSync();
          } catch { /* Invalid legacy preferences fall back to disabled. */ }
        }
      }
      if (!active) return;
      await applyWaterReminders(next);
      if (active) { setSettings(next); setReady(true); }
    })().catch(() => { if (active) { setReady(true); setNotice("Não foi possível carregar os lembretes de água."); } });
    return () => { active = false; };
  }, [cloudDataRevision, requestCloudSync, uid]);
  useEffect(() => {
    if (Platform.OS !== "web" || !ready || !uid || !settings.enabled) return;
    const timer = setInterval(() => {
      const now = new Date();
      const key = `${now.toDateString()}-${now.getHours()}-${now.getMinutes()}`;
      const due = waterReminderSlots(settings).some((slot) => slot.hour === now.getHours() && slot.minute === now.getMinutes());
      if (due && lastNotice.current !== key) { lastNotice.current = key; setNotice("Pausa para água: que tal beber água agora?"); }
    }, 15000);
    return () => clearInterval(timer);
  }, [ready, settings, uid]);
  const save = async (next: WaterReminderSettings) => {
    if (!uid || !ready) throw new Error("Aguarde o carregamento.");
    validateWaterReminder(next);
    if (activeUid.current !== uid) return;
    await saveWaterReminderPreference(uid, next);
    if (activeUid.current === uid) setSettings(next);
    requestCloudSync();
    await applyWaterReminders(next, next.enabled);
  };
  return <WaterContext.Provider value={{ settings, ready, save }}>{children}{notice !== "" && <StatusBanner message={notice} onDismiss={() => setNotice("")} />}</WaterContext.Provider>;
}

export function WaterReminderCard() {
  const water = useContext(WaterContext)!;
  const { colors, typography } = useTheme();
  const [start, setStart] = useState(String(water.settings.startHour));
  const [end, setEnd] = useState(String(water.settings.endHour));
  const [interval, setIntervalHours] = useState(String(water.settings.intervalMinutes / 60));
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  useEffect(() => { setStart(String(water.settings.startHour)); setEnd(String(water.settings.endHour)); setIntervalHours(String(water.settings.intervalMinutes / 60)); }, [water.settings]);
  const update = async (enabled: boolean) => {
    setBusy(true); setMessage("");
    try {
      if (enabled && ![start, end, interval].every((value) => /^\d{1,2}$/.test(value))) throw new Error("Preencha as horas com números inteiros.");
      await water.save(enabled ? { enabled, startHour: Number(start), endHour: Number(end), intervalMinutes: Number(interval) * 60 } : { ...water.settings, enabled: false });
      setMessage(enabled ? "Lembrete de água ativado." : "Lembrete de água desativado.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Não foi possível salvar."); }
    finally { setBusy(false); }
  };
  const text = { color: colors.text, fontFamily: typography.body };
  return <Card>
    <Text style={[text, { fontFamily: typography.heading, fontSize: 20 }]}>Pausa para água</Text>
    <Text style={text}>Escolha seu horário e intervalo. {Platform.OS === "web" ? "Na web, os avisos aparecem enquanto o app está aberto." : "No celular, os lembretes são notificações locais."}</Text>
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}>
      {[{ label: "Início (hora)", value: start, change: setStart }, { label: "Fim (hora)", value: end, change: setEnd }, { label: "A cada (horas)", value: interval, change: setIntervalHours }].map((field) => <View key={field.label} style={{ flex: 1, minWidth: 80, gap: 6 }}>
        <Text style={text}>{field.label}</Text><Input accessibilityLabel={field.label} keyboardType="number-pad" maxLength={2} value={field.value} onChangeText={(value) => { field.change(value); setMessage(""); }} />
      </View>)}
    </View>
    <Button label={water.settings.enabled ? "Salvar horários" : "Ativar lembretes"} disabled={busy || !water.ready} onPress={() => void update(true)} />
    {water.settings.enabled && <Button label="Desativar" variant="outline" disabled={busy} onPress={() => void update(false)} />}
    {message !== "" && <Text accessibilityLiveRegion="polite" style={text}>{message}</Text>}
  </Card>;
}
