import React, { useEffect, useMemo, useState } from "react";
import { Text, View } from "react-native";
import { effectiveWeeklyPlan, firstWeeklyPlan, nextWeekDate, validateWeeklyChoice, weeklyTrainingProgress, weekStartDate } from "../core/weeklyTraining";
import { useAppContext } from "../state/AppContext";
import { useTheme } from "../theme/useTheme";
import { Weekday, WeeklyTrainingChoice } from "../types";
import { Card } from "./ui/Card";
import { Button } from "./ui/Button";
import { ConfirmDialog } from "./ui/ConfirmDialog";
import { ProgressBar } from "./ui/ProgressBar";

const DAYS: { day: Weekday; name: string }[] = [
  { day: 1, name: "Seg" }, { day: 2, name: "Ter" }, { day: 3, name: "Qua" }, { day: 4, name: "Qui" },
  { day: 5, name: "Sex" }, { day: 6, name: "Sáb" }, { day: 0, name: "Dom" }
];

export function WeeklyTrainingCard() {
  const { weeklyTrainingPlans, saveWeeklyTrainingPlan, sessions } = useAppContext();
  const { colors, typography } = useTheme();
  const plan = useMemo(() => effectiveWeeklyPlan(weeklyTrainingPlans), [weeklyTrainingPlans]);
  const locked = weeklyTrainingPlans.some((item) => item.weekStart === weekStartDate());
  const [mode, setMode] = useState<WeeklyTrainingChoice["mode"]>(plan?.mode ?? "count");
  const [quantity, setQuantity] = useState(plan?.daysPerWeek ?? 3);
  const [weekdays, setWeekdays] = useState<Weekday[]>(plan?.weekdays ?? []);
  const [message, setMessage] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (plan) { setMode(plan.mode); setQuantity(plan.daysPerWeek); setWeekdays(plan.weekdays); }
  }, [plan]);
  const choice: WeeklyTrainingChoice = { mode, daysPerWeek: mode === "count" ? quantity : weekdays.length, weekdays: mode === "count" ? [] : weekdays };
  const nextEdit = nextWeekDate().toLocaleDateString("pt-BR");
  const text = { color: colors.text, fontFamily: typography.body };
  const selectedLabel = mode === "count" ? `${quantity} dias por semana` : DAYS.filter((day) => weekdays.includes(day.day)).map((day) => day.name).join(", ");
  const progress = plan ? weeklyTrainingProgress(plan, sessions, new Date(), firstWeeklyPlan(weeklyTrainingPlans)) : null;
  return <>
    <Card>
      <Text style={[text, { fontFamily: typography.heading, fontSize: 22 }]}>Sua rotina, seu ritmo</Text>
      {progress && <>
        <Text style={text}>{progress.target === 0 ? "Sua rotina começa na próxima semana." : `${Math.min(progress.completed, progress.target)} de ${progress.target} dias nesta semana`}{progress.completed > progress.target ? ` · +${progress.completed - progress.target} extras` : ""}</Text>
        {progress.target > 0 && <ProgressBar value={progress.completed / progress.target} />}
        <Text style={{ color: progress.achieved ? colors.primaryStrong : colors.textMuted }}>{progress.achieved ? "Semana concluída! Treinar mais é opcional e também rende XP." : progress.target === 0 ? "Descanso de adaptação. Treinar agora é opcional e rende XP." : "Você tem até domingo para cumprir sua meta."}</Text>
        {plan && progress.target < plan.daysPerWeek && <Text style={text}>Primeira semana adaptada aos dias restantes. A partir de segunda, sua meta será de {plan.daysPerWeek} dias.</Text>}
      </>}
      <Text style={text}>Cada dia treinado soma ofensiva e vale 100 XP. Descanso não quebra a sequência durante a semana.</Text>
      {locked ? <>
        <Text style={[text, { fontFamily: typography.title }]}>Meta definida: {plan?.daysPerWeek} dias{plan?.mode === "weekdays" ? ` · ${DAYS.filter((day) => plan.weekdays.includes(day.day)).map((day) => day.name).join(", ")}` : " · dias livres"}</Text>
        <Text accessibilityLiveRegion="polite" style={{ color: colors.textMuted }}>Edição bloqueada nesta semana. Libera segunda-feira, {nextEdit}.</Text>
      </> : <>
        {plan && <Text style={text}>A meta anterior continua válida. Você pode ajustá-la uma vez nesta nova semana.</Text>}
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          <Button label="Quantidade de dias" variant={mode === "count" ? "primary" : "outline"} onPress={() => { setMode("count"); setMessage(""); }} />
          <Button label="Escolher dias" variant={mode === "weekdays" ? "primary" : "outline"} onPress={() => { setMode("weekdays"); setMessage(""); }} />
        </View>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {mode === "count" ? [1, 2, 3, 4, 5, 6, 7].map((day) => <Button key={day} label={`${day}`} size="sm" variant={quantity === day ? "primary" : "outline"} onPress={() => setQuantity(day)} />)
            : DAYS.map((day) => <Button key={day.day} label={day.name} size="sm" variant={weekdays.includes(day.day) ? "primary" : "outline"} onPress={() => { setWeekdays((current) => current.includes(day.day) ? current.filter((value) => value !== day.day) : [...current, day.day]); setMessage(""); }} />)}
        </View>
        <Text style={text}>{mode === "count" ? `${quantity} dias; você escolhe quando treinar.` : `${weekdays.length} dias selecionados. Se precisar trocar um dia, o treino continua contando para a meta.`}</Text>
        <Text style={{ color: colors.textMuted }}>Semana de segunda a domingo. A primeira semana é adaptada aos dias restantes. Ao confirmar, a edição fica bloqueada até {nextEdit}.</Text>
        <Button label="Salvar meta da semana" disabled={busy} onPress={() => {
          try { validateWeeklyChoice(choice); setMessage(""); setConfirming(true); }
          catch (error) { setMessage(error instanceof Error ? error.message : "Revise sua meta."); }
        }} />
      </>}
      {message !== "" && <Text accessibilityLiveRegion="polite" style={{ color: colors.danger }}>{message}</Text>}
    </Card>
    <ConfirmDialog visible={confirming} title="Confirmar meta semanal" message={`${selectedLabel}. Depois de confirmar, você só poderá alterar novamente na segunda-feira, ${nextEdit}.`}
      confirmLabel="Confirmar meta" cancelLabel="Revisar" busy={busy} onCancel={() => setConfirming(false)} onConfirm={() => {
        setBusy(true); void saveWeeklyTrainingPlan(choice).then(() => setConfirming(false)).catch((error) => { setConfirming(false); setMessage(error instanceof Error ? error.message : "Não foi possível salvar sua meta."); }).finally(() => setBusy(false));
      }} />
  </>;
}
