import { sql } from "drizzle-orm";
import { getDb, getSql, modoDaConexaoAtual } from "@/lib/db";
import { loadAppConfigEstrito } from "@/lib/config/load";
import { lerAtrasos, type Atrasos } from "@/lib/cron/atrasos";
import { createClient } from "@/lib/supabase/server";
import { hasSupabasePublicEnv } from "@/lib/env";
import { hasDatabaseUrl, hasSecretKey } from "@/lib/env.server";

/**
 * Diagnóstico da Etapa 2: o app enxerga o Supabase e o Postgres?
 *
 * Devolve só booleanos, tempo e o modo da conexão. Fora de desenvolvimento não
 * vaza mensagem de erro — o motivo da falha fica no log do servidor.
 *
 * Desde 29/12/2026 também abre uma transação e confere se o trabalho agendado
 * está em dia (`lib/cron/atrasos.ts`). De 22 a 26/12 o `select 1` passava e
 * toda transação quebrava; um monitor externo apontado para cá avisa quando
 * esta rota responde 503.
 */

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Check = { ok: boolean; ms: number; detail?: string };

const isDev = process.env.NODE_ENV !== "production";

async function timed(run: () => Promise<void>): Promise<Check> {
  const started = Date.now();
  try {
    await run();
    return { ok: true, ms: Date.now() - started };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error("[health]", message);
    return {
      ok: false,
      ms: Date.now() - started,
      ...(isDev ? { detail: message } : {}),
    };
  }
}

export async function GET() {
  const env = {
    supabaseUrl: hasSupabasePublicEnv,
    secretKey: hasSecretKey,
    databaseUrl: hasDatabaseUrl,
  };

  let crons: Atrasos | null = null;

  // As consultas ao banco ficam todas neste ramo, em sequência: a conexão de
  // runtime pode ser `max: 1` (ver `lib/db/index.ts`). O outro ramo é HTTP.
  const [database, supabase] = await Promise.all([
    timed(async () => {
      await getDb().execute(sql`select 1`);
      await getSql().begin(async (tx) => {
        await tx`select 1`;
      });
      const { limits } = await loadAppConfigEstrito();
      crons = await lerAtrasos(getSql(), {
        agora: new Date(),
        toleranciaMin: limits.sessionGraceMinutes,
        prazoDoPedidoHoras: limits.pendingExpiresHours,
      });
    }),
    timed(async () => {
      const client = await createClient();
      // Sem sessão a resposta é `user: null` — o que importa é não ter erro
      // de rede nem de chave.
      const { error } = await client.auth.getUser();
      if (error && error.name !== "AuthSessionMissingError") throw error;
    }),
  ]);

  const emDia = (crons as Atrasos | null)?.ok ?? false;
  const ok = Object.values(env).every(Boolean) && database.ok && supabase.ok && emDia;

  // Só o modo (sessão, transação ou direta), nunca a URL: é o que diz se
  // requisições simultâneas podem entalar a conexão (ver `lib/db/modo.ts`).
  const modo = modoDaConexaoAtual();

  return Response.json(
    {
      ok,
      env,
      database: { ...database, modo },
      supabase,
      crons,
      at: new Date().toISOString(),
    },
    { status: ok ? 200 : 503, headers: { "cache-control": "no-store" } },
  );
}
