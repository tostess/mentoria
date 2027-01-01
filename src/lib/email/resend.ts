import type { ConfigDoEmail } from "./config";
import type { Email } from "./modelos";

/**
 * Envio pela REST do Resend, por `fetch`, sem SDK (mesma escolha do Asaas: sem
 * dependência nova).
 *
 * `Idempotency-Key` faz o Resend ignorar um segundo envio com a mesma chave por
 * 24 h: se a rodada cair depois do envio e antes de gravar `sent_at`, a
 * repetição não manda duas vezes.
 */

export const URL_DO_RESEND = "https://api.resend.com/emails";

export type Ligado = Extract<ConfigDoEmail, { ligado: true }>;

export type CorpoDoResend = {
  from: string;
  to: string[];
  subject: string;
  html: string;
  text: string;
  reply_to?: string;
};

/**
 * O que vai para o Resend. Com caixa de teste, o destinatário real some do
 * `to` e aparece só no assunto, para quem testa saber de quem era.
 */
export function corpoDoEnvio(config: Ligado, para: string, email: Email): CorpoDoResend {
  const teste = config.destinoDeTeste;
  return {
    from: config.remetente,
    to: [teste ?? para],
    subject: teste ? `[teste para ${para}] ${email.assunto}` : email.assunto,
    html: email.html,
    text: email.texto,
    ...(config.responderPara ? { reply_to: config.responderPara } : {}),
  };
}

export class FalhaNoEnvio extends Error {
  constructor(
    public readonly status: number,
    detalhe: string,
  ) {
    super(`Resend respondeu ${status}: ${detalhe}`);
    this.name = "FalhaNoEnvio";
  }
}

export async function enviarPeloResend(
  config: Ligado,
  para: string,
  email: Email,
  chave: string,
  fetchImpl: typeof fetch = fetch,
): Promise<{ id: string | null }> {
  const resposta = await fetchImpl(URL_DO_RESEND, {
    method: "POST",
    headers: {
      authorization: `Bearer ${config.apiKey}`,
      "content-type": "application/json",
      "idempotency-key": chave,
    },
    body: JSON.stringify(corpoDoEnvio(config, para, email)),
    signal: AbortSignal.timeout(10_000),
  });

  if (!resposta.ok) {
    const detalhe = (await resposta.text().catch(() => "")).slice(0, 300);
    throw new FalhaNoEnvio(resposta.status, detalhe);
  }
  const corpo = (await resposta.json().catch(() => null)) as { id?: unknown } | null;
  return { id: typeof corpo?.id === "string" ? corpo.id : null };
}
