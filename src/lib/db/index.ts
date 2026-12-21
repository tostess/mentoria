import "server-only";

import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { requireDatabaseUrl } from "@/lib/env.server";
import { modoDaConexao, opcoesDaConexao, urlDaConexao, type ModoDaConexao } from "./modo";
import * as schema from "./schema";

type DrizzleDb = ReturnType<typeof buildDb>;

/**
 * Uma conexão por processo. Em dev o HMR reavalia o módulo a cada salvamento,
 * então o cache vive no `globalThis` — sem isso o pool do Supabase esgota.
 */
const globalForDb = globalThis as unknown as {
  __mentoriaSql?: ReturnType<typeof postgres>;
  __mentoriaDb?: DrizzleDb;
};

function buildDb() {
  const url = urlDaConexao(requireDatabaseUrl(), process.env.DATABASE_POOLER);

  /**
   * ATENÇÃO — no pooler de transação (6543), nunca dispare duas consultas
   * Drizzle em paralelo nesta conexão.
   *
   * Lá `max` é 1, e num `Promise.all` de duas consultas Drizzle sobre uma
   * conexão **já usada** as duas travam para sempre: a primeira resolve e as
   * outras nunca voltam. Medido contra o `mentoria-dev`. Requisições
   * simultâneas entalam do mesmo jeito. O mesmo código não trava num Postgres
   * direto nem num PgBouncer local em modo transação: a falha é do pooler
   * compartilhado do Supabase.
   *
   * A saída é o pooler de sessão (5432 no mesmo host `pooler.supabase.com`):
   * cada conexão tem backend próprio, com prepared statement e consultas em
   * paralelo. `opcoesDaConexao` reconhece o modo pela URL; ver `modo.ts`.
   *
   * Cuidado com o caso indireto enquanto houver ambiente no pooler de
   * transação: `Promise.all([f(), g()])` é seguro se `g()` esperar a promessa
   * de `f()` antes de consultar — é o que salva o `app/layout.tsx`, onde
   * `loadTheme()` espera o `loadAppConfig()` cacheado.
   */

  const sql =
    globalForDb.__mentoriaSql ??
    postgres(url, opcoesDaConexao(url, process.env.DATABASE_POOL_MAX));

  globalForDb.__mentoriaSql = sql;
  return drizzle(sql, { schema });
}

/**
 * Drizzle sobre o Postgres do Supabase. Conecta como `postgres`, ou seja
 * **fora do RLS** — vale a mesma regra do `service_role`: só no servidor, e
 * toda escrita privilegiada com o escopo checado à mão.
 *
 * Para ler no escopo do usuário, prefira o cliente de `supabase/server.ts`,
 * que carrega o JWT e deixa o banco aplicar a policy.
 *
 * Lazy: `next build` roda sem `DATABASE_URL` e não pode quebrar por isso.
 */
export function getDb(): DrizzleDb {
  globalForDb.__mentoriaDb ??= buildDb();
  return globalForDb.__mentoriaDb;
}

/** Conexão crua, para as transações SQL das invariantes 6 e 7. */
export function getSql() {
  getDb();
  return globalForDb.__mentoriaSql!;
}

/**
 * Modo da `DATABASE_URL` deste processo (`transacao`, `sessao` ou `direta`),
 * sem expor a URL. Aparece no `/api/health` para conferir a produção.
 */
export function modoDaConexaoAtual(): ModoDaConexao | null {
  const url = process.env.DATABASE_URL;
  return url ? modoDaConexao(urlDaConexao(url, process.env.DATABASE_POOLER)) : null;
}
