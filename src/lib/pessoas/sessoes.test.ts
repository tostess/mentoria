import { afterAll, describe, expect, it } from "vitest";
import postgres from "postgres";
import { identidade, inRollback } from "@/lib/db/cenario-de-teste";
import { encerrarSessoesNaTransacao } from "./sessoes";

const url = process.env.DIRECT_URL;
const db = url ? postgres(url, { max: 1, connect_timeout: 15 }) : null;
const comBanco = db ? describe : describe.skip;

afterAll(async () => {
  await db?.end({ timeout: 5 });
});

comBanco("encerrarSessoesNaTransacao", () => {
  it("apaga as sessões e os refresh tokens da pessoa, e só dela", async () => {
    const r = await inRollback(db!, async (tx) => {
      const alvo = await identidade(tx, "alvo");
      const outra = await identidade(tx, "outra");
      for (const userId of [alvo, alvo, outra]) {
        const [s] = await tx<{ id: string }[]>`
          insert into auth.sessions (id, user_id) values (gen_random_uuid(), ${userId}) returning id`;
        await tx`insert into auth.refresh_tokens (session_id, token, user_id)
                 values (${s.id}, ${`t-${s.id}`}, ${userId})`;
      }
      const apagadas = await encerrarSessoesNaTransacao(tx, alvo);
      const [conta] = await tx<{ doAlvo: number; daOutra: number }[]>`
        select (select count(*)::int from auth.sessions where user_id = ${alvo}) as "doAlvo",
               (select count(*)::int from auth.sessions where user_id = ${outra}) as "daOutra"`;
      // Os refresh tokens vão em cascata pela chave de `session_id`.
      const [tokens] = await tx<{ n: number }[]>`
        select count(*)::int as n from auth.refresh_tokens where user_id = ${alvo}`;
      return { apagadas, doAlvo: conta.doAlvo, daOutra: conta.daOutra, tokens: tokens.n };
    });

    expect(r).toEqual({ apagadas: 2, doAlvo: 0, daOutra: 1, tokens: 0 });
  });
});
