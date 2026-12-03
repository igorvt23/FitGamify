import {
  getOffensiveDaysToNextLevel,
  getOffensiveLevelByDays,
  getOffensiveLevelTitle,
  OFFENSIVE_DAYS_PER_LEVEL,
  OFFENSIVE_LEVELS
} from "../src/core/offensiveLevels";

const MAX_LEVEL = OFFENSIVE_LEVELS.length;

describe("níveis de ofensiva", () => {
  it("tem 53 níveis numerados em sequência, um por semana ao longo de um ano", () => {
    expect(MAX_LEVEL).toBe(53);
    OFFENSIVE_LEVELS.forEach((level, index) => expect(level.level).toBe(index + 1));
  });

  it("começa no nível 1 com 0 dias", () => {
    expect(getOffensiveLevelByDays(0).level).toBe(1);
  });

  it("sobe um nível a cada 7 dias", () => {
    expect(OFFENSIVE_DAYS_PER_LEVEL).toBe(7);
    expect(getOffensiveLevelByDays(6).level).toBe(1);
    expect(getOffensiveLevelByDays(7).level).toBe(2);
    expect(getOffensiveLevelByDays(13).level).toBe(2);
    expect(getOffensiveLevelByDays(14).level).toBe(3);
    expect(getOffensiveLevelByDays(363).level).toBe(52);
    expect(getOffensiveLevelByDays(364).level).toBe(53);
  });

  it("requiredOffensiveDays é o mínimo de dias para alcançar o nível", () => {
    OFFENSIVE_LEVELS.forEach((level) => {
      expect(getOffensiveLevelByDays(level.requiredOffensiveDays).level).toBe(level.level);
      if (level.requiredOffensiveDays > 0) {
        expect(getOffensiveLevelByDays(level.requiredOffensiveDays - 1).level).toBe(level.level - 1);
      }
    });
  });

  it("trava no nível máximo", () => {
    expect(getOffensiveLevelByDays(10_000).level).toBe(MAX_LEVEL);
  });

  it("trata valores negativos, fracionados e NaN como 0 dias", () => {
    expect(getOffensiveLevelByDays(-5).level).toBe(1);
    expect(getOffensiveLevelByDays(7.9).level).toBe(2);
    expect(getOffensiveLevelByDays(Number.NaN).level).toBe(1);
    expect(getOffensiveLevelByDays(Number.POSITIVE_INFINITY).level).toBe(1);
    expect(getOffensiveDaysToNextLevel(Number.NaN)).toBe(7);
  });

  it("classifica as fases pelos níveis", () => {
    expect(OFFENSIVE_LEVELS[0].phase).toBe(1);
    expect(OFFENSIVE_LEVELS[6].phase).toBe(1);
    expect(OFFENSIVE_LEVELS[7].phase).toBe(2);
    expect(OFFENSIVE_LEVELS[15].phase).toBe(3);
    expect(OFFENSIVE_LEVELS[23].phase).toBe(4);
    expect(OFFENSIVE_LEVELS[30].phase).toBe(5);
  });
});

describe("dias para o próximo nível", () => {
  it("com 0 dias faltam 7 para o nível 2", () => {
    expect(getOffensiveDaysToNextLevel(0)).toBe(7);
  });

  it("faltando 1 dia mostra 1", () => {
    expect(getOffensiveDaysToNextLevel(6)).toBe(1);
  });

  it("ao subir de nível volta a contar 7", () => {
    expect(getOffensiveDaysToNextLevel(7)).toBe(7);
  });

  it("é sempre consistente com getOffensiveLevelByDays", () => {
    for (let days = 0; days < (MAX_LEVEL - 1) * 7; days += 1) {
      const remaining = getOffensiveDaysToNextLevel(days);
      expect(remaining).toBeGreaterThan(0);
      expect(getOffensiveLevelByDays(days + remaining).level).toBe(getOffensiveLevelByDays(days).level + 1);
      expect(getOffensiveLevelByDays(days + remaining - 1).level).toBe(getOffensiveLevelByDays(days).level);
    }
  });

  it("retorna 0 no nível máximo", () => {
    expect(getOffensiveDaysToNextLevel((MAX_LEVEL - 1) * 7)).toBe(0);
    expect(getOffensiveDaysToNextLevel(9_999)).toBe(0);
  });
});

describe("títulos dos níveis", () => {
  it("todo nível tem título nos 3 idiomas", () => {
    OFFENSIVE_LEVELS.forEach((level) => {
      expect(getOffensiveLevelTitle(level, "pt-BR")).toBeTruthy();
      expect(getOffensiveLevelTitle(level, "en")).toBeTruthy();
      expect(getOffensiveLevelTitle(level, "es")).toBeTruthy();
    });
  });
});
