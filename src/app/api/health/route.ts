import { sql } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { modoDaConexao } from "@/lib/db/modo";
import { createClient } from "@/lib/supabase/server";
import { hasSupabasePublicEnv } from "@/lib/env";
import { hasDatabaseUrl, hasSecretKey } from "@/lib/env.server";

/**
 * Diagnóstico da Etapa 2: o app enxerga o Supabase e o Postgres?
 *
 * Devolve só booleanos e tempo. Fora de desenvolvimento não vaza mensagem de
 * erro — o motivo da falha fica no log do servidor.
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

async function paralelo(n: number) {
  // TESTE TEMPORÁRIO: n consultas Drizzle em paralelo numa conexão já usada.
  const db = getDb();
  await db.execute(sql`select 1`);
  const inicio = Date.now();
  const tudo = Promise.all(
    Array.from({ length: n }, (_, i) => db.execute(sql`select ${i}::int as i`)),
  ).then(() => "ok" as const);
  const limite = new Promise<"travou">((r) => setTimeout(() => r("travou"), 8000));
  const resultado = await Promise.race([tudo, limite]);
  return { resultado, ms: Date.now() - inicio, modo: modoDaConexao(process.env.DATABASE_URL ?? "") };
}

export async function GET(request: Request) {
  const n = Number(new URL(request.url).searchParams.get("paralelo") ?? "0");
  if (n > 0) {
    return Response.json(await paralelo(Math.min(n, 20)), {
      headers: { "cache-control": "no-store" },
    });
  }
  const env = {
    supabaseUrl: hasSupabasePublicEnv,
    secretKey: hasSecretKey,
    databaseUrl: hasDatabaseUrl,
  };

  const [database, supabase] = await Promise.all([
    timed(async () => {
      await getDb().execute(sql`select 1`);
    }),
    timed(async () => {
      const client = await createClient();
      // Sem sessão a resposta é `user: null` — o que importa é não ter erro
      // de rede nem de chave.
      const { error } = await client.auth.getUser();
      if (error && error.name !== "AuthSessionMissingError") throw error;
    }),
  ]);

  const ok = Object.values(env).every(Boolean) && database.ok && supabase.ok;

  return Response.json(
    { ok, env, database, supabase, at: new Date().toISOString() },
    { status: ok ? 200 : 503, headers: { "cache-control": "no-store" } },
  );
}
