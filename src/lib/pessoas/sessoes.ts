import type postgres from "postgres";

/**
 * Encerra as sessões abertas da pessoa: apaga as linhas de `auth.sessions`, e os
 * `refresh_tokens` vão junto, em cascata. Sem isso, quem é desligado ou tem a
 * senha trocada (por exemplo, por suspeita de invasão) continuava entrando pelo
 * cookie, renovando o token sem fim (achado na revisão de 26/12/2026).
 *
 * O token de acesso que já foi emitido continua valendo até vencer — o servidor
 * o confere pela assinatura, sem perguntar ao banco. O que acaba aqui é a
 * renovação. Encurtar a validade do token no painel do Supabase encurta essa
 * janela.
 *
 * Na mesma transação de quem desliga: se a desativação for desfeita por erro, as
 * sessões continuam.
 */
export async function encerrarSessoesNaTransacao(
  tx: postgres.TransactionSql,
  userId: string,
): Promise<number> {
  const apagadas = await tx`delete from auth.sessions where user_id = ${userId}`;
  return apagadas.count;
}
