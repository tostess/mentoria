import { describe, expect, it } from "vitest";
import { statusDaRodada } from "./resposta";

describe("statusDaRodada", () => {
  it("responde 200 quando nada falhou, mesmo sem trabalho", () => {
    expect(statusDaRodada({ sucessos: 0, erros: 0 })).toBe(200);
    expect(statusDaRodada({ sucessos: 12, erros: 0 })).toBe(200);
  });

  it("responde 207 quando parte falhou e parte deu certo", () => {
    expect(statusDaRodada({ sucessos: 1, erros: 3 })).toBe(207);
  });

  it("responde 500 quando tudo o que havia a fazer falhou", () => {
    // O caso de 22 a 26/12/2026: uma sessão, uma falha, a cada 15 minutos.
    expect(statusDaRodada({ sucessos: 0, erros: 1 })).toBe(500);
  });
});
