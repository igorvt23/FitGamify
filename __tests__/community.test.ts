import { AVATARS, avatarStage, completedXpDays, friendshipId, latestXpCheckIn, parseCommunityInvite, parseRoomDeadline, validateRoom, xpProgress } from "../src/core/community";
import { readFileSync } from "fs";
import { join } from "path";
import { WorkoutWithExercises } from "../src/types";

const workout = (checkedInAtIso: string | null) => ({ checkedInAtIso } as WorkoutWithExercises);
const now = new Date("2026-12-03T15:00:00Z");

describe("community XP", () => {
  it("selects the latest eligible check-in without a future entry hiding a valid one", () => {
    expect(latestXpCheckIn([workout("2026-12-03T16:00:00Z"), workout("bad"), workout("2026-12-03T14:00:00Z"), workout("2026-12-02T14:00:00Z")], now)).toBe("2026-12-03T14:00:00Z");
  });
  it("evolves the selected monkey at 7 and 14 unique training days", () => {
    expect([0, 6, 7, 13, 14, 90].map(avatarStage)).toEqual([0, 0, 1, 1, 2, 2]);
  });
  it("keeps accumulated training days across years and rest periods", () => {
    const sessions = [
      ...[1, 3, 5, 7, 9, 11].map((day) => workout(`2025-12-${String(day).padStart(2, "0")}T12:00:00Z`)),
      workout("2026-01-15T12:00:00Z"),
      workout("2026-01-15T14:00:00Z"),
      workout(null), workout("invalid"), workout("2027-01-01T12:00:00Z")
    ];
    expect(completedXpDays(sessions, now).size).toBe(7);
  });
  it("bundles eight transparent, three-cell avatar variants", () => {
    expect(AVATARS).toHaveLength(8);
    for (const avatar of AVATARS) {
      const bytes = readFileSync(join(__dirname, "../src/img/avatars", `${avatar}.png`));
      expect(bytes.subarray(1, 4).toString()).toBe("PNG");
      expect(bytes.readUInt32BE(16)).toBe(bytes.readUInt32BE(20) * 3);
      expect(bytes[25]).toBe(6);
    }
  });
  it("awards 100 XP once per UTC day, including multiple sessions and replayed imports", () => {
    const sessions = [workout("2026-12-03T10:00:00Z"), workout("2026-12-03T11:00:00Z"), workout("2026-12-02T11:00:00Z"), workout(null), workout("bad"), workout("2026-12-04T11:00:00Z")];
    expect(completedXpDays(sessions, now).size).toBe(2);
    expect(xpProgress(sessions, now)).toEqual({ total: 200, level: 1, progress: 0.4, todayDone: true });
  });
  it("unlocks XP level 2 at 500 without changing mascot levels", () => {
    const sessions = [1, 2, 3, 4, 5].map((day) => workout(`2026-11-0${day}T12:00:00Z`));
    expect(xpProgress(sessions, now)).toMatchObject({ total: 500, level: 2, progress: 0, todayDone: false });
  });
  it("starts at level 1 with no check-ins", () => expect(xpProgress([], now).total).toBe(0));
  it("deduplicates friendship IDs in either direction", () => expect(friendshipId("z-player", "a_player")).toBe(friendshipId("a_player", "z-player")));
  it.each([["same", "same"], ["bad/path", "other"], ["", "other"]])("rejects invalid or self friendships", (first, second) => expect(() => friendshipId(first, second)).toThrow());
  it("accepts one valid invitation parameter", () => expect(parseCommunityInvite("https://example.org/?room=12345678901234567890")).toEqual({ room: "12345678901234567890" }));
  it.each(["javascript:alert(1)", "https://example.org/?room=../x", "https://example.org/?room=12345678901234567890&friend=12345678901234567890", "invalid"]) ("ignores malformed invitation %s", (url) => expect(parseCommunityInvite(url)).toEqual({}));
  it.each(["2026-02-30 12:00", "2026-12-03 25:00", "2026-12-03 12:90", "03/12/2026"]) ("rejects invalid deadline %s", (raw) => expect(() => parseRoomDeadline(raw)).toThrow());
  it("parses a valid local deadline", () => expect(parseRoomDeadline("2026-12-10 18:30").getHours()).toBe(18));
  it("rejects empty names, expired and overlong challenges", () => {
    expect(() => validateRoom(" ", new Date(now.getTime() + 1), now)).toThrow();
    expect(() => validateRoom("Sala", now, now)).toThrow();
    expect(() => validateRoom("Sala", new Date(now.getTime() + 91 * 86400000), now)).toThrow();
    expect(() => validateRoom("Sala", new Date(now.getTime() + 86400000), now)).not.toThrow();
  });
});
