import { describe, expect, it } from "vitest";
import { formatarMensagens, previa, quandoNaLista, rotuloDoDia } from "./tela";

const FUSO = "America/Sao_Paulo";
// 15/12/2026 às 20:00 em Brasília (23:00 UTC).
const AGORA = new Date("2026-12-15T23:00:00Z");

describe("rotuloDoDia", () => {
  it("hoje e ontem no fuso de quem lê, não em UTC", () => {
    // 01:30 UTC do dia 16 ainda é dia 15 em Brasília.
    expect(rotuloDoDia(new Date("2026-12-16T01:30:00Z"), new Date("2026-12-16T02:00:00Z"), FUSO)).toBe("Hoje");
    expect(rotuloDoDia(new Date("2026-12-14T15:00:00Z"), AGORA, FUSO)).toBe("Ontem");
  });

  it("antes de ontem, dia da semana e data", () => {
    expect(rotuloDoDia(new Date("2026-12-08T15:00:00Z"), AGORA, FUSO)).toBe("terça, 08/12");
  });
});

describe("formatarMensagens", () => {
  it("põe o rótulo do dia só na primeira mensagem de cada dia", () => {
    const m = (id: string, iso: string, minha = false) => ({
      id,
      texto: id,
      em: new Date(iso),
      minha,
      lidaEm: null,
    });
    const tela = formatarMensagens(
      [m("a", "2026-12-14T15:00:00Z"), m("b", "2026-12-14T16:00:00Z"), m("c", "2026-12-15T12:00:00Z", true)],
      AGORA,
      FUSO,
    );
    expect(tela.map((x) => x.dia)).toEqual(["Ontem", null, "Hoje"]);
    expect(tela.map((x) => x.quando)).toEqual(["12:00", "13:00", "09:00"]);
    expect(tela[2].minha).toBe(true);
    expect(tela[2].lida).toBe(false);
  });
});

describe("lista de conversas", () => {
  it("prévia numa linha só, cortada com reticências", () => {
    expect(previa("oi\n\ntudo   bem?")).toBe("oi tudo bem?");
    expect(previa("x".repeat(100), 10)).toBe(`${"x".repeat(9)}…`);
  });

  it("quando: hora hoje, 'Ontem', data antes disso", () => {
    expect(quandoNaLista(new Date("2026-12-15T17:32:00Z"), AGORA, FUSO)).toBe("14:32");
    expect(quandoNaLista(new Date("2026-12-14T17:32:00Z"), AGORA, FUSO)).toBe("Ontem");
    expect(quandoNaLista(new Date("2026-12-01T17:32:00Z"), AGORA, FUSO)).toBe("01/12");
  });
});
