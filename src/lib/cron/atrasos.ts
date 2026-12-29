import type postgres from "postgres";
import { DateTime } from "luxon";
import { paraInstante } from "@/lib/db/instantes";
import { periodo } from "@/lib/ledger/keys";

/**
 * O trabalho agendado está em dia?
 *
 * Em vez de guardar "a última rodada boa" de cada cron, olha para o que o cron
 * deveria ter feito e ainda não fez. Foi exatamente o que faltou de 22 a 26/12:
 * o `close-sessions` falhava a cada 15 minutos e a sessão continuava `confirmed`.
 * Contar a sessão parada avisa pelo efeito, seja qual for a causa (banco, pooler,
 * Daily, deploy ou cron desligado).
 *
 * Cada corte dá uma hora de folga além da regra do próprio cron, para uma
 * rodada atrasada ou um Daily lento não virar alarme.
 */

const FUSO = "America/Sao_Paulo";
const FOLGA_MIN = 60;

export type RegraDeAtraso = {
  agora: Date;
  /** `limits.session_grace_minutes` */
  toleranciaMin: number;
  /** `limits.pending_expires_hours` */
  prazoDoPedidoHoras: number;
};

export type CortesDeAtraso = {
  /** Sessão confirmada que terminou antes disto já deveria estar fechada. */
  fecharAte: Date;
  /** Pedido criado antes disto já deveria ter expirado. */
  pedidoCriadoAte: Date;
  /** Pedido cujo horário começou antes disto já deveria ter expirado. */
  pedidoComecouAte: Date;
  /** A recarga do mês só é cobrada depois do meio-dia do dia 1º, em São Paulo. */
  cobrarRecarga: boolean;
  periodoAtual: string;
  periodoAnterior: string;
};

export function cortesDeAtraso(regra: RegraDeAtraso): CortesDeAtraso {
  const agora = regra.agora.getTime();
  const local = DateTime.fromJSDate(regra.agora, { zone: FUSO });
  const anterior = local.minus({ months: 1 });
  return {
    fecharAte: new Date(agora - (regra.toleranciaMin + FOLGA_MIN) * 60_000),
    pedidoCriadoAte: new Date(agora - (regra.prazoDoPedidoHoras * 60 + FOLGA_MIN) * 60_000),
    pedidoComecouAte: new Date(agora - FOLGA_MIN * 60_000),
    cobrarRecarga: local.day > 1 || local.hour >= 12,
    periodoAtual: periodo(local.year, local.month),
    periodoAnterior: periodo(anterior.year, anterior.month),
  };
}

export type Atrasos = {
  ok: boolean;
  /** Sessões confirmadas que já deveriam ter sido fechadas (`close-sessions`). */
  sessoesSemFechar: number;
  /** Pedidos que já deveriam ter expirado (`expire-pending`). */
  pedidosSemExpirar: number;
  /** O mês não recebeu nenhuma recarga, e o anterior recebeu (`allocate-monthly`). */
  recargaDoMesFaltando: boolean;
};

export function avaliarAtrasos(contagem: Omit<Atrasos, "ok">): Atrasos {
  return {
    ...contagem,
    ok:
      contagem.sessoesSemFechar === 0 &&
      contagem.pedidosSemExpirar === 0 &&
      !contagem.recargaDoMesFaltando,
  };
}

/**
 * Uma consulta só, sem transação. Só leitura.
 *
 * A recarga é cobrada pelo livro-caixa: nenhuma chave `alloc_*_{YYYYMM}` no mês,
 * quando o mês anterior teve alguma. Sem a segunda condição, uma plataforma sem
 * empresa ativa ficaria em alarme para sempre.
 */
export async function lerAtrasos(
  sql: postgres.Sql | postgres.TransactionSql,
  regra: RegraDeAtraso,
): Promise<Atrasos> {
  const c = cortesDeAtraso(regra);
  const [linha] = await sql<
    { sessoes: number; pedidos: number; atual: boolean; anterior: boolean }[]
  >`
    select
      (select count(*)::int from bookings
        where status = 'confirmed'
          and end_at <= ${paraInstante(c.fecharAte)}::text::timestamptz) as sessoes,
      (select count(*)::int from bookings
        where status = 'pending'
          and (created_at <= ${paraInstante(c.pedidoCriadoAte)}::text::timestamptz
               or start_at <= ${paraInstante(c.pedidoComecouAte)}::text::timestamptz)) as pedidos,
      exists (select 1 from wallet_ledger
               where type = 'allocate'
                 and idempotency_key like ${`alloc\\_%\\_${c.periodoAtual}`}) as atual,
      exists (select 1 from wallet_ledger
               where type = 'allocate'
                 and idempotency_key like ${`alloc\\_%\\_${c.periodoAnterior}`}) as anterior`;

  return avaliarAtrasos({
    sessoesSemFechar: linha.sessoes,
    pedidosSemExpirar: linha.pedidos,
    recargaDoMesFaltando: c.cobrarRecarga && !linha.atual && linha.anterior,
  });
}
