import "server-only";

import { loadAppConfig } from "@/lib/config/load";
import { getSql } from "@/lib/db";
import { paraInstante } from "@/lib/db/instantes";
import { configAtual, destinatario, enviarRegistrado, enviarSemRegistro, marcaAtual, type Resultado } from "./envio";
import { cadastroAprovado, cadastroRecusado, mensagemNova } from "./modelos";
import {
  INTERVALO_DO_AVISO_DE_MENSAGEM_HORAS,
  chaveDaAprovacao,
  chaveDaRecusa,
  chaveDoAvisoDeMensagem,
} from "./regras";

/**
 * Os avisos que nascem de uma ação de alguém (aprovação, recusa, mensagem
 * nova). Quem chama roda isto em `after()`, depois da resposta: um e-mail que
 * falha nunca desfaz nem atrasa a ação.
 */

/** B1. Depois do commit da aprovação: o perfil já existe. */
export async function avisarCadastroAprovado(userId: string): Promise<Resultado> {
  const config = configAtual();
  if (!config.ligado) return "desligado";
  const pessoa = await destinatario(userId);
  if (pessoa === null) return "sem_permissao";

  const marca = await marcaAtual(config);
  const { terms } = await loadAppConfig();
  return enviarRegistrado({
    config,
    userId,
    para: pessoa.email,
    tipo: "cadastro_aprovado",
    chave: chaveDaAprovacao(userId),
    email: cadastroAprovado({ marca, nome: pessoa.nome, urlDoApp: config.urlDoApp, termoParceiros: terms.partners }),
  });
}

/**
 * B2. A recusa apaga o login e não há perfil, então não há linha em
 * `notifications`; a recusa só acontece uma vez (o pedido trava), e a chave do
 * Resend segura uma repetição da mesma chamada.
 */
export async function avisarCadastroRecusado(pedido: {
  id: string;
  nome: string;
  email: string | null;
}): Promise<Resultado> {
  const config = configAtual();
  if (!config.ligado) return "desligado";
  if (pedido.email === null) return "sem_permissao";
  const marca = await marcaAtual(config);
  return enviarSemRegistro(config, pedido.email, cadastroRecusado({ marca, nome: pedido.nome }), chaveDaRecusa(pedido.id));
}

/**
 * B5. No máximo um aviso por conversa a cada
 * `INTERVALO_DO_AVISO_DE_MENSAGEM_HORAS`, para não lotar a caixa de entrada.
 * O texto da mensagem não vai no e-mail.
 */
export async function avisarMensagemNova(m: {
  remetenteId: string;
  destinatarioId: string;
  agora?: Date;
}): Promise<Resultado> {
  const config = configAtual();
  if (!config.ligado) return "desligado";
  const agora = m.agora ?? new Date();

  const [recente] = await getSql()<{ existe: boolean }[]>`
    select exists (
      select 1 from notifications
       where user_id = ${m.destinatarioId} and kind = 'mensagem_nova'
         and payload->>'de' = ${m.remetenteId}
         and created_at > ${paraInstante(agora)}::text::timestamptz - make_interval(hours => ${INTERVALO_DO_AVISO_DE_MENSAGEM_HORAS}::int)
    ) as existe`;
  if (recente?.existe) return "repetido";

  const pessoa = await destinatario(m.destinatarioId);
  if (pessoa === null) return "sem_permissao";
  if (pessoa.papel !== "partner" && pessoa.papel !== "professional") return "sem_permissao";

  const [remetente] = await getSql()<{ nome: string }[]>`
    select name as nome from profiles where id = ${m.remetenteId}`;
  if (!remetente) return "sem_permissao";

  const marca = await marcaAtual(config);
  return enviarRegistrado({
    config,
    userId: pessoa.id,
    para: pessoa.email,
    tipo: "mensagem_nova",
    chave: chaveDoAvisoDeMensagem(pessoa.id, m.remetenteId, agora),
    payload: { de: m.remetenteId },
    email: mensagemNova({
      marca,
      urlDoApp: config.urlDoApp,
      nome: pessoa.nome,
      remetente: remetente.nome,
      remetenteId: m.remetenteId,
      ladoDeQuemRecebe: pessoa.papel,
    }),
  });
}
