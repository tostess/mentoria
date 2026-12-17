import "server-only";

import { createClient } from "@/lib/supabase/server";
import { ehId } from "@/lib/forms";

/**
 * O chat entre Parceiro e Profissional, lido **pela sessão de quem abre**.
 *
 * A RLS de `chat_messages` mostra só as mensagens em que a pessoa é uma das
 * duas pontas, e só deixa escrever quando existe mentoria confirmada (ou já
 * feita) entre as duas. A tela repete essa regra para mostrar ou esconder a
 * caixa de envio, mas quem decide é o banco.
 *
 * O nome de quem está do outro lado vem por caminhos diferentes em cada lado:
 * o Parceiro lê pela view `partner_professionals` (nome, foto, cargo e
 * empresa de quem marcou com ele); o Profissional lê `profiles`, aberto para
 * Parceiro ativo.
 */

export type Lado = "partner" | "professional";

export type PessoaDaConversa = {
  id: string;
  nome: string;
  foto: string | null;
  /** Cargo e empresa, do lado do Parceiro; nada do lado do Profissional. */
  detalhe: string | null;
};

export type ResumoDaConversa = {
  outro: PessoaDaConversa;
  ultima: { texto: string; em: Date; minha: boolean } | null;
  naoLidas: number;
  /** Há mentoria confirmada ou feita com a pessoa: dá para mandar mensagem. */
  podeEnviar: boolean;
};

export type Mensagem = {
  id: string;
  texto: string;
  em: Date;
  minha: boolean;
  lidaEm: Date | null;
};

export type Conversa = {
  outro: PessoaDaConversa;
  mensagens: Mensagem[];
  podeEnviar: boolean;
};

/** Status de `bookings` que abrem o chat. Igual ao da policy de insert. */
export const STATUS_QUE_ABREM = ["confirmed", "done"] as const;

/** Quantas mensagens a tela mostra de uma vez — as mais recentes. */
const LIMITE_DA_CONVERSA = 300;

function texto(valor: unknown): string | null {
  return typeof valor === "string" && valor.trim() !== "" ? valor : null;
}

