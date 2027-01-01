import "server-only";

import { getSql } from "@/lib/db";
import { paraInstante } from "@/lib/db/instantes";

/**
 * Registro da última rodada de cada cron (painel de status, 31/12/2026).
 *
 * De 22 a 26/12 o `close-sessions` falhou a cada 15 minutos e ninguém viu. O
 * `/api/health` passou a contar o efeito (sessão parada); isto conta a rodada:
 * quando o cron rodou por último, como terminou e quantas falhas seguidas.
 */

export const TRABALHOS = [
  "close-sessions",
  "expire-pending",
  "allocate-monthly",
  "anonymize-signups",
  "send-reminders",
] as const;
export type Trabalho = (typeof TRABALHOS)[number];

export type RodadaRegistrada = {
  job: string;
  lastRunAt: Date;
  lastStatus: number;
  lastMs: number;
  lastOkAt: Date | null;
  consecutiveFailures: number;
};

/** A rodada conta como falha quando a Vercel a marcaria como erro. */
export function rodadaFalhou(status: number): boolean {
  return status >= 500;
}

/**
 * Embrulha o `GET` de um cron e grava como a rodada terminou.
 *
 * O 401 não é registrado: é alguém sem o segredo batendo na rota, não uma
 * rodada. O 503 de segredo ausente é: o cron não consegue rodar.
 *
 * O registro nunca derruba nem atrasa a resposta do cron além da própria
 * escrita: falha de escrita vira log. Sem a tabela (migração ainda não
 * aplicada) também só loga.
 */
export function registrandoRodada(
  trabalho: Trabalho,
  handler: (request: Request) => Promise<Response>,
): (request: Request) => Promise<Response> {
  return async (request) => {
    const comecou = Date.now();
    let resposta: Response;
    try {
      resposta = await handler(request);
    } catch (erro) {
      await registrar(trabalho, 500, Date.now() - comecou);
      throw erro;
    }
    if (resposta.status !== 401) {
      await registrar(trabalho, resposta.status, Date.now() - comecou);
    }
    return resposta;
  };
}

async function registrar(trabalho: Trabalho, status: number, ms: number): Promise<void> {
  try {
    const agora = paraInstante(new Date());
    const falhou = rodadaFalhou(status);
    await getSql()`
      insert into cron_runs (job, last_run_at, last_status, last_ms, last_ok_at, consecutive_failures)
      values (${trabalho}, ${agora}::text::timestamptz, ${status}, ${ms},
              ${falhou ? null : agora}::text::timestamptz, ${falhou ? 1 : 0})
      on conflict (job) do update set
        last_run_at = excluded.last_run_at,
        last_status = excluded.last_status,
        last_ms = excluded.last_ms,
        last_ok_at = coalesce(excluded.last_ok_at, cron_runs.last_ok_at),
        consecutive_failures = case when ${falhou} then cron_runs.consecutive_failures + 1 else 0 end`;
  } catch (erro) {
    console.error(
      `[cron:${trabalho}] não registrou a rodada:`,
      erro instanceof Error ? erro.message : erro,
    );
  }
}

/**
 * As rodadas registradas, ou `null` quando a tabela ainda não existe (a
 * migração `rodadas_do_cron` não foi aplicada). Outro erro sobe.
 */
export async function lerRodadas(): Promise<RodadaRegistrada[] | null> {
  try {
    const linhas = await getSql()<
      {
        job: string;
        last_run_at: Date;
        last_status: number;
        last_ms: number;
        last_ok_at: Date | null;
        consecutive_failures: number;
      }[]
    >`select job, last_run_at, last_status, last_ms, last_ok_at, consecutive_failures from cron_runs`;
    return linhas.map((l) => ({
      job: l.job,
      lastRunAt: new Date(l.last_run_at),
      lastStatus: l.last_status,
      lastMs: l.last_ms,
      lastOkAt: l.last_ok_at ? new Date(l.last_ok_at) : null,
      consecutiveFailures: l.consecutive_failures,
    }));
  } catch (erro) {
    if (typeof erro === "object" && erro !== null && "code" in erro && erro.code === "42P01") return null;
    throw erro;
  }
}
