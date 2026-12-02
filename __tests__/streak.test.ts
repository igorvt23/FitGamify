import { calculateUpdatedStreak, reconcileStreakAfterMissedDay } from "../src/core/streak";

describe("calculateUpdatedStreak", () => {
  it("starts at one when no previous check-in", () => {
    expect(calculateUpdatedStreak(null, new Date("2026-03-03T10:00:00.000Z"))).toBe(1);
  });

  it("increments when previous check-in was yesterday", () => {
    expect(
      calculateUpdatedStreak("2026-03-02T10:00:00.000Z", new Date("2026-03-03T10:00:00.000Z"))
    ).toBe(1);
  });

  it("returns zero when check-in already exists today", () => {
    expect(
      calculateUpdatedStreak("2026-03-03T08:00:00.000Z", new Date("2026-03-03T10:00:00.000Z"))
    ).toBe(0);
  });
});

describe("calculateUpdatedStreak – casos extras", () => {
  it("retorna -1 (reinicia) quando passou mais de um dia", () => {
    expect(calculateUpdatedStreak("2026-03-01T10:00:00.000Z", new Date("2026-03-03T10:00:00.000Z"))).toBe(-1);
  });

  it("trata data inválida como primeiro check-in", () => {
    expect(calculateUpdatedStreak("não-é-data", new Date("2026-03-03T10:00:00.000Z"))).toBe(1);
  });

  it("funciona na virada de mês e de ano", () => {
    expect(calculateUpdatedStreak("2026-02-28T12:00:00", new Date("2026-03-01T12:00:00"))).toBe(1);
    expect(calculateUpdatedStreak("2025-12-31T12:00:00", new Date("2026-01-01T12:00:00"))).toBe(1);
  });

  it("compara por dia do calendário, não por 24h", () => {
    expect(calculateUpdatedStreak("2026-03-02T23:50:00", new Date("2026-03-03T00:10:00"))).toBe(1);
    expect(calculateUpdatedStreak("2026-03-02T00:10:00", new Date("2026-03-03T23:50:00"))).toBe(1);
  });
});

describe("reconcileStreakAfterMissedDay", () => {
  const now = new Date("2026-03-10T12:00:00");

  it("mantém a sequência se o último check-in foi hoje ou ontem", () => {
    expect(reconcileStreakAfterMissedDay(5, "2026-03-10T08:00:00", now)).toBe(5);
    expect(reconcileStreakAfterMissedDay(5, "2026-03-09T08:00:00", now)).toBe(5);
  });

  it("zera a sequência se um dia foi perdido", () => {
    expect(reconcileStreakAfterMissedDay(5, "2026-03-08T08:00:00", now)).toBe(0);
  });

  it("zera sem check-in anterior ou com data inválida", () => {
    expect(reconcileStreakAfterMissedDay(5, null, now)).toBe(0);
    expect(reconcileStreakAfterMissedDay(5, "lixo", now)).toBe(0);
  });

  it("normaliza valores de sequência inválidos", () => {
    expect(reconcileStreakAfterMissedDay(-3, "2026-03-10T08:00:00", now)).toBe(0);
    expect(reconcileStreakAfterMissedDay(2.7, "2026-03-10T08:00:00", now)).toBe(2);
    expect(reconcileStreakAfterMissedDay(Number.NaN, "2026-03-10T08:00:00", now)).toBe(0);
  });
});
