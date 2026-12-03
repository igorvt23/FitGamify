import React, { useMemo } from "react";
import { Text, View } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { StackNavigationProp } from "@react-navigation/stack";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { xpProgress } from "../core/community";
import { useAppContext } from "../state/AppContext";
import { useTheme } from "../theme/useTheme";
import { RootStackParamList } from "../navigation/RootNavigator";
import { Card } from "./ui/Card";
import { Button } from "./ui/Button";
import { ProgressBar } from "./ui/ProgressBar";
import { MonkeyAvatar } from "./MonkeyAvatar";
import { useMascot } from "../state/MascotContext";
import { effectiveWeeklyPlan, firstWeeklyPlan, weeklyTrainingProgress } from "../core/weeklyTraining";

export function CommunitySummary() {
  const { sessions, weeklyTrainingPlans, profile } = useAppContext();
  const { colors, typography } = useTheme();
  const navigation = useNavigation<StackNavigationProp<RootStackParamList>>();
  const xp = useMemo(() => xpProgress(sessions), [sessions]);
  const { avatar, stage } = useMascot();
  const plan = useMemo(() => effectiveWeeklyPlan(weeklyTrainingPlans), [weeklyTrainingPlans]);
  const weekly = useMemo(() => plan ? weeklyTrainingProgress(plan, sessions, new Date(), firstWeeklyPlan(weeklyTrainingPlans)) : null, [plan, sessions, weeklyTrainingPlans]);
  return <Card>
    <View style={{ flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 16 }}>
      <MonkeyAvatar avatar={avatar} stage={stage} size={70} />
      <View style={{ flex: 1, minWidth: 150, gap: 6 }}>
        <Text style={{ color: colors.primaryStrong, fontFamily: typography.title }}>NÍVEL XP {xp.level} · {xp.total} XP</Text>
        <ProgressBar value={xp.progress} />
        <Text style={{ color: colors.textMuted, fontFamily: typography.body }}>{xp.todayDone ? "Treino de hoje concluído · +100 XP" : plan ? "Treine no seu ritmo · 100 XP por dia treinado" : "Defina sua rotina semanal · 100 XP por dia treinado"}</Text>
        <Text style={{ color: colors.textMuted, fontSize: 11 }}>O dia de XP renova às 00h UTC · 21h em Brasília.</Text>
      </View>
      <Button label="Perfil e desafios" variant="outline" leftIcon={<MaterialCommunityIcons name="account-group-outline" size={20} color={colors.primaryStrong} />} onPress={() => navigation.navigate("Community")} />
    </View>
    {weekly && <>
      <Text style={{ color: colors.text, fontFamily: typography.title }}>{weekly.target === 0 ? "Sua rotina começa na próxima semana" : `${Math.min(weekly.completed, weekly.target)}/${weekly.target} dias · ${weekly.achieved ? "Semana concluída" : "Meta da semana"}`}{weekly.completed > weekly.target ? ` · +${weekly.completed - weekly.target} extras` : ""}</Text>
      {plan && weekly.target < plan.daysPerWeek && <Text style={{ color: colors.textMuted }}>Primeira semana adaptada · depois, {plan.daysPerWeek} dias por semana.</Text>}
      <Text style={{ color: colors.textMuted }}>🔥 {profile?.currentStreak ?? 0} dias de ofensiva · descanso preserva sua sequência até o fechamento da semana.</Text>
    </>}
    <Button label={plan ? "Minha meta semanal" : "Definir minha meta semanal"} variant="outline" onPress={() => navigation.navigate("WeeklyTraining")} />
  </Card>;
}
