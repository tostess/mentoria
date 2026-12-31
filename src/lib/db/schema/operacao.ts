import { sql } from "drizzle-orm";
import { check, integer, pgPolicy, pgTable, text, timestamp } from "drizzle-orm/pg-core";
import { authenticatedRole } from "drizzle-orm/supabase";
import { isStaff } from "./auth";

/**
 * A última rodada de cada trabalho agendado (31/12/2026, painel de status).
 *
 * Uma linha por cron, sobrescrita a cada rodada: o painel quer saber quando
 * rodou por último e se deu certo, não guardar histórico (o histórico está nos
 * logs da Vercel). Assim a tabela não cresce: são quatro linhas.
 *
 * `consecutive_failures` conta as rodadas seguidas que responderam 500 ou
 * abortaram, e volta a zero na primeira que terminou (200 ou 207). É o que
 * separa "uma falha solta" de "parado".
 *
 * Só o servidor escreve, pela conexão `postgres` (fora da RLS), dentro de
 * `registrandoRodada` (`lib/cron/rodadas.ts`). A equipe da operadora pode ler.
 */
export const cronRuns = pgTable(
  "cron_runs",
  {
    job: text("job").primaryKey(),
    lastRunAt: timestamp("last_run_at", { withTimezone: true }).notNull(),
    lastStatus: integer("last_status").notNull(),
    lastMs: integer("last_ms").notNull(),
    lastOkAt: timestamp("last_ok_at", { withTimezone: true }),
    consecutiveFailures: integer("consecutive_failures").notNull().default(0),
  },
  (t) => [
    check("cron_runs_failures", sql`${t.consecutiveFailures} >= 0`),
    pgPolicy("cron_runs_select_staff", {
      for: "select",
      to: authenticatedRole,
      using: isStaff(),
    }),
  ],
);
