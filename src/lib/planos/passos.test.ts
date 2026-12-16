import { describe, expect, it } from "vitest";
import { CampoInvalido } from "@/lib/forms";
import { LIMITES_DO_PLANO, lerPassos } from "./passos";

describe("lerPassos", () => {
  it("um passo por linha, sem linha em branco", () => {
    expect(lerPassos("Ler o capítulo 3\n\n  Marcar conversa com o gestor  \n")).toEqual([
      "Ler o capítulo 3",
      "Marcar conversa com o gestor",
    ]);
  });

  it("tira o marcador de lista do começo", () => {
    expect(lerPassos("- um\n* dois\n• três\n1. quatro\n2) cinco")).toEqual([
      "um",
      "dois",
      "três",
      "quatro",
      "cinco",
    ]);
  });

  it("não confunde número que faz parte do texto com marcador", () => {
    expect(lerPassos("3 reuniões por semana\n2026 fechar o curso")).toEqual([
      "3 reuniões por semana",
      "2026 fechar o curso",
    ]);
  });

  it("caixa vazia é plano sem passos", () => {
    expect(lerPassos("   \n\n")).toEqual([]);
  });

  it("recusa passos demais, dizendo quantos", () => {
    const muitos = Array.from({ length: LIMITES_DO_PLANO.passosDeUmaVez + 1 }, (_, i) => `passo ${i}`);
    expect(() => lerPassos(muitos.join("\n"))).toThrow(CampoInvalido);
    expect(() => lerPassos(muitos.join("\n"))).toThrow(/São 21 passos/);
  });

  it("recusa passo longo demais em vez de cortar", () => {
    expect(() => lerPassos("x".repeat(LIMITES_DO_PLANO.passo + 1))).toThrow(CampoInvalido);
  });
});
