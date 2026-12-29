import { describe, expect, it } from "vitest";
import { avaliarAtrasos, cortesDeAtraso } from "./atrasos";

const regra = (iso: string) => ({
  agora: new Date(iso),
  toleranciaMin: 15,
  prazoDoPedidoHoras: 48,
});

describe("cortesDeAtraso", () => {
  it("dá uma hora de folga além da tolerância e do prazo do pedido", () => {
    const c = cortesDeAtraso(regra("2026-12-29T18:00:00.000Z"));
    expect(c.fecharAte.toISOString()).toBe("2026-12-29T16:45:00.000Z");
    expect(c.pedidoCriadoAte.toISOString()).toBe("2026-12-27T17:00:00.000Z");
    expect(c.pedidoComecouAte.toISOString()).toBe("2026-12-29T17:00:00.000Z");
  });

  it("só cobra a recarga depois do meio-dia do dia 1º em São Paulo", () => {
    // 1º/01 às 11h59 em São Paulo (14h59 UTC): ainda não.
    expect(cortesDeAtraso(regra("2027-01-01T14:59:00.000Z")).cobrarRecarga).toBe(false);
    // 1º/01 ao meio-dia em São Paulo: já.
    expect(cortesDeAtraso(regra("2027-01-01T15:00:00.000Z")).cobrarRecarga).toBe(true);
    expect(cortesDeAtraso(regra("2027-01-02T03:00:00.000Z")).cobrarRecarga).toBe(true);
  });

  it("usa o mês de São Paulo, não o de UTC, e vira o ano", () => {
    // 1º/01 às 2h UTC ainda é 31/12 em São Paulo.
    const virada = cortesDeAtraso(regra("2027-01-01T02:00:00.000Z"));
    expect(virada.periodoAtual).toBe("202612");
    expect(virada.periodoAnterior).toBe("202611");

    const janeiro = cortesDeAtraso(regra("2027-01-05T12:00:00.000Z"));
    expect(janeiro.periodoAtual).toBe("202701");
    expect(janeiro.periodoAnterior).toBe("202612");
  });
});

describe("avaliarAtrasos", () => {
  it("está em dia só quando nada ficou para trás", () => {
    expect(avaliarAtrasos({ sessoesSemFechar: 0, pedidosSemExpirar: 0, recargaDoMesFaltando: false }).ok).toBe(true);
    expect(avaliarAtrasos({ sessoesSemFechar: 1, pedidosSemExpirar: 0, recargaDoMesFaltando: false }).ok).toBe(false);
    expect(avaliarAtrasos({ sessoesSemFechar: 0, pedidosSemExpirar: 2, recargaDoMesFaltando: false }).ok).toBe(false);
    expect(avaliarAtrasos({ sessoesSemFechar: 0, pedidosSemExpirar: 0, recargaDoMesFaltando: true }).ok).toBe(false);
  });
});
