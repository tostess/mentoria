import "server-only";

import { createClient } from "@/lib/supabase/server";

/**
 * Planos de ação, lidos **pela sessão de quem abre**.
 *
 * O plano é do Profissional (`goals_own`): ele vê, muda e cria os dele. O
 * Parceiro vê só os que ele mesmo criou, para quem ele atendeu — e nada além
 * disso. A RH não lê nenhum (invariante 10).
 */

export type StatusDoPlano = "active" | "done" | "dropped";

export type Passo = { id: string; texto: string; feitoEm: Date | null };

export type Plano = {
  id: string;
  titulo: string;
  descricao: string | null;
  status: StatusDoPlano;
  /** `YYYY-MM-DD`, como está no banco. */
  prazo: string | null;
  criadoEm: Date;
  /** Quem criou, quando não foi a própria pessoa que está lendo. */
  criadoPor: { id: string; nome: string; foto: string | null } | null;
  /** A mentoria de onde o plano saiu, se saiu de uma. */
  sessao: { id: string; inicio: Date } | null;
  passos: Passo[];
};

type Cliente = Awaited<ReturnType<typeof createClient>>;

function texto(valor: unknown): string | null {
  return typeof valor === "string" && valor.trim() !== "" ? valor : null;
}

function instante(valor: unknown): Date | null {
  if (typeof valor !== "string") return null;
  const d = new Date(valor);
  return Number.isNaN(d.getTime()) ? null : d;
}

function status(valor: unknown): StatusDoPlano {
  return valor === "done" || valor === "dropped" ? valor : "active";
}

const COLUNAS = "id, title, description, status, target_date, created_at, created_by, booking_id, professional_id";

async function montar(
  supabase: Cliente,
  linhas: Record<string, unknown>[],
  meuId: string,
  nomePadrao: string,
): Promise<Plano[]> {
  const ids = linhas.map((l) => l.id).filter((v): v is string => typeof v === "string");
  if (ids.length === 0) return [];

  const passos = new Map<string, Passo[]>();
  const p = await supabase
    .from("goal_steps")
    .select("id, goal_id, text, done_at, position, created_at")
    .in("goal_id", ids)
    .order("position", { ascending: true })
    .order("created_at", { ascending: true });
  if (p.error !== null) throw new Error(`passos: ${p.error.message}`);
  for (const l of (p.data ?? []).map((x) => x as Record<string, unknown>)) {
    if (typeof l.id !== "string" || typeof l.goal_id !== "string") continue;
    const lista = passos.get(l.goal_id) ?? [];
    lista.push({ id: l.id, texto: texto(l.text) ?? "", feitoEm: instante(l.done_at) });
    passos.set(l.goal_id, lista);
  }

  const autores = [
    ...new Set(
      linhas
        .map((l) => l.created_by)
        .filter((v): v is string => typeof v === "string" && v !== meuId),
    ),
  ];
  const nomes = new Map<string, { nome: string; foto: string | null }>();
  if (autores.length > 0) {
    const a = await supabase.from("profiles").select("id, name, photo_url").in("id", autores);
    if (a.error !== null) throw new Error(`quem criou: ${a.error.message}`);
    for (const l of (a.data ?? []).map((x) => x as Record<string, unknown>)) {
      if (typeof l.id === "string") nomes.set(l.id, { nome: texto(l.name) ?? nomePadrao, foto: texto(l.photo_url) });
    }
  }

  const sessoes = [...new Set(linhas.map((l) => l.booking_id).filter((v): v is string => typeof v === "string"))];
  const inicios = new Map<string, Date>();
  if (sessoes.length > 0) {
    const b = await supabase.from("bookings").select("id, start_at").in("id", sessoes);
    if (b.error !== null) throw new Error(`sessões dos planos: ${b.error.message}`);
    for (const l of (b.data ?? []).map((x) => x as Record<string, unknown>)) {
      const inicio = instante(l.start_at);
      if (typeof l.id === "string" && inicio !== null) inicios.set(l.id, inicio);
    }
  }

  return linhas.flatMap((l) => {
    const criadoEm = instante(l.created_at);
    if (typeof l.id !== "string" || criadoEm === null) return [];
    const autor = typeof l.created_by === "string" && l.created_by !== meuId ? l.created_by : null;
    const sessao = typeof l.booking_id === "string" ? l.booking_id : null;
    const inicio = sessao !== null ? inicios.get(sessao) : undefined;
    return [
      {
        id: l.id,
        titulo: texto(l.title) ?? "",
        descricao: texto(l.description),
        status: status(l.status),
        prazo: texto(l.target_date),
        criadoEm,
        criadoPor:
          autor === null
            ? null
            : { id: autor, ...(nomes.get(autor) ?? { nome: nomePadrao, foto: null }) },
        sessao: sessao !== null && inicio !== undefined ? { id: sessao, inicio } : null,
        passos: passos.get(l.id) ?? [],
      },
    ];
  });
}

/** Os planos do próprio Profissional, os que ele criou e os que recebeu. */
export async function listarMeusPlanos(meuId: string, nomeDoParceiro: string): Promise<Plano[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("goals")
    .select(COLUNAS)
    .eq("professional_id", meuId)
    .order("created_at", { ascending: false })
    .limit(200);
  if (error !== null) throw new Error(`planos: ${error.message}`);
  return montar(supabase, (data ?? []).map((x) => x as Record<string, unknown>), meuId, nomeDoParceiro);
}

/** Os planos que o Parceiro criou para uma pessoa que ele atendeu. */
export async function listarPlanosQueCriei(
  parceiroId: string,
  profissionalId: string,
  nomePadrao: string,
): Promise<Plano[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("goals")
    .select(COLUNAS)
    .eq("created_by", parceiroId)
    .eq("professional_id", profissionalId)
    .order("created_at", { ascending: false })
    .limit(100);
  if (error !== null) throw new Error(`planos criados: ${error.message}`);
  return montar(supabase, (data ?? []).map((x) => x as Record<string, unknown>), parceiroId, nomePadrao);
}

/**
 * As mentorias confirmadas ou feitas entre o Parceiro e a pessoa — as que podem
 * dar origem a um plano. Mais recentes primeiro.
 */
export async function mentoriasComAPessoa(
  parceiroId: string,
  profissionalId: string,
): Promise<{ id: string; inicio: Date }[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("bookings")
    .select("id, start_at")
    .eq("partner_id", parceiroId)
    .eq("professional_id", profissionalId)
    .in("status", ["confirmed", "done"])
    .order("start_at", { ascending: false })
    .limit(30);
  if (error !== null) throw new Error(`mentorias: ${error.message}`);
  return (data ?? []).flatMap((x) => {
    const l = x as Record<string, unknown>;
    const inicio = instante(l.start_at);
    return typeof l.id === "string" && inicio !== null ? [{ id: l.id, inicio }] : [];
  });
}
