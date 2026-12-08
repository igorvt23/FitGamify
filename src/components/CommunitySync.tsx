import { useEffect, useMemo } from "react";
import { AppState } from "react-native";
import { latestXpCheckIn } from "../core/community";
import { syncChallengeDay } from "../services/community";
import { useAppContext } from "../state/AppContext";

export function CommunitySync() {
  const { authUser, sessions, isDemo } = useAppContext();
  const uid = isDemo ? undefined : authUser?.id;
  const completedAt = useMemo(() => latestXpCheckIn(sessions), [sessions]);
  useEffect(() => {
    if (!uid || !completedAt) return;
    const sync = () => { void syncChallengeDay(uid, completedAt).catch(() => undefined); };
    sync();
    const listener = AppState.addEventListener("change", (state) => { if (state === "active") sync(); });
    return () => listener.remove();
  }, [uid, completedAt]);
  return null;
}
