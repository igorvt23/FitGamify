import {
  collection, doc, getCountFromServer, getDoc, getDocs, limit, query, runTransaction, serverTimestamp,
  Timestamp, where, writeBatch
} from "firebase/firestore";

import { Avatar, AVATARS, DAILY_XP, dayBucket, friendshipId, validateRoom } from "../core/community";
import { requireCloudUser } from "./firebase";

export type PublicPlayer = { uid: string; name: string; avatar: Avatar; code: string };
export type Friendship = { id: string; requester: string; recipient: string; participants: string[]; status: "pending" | "accepted" | "declined" };
export type ChallengeRoom = { id: string; name: string; owner: string; kind: "group" | "direct"; target: string | null; endsAt: Timestamp; startsAt: Timestamp };
export type RoomMember = { uid: string; status: "pending" | "accepted" | "declined"; player?: PublicPlayer; xp?: number };

function cloud(uid: string) { return requireCloudUser(uid).database; }

export async function savePublicPlayer(uid: string, name: string, avatar: Avatar): Promise<PublicPlayer> {
  if (name.trim().length < 2 || name.trim().length > 30 || !AVATARS.includes(avatar)) throw new Error("Use um apelido de 2 a 30 caracteres e um avatar válido.");
  const db = cloud(uid);
  const ref = doc(db, "players", uid);
  const candidate = doc(collection(db, "friend_codes"));
  return runTransaction(db, async (tx) => {
    const current = await tx.get(ref);
    const code = current.exists() ? current.data().code as string : candidate.id;
    const player = { uid, name: name.trim(), avatar, code };
    if (!current.exists()) tx.set(candidate, { uid });
    tx.set(ref, player);
    return player;
  });
}

export async function getPublicPlayer(uid: string, target = uid): Promise<PublicPlayer | null> {
  const result = await getDoc(doc(cloud(uid), "players", target));
  return result.exists() ? result.data() as PublicPlayer : null;
}

export async function requestFriend(uid: string, code: string) {
  if (!/^[a-zA-Z0-9]{20}$/.test(code)) throw new Error("Código de amizade inválido.");
  const db = cloud(uid);
  const target = await getDoc(doc(db, "friend_codes", code));
  if (!target.exists()) throw new Error("Código não encontrado.");
  const recipient = target.data().uid as string;
  const ref = doc(db, "friendships", friendshipId(uid, recipient));
  await runTransaction(db, async (tx) => {
    const current = await tx.get(ref);
    if (current.exists()) throw new Error("Já existe um pedido entre vocês.");
    tx.set(ref, { requester: uid, recipient, participants: [uid, recipient], status: "pending", createdAt: serverTimestamp() });
  });
}

export async function listFriendships(uid: string): Promise<Friendship[]> {
  const result = await getDocs(query(collection(cloud(uid), "friendships"), where("participants", "array-contains", uid), limit(100)));
  return result.docs.map((item) => ({ ...item.data(), id: item.id } as Friendship));
}

export async function answerFriend(uid: string, id: string, accept: boolean) {
  const db = cloud(uid);
  await runTransaction(db, async (tx) => {
    const ref = doc(db, "friendships", id);
    const current = await tx.get(ref);
    if (!current.exists() || current.data().recipient !== uid || current.data().status !== "pending") throw new Error("Pedido indisponível.");
    tx.update(ref, { status: accept ? "accepted" : "declined" });
  });
}

export async function createRoom(uid: string, name: string, endsAt: Date, friend?: string): Promise<string> {
  validateRoom(name, endsAt);
  const db = cloud(uid);
  if (friend) {
    const relation = await getDoc(doc(db, "friendships", friendshipId(uid, friend)));
    if (!relation.exists() || relation.data().status !== "accepted") throw new Error("O desafio direto precisa de uma amizade aceita.");
  }
  const ref = doc(collection(db, "rooms"));
  const batch = writeBatch(db);
  batch.set(ref, { name: name.trim(), owner: uid, kind: friend ? "direct" : "group", target: friend ?? null, startsAt: serverTimestamp(), endsAt: Timestamp.fromDate(endsAt), memberCount: 1, lastMember: uid });
  batch.set(doc(ref, "members", uid), { uid, status: "accepted", joinedAt: serverTimestamp() });
  batch.set(doc(db, "room_lists", uid, "entries", ref.id), { roomId: ref.id });
  await batch.commit();
  // The friend accepts the shared link; a direct challenge never silently enrolls them.
  return ref.id;
}

export async function getRoom(uid: string, id: string): Promise<ChallengeRoom> {
  if (!/^[a-zA-Z0-9]{20}$/.test(id)) throw new Error("Código de sala inválido.");
  const result = await getDoc(doc(cloud(uid), "rooms", id));
  if (!result.exists()) throw new Error("Sala não encontrada.");
  return { ...result.data(), id } as ChallengeRoom;
}

