import { describe, expect, it } from "vitest";
import type { Plano } from "./dados";
import { planoNaTela } from "./tela";

const FUSO = "America/Sao_Paulo";

function plano(parcial: Partial<Plano> = {}): Plano {
  return {
    id: "p1",
    titulo: "Preparar a conversa de promoção",
    descricao: null,
    status: "active",
    prazo: null,
    criadoEm: new Date("2026-12-08T13:00:00Z"),
    criadoPor: null,
    sessao: null,
    passos: [],
    ...parcial,
  };
}

describe("planoNaTela", () => {
  it("prazo é data, sem conversão de fuso", () => {
    expect(planoNaTela(plano({ prazo: "2027-01-20" }), FUSO).prazo).toBe("Até 20/01");
  });

  it("plano que a própria pessoa criou não tem origem", () => {
    expect(planoNaTela(plano(), FUSO).origem).toBeNull();
  });

  it("para o Profissional, diz quem criou e em qual mentoria", () => {
    const tela = planoNaTela(
      plano({
        criadoPor: { id: "x", nome: "Ana Souza", foto: null },
        sessao: { id: "b", inicio: new Date("2026-12-08T12:00:00Z") },
      }),
      FUSO,
    );
    expect(tela.origem).toBe("Criado por Ana na mentoria de ter, 08/12 · 09:00");
  });

  it("para o Parceiro que criou, fala só da mentoria", () => {
    const tela = planoNaTela(plano({ sessao: { id: "b", inicio: new Date("2026-12-08T12:00:00Z") } }), FUSO, true);
    expect(tela.origem).toBe("Criado na mentoria de ter, 08/12 · 09:00");
  });

  it("passo feito vira booleano", () => {
    const tela = planoNaTela(
      plano({ passos: [{ id: "s", texto: "Ler", feitoEm: new Date() }, { id: "t", texto: "Falar", feitoEm: null }] }),
      FUSO,
    );
    expect(tela.passos.map((p) => p.feito)).toEqual([true, false]);
  });
});
