/**
 * O código HTTP de uma rodada de cron.
 *
 * Até 29/12/2026 toda rodada com falha parcial respondia 207, e a Vercel conta
 * 207 como sucesso. De 22 a 26/12 o `close-sessions` falhou em **todas** as
 * sessões e respondeu 207 o tempo todo: ninguém viu. Um `allocate-monthly`
 * assim no dia 1º deixaria todo mundo sem ficha no mês com o painel verde.
 *
 * - **200**: nada falhou.
 * - **207**: falhou parte, e alguma coisa deu certo (feita ou já resolvida).
 * - **500**: só houve falha. A Vercel marca a execução como erro.
 *
 * Puro de propósito: é a regra que decide se alguém vai ser avisado.
 */
export type StatusDaRodada = 200 | 207 | 500;

export function statusDaRodada(contagem: { sucessos: number; erros: number }): StatusDaRodada {
  if (contagem.erros <= 0) return 200;
  return contagem.sucessos > 0 ? 207 : 500;
}