export async function requestRoom(uid: string, id: string) {
  const db = cloud(uid);
  const room = await getRoom(uid, id);
  if (room.endsAt.toMillis() <= Date.now()) throw new Error("Esse desafio já terminou.");
  if (room.target && room.target !== uid && room.owner !== uid) throw new Error("Este convite é para outro jogador.");
  const ref = doc(db, "rooms", id, "members", uid);
  await runTransaction(db, async (tx) => {
    const latestRoom = await tx.get(doc(db, "rooms", id));
    const current = await tx.get(ref);
    if (current.exists()) throw new Error("Você já participa ou solicitou entrada.");
    if (!latestRoom.exists() || latestRoom.data().memberCount >= (room.kind === "direct" ? 2 : 50)) throw new Error("A sala atingiu o limite de participantes/pedidos.");
    tx.set(ref, { uid, status: "pending", joinedAt: serverTimestamp() });
    tx.update(doc(db, "rooms", id), { memberCount: latestRoom.data().memberCount + 1, lastMember: uid });
    tx.set(doc(db, "room_lists", uid, "entries", id), { roomId: id });
  });
}

export async function answerRoom(uid: string, roomId: string, memberId: string, accept: boolean) {
  const db = cloud(uid);
  await runTransaction(db, async (tx) => {
    const room = await tx.get(doc(db, "rooms", roomId));
    const ref = doc(db, "rooms", roomId, "members", memberId);
    const member = await tx.get(ref);
    if (!room.exists() || room.data().owner !== uid || !member.exists() || member.data().status !== "pending" || room.data().endsAt.toMillis() <= Date.now()) throw new Error("Pedido indisponível.");
    tx.update(ref, { status: accept ? "accepted" : "declined", approvedAt: serverTimestamp() });
  });
}

export async function getRoomMember(uid: string, roomId: string): Promise<RoomMember | null> {
  const result = await getDoc(doc(cloud(uid), "rooms", roomId, "members", uid));
  return result.exists() ? result.data() as RoomMember : null;
}

export async function listRooms(uid: string): Promise<ChallengeRoom[]> {
  const result = await getDocs(query(collection(cloud(uid), "room_lists", uid, "entries"), limit(30)));
  return Promise.all(result.docs.map((item) => getRoom(uid, item.id)));
}

export async function roomRanking(uid: string, roomId: string): Promise<RoomMember[]> {
  const db = cloud(uid);
  const members = await getDocs(query(collection(db, "rooms", roomId, "members"), limit(50)));
  const rows = await Promise.all(members.docs.map(async (item) => {
    const member = item.data() as RoomMember;
    const player = await getPublicPlayer(uid, member.uid);
    if (member.status !== "accepted") return { ...member, player: player ?? undefined, xp: 0 };
    const days = await getCountFromServer(collection(db, "rooms", roomId, "members", member.uid, "days"));
    return { ...member, player: player ?? undefined, xp: days.data().count * DAILY_XP };
  }));
  return rows.sort((first, second) => (second.xp ?? 0) - (first.xp ?? 0) || first.uid.localeCompare(second.uid));
}

export async function syncChallengeDay(uid: string, completedAtIso: string) {
  const db = cloud(uid);
  const completedAt = Timestamp.fromDate(new Date(completedAtIso));
  if (dayBucket(completedAt.toDate()) !== dayBucket() || completedAt.toMillis() > Date.now()) return;
  const rooms = await listRooms(uid);
  const now = Date.now();
  await Promise.all(rooms.filter((room) => room.endsAt.toMillis() > now).map(async (room) => {
    const memberRef = doc(db, "rooms", room.id, "members", uid);
    await runTransaction(db, async (tx) => {
      const member = await tx.get(memberRef);
      const ref = doc(memberRef, "days", String(dayBucket()));
      const previous = await tx.get(ref);
      if (member.data()?.status !== "accepted" || previous.exists()) return;
      const acceptedAt = member.data()?.approvedAt ?? member.data()?.joinedAt;
      if (completedAt.toMillis() < acceptedAt.toMillis() || completedAt.toMillis() < room.startsAt.toMillis()) return;
      tx.set(ref, { xp: DAILY_XP, day: dayBucket(), completedAt, createdAt: serverTimestamp() });
    });
  }));
}

export function communityError(error: unknown) {
  const code = (error as { code?: string })?.code;
  if (code?.includes("permission-denied")) return "A área de amigos e desafios ainda não está disponível. Seus treinos locais continuam disponíveis.";
  if (code?.includes("unavailable")) return "Sem conexão. Tente novamente quando estiver online.";
  return error instanceof Error ? error.message : "Não foi possível concluir. Tente novamente.";
}
