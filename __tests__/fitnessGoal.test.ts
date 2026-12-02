import { normalizeFitnessGoal } from "../src/core/fitnessGoal";

describe("normalizeFitnessGoal", () => {
  it("mantém os valores canônicos", () => {
    expect(normalizeFitnessGoal("lose")).toBe("lose");
    expect(normalizeFitnessGoal("gain")).toBe("gain");
    expect(normalizeFitnessGoal("maintain")).toBe("maintain");
  });

  it("reconhece textos livres em português", () => {
    expect(normalizeFitnessGoal("Emagrecer")).toBe("lose");
    expect(normalizeFitnessGoal("Perder peso")).toBe("lose");
    expect(normalizeFitnessGoal("Ganhar massa")).toBe("gain");
    expect(normalizeFitnessGoal("Hipertrofia")).toBe("gain");
    expect(normalizeFitnessGoal("Manter a saúde")).toBe("maintain");
  });

  it("reconhece inglês e espanhol", () => {
    expect(normalizeFitnessGoal("muscle_gain")).toBe("gain");
    expect(normalizeFitnessGoal("fat-loss")).toBe("lose");
    expect(normalizeFitnessGoal("bajar de peso")).toBe("lose");
    expect(normalizeFitnessGoal("Ganar masa")).toBe("gain");
    expect(normalizeFitnessGoal("stay healthy")).toBe("maintain");
  });

  it("ignora acentos e maiúsculas", () => {
    expect(normalizeFitnessGoal("SAÚDE")).toBe("maintain");
    expect(normalizeFitnessGoal("HIPERTROFIA")).toBe("gain");
  });

  it("usa 'maintain' como padrão para valores vazios ou desconhecidos", () => {
    expect(normalizeFitnessGoal(null)).toBe("maintain");
    expect(normalizeFitnessGoal(undefined)).toBe("maintain");
    expect(normalizeFitnessGoal("")).toBe("maintain");
    expect(normalizeFitnessGoal("xyz")).toBe("maintain");
  });
});
