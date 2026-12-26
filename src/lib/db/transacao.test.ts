import postgres from "postgres";
import { afterAll, describe, expect, it } from "vitest";
import { opcoesDaConexao } from "./modo";

/**
 * Abre uma transação com as mesmas opções que o app usa no pooler de
 * transação (6543). Com `max_pipeline: 0` o `begin` quebrava antes da primeira
 * consulta — foi o que parou os crons em produção em 22/12/2026. A suíte se
 * pula sozinha sem `DIRECT_URL`, como as outras que falam com o banco.
 */
const url = process.env.DIRECT_URL;
const transacao =
  "postgresql://postgres.ref:senha@aws-0-sa-east-1.pooler.supabase.com:6543/postgres?pgbouncer=true";
// Passa por variável, como `db/index.ts`: os tipos do postgres.js não listam
// `max_pipeline`, mas a biblioteca lê a opção.
const opcoes = { ...opcoesDaConexao(transacao), connect_timeout: 15, idle_timeout: 5 };
const db = url ? postgres(url, opcoes) : null;

afterAll(async () => {
  await db?.end({ timeout: 5 });
});

describe.skipIf(!db)("begin com as opções do pooler de transação", () => {
  it("abre, consulta duas vezes e faz rollback numa conexão já usada", async () => {
    await db!`select 1`;
    const erro = new Error("rollback de teste");
    const resultado = await db!
      .begin(async (tx) => {
        const [a] = await tx`select 1 as x`;
        const [b] = await tx`select 2 as y`;
        expect(Number(a.x) + Number(b.y)).toBe(3);
        throw erro;
      })
      .catch((e: unknown) => e);
    expect(resultado).toBe(erro);
  });
});
