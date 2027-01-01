/**
 * Configuração do envio de e-mail (etapa 1, A2), lida das variáveis de
 * ambiente. Pura: recebe o `env` para ser testada sem mexer no processo.
 *
 * **Desligado por padrão.** Sem `RESEND_API_KEY` e `EMAIL_FROM`, nada sai e
 * nada é registrado em `notifications` — ligar depois não encontra chave de
 * idempotência "gasta" por um envio que não aconteceu.
 *
 * **Fora da produção, só para a caixa de teste.** O Preview grava no banco de
 * produção (decisão de 15/12), então um aviso disparado lá iria para gente de
 * verdade. Em Preview e Development o envio exige `EMAIL_DESTINO_TESTE`, e todo
 * e-mail vai para ela, com o destinatário original no assunto. Em produção a
 * mesma variável, se existir, faz o mesmo: serve para testar antes de abrir.
 */

export type ConfigDoEmail =
  | { ligado: false; motivo: string }
  | {
      ligado: true;
      apiKey: string;
      /** `Nome <nao-responda@dominio>`. */
      remetente: string;
      responderPara: string | null;
      /** Quando existe, todo e-mail vai para ela, e não para a pessoa. */
      destinoDeTeste: string | null;
      /** Origem dos links (`https://dominio`), sem barra no fim. */
      urlDoApp: string;
    };

type Env = Record<string, string | undefined>;

const EMAIL = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/;

function limpo(v: string | undefined): string | null {
  const t = v?.trim();
  return t ? t : null;
}

/** O endereço dentro de `Nome <endereco>`, ou o próprio texto. */
export function enderecoDoRemetente(remetente: string): string {
  const m = /<([^>]+)>\s*$/.exec(remetente);
  return (m ? m[1] : remetente).trim();
}

/** O nome dentro de `Nome <endereco>`, ou null. */
export function nomeDoRemetente(remetente: string): string | null {
  const m = /^\s*"?([^"<]+?)"?\s*</.exec(remetente);
  return m ? m[1].trim() : null;
}

/**
 * Origem dos links. `APP_URL` quando o domínio chegar; antes disso, o domínio
 * de produção que a própria Vercel informa (`VERCEL_PROJECT_PRODUCTION_URL`),
 * para o link de um teste não apontar para o Preview.
 */
export function urlDoApp(env: Env): string | null {
  const explicita = limpo(env.APP_URL);
  if (explicita) return explicita.replace(/\/+$/, "");
  const vercel = limpo(env.VERCEL_PROJECT_PRODUCTION_URL);
  if (vercel) return `https://${vercel.replace(/^https?:\/\//, "").replace(/\/+$/, "")}`;
  return null;
}

export function lerConfigDoEmail(env: Env): ConfigDoEmail {
  const apiKey = limpo(env.RESEND_API_KEY);
  const remetente = limpo(env.EMAIL_FROM);
  if (apiKey === null || remetente === null) {
    return { ligado: false, motivo: "sem RESEND_API_KEY ou EMAIL_FROM" };
  }
  if (!EMAIL.test(enderecoDoRemetente(remetente))) {
    return { ligado: false, motivo: "EMAIL_FROM não tem um endereço válido" };
  }

  const destinoDeTeste = limpo(env.EMAIL_DESTINO_TESTE);
  if (destinoDeTeste !== null && !EMAIL.test(destinoDeTeste)) {
    return { ligado: false, motivo: "EMAIL_DESTINO_TESTE não é um endereço válido" };
  }
  const producao = env.VERCEL_ENV === "production";
  if (!producao && destinoDeTeste === null) {
    return { ligado: false, motivo: "fora da produção o envio exige EMAIL_DESTINO_TESTE" };
  }

  const url = urlDoApp(env);
  if (url === null) return { ligado: false, motivo: "sem APP_URL" };

  const responderPara = limpo(env.EMAIL_REPLY_TO);
  if (responderPara !== null && !EMAIL.test(responderPara)) {
    return { ligado: false, motivo: "EMAIL_REPLY_TO não é um endereço válido" };
  }

  return { ligado: true, apiKey, remetente, responderPara, destinoDeTeste, urlDoApp: url };
}
