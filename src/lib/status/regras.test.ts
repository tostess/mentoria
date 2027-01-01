import { describe, expect, it } from "vitest";
import { DEFAULT_TERMS } from "@/lib/terms";
import {
  agruparPartes,
  avaliarRodada,
  efeitoDaRecarga,
  efeitoDasSessoes,
  efeitoDosPedidos,
  estadoPorTempo,
  juntarCron,
  pior,
  REGRAS_DOS_CRONS,
  resumirPainel,
  type Parte,
} from "./regras";

const t = DEFAULT_TERMS;
const agora = new Date("2026-12-31T15:00:00Z");
const minutosAtras = (m: number) => new Date(agora.getTime() - m * 60_000);
const fechar = REGRAS_DOS_CRONS["close-sessions"];

describe("estado por tempo de resposta", () => {
  it("falhou é fora, lento é atenção, rápido é ok", () => {
    expect(estadoPorTempo({ ok: false, ms: 10 }, 1500)).toBe("fora");
    expect(estadoPorTempo({ ok: true, ms: 1600 }, 1500)).toBe("atencao");
    expect(estadoPorTempo({ ok: true, ms: 40 }, 1500)).toBe("ok");
  });
});

describe("pior de dois estados", () => {
  it("fora vence atenção, que vence ok, que vence sem registro", () => {
    expect(pior("ok", "fora")).toBe("fora");
    expect(pior("atencao", "ok")).toBe("atencao");
    expect(pior("desconhecido", "ok")).toBe("ok");
  });
});

describe("rodada do cron", () => {
  it("sem registro é desconhecido", () => {
    expect(avaliarRodada(null, fechar, agora).estado).toBe("desconhecido");
  });

  it("rodou há pouco e terminou bem: ok", () => {
    expect(avaliarRodada({ rodouEm: minutosAtras(10), status: 200, falhasSeguidas: 0 }, fechar, agora)).toEqual({
      estado: "ok",
      motivo: null,
    });
  });

  it("uma falha solta é atenção; duas seguidas é fora", () => {
    expect(avaliarRodada({ rodouEm: minutosAtras(5), status: 500, falhasSeguidas: 1 }, fechar, agora).estado).toBe(
      "atencao",
    );
    expect(avaliarRodada({ rodouEm: minutosAtras(5), status: 500, falhasSeguidas: 2 }, fechar, agora).estado).toBe(
      "fora",
    );
  });

  /** Foi o 207 que escondeu a falha de 22 a 26/12: aqui ele não passa como ok. */
  it("207 é atenção", () => {
    const r = avaliarRodada({ rodouEm: minutosAtras(5), status: 207, falhasSeguidas: 0 }, fechar, agora);
    expect(r.estado).toBe("atencao");
  });

  it("atrasado é atenção; parado é fora", () => {
    expect(avaliarRodada({ rodouEm: minutosAtras(60), status: 200, falhasSeguidas: 0 }, fechar, agora).estado).toBe(
      "atencao",
    );
    const parado = avaliarRodada({ rodouEm: minutosAtras(180), status: 200, falhasSeguidas: 0 }, fechar, agora);
    expect(parado).toEqual({ estado: "fora", motivo: "Parou de rodar." });
  });

  it("a recarga mensal não reclama no meio do mês", () => {
    const regra = REGRAS_DOS_CRONS["allocate-monthly"];
    expect(avaliarRodada({ rodouEm: minutosAtras(20 * 24 * 60), status: 200, falhasSeguidas: 0 }, regra, agora).estado).toBe(
      "ok",
    );
  });
});

describe("efeito do cron", () => {
  it("nada parado, nada a dizer", () => {
    expect(efeitoDasSessoes(0, t)).toBeNull();
    expect(efeitoDosPedidos(0, t)).toBeNull();
    expect(efeitoDaRecarga(false, t)).toBeNull();
  });

  it("conta no singular e no plural, com o termo configurado", () => {
    expect(efeitoDasSessoes(1, t)?.motivo).toBe("1 sessão já terminou e não foi fechada.");
    expect(efeitoDosPedidos(3, t)?.motivo).toBe("3 pedidos de sessão já deviam ter expirado.");
  });

  it("mês sem recarga é fora", () => {
    expect(efeitoDaRecarga(true, t)?.estado).toBe("fora");
  });

  it("o efeito vence uma rodada boa: a sessão parada aparece mesmo com o cron respondendo 200", () => {
    const junto = juntarCron({ estado: "ok", motivo: null }, efeitoDasSessoes(2, t), {
      ok: "tudo certo",
      semRegistro: "sem registro",
    });
    expect(junto).toEqual({ estado: "atencao", resumo: "2 sessões já terminaram e não foram fechadas." });
  });

  it("sem registro e sem efeito, diz que não há registro", () => {
    expect(juntarCron({ estado: "desconhecido", motivo: null }, null, { ok: "x", semRegistro: "sem registro" })).toEqual(
      { estado: "desconhecido", resumo: "sem registro" },
    );
  });

  it("rodada fora vence efeito de atenção", () => {
    const junto = juntarCron({ estado: "fora", motivo: "Parou de rodar." }, efeitoDasSessoes(1, t), {
      ok: "x",
      semRegistro: "y",
    });
    expect(junto.estado).toBe("fora");
    expect(junto.resumo).toBe("Parou de rodar.");
  });
});

describe("resumo do painel", () => {
  const parte = (id: string, estado: Parte["estado"], grupo: Parte["grupo"] = "base"): Parte => ({
    id,
    nome: id,
    grupo,
    estado,
    resumo: "",
  });

  it("tudo ok", () => {
    expect(resumirPainel([parte("a", "ok"), parte("b", "desconhecido")]).titulo).toBe("Tudo funcionando");
  });

  it("fora do ar vem antes de atenção", () => {
    const r = resumirPainel([parte("a", "atencao"), parte("b", "fora"), parte("c", "fora")]);
    expect(r.estado).toBe("fora");
    expect(r.titulo).toBe("2 partes estão fora do ar");
  });

  it("conta os pontos de atenção", () => {
    expect(resumirPainel([parte("a", "atencao")]).titulo).toBe("1 ponto de atenção");
  });

  it("agrupa na ordem da tela e omite grupo vazio", () => {
    const g = agruparPartes([parte("e", "ok", "avisos"), parte("b", "ok", "base")]);
    expect(g.map((x) => x.grupo)).toEqual(["base", "avisos"]);
  });
});
