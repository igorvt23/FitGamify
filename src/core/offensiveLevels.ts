import { AppLanguage } from "../types";

/** Quantos dias de ofensiva são necessários para subir um nível. */
export const OFFENSIVE_DAYS_PER_LEVEL = 7;

type LocalizedText = Record<AppLanguage, string>;

export type OffensiveLevel = {
  level: number;
  phase: 1 | 2 | 3 | 4 | 5;
  requiredOffensiveDays: number;
  title: LocalizedText;
};

const LEVEL_TITLES_PT = [
  "Inerte",
  "Despertando",
  "Iniciante",
  "Aprendiz",
  "Curioso",
  "Motivado",
  "Persistente",
  "Dedicado",
  "Focado",
  "Em evolucao",
  "Resistente",
  "Disciplinado",
  "Consistente",
  "Determinado",
  "Incansavel",
  "Ativo",
  "Forte",
  "Avancado",
  "Guerreiro",
  "Imparavel",
  "Dominante",
  "Hardcore",
  "Monstro",
  "Atleta",
  "Competidor",
  "Elite",
  "Brutal",
  "Insano",
  "Lendario",
  "Tita",
  "Ascendido",
  "Supremo",
  "Invencivel",
  "Mitico",
  "Deus da Forca",
  "Lenda Viva",
  "Forma Maxima",
  "Experiente",
  "Referência",
  "Mestre do Treino",
  "Ícone do Treino",
  "Campeão",
  "Atleta de Elite",
  "Lenda da Academia",
  "Força Suprema",
  "Inabalável",
  "Lenda da Força",
  "Mestre Absoluto",
  "Campeão Eterno",
  "Atleta Imortal",
  "Lenda Viva II",
  "Mestre da Consistência",
  "Forma Absoluta"
] as const;

const LEVEL_TITLES_EN = [
  "Inert",
  "Awakening",
  "Beginner",
  "Apprentice",
  "Curious",
  "Motivated",
  "Persistent",
  "Dedicated",
  "Focused",
  "Evolving",
  "Resilient",
  "Disciplined",
  "Consistent",
  "Determined",
  "Tireless",
  "Active",
  "Strong",
  "Advanced",
  "Warrior",
  "Unstoppable",
  "Dominant",
  "Hardcore",
  "Beast",
  "Athlete",
  "Competitor",
  "Elite",
  "Brutal",
  "Insane",
  "Legendary",
  "Titan",
  "Ascended",
  "Supreme",
  "Invincible",
  "Mythic",
  "God of Strength",
  "Living Legend",
  "Max Form",
  "Seasoned",
  "Role Model",
  "Training Master",
  "Training Icon",
  "Champion",
  "Elite Athlete",
  "Gym Legend",
  "Supreme Strength",
  "Unshakable",
  "Strength Legend",
  "Absolute Master",
  "Eternal Champion",
  "Immortal Athlete",
  "Living Legend II",
  "Consistency Master",
  "Absolute Form"
] as const;

const LEVEL_TITLES_ES = [
  "Inerte",
  "Despertando",
  "Principiante",
  "Aprendiz",
  "Curioso",
  "Motivado",
  "Persistente",
  "Dedicado",
  "Enfocado",
  "En evolucion",
  "Resistente",
  "Disciplinado",
  "Constante",
  "Determinado",
  "Incansable",
  "Activo",
  "Fuerte",
  "Avanzado",
  "Guerrero",
  "Imparable",
  "Dominante",
  "Hardcore",
  "Monstruo",
  "Atleta",
  "Competidor",
  "Elite",
  "Brutal",
  "Insano",
  "Legendario",
  "Titan",
  "Ascendido",
  "Supremo",
  "Invencible",
  "Mitico",
  "Dios de la Fuerza",
  "Leyenda Viva",
  "Forma Maxima",
  "Experimentado",
  "Referente",
  "Maestro del Entrenamiento",
  "Icono del Entrenamiento",
  "Campeon",
  "Atleta de Elite",
  "Leyenda del Gimnasio",
  "Fuerza Suprema",
  "Inquebrantable",
  "Leyenda de la Fuerza",
  "Maestro Absoluto",
  "Campeon Eterno",
  "Atleta Inmortal",
  "Leyenda Viva II",
  "Maestro de la Constancia",
  "Forma Absoluta"
] as const;

export const OFFENSIVE_LEVELS: OffensiveLevel[] = LEVEL_TITLES_PT.map((ptTitle, index) => {
  const level = index + 1;
  return {
    level,
    phase: getPhaseByLevel(level),
    // Dias de ofensiva necessários para ALCANÇAR este nível (nível 1 = 0 dias, nível 2 = 7 dias...).
    requiredOffensiveDays: (level - 1) * OFFENSIVE_DAYS_PER_LEVEL,
    title: {
      "pt-BR": ptTitle,
      en: LEVEL_TITLES_EN[index],
      es: LEVEL_TITLES_ES[index]
    }
  };
});

export function getOffensiveLevelByDays(offensiveDays: number) {
  const normalizedDays = normalizeOffensiveDays(offensiveDays);
  const levelNumber = Math.max(1, Math.min(OFFENSIVE_LEVELS.length, Math.floor(normalizedDays / OFFENSIVE_DAYS_PER_LEVEL) + 1));
  return OFFENSIVE_LEVELS[levelNumber - 1];
}

export function getOffensiveLevelTitle(level: OffensiveLevel, language: AppLanguage) {
  return level.title[language] ?? level.title["pt-BR"];
}

export function getOffensiveDaysToNextLevel(offensiveDays: number) {
  const current = getOffensiveLevelByDays(offensiveDays);
  if (current.level >= OFFENSIVE_LEVELS.length) {
    return 0;
  }
  return Math.max(0, current.requiredOffensiveDays + OFFENSIVE_DAYS_PER_LEVEL - normalizeOffensiveDays(offensiveDays));
}

function normalizeOffensiveDays(offensiveDays: number) {
  return Number.isFinite(offensiveDays) ? Math.max(0, Math.floor(offensiveDays)) : 0;
}

function getPhaseByLevel(level: number): OffensiveLevel["phase"] {
  if (level <= 7) {
    return 1;
  }
  if (level <= 15) {
    return 2;
  }
  if (level <= 23) {
    return 3;
  }
  if (level <= 30) {
    return 4;
  }
  return 5;
}
