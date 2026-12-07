import { WorkoutWithExercises } from "../types";

export const DAILY_XP = 100;
export const XP_PER_LEVEL = 500;
export const MAX_ROOM_DAYS = 90;
export const AVATARS = ["m-slim", "m-slim-glasses", "m-broad", "m-broad-glasses", "f-slim", "f-slim-glasses", "f-broad", "f-broad-glasses"] as const;
export type Avatar = typeof AVATARS[number];
export const dayBucket = (date = new Date()) => Math.floor(date.getTime() / 86400000);

// UTC day buckets match the server rules. Existing local streaks remain unchanged.
export function completedXpDays(sessions: WorkoutWithExercises[], now = new Date()) {
  const days = new Set<number>();
  for (const session of sessions) {
    if (session.isActive === false) continue;
    const time = Date.parse(session.checkedInAtIso ?? "");
    if (Number.isFinite(time) && time <= now.getTime()) days.add(Math.floor(time / 86400000));
  }
  return days;
}

export function latestXpCheckIn(sessions: WorkoutWithExercises[], now = new Date()): string | undefined {
  let latestTime = -1;
  let latest: string | undefined;
  for (const session of sessions) {
    if (session.isActive === false) continue;
    const time = Date.parse(session.checkedInAtIso ?? "");
    if (time <= now.getTime() && time > latestTime && Math.floor(time / 86400000) === dayBucket(now)) {
      latestTime = time; latest = session.checkedInAtIso!;
    }
  }
  return latest;
}

export function xpProgress(sessions: WorkoutWithExercises[], now = new Date()) {
  const days = completedXpDays(sessions, now);
  const total = days.size * DAILY_XP;
  return { total, level: Math.floor(total / XP_PER_LEVEL) + 1, progress: (total % XP_PER_LEVEL) / XP_PER_LEVEL, todayDone: days.has(dayBucket(now)) };
}

export function avatarStage(trainingDays: number): 0 | 1 | 2 {
  return trainingDays >= 14 ? 2 : trainingDays >= 7 ? 1 : 0;
}

export function validateRoom(name: string, endsAt: Date, now = new Date()) {
  if (name.trim().length < 3 || name.trim().length > 60) throw new Error("Use um nome de 3 a 60 caracteres.");
  const duration = endsAt.getTime() - now.getTime();
  if (!Number.isFinite(duration) || duration <= 0 || duration > MAX_ROOM_DAYS * 86400000) throw new Error("O prazo precisa estar no futuro, em até 90 dias.");
}

export function friendshipId(first: string, second: string) {
  if (!first || !second || first === second || [first, second].some((id) => !/^[a-zA-Z0-9_-]{1,128}$/.test(id))) throw new Error("Amizade inválida.");
  return [first, second].sort().join("~");
}

export function parseRoomDeadline(raw: string) {
  const parts = /^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2})$/.exec(raw);
  if (!parts) throw new Error("Informe data e horário no formato AAAA-MM-DD HH:mm.");
  const [, year, month, day, hour, minute] = parts.map(Number);
  const date = new Date(year, month - 1, day, hour, minute);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day || date.getHours() !== hour || date.getMinutes() !== minute) throw new Error("Data ou horário inválido.");
  return date;
}

export function parseCommunityInvite(raw: string): { room?: string; friend?: string } {
  try {
    const url = new URL(raw);
    const room = url.searchParams.get("room") ?? undefined;
    const friend = url.searchParams.get("friend") ?? undefined;
    if ((room && friend) || (!room && !friend)) return {};
    if (!/^[a-zA-Z0-9]{20}$/.test(room ?? friend ?? "")) return {};
    return room ? { room } : { friend };
  } catch { return {}; }
}
