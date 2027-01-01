import "server-only";

import { getSql } from "@/lib/db";
import { paraInstante } from "@/lib/db/instantes";
import { configAtual, enviarRegistrado, marcaAtual, type Resultado } from "./envio";
import { lembrete1h, lembrete24h } from "./modelos";
import { aceitaEmail, chaveDoLembrete, lembreteDevido } from "./regras";

/**
 * `send-reminders` (B3 e B4): sessão confirmada nas próximas 24 h ganha o
 * lembrete de 24 h e o de 1 h, para os dois lados, cada um com a sua chave
 * (`reminder24_{bookingId}_{userId}`, `reminder1_…`; invariante 16).
 *
 * Sequencial: a conexão de runtime é `max: 1`.
 */

/** Teto por rodada; o que sobrar sai na próxima, 15 min depois. */
export const LIMITE_POR_RODADA = 150;

type Ponta = {
  id: string;
  nome: string;
  email: string;
  fuso: string;
  prefs: unknown;
  ativo: boolean;
  apagado: Date | null;
};

type Linha = {
  booking_id: string;
  inicio: Date;
  duracao: number;
  parceiro: Ponta;
  profissional: Ponta;
};

export type ResultadoDosLembretes = {
  desligado: boolean;
  motivo?: string;
  sessoes: number;
  enviados: number;
  repetidos: number;
  semPermissao: number;
  falhas: number;
};

function ponta(prefixo: "pa" | "pr") {
  return `json_build_object(
    'id', ${prefixo}.id, 'nome', ${prefixo}.name, 'email', ${prefixo}.email,
    'fuso', ${prefixo}.timezone, 'prefs', ${prefixo}.notif_prefs,
    'ativo', ${prefixo}.active, 'apagado', ${prefixo}.deleted_at)`;
}

export async function enviarLembretes(agora: Date): Promise<ResultadoDosLembretes> {
  const vazio = { sessoes: 0, enviados: 0, repetidos: 0, semPermissao: 0, falhas: 0 };
  const config = configAtual();
  if (!config.ligado) return { desligado: true, motivo: config.motivo, ...vazio };

  const sql = getSql();
  const linhas = await sql<Linha[]>`
    select b.id as booking_id, b.start_at as inicio, b.duration_min as duracao,
           ${sql.unsafe(ponta("pa"))} as parceiro,
           ${sql.unsafe(ponta("pr"))} as profissional
      from bookings b
      join profiles pa on pa.id = b.partner_id
      join profiles pr on pr.id = b.professional_id
     where b.status = 'confirmed'
       and b.start_at > ${paraInstante(agora)}::text::timestamptz
       and b.start_at <= ${paraInstante(agora)}::text::timestamptz + interval '24 hours'
     order by b.start_at
     limit ${LIMITE_POR_RODADA}`;

  const marca = linhas.length > 0 ? await marcaAtual(config) : null;
  const r: ResultadoDosLembretes = { desligado: false, ...vazio, sessoes: linhas.length };

  for (const l of linhas) {
    const inicio = new Date(l.inicio);
    const tipo = lembreteDevido(inicio, agora);
    if (tipo === null || marca === null) continue;

    const lados = [
      { eu: l.parceiro, outro: l.profissional, lado: "partner" as const },
      { eu: l.profissional, outro: l.parceiro, lado: "professional" as const },
    ];
    for (const { eu, outro, lado } of lados) {
      if (!eu.ativo || eu.apagado !== null || !aceitaEmail(eu.prefs)) {
        r.semPermissao += 1;
        continue;
      }
      const dados = {
        marca,
        urlDoApp: config.urlDoApp,
        bookingId: l.booking_id,
        inicio,
        duracaoMin: l.duracao,
        nome: eu.nome,
        fuso: eu.fuso,
        lado,
        outraPessoa: outro.nome,
        agora,
      };
      const resultado: Resultado = await enviarRegistrado({
        config,
        userId: eu.id,
        para: eu.email,
        tipo: tipo === "24h" ? "lembrete_24h" : "lembrete_1h",
        chave: chaveDoLembrete(tipo, l.booking_id, eu.id),
        payload: { booking: l.booking_id },
        email: tipo === "24h" ? lembrete24h(dados) : lembrete1h(dados),
      });
      if (resultado === "enviado") r.enviados += 1;
      else if (resultado === "repetido") r.repetidos += 1;
      else r.falhas += 1;
    }
  }

  return r;
}
