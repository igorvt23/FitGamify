import {
  countOffensiveDaysInYear,
  getOffensiveDaysToNextLevel,
  getOffensiveLevelByDays,
  getOffensiveLevelImageHrefByGoal,
  getOffensiveLevelTitle,
  OFFENSIVE_DAYS_PER_LEVEL,
  OFFENSIVE_LEVEL_IMAGE_HREFS_BY_GOAL,
  OFFENSIVE_LEVELS
} from "../src/core/offensiveLevels";
import { OFFENSIVE_LOCAL_IMAGE_SOURCES } from "../src/core/offensiveImageSources";
import { FitnessGoal } from "../src/types";

const MAX_LEVEL = OFFENSIVE_LEVELS.length;
const GOALS: FitnessGoal[] = ["lose", "gain", "maintain"];

describe("níveis de ofensiva", () => {
  it("tem 37 níveis numerados em sequência", () => {
    expect(MAX_LEVEL).toBe(37);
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

describe("imagens do mascote", () => {
  it("cada objetivo usa sua pasta de imagens", () => {
    expect(getOffensiveLevelImageHrefByGoal(1, "lose")).toBe("../img/fat/level_01.png");
    expect(getOffensiveLevelImageHrefByGoal(1, "gain")).toBe("../img/skinny/level_01.png");
    expect(getOffensiveLevelImageHrefByGoal(1, "maintain")).toBe("../img/in_shape/level_01.png");
  });

  it("objetivo desconhecido cai em 'maintain'", () => {
    expect(getOffensiveLevelImageHrefByGoal(1, null)).toBe("../img/in_shape/level_01.png");
    expect(getOffensiveLevelImageHrefByGoal(1, "qualquer coisa")).toBe("../img/in_shape/level_01.png");
  });

  it("níveis acima do mapeado reaproveitam a última imagem", () => {
    expect(getOffensiveLevelImageHrefByGoal(99, "gain")).toBe("../img/skinny/level_11.png");
    expect(getOffensiveLevelImageHrefByGoal(99, "lose")).toBe("../img/fat/level_04.png");
  });

  it("todos os níveis de todos os objetivos têm imagem registrada (nenhuma cai no fallback)", () => {
    GOALS.forEach((goal) => {
      for (let level = 1; level <= MAX_LEVEL; level += 1) {
        const href = getOffensiveLevelImageHrefByGoal(level, goal);
        expect(OFFENSIVE_LOCAL_IMAGE_SOURCES[href]).toBeDefined();
      }
    });
  });

  it("o registro aponta para o arquivo certo", () => {
    Object.entries(OFFENSIVE_LOCAL_IMAGE_SOURCES).forEach(([href, source]) => {
      const expected = href.split("/").slice(-2).join("/");
      expect(source).toBe(expected);
    });
  });

  it("todo href do mapa por objetivo existe no registro", () => {
    GOALS.forEach((goal) => {
      Object.values(OFFENSIVE_LEVEL_IMAGE_HREFS_BY_GOAL[goal]).forEach((href) => {
        expect(OFFENSIVE_LOCAL_IMAGE_SOURCES[href]).toBeDefined();
      });
    });
  });
});

describe("countOffensiveDaysInYear", () => {
  const checked = (dateIso: string) => ({ dateIso, checkedInAtIso: `${dateIso}T10:00:00.000Z` });

  it("conta apenas dias com check-in", () => {
    const sessions = [checked("2026-03-01"), { dateIso: "2026-03-02", checkedInAtIso: null }];
    expect(countOffensiveDaysInYear(sessions, 2026)).toBe(1);
  });

  it("vários treinos no mesmo dia contam como um dia", () => {
    const sessions = [checked("2026-03-01"), checked("2026-03-01"), checked("2026-03-02")];
    expect(countOffensiveDaysInYear(sessions, 2026)).toBe(2);
  });

  it("ignora outros anos (reset anual)", () => {
    const sessions = [checked("2025-12-31"), checked("2026-01-01")];
    expect(countOffensiveDaysInYear(sessions, 2026)).toBe(1);
    expect(countOffensiveDaysInYear(sessions, 2025)).toBe(1);
  });

  it("lista vazia dá 0", () => {
    expect(countOffensiveDaysInYear([], 2026)).toBe(0);
  });
});
