import { doc, runTransaction } from "firebase/firestore";

import { pullBackup, pushBackup } from "../src/services/cloudBackup";
import { splitBackup } from "../src/core/backupChunks";
import { CloudBackupPayload } from "../src/types";

jest.mock("../src/services/firebase", () => ({
  requireCloudUser: jest.fn((userId) => {
    if (userId !== "user-1") { throw new Error("Access denied"); }
    return { database: "database" };
  })
}));
jest.mock("firebase/firestore", () => ({ doc: jest.fn((...parts) => parts.join("/")), runTransaction: jest.fn() }));

const payload: CloudBackupPayload = {
  workouts: [], achievements: [], templates: [], templateExercises: [], exerciseLibrary: [],
  profile: null, scheduleMode: "sequence"
};
const snapshot = (data?: unknown) => ({ exists: () => data !== undefined, data: () => data });

function mockTransaction() {
  const transaction = { get: jest.fn(), set: jest.fn(), delete: jest.fn() };
  (runTransaction as jest.Mock).mockImplementation(async (_database, callback) => callback(transaction));
  return transaction;
}

describe("Firebase cloud backup", () => {
  beforeEach(() => jest.clearAllMocks());

  it("accepts a new account without a backup", async () => {
    const transaction = mockTransaction();
    transaction.get.mockResolvedValue(snapshot());
    await expect(pullBackup("user-1")).resolves.toBeNull();
    expect(transaction.get).toHaveBeenCalledTimes(1);
  });

  it("reads the manifest and all parts in one transaction", async () => {
    const transaction = mockTransaction();
    const chunks = splitBackup(payload);
    transaction.get.mockResolvedValueOnce(snapshot({ format: 1, chunkCount: chunks.length }));
    chunks.forEach((content) => transaction.get.mockResolvedValueOnce(snapshot({ content })));
    await expect(pullBackup("user-1")).resolves.toEqual(payload);
    expect(doc).toHaveBeenCalledWith("database", "user_backups", "user-1");
    expect(transaction.get).toHaveBeenCalledWith("database/user_backups/user-1/chunks/0");
  });

  it("writes parts and manifest atomically and removes stale parts", async () => {
    const transaction = mockTransaction();
    const previousChunks = splitBackup({
      ...payload,
      exerciseLibrary: [{ id: "old", name: "x".repeat(1024 * 1024), imageKey: "dumbbell", createdAtIso: "2026-01-01T00:00:00.000Z" }]
    });
    expect(previousChunks).toHaveLength(3);
    transaction.get.mockResolvedValueOnce(snapshot({ format: 1, chunkCount: previousChunks.length }));
    previousChunks.forEach((content) => transaction.get.mockResolvedValueOnce(snapshot({ content })));
    await pushBackup("user-1", payload);
    expect(transaction.set).toHaveBeenCalledWith("database/user_backups/user-1/chunks/0", { content: splitBackup(payload)[0] });
    expect(transaction.set).toHaveBeenCalledWith("database/user_backups/user-1", expect.objectContaining({ format: 1, chunkCount: 1 }));
    expect(transaction.delete).toHaveBeenCalledWith("database/user_backups/user-1/chunks/1");
    expect(transaction.delete).toHaveBeenCalledWith("database/user_backups/user-1/chunks/2");
  });

  it("rejects an incomplete backup instead of returning an empty one", async () => {
    const transaction = mockTransaction();
    transaction.get.mockResolvedValueOnce(snapshot({ format: 1, chunkCount: 1 })).mockResolvedValueOnce(snapshot());
    await expect(pullBackup("user-1")).rejects.toThrow("incompleto");
  });

  it("rejects another user's ID before querying Firestore", async () => {
    mockTransaction();
    await expect(pullBackup("other-user")).rejects.toThrow("Access denied");
    await expect(pushBackup("other-user", payload)).rejects.toThrow("Access denied");
    expect(runTransaction).not.toHaveBeenCalled();
  });

  it.each(["Network unavailable", "Permission denied"])("propagates %s", async (message) => {
    const error = new Error(message);
    (runTransaction as jest.Mock).mockRejectedValue(error);
    await expect(pullBackup("user-1")).rejects.toBe(error);
    await expect(pushBackup("user-1", payload)).rejects.toBe(error);
  });
});
