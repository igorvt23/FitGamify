import { BACKUP_CHUNK_SIZE, joinBackup, MAX_BACKUP_CHUNKS, splitBackup, validateChunkCount } from "../src/core/backupChunks";
import { CloudBackupPayload } from "../src/types";

const payload: CloudBackupPayload = {
  workouts: [], achievements: [], templates: [], templateExercises: [], exerciseLibrary: [],
  profile: null, scheduleMode: "sequence"
};

describe("Firestore backup serialization", () => {
  it("round trips accents, emojis and data across document boundaries", () => {
    const data = { ...payload, exerciseLibrary: [{ id: "1", name: "Treino 🐒 ação ".repeat(22000), imageKey: "dumbbell", createdAtIso: "2026-12-03" }] };
    const chunks = splitBackup(data);
    expect(chunks.length).toBeGreaterThan(1);
    expect(chunks.every((chunk) => chunk.length <= BACKUP_CHUNK_SIZE && !/[^\x20-\x7e]/.test(chunk))).toBe(true);
    expect(joinBackup(chunks)).toEqual(data);
  });

  it.each([0, -1, 1.5, MAX_BACKUP_CHUNKS + 1, "1", NaN, undefined])("rejects invalid chunk counts: %s", (value) => {
    expect(() => validateChunkCount(value)).toThrow();
  });

  it("rejects incomplete, malformed and incompatible backups", () => {
    expect(() => joinBackup([undefined])).toThrow();
    expect(() => joinBackup(["{"])).toThrow();
    expect(() => joinBackup(['{"workouts":[]}'])).toThrow();
    expect(() => joinBackup([JSON.stringify({ ...payload, templates: null })])).toThrow();
  });

  it("rejects excessive size before accessing the network", () => {
    const data = { ...payload, exerciseLibrary: [{ id: "1", name: "x".repeat(BACKUP_CHUNK_SIZE * MAX_BACKUP_CHUNKS), imageKey: "dumbbell", createdAtIso: "2026-12-03" }] };
    expect(() => splitBackup(data)).toThrow("4 MiB");
  });
});
