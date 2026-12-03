import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import { Text, View } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { AVATARS, Avatar, avatarStage, completedXpDays } from "../core/community";
import { getPublicPlayer } from "../services/community";
import { useAppContext } from "./AppContext";
import { useTheme } from "../theme/useTheme";
import { MonkeyAvatar } from "../components/MonkeyAvatar";
import { Button } from "../components/ui/Button";
import { getAvatarPreference, saveAvatarPreference } from "../db/database";

const MascotContext = createContext<{ avatar: Avatar; stage: 0 | 1 | 2; ready: boolean; save: (value: Avatar) => Promise<void> } | null>(null);

export function MascotProvider({ children }: { children: React.ReactNode }) {
  const { authUser, sessions, cloudDataRevision, requestCloudSync } = useAppContext();
  const uid = authUser?.id;
  const activeUid = useRef(uid); activeUid.current = uid;
  const [avatar, setAvatar] = useState<Avatar>("m-slim");
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let active = true;
    setReady(false); setAvatar("m-slim");
    void (async () => {
      const stored = uid ? await getAvatarPreference(uid) : null;
      let value = stored;
      if (!value && uid) {
        const legacy = await AsyncStorage.getItem(`fitgamify-avatar:${uid}`);
        if (AVATARS.includes(legacy as Avatar)) {
          value = legacy as Avatar;
          await saveAvatarPreference(uid, value);
          await AsyncStorage.removeItem(`fitgamify-avatar:${uid}`).catch(() => undefined);
          requestCloudSync();
        }
      }
      if (!value && uid) { try { value = (await getPublicPlayer(uid))?.avatar ?? null; } catch { /* Social rules may still be awaiting manual publication. */ } }
      if (active) { setAvatar(AVATARS.includes(value as Avatar) ? value as Avatar : "m-slim"); setReady(true); }
    })().catch(() => { if (active) setReady(true); });
    return () => { active = false; };
  }, [cloudDataRevision, requestCloudSync, uid]);
  const save = async (value: Avatar) => {
    if (!uid || !ready || !AVATARS.includes(value)) throw new Error("Avatar indisponível.");
    await saveAvatarPreference(uid, value);
    if (activeUid.current === uid) setAvatar(value);
    requestCloudSync();
  };
  const stage = useMemo(() => avatarStage(completedXpDays(sessions).size), [sessions]);
  return <MascotContext.Provider value={{ avatar, ready, stage, save }}>{children}</MascotContext.Provider>;
}

export function useMascot() { return useContext(MascotContext)!; }

export function AvatarEditor() {
  const { avatar, stage, ready, save } = useMascot();
  const { colors, typography } = useTheme();
  const [draft, setDraft] = useState(avatar);
  const [previewStage, setPreviewStage] = useState(stage);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  useEffect(() => setDraft(avatar), [avatar]);
  useEffect(() => setPreviewStage(stage), [stage]);
  const [gender, body, glasses] = draft.split("-");
  const choose = (nextGender = gender, nextBody = body, nextGlasses = glasses) => setDraft(`${nextGender}-${nextBody}${nextGlasses ? "-glasses" : ""}` as Avatar);
  return <View style={{ gap: 12 }}>
    <MonkeyAvatar avatar={draft} stage={previewStage} size={180} />
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, justifyContent: "center" }}>
      {([0, 1, 2] as const).map((value) => <Button key={value} label={value === 0 ? "Início" : `${value * 7} dias`} size="sm" variant={previewStage === value ? "primary" : "outline"} onPress={() => setPreviewStage(value)} />)}
    </View>
    <Text style={{ color: colors.textMuted, textAlign: "center" }}>Prévia da evolução · não altera seu XP</Text>
    <Text style={{ color: colors.text, fontFamily: typography.title }}>Personalize seu macaco</Text>
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
      <Button label="Masculino" size="sm" variant={gender === "m" ? "primary" : "outline"} onPress={() => choose("m")} />
      <Button label="Feminino" size="sm" variant={gender === "f" ? "primary" : "outline"} onPress={() => choose("f")} />
    </View>
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
      <Button label="Mais magro" size="sm" variant={body === "slim" ? "primary" : "outline"} onPress={() => choose(gender, "slim")} />
      <Button label="Mais encorpado" size="sm" variant={body === "broad" ? "primary" : "outline"} onPress={() => choose(gender, "broad")} />
      <Button label={glasses ? "Com óculos" : "Sem óculos"} size="sm" variant={glasses ? "primary" : "outline"} onPress={() => choose(gender, body, glasses ? "" : "glasses")} />
    </View>
    <Text style={{ color: colors.textMuted, fontFamily: typography.body }}>O mesmo personagem evolui após 7 e 14 dias acumulados de treino, distribuídos na sua rotina. Seu biotipo é uma escolha visual.</Text>
    <Button label="Salvar meu avatar" disabled={!ready || busy} onPress={() => { setBusy(true); void save(draft).then(() => setMessage("Avatar salvo. A sincronização com sua conta é automática.")).catch(() => setMessage("Não foi possível salvar o avatar.")).finally(() => setBusy(false)); }} />
    {message !== "" && <Text accessibilityLiveRegion="polite" style={{ color: colors.text }}>{message}</Text>}
  </View>;
}
