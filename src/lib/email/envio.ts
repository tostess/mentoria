import "server-only";

import { loadAppConfig } from "@/lib/config/load";
import { getSql } from "@/lib/db";
import { paraJsonb } from "@/lib/db/jsonb";
import { resolveTheme } from "@/lib/theme";
import { lerConfigDoEmail, nomeDoRemetente } from "./config";
import type { Email, Marca } from "./modelos";
import { aceitaEmail } from "./regras";
import { enviarPeloResend, type Ligado } from "./resend";

/**
 * O envio com registro (invariante 16): a linha em `notifications`, com a chave
 * única, é reservada **antes** do envio. Duas rodadas ao mesmo tempo, ou uma
 * repetida, encontram a chave e não mandam de novo. Se o Resend falha, a
 * reserva é apagada para a próxima rodada tentar.
 *
 * Com o e-mail desligado (sem domínio) nada é reservado, então ligar depois
 * não esbarra em chave de um envio que nunca aconteceu.
 */

export type Resultado = "enviado" | "repetido" | "desligado" | "sem_permissao" | "falhou";

export function configAtual() {
  return lerConfigDoEmail(process.env);
}

/**
 * Nome e cores da plataforma. O nome vem de `app_config.branding.name`; até ele
 * existir, do nome no remetente (`EMAIL_FROM`), e por fim o padrão.
 */
export async function marcaAtual(config: Ligado): Promise<Marca> {
  const { branding } = await loadAppConfig();
  const tema = resolveTheme(branding);
  const nome = branding.name?.trim() || nomeDoRemetente(config.remetente) || tema.platformName;
  return { nome, tema: { ...tema, platformName: nome } };
}

export type Destinatario = {
  id: string;
  nome: string;
  email: string;
  fuso: string;
  papel: string;
};

/** Quem recebe, se a conta está ativa e aceita e-mail. */
export async function destinatario(userId: string): Promise<Destinatario | null> {
  const [linha] = await getSql()<
    {
      id: string;
      nome: string;
      email: string;
      fuso: string;
      papel: string;
      prefs: unknown;
      ativo: boolean;
      apagado: Date | null;
    }[]
  >`
    select id, name as nome, email, timezone as fuso, role::text as papel,
           notif_prefs as prefs, active as ativo, deleted_at as apagado
      from profiles where id = ${userId}`;
  if (!linha || !linha.ativo || linha.apagado !== null || !aceitaEmail(linha.prefs)) return null;
  return { id: linha.id, nome: linha.nome, email: linha.email, fuso: linha.fuso, papel: linha.papel };
}

type Pedido = {
  config: Ligado;
  userId: string;
  para: string;
  tipo: string;
  chave: string;
  payload?: Record<string, string>;
  email: Email;
};

/** Reserva, envia e marca `sent_at`; desfaz a reserva se o envio falhar. */
export async function enviarRegistrado(p: Pedido): Promise<Resultado> {
  const sql = getSql();
  const [reserva] = await sql<{ id: string }[]>`
    insert into notifications (user_id, kind, channel, payload, idempotency_key)
    values (${p.userId}, ${p.tipo}, 'email', ${paraJsonb(p.payload ?? {})}::text::jsonb, ${p.chave})
    on conflict (idempotency_key) do nothing
    returning id`;
  if (!reserva) return "repetido";

  try {
    await enviarPeloResend(p.config, p.para, p.email, p.chave);
    await sql`update notifications set sent_at = now() where id = ${reserva.id}`;
    return "enviado";
  } catch (erro) {
    console.error(`[email] ${p.tipo} ${p.chave} falhou:`, erro instanceof Error ? erro.message : erro);
    await sql`delete from notifications where id = ${reserva.id} and sent_at is null`.catch(() => undefined);
    return "falhou";
  }
}

/** Para quem não tem perfil (a recusa do cadastro): só a chave do Resend segura o repetido. */
export async function enviarSemRegistro(
  config: Ligado,
  para: string,
  email: Email,
  chave: string,
): Promise<Resultado> {
  try {
    await enviarPeloResend(config, para, email, chave);
    return "enviado";
  } catch (erro) {
    console.error(`[email] ${chave} falhou:`, erro instanceof Error ? erro.message : erro);
    return "falhou";
  }
}
