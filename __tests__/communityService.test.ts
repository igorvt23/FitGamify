import { getCountFromServer, getDoc, getDocs, runTransaction, writeBatch } from "firebase/firestore";
import { requireCloudUser } from "../src/services/firebase";
import { answerFriend, answerRoom, communityError, createRoom, requestFriend, requestRoom, roomRanking, savePublicPlayer, syncChallengeDay } from "../src/services/community";

jest.mock("../src/services/firebase", () => ({ requireCloudUser: jest.fn(() => ({ database: {} })) }));
jest.mock("firebase/firestore", () => {
  const ref = (...args: unknown[]) => ({ id: String(args.at(-1)), path: args.map((part) => typeof part === "object" && part !== null ? (part as { path?: string }).path ?? "" : String(part)).filter(Boolean).join("/") });
  return {
    collection: (...args: unknown[]) => ref(...args), doc: (...args: unknown[]) => args.length === 1 ? ref(args[0], "12345678901234567890") : ref(...args),
    getDoc: jest.fn(), getDocs: jest.fn(), getCountFromServer: jest.fn(), runTransaction: jest.fn(), writeBatch: jest.fn(), serverTimestamp: () => "SERVER_TIME",
    where: jest.fn(), limit: jest.fn(), query: (path: unknown) => path,
    Timestamp: { fromDate: (date: Date) => ({ toMillis: () => date.getTime(), toDate: () => date }) }
  };
});
const snapshot = (data?: Record<string, unknown>) => ({ exists: () => Boolean(data), data: () => data });
const stamp = (time: number) => ({ toMillis: () => time });
const tx = { get: jest.fn(), set: jest.fn(), update: jest.fn() };
const batch = { set: jest.fn(), commit: jest.fn().mockResolvedValue(undefined) };
beforeEach(() => {
  jest.clearAllMocks();
  tx.get.mockReset();
  (runTransaction as jest.Mock).mockImplementation((_db, callback) => callback(tx));
  (writeBatch as jest.Mock).mockReturnValue(batch);
});
it("publishes only public profile fields and creates the invite code atomically", async () => {
  tx.get.mockResolvedValue(snapshot());
  const player = await savePublicPlayer("me", " Igor ", "m-slim");
  expect(player).toEqual({ uid: "me", name: "Igor", avatar: "m-slim", code: "12345678901234567890" });
  expect(tx.set).toHaveBeenCalledTimes(2);
  expect(requireCloudUser).toHaveBeenCalledWith("me");
  expect(Object.keys(player).sort()).toEqual(["avatar", "code", "name", "uid"]);
});
it("rejects invalid names and codes before network writes", async () => {
  await expect(savePublicPlayer("me", "x", "m-slim")).rejects.toThrow();
  await expect(requestFriend("me", "../../private")).rejects.toThrow();
  expect(tx.set).not.toHaveBeenCalled();
});
it("does not overwrite an existing friendship request", async () => {
  (getDoc as jest.Mock).mockResolvedValue(snapshot({ uid: "friend" }));
  tx.get.mockResolvedValue(snapshot({ status: "accepted" }));
  await expect(requestFriend("me", "12345678901234567890")).rejects.toThrow("Já existe");
  expect(tx.set).not.toHaveBeenCalled();
});
it("only the pending recipient can accept a friendship", async () => {
  tx.get.mockResolvedValue(snapshot({ recipient: "other", status: "pending" }));
  await expect(answerFriend("me", "id", true)).rejects.toThrow();
  expect(tx.update).not.toHaveBeenCalled();
});
it("requires accepted friendship for a direct challenge", async () => {
  (getDoc as jest.Mock).mockResolvedValue(snapshot({ status: "pending" }));
  await expect(createRoom("me", "Duelo", new Date(Date.now() + 86400000), "friend")).rejects.toThrow("amizade aceita");
  expect(batch.commit).not.toHaveBeenCalled();
});
it("creates a room and its owner membership and index in one batch", async () => {
  await createRoom("me", "Sala teste", new Date(Date.now() + 86400000));
  expect(batch.set).toHaveBeenCalledTimes(3);
  expect(batch.set.mock.calls[0][1]).toMatchObject({ owner: "me", memberCount: 1, kind: "group" });
  expect(batch.commit).toHaveBeenCalledTimes(1);
});
it("does not join expired rooms", async () => {
  (getDoc as jest.Mock).mockResolvedValue(snapshot({ endsAt: stamp(Date.now() - 1) }));
  await expect(requestRoom("me", "12345678901234567890")).rejects.toThrow("terminou");
  expect(tx.set).not.toHaveBeenCalled();
});
it("does not approve another owner's room", async () => {
  tx.get.mockResolvedValueOnce(snapshot({ owner: "other" })).mockResolvedValueOnce(snapshot({ status: "pending" }));
  await expect(answerRoom("me", "room", "friend", true)).rejects.toThrow();
  expect(tx.update).not.toHaveBeenCalled();
});
it("does not reissue already awarded XP", async () => {
  (getDocs as jest.Mock).mockResolvedValueOnce({ docs: [{ id: "12345678901234567890" }] });
  (getDoc as jest.Mock).mockResolvedValue(snapshot({ endsAt: stamp(Date.now() + 86400000), startsAt: stamp(Date.now() - 86400000) }));
  tx.get.mockResolvedValueOnce(snapshot({ status: "accepted" })).mockResolvedValueOnce(snapshot({ xp: 100 }));
  await syncChallengeDay("me", new Date().toISOString());
  expect(tx.set).not.toHaveBeenCalled();
});
it("does not award XP from a workout before approval", async () => {
  (getDocs as jest.Mock).mockResolvedValueOnce({ docs: [{ id: "12345678901234567890" }] });
  (getDoc as jest.Mock).mockResolvedValue(snapshot({ endsAt: stamp(Date.now() + 86400000), startsAt: stamp(Date.now() - 86400000) }));
  tx.get.mockResolvedValueOnce(snapshot({ status: "accepted", approvedAt: stamp(Date.now() + 1) })).mockResolvedValueOnce(snapshot());
  await syncChallengeDay("me", new Date().toISOString());
  expect(tx.set).not.toHaveBeenCalled();
});
it("maps denied cloud access without claiming the feature is working", () => expect(communityError({ code: "permission-denied" })).toContain("ainda não está disponível"));
it("uses server counts instead of downloading workout-day histories for ranking", async () => {
  (getDocs as jest.Mock).mockResolvedValue({ docs: [
    snapshot({ uid: "one", status: "accepted" }), snapshot({ uid: "two", status: "accepted" }), snapshot({ uid: "three", status: "pending" })
  ] });
  (getDoc as jest.Mock).mockResolvedValue(snapshot({ name: "Jogador", avatar: "m-slim" }));
  (getCountFromServer as jest.Mock).mockResolvedValueOnce({ data: () => ({ count: 2 }) }).mockResolvedValueOnce({ data: () => ({ count: 5 }) });
  const ranking = await roomRanking("me", "room");
  expect(ranking.map((entry) => entry.xp)).toEqual([500, 200, 0]);
  expect(getCountFromServer).toHaveBeenCalledTimes(2);
  expect(getDocs).toHaveBeenCalledTimes(1);
});
