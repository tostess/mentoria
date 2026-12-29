import { afterAll, describe, expect, it } from "vitest";
import postgres from "postgres";
import { empresa, inRollback, operadora, parceiroComRotina, profissional } from "@/lib/db/cenario-de-teste";
import { avaliarAtrasos, cortesDeAtraso, lerAtrasos } from "./atrasos";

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

/**
 * A consulta contra o Postgres de verdade, quando há `DIRECT_URL`. Conta antes e
 * depois de criar a sessão e o pedido parados, porque o banco pode ter outros.
 */
const url = process.env.DIRECT_URL;
const db = url ? postgres(url, { max: 1, connect_timeout: 15 }) : null;
const comBanco = db ? describe : describe.skip;

afterAll(async () => {
  await db?.end({ timeout: 5 });
});

comBanco("lerAtrasos no banco", () => {
  it("conta a sessão confirmada que passou e o pedido que já deveria ter expirado", async () => {
    const agora = new Date();
    const regra = { agora, toleranciaMin: 15, prazoDoPedidoHoras: 48 };

    const r = await inRollback(db!, async (tx) => {
      const antes = await lerAtrasos(tx, regra);
      const adm = await operadora(tx);
      const orgId = await empresa(tx, adm);
      const pro = await profissional(tx, orgId, adm);
      const par = await parceiroComRotina(tx, adm);
      // Terminou há três horas e ninguém fechou; pedido sem resposta há três dias.
      await tx`
        insert into bookings (org_id, partner_id, professional_id, start_at, end_at, status, created_at)
        values (${orgId}, ${par}, ${pro}, now() - interval '210 minutes', now() - interval '180 minutes',
                'confirmed', now() - interval '5 days'),
               (${orgId}, ${par}, ${pro}, now() + interval '5 days', now() + interval '5 days 30 minutes',
                'pending', now() - interval '3 days')`;
      const depois = await lerAtrasos(tx, regra);
      return { antes, depois };
    });

    expect(r.depois.sessoesSemFechar - r.antes.sessoesSemFechar).toBe(1);
    expect(r.depois.pedidosSemExpirar - r.antes.pedidosSemExpirar).toBe(1);
    expect(r.depois.ok).toBe(false);
  });

  it("cobra a recarga só quando o mês anterior teve e o atual não", async () => {
    const r = await inRollback(db!, async (tx) => {
      const adm = await operadora(tx);
      const orgId = await empresa(tx, adm);
      const pro = await profissional(tx, orgId, adm);
      // Um mês muito à frente, para não cruzar com dado de verdade.
      const regra = {
        agora: new Date("2099-03-10T15:00:00.000Z"),
        toleranciaMin: 15,
        prazoDoPedidoHoras: 48,
      };
      const semNada = await lerAtrasos(tx, regra);
      await tx`
        insert into wallet_ledger (user_id, org_id, type, amount, balance_after, idempotency_key)
        values (${pro}, ${orgId}, 'allocate', 1, 0, ${`alloc_${pro}_209902`})`;
      const faltando = await lerAtrasos(tx, regra);
      await tx`
        insert into wallet_ledger (user_id, org_id, type, amount, balance_after, idempotency_key)
        values (${pro}, ${orgId}, 'allocate', 1, 0, ${`alloc_${pro}_209903`})`;
      const emDia = await lerAtrasos(tx, regra);
      return { semNada, faltando, emDia };
    });

    expect(r.semNada.recargaDoMesFaltando).toBe(false);
    expect(r.faltando.recargaDoMesFaltando).toBe(true);
    expect(r.emDia.recargaDoMesFaltando).toBe(false);
  });
});
