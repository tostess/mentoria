import { describe, expect, it } from "vitest";
import { DEFAULT_PACOTES, type Pacote } from "@/lib/config/app-config";
import { condicao, pacotesDaVitrine, precoDoPacote, precoPorSessao, VITRINE } from "./conteudo";

const [primeira, ritmo, jornada] = DEFAULT_PACOTES;

describe("vitrine", () => {
  it("preço do pacote sem centavos quando é inteiro", () => {
    expect(precoDoPacote(primeira)).toBe("R$ 129");
    expect(precoDoPacote(ritmo)).toBe("R$ 449");
    expect(precoDoPacote({ ...ritmo, precoCentavos: 44_950 })).toBe("R$ 449,50");
  });

  it("preço por sessão arredonda para baixo ao real", () => {
    expect(precoPorSessao(primeira)).toBe("R$ 129");
    expect(precoPorSessao(ritmo)).toBe("R$ 112");
    expect(precoPorSessao(jornada)).toBe("R$ 99");
  });

  it("condição diz à vista ou o parcelamento", () => {
    expect(condicao(primeira)).toBe("à vista, no Pix ou no cartão");
    expect(condicao(jornada)).toBe("ou em até 3x sem juros no cartão");
  });

  it("mostra só os ativos, do menor para o maior", () => {
    const fora: Pacote = { ...ritmo, id: "fora", ativo: false };
    expect(pacotesDaVitrine([jornada, fora, primeira]).map((p) => p.id)).toEqual([
      "primeira-conversa",
      "jornada",
    ]);
  });

  it("toda frase e o destaque apontam para um pacote que existe", () => {
    const ids = DEFAULT_PACOTES.map((p) => p.id);
    expect(Object.keys(VITRINE.chamadas).filter((id) => !ids.includes(id))).toEqual([]);
    if (VITRINE.pacoteEmDestaque !== null) expect(ids).toContain(VITRINE.pacoteEmDestaque);
  });
});
