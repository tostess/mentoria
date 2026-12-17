import "server-only";

import { createClient } from "@/lib/supabase/server";
import { COMPARTILHAMENTO_PADRAO, ehCompartilhamento, sugestaoDosPlanos, type ResumoLido } from "./regras";

/**
 * Resumos de sessão, lidos **pela sessão de quem abre**. A RLS de
 * `session_summaries` decide: o Profissional lê os dele; o Parceiro, só o que
 * foi compartilhado com ele. O RH e a operadora não leem (invariante 10).
 */

const COLUNAS = "booking_id, professional_id, partner_id, session_start_at, agreed, next_steps, sharing, updated_at";

function texto(valor: unknown): string | null {
  return typeof valor === "string" && valor.trim() !== "" ? valor : null;
}

function instante(valor: unknown): Date | null {
  if (typeof valor !== "string") return null;
  const d = new Date(valor);
  return Number.isNaN(d.getTime()) ? null : d;
}

function ler(linha: Record<string, unknown>): ResumoLido | null {
  const sessaoEm = instante(linha.session_start_at);
  if (
    typeof linha.booking_id !== "string" ||
    typeof linha.professional_id !== "string" ||
    typeof linha.partner_id !== "string" ||
    sessaoEm === null
  ) {
    return null;
  }
  return {
    bookingId: linha.booking_id,
    professionalId: linha.professional_id,
    partnerId: linha.partner_id,
    sessaoEm,
    combinado: texto(linha.agreed),
    proximosPassos: texto(linha.next_steps),
    compartilhamento: ehCompartilhamento(linha.sharing) ? linha.sharing : COMPARTILHAMENTO_PADRAO,
    atualizadoEm: instante(linha.updated_at) ?? sessaoEm,
  };
}

/** Os resumos do próprio Profissional, por sessão. */
export async function resumosDoProfissional(userId: string): Promise<Map<string, ResumoLido>> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("session_summaries")
    .select(COLUNAS)
    .eq("professional_id", userId)
    .order("session_start_at", { ascending: false })
    .limit(200);
  if (error !== null) throw new Error(`resumos: ${error.message}`);
  const mapa = new Map<string, ResumoLido>();
  for (const l of (data ?? []).map((x) => x as Record<string, unknown>)) {
    const r = ler(l);
    if (r !== null) mapa.set(r.bookingId, r);
  }
  return mapa;
}

/** O resumo de uma sessão, se a pessoa já escreveu. */
export async function resumoDaSessao(bookingId: string, userId: string): Promise<ResumoLido | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("session_summaries")
    .select(COLUNAS)
    .eq("booking_id", bookingId)
    .eq("professional_id", userId)
    .maybeSingle();
  if (error !== null) throw new Error(`resumo: ${error.message}`);
  return data === null ? null : ler(data as Record<string, unknown>);
}

/**
 * Sugestão de "o que vou fazer" a partir dos planos de ação ligados a esta
 * sessão — pela RLS do dono do plano (`goals_own`).
 */
export async function sugestaoDaSessao(bookingId: string): Promise<string> {
  const supabase = await createClient();
  const planos = await supabase.from("goals").select("id, title").eq("booking_id", bookingId).eq("status", "active");
  if (planos.error !== null) throw new Error(`planos da sessão: ${planos.error.message}`);
  const linhas = (planos.data ?? []).map((x) => x as Record<string, unknown>);
  const ids = linhas.map((l) => l.id).filter((v): v is string => typeof v === "string");
  if (ids.length === 0) return "";

  const passos = await supabase
    .from("goal_steps")
    .select("goal_id, text, done_at, position")
    .in("goal_id", ids)
    .order("position", { ascending: true });
  if (passos.error !== null) throw new Error(`passos da sessão: ${passos.error.message}`);
  const porPlano = new Map<string, { texto: string; feito: boolean }[]>();
  for (const p of (passos.data ?? []).map((x) => x as Record<string, unknown>)) {
    if (typeof p.goal_id !== "string") continue;
    const lista = porPlano.get(p.goal_id) ?? [];
    lista.push({ texto: texto(p.text) ?? "", feito: p.done_at !== null && p.done_at !== undefined });
    porPlano.set(p.goal_id, lista);
  }

  return sugestaoDosPlanos(
    linhas.flatMap((l) =>
      typeof l.id === "string" ? [{ titulo: texto(l.title) ?? "", passos: porPlano.get(l.id) ?? [] }] : [],
    ),
  );
}

/**
 * Para o Parceiro: os resumos que os Profissionais compartilharam com ele. A
 * RLS devolve só o que ele pode ler — os dele com `same_partner` ou
 * `next_partner`, e os de outro Parceiro quando ele é o da sessão seguinte.
 */
export async function resumosCompartilhados(professionalIds: readonly string[]): Promise<ResumoLido[]> {
  const ids = [...new Set(professionalIds)];
  if (ids.length === 0) return [];
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("session_summaries")
    .select(COLUNAS)
    .in("professional_id", ids)
    .neq("sharing", "private")
    .order("session_start_at", { ascending: false })
    .limit(300);
  if (error !== null) throw new Error(`resumos compartilhados: ${error.message}`);
  return (data ?? []).flatMap((x) => {
    const r = ler(x as Record<string, unknown>);
    return r === null ? [] : [r];
  });
}