function instante(valor: unknown): Date | null {
  if (typeof valor !== "string") return null;
  const d = new Date(valor);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** As colunas da dupla, vistas de quem está lendo. */
function colunas(lado: Lado) {
  return lado === "partner"
    ? { minha: "partner_id", dele: "professional_id" }
    : { minha: "professional_id", dele: "partner_id" };
}

type Cliente = Awaited<ReturnType<typeof createClient>>;

async function pessoas(
  supabase: Cliente,
  lado: Lado,
  ids: string[],
  nomePadrao: string,
): Promise<Map<string, PessoaDaConversa>> {
  const mapa = new Map<string, PessoaDaConversa>();
  if (ids.length === 0) return mapa;

  if (lado === "partner") {
    const { data, error } = await supabase
      .from("partner_professionals")
      .select("id, name, photo_url, job_title, org_name")
      .in("id", ids);
    if (error !== null) throw new Error(`quem conversa: ${error.message}`);
    for (const p of (data ?? []).map((x) => x as Record<string, unknown>)) {
      if (typeof p.id !== "string") continue;
      const detalhe = [texto(p.job_title), texto(p.org_name)].filter(Boolean).join(" · ");
      mapa.set(p.id, {
        id: p.id,
        nome: texto(p.name) ?? nomePadrao,
        foto: texto(p.photo_url),
        detalhe: detalhe === "" ? null : detalhe,
      });
    }
  } else {
    const { data, error } = await supabase.from("profiles").select("id, name, photo_url").in("id", ids);
    if (error !== null) throw new Error(`quem conversa: ${error.message}`);
    for (const p of (data ?? []).map((x) => x as Record<string, unknown>)) {
      if (typeof p.id !== "string") continue;
      mapa.set(p.id, { id: p.id, nome: texto(p.name) ?? nomePadrao, foto: texto(p.photo_url), detalhe: null });
    }
  }
  return mapa;
}

/** Com quem a pessoa tem mentoria confirmada ou feita — quem pode receber mensagem. */
async function comQuemPode(supabase: Cliente, lado: Lado, meuId: string, outroId?: string) {
  const c = colunas(lado);
  let consulta = supabase
    .from("bookings")
    .select(`${c.dele}, start_at`)
    .eq(c.minha, meuId)
    .in("status", [...STATUS_QUE_ABREM])
    .order("start_at", { ascending: false })
    .limit(500);
  if (outroId !== undefined) consulta = consulta.eq(c.dele, outroId);
  const { data, error } = await consulta;
  if (error !== null) throw new Error(`mentorias: ${error.message}`);

  const ultimaMentoria = new Map<string, Date>();
  for (const l of (data ?? []).map((x) => x as unknown as Record<string, unknown>)) {
    const id = l[c.dele];
    const em = instante(l.start_at);
    if (typeof id === "string" && em !== null && !ultimaMentoria.has(id)) ultimaMentoria.set(id, em);
  }
  return ultimaMentoria;
}

/**
 * Quantas mensagens recebidas ainda não foram lidas, para o número na aba
 * "Conversas" do celular. Lida no layout por PostgREST (HTTP, fora do pool de
 * `max: 1`), sob a RLS de quem está na conta. Falha vira zero: o número é
 * conveniência e não pode derrubar a casca.
 */
export async function contarNaoLidas(meuId: string, lado: Lado): Promise<number> {
  try {
    const supabase = await createClient();
    const c = colunas(lado);
    const { count, error } = await supabase
      .from("chat_messages")
      .select("sender_id", { count: "exact", head: true })
      .eq(c.minha, meuId)
      .neq("sender_id", meuId)
      .is("read_at", null);
    if (error !== null) return 0;
    return count ?? 0;
  } catch {
    return 0;
  }
}

/**
 * A lista de conversas: quem tem mentoria confirmada com a pessoa, mais quem já
 * trocou mensagem com ela (o chat continua legível mesmo se a mentoria foi
 * cancelada depois). Mais recentes primeiro.
 */
export async function listarConversas(
  meuId: string,
  lado: Lado,
  nomePadrao: string,
): Promise<ResumoDaConversa[]> {
  const supabase = await createClient();
  const c = colunas(lado);

  const ultimaMentoria = await comQuemPode(supabase, lado, meuId);

  const { data, error } = await supabase
    .from("chat_messages")
    .select("partner_id, professional_id, sender_id, body, read_at, created_at")
    .eq(c.minha, meuId)
    .order("created_at", { ascending: false })
    .limit(1000);
  if (error !== null) throw new Error(`conversas: ${error.message}`);

  const ultimas = new Map<string, ResumoDaConversa["ultima"]>();
  const naoLidas = new Map<string, number>();
  for (const l of (data ?? []).map((x) => x as Record<string, unknown>)) {
    const outro = l[c.dele];
    const em = instante(l.created_at);
    if (typeof outro !== "string" || em === null) continue;
    const minha = l.sender_id === meuId;
    if (!ultimas.has(outro)) ultimas.set(outro, { texto: texto(l.body) ?? "", em, minha });
    if (!minha && l.read_at === null) naoLidas.set(outro, (naoLidas.get(outro) ?? 0) + 1);
  }

  const ids = [...new Set([...ultimaMentoria.keys(), ...ultimas.keys()])];
  const quem = await pessoas(supabase, lado, ids, nomePadrao);

  const quando = (id: string) => (ultimas.get(id)?.em ?? ultimaMentoria.get(id) ?? new Date(0)).getTime();

  return ids
    .map((id) => ({
      outro: quem.get(id) ?? { id, nome: nomePadrao, foto: null, detalhe: null },
      ultima: ultimas.get(id) ?? null,
      naoLidas: naoLidas.get(id) ?? 0,
      podeEnviar: ultimaMentoria.has(id),
    }))
    .sort((a, b) => quando(b.outro.id) - quando(a.outro.id));
}

/**
 * Uma conversa inteira, já marcando como lidas as mensagens recebidas.
 *
 * Marcar lida é escrita feita na renderização da página: é o que acontece
 * quando a pessoa abre a conversa, e a única coluna que ela pode mudar é
 * `read_at` (privilégio de coluna + policy de quem recebe).
 *
 * Devolve `null` quando não há nada entre as duas pessoas — nem mentoria nem
 * mensagem —, e a página responde 404.
 */
export async function abrirConversa(
  meuId: string,
  lado: Lado,
  outroId: string,
  nomePadrao: string,
): Promise<Conversa | null> {
  if (!ehId(outroId)) return null;
  const supabase = await createClient();
  const c = colunas(lado);

  const ultimaMentoria = await comQuemPode(supabase, lado, meuId, outroId);

  const { data, error } = await supabase
    .from("chat_messages")
    .select("id, sender_id, body, read_at, created_at")
    .eq(c.minha, meuId)
    .eq(c.dele, outroId)
    .order("created_at", { ascending: false })
    .limit(LIMITE_DA_CONVERSA);
  if (error !== null) throw new Error(`conversa: ${error.message}`);

  const mensagens = (data ?? [])
    .map((x) => x as Record<string, unknown>)
    .flatMap((l) => {
      const em = instante(l.created_at);
      if (typeof l.id !== "string" || em === null) return [];
      return [
        {
          id: l.id,
          texto: texto(l.body) ?? "",
          em,
          minha: l.sender_id === meuId,
          lidaEm: instante(l.read_at),
        },
      ];
    })
    .reverse();

  if (mensagens.length === 0 && ultimaMentoria.size === 0) return null;

  if (mensagens.some((m) => !m.minha && m.lidaEm === null)) {
    const marcou = await supabase
      .from("chat_messages")
      .update({ read_at: new Date().toISOString() })
      .eq(c.minha, meuId)
      .eq(c.dele, outroId)
      .eq("sender_id", outroId)
      .is("read_at", null);
    if (marcou.error !== null) throw new Error(`marcar lidas: ${marcou.error.message}`);
  }

  const quem = await pessoas(supabase, lado, [outroId], nomePadrao);
  return {
    outro: quem.get(outroId) ?? { id: outroId, nome: nomePadrao, foto: null, detalhe: null },
    mensagens,
    podeEnviar: ultimaMentoria.size > 0,
  };
}
