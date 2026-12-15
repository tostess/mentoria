"use server";

import { refresh } from "next/cache";
import { requireRole } from "@/lib/auth/session";
import {
  dataOpcional,
  falha,
  id,
  opcao,
  sucesso,
  texto,
  textoOpcional,
  validando,
  type FormState,
} from "@/lib/forms";
import { createClient } from "@/lib/supabase/server";
import { LIMITES_DO_PLANO, lerPassos } from "./passos";

/**
 * O que se faz com um plano de ação.
 *
 * Tudo pela sessão de quem age, como o resto: a RLS de `goals` e `goal_steps`
 * é quem garante que o Parceiro só cria plano para quem ele atendeu e só vê o
 * que criou, e que o Profissional só mexe nos dele. Quem criou, de qual
 * mentoria saiu e de qual empresa é o plano são fixados por trigger no banco —
 * nenhum desses vem do formulário.
 *
 * Sem `audit_logs`: a invariante 12 é sobre ação de admin, moderador e RH.
 */

const STATUS = ["active", "done", "dropped"] as const;

/** RLS recusou o insert (42501), ou o update não achou linha visível. */
const SEM_ACESSO = "Esse plano não está disponível para você.";

/**
 * Cria um plano, com os passos de uma vez.
 *
 * O Parceiro cria para uma pessoa que ele atendeu (`para`) e, se quiser, liga
 * o plano à mentoria de onde ele saiu (`sessao`). O Profissional cria para si,
 * e esses dois campos são ignorados.
 */
export async function criarPlanoAcao(_anterior: FormState, form: FormData): Promise<FormState> {
  const sessao = await requireRole("partner", "professional");

  return validando(async () => {
    const titulo = texto(form, "titulo", "o objetivo do plano", LIMITES_DO_PLANO.titulo);
    const descricao = textoOpcional(form, "descricao", LIMITES_DO_PLANO.descricao);
    const prazo = dataOpcional(form, "prazo", "Data");
    const bruto = form.get("passos");
    const passos = lerPassos(typeof bruto === "string" ? bruto : "");

    const ehParceiro = sessao.role === "partner";
    const profissional = ehParceiro ? id(form, "para", "A pessoa") : sessao.userId;
    const daSessao = form.get("sessao");
    const bookingId =
      ehParceiro && typeof daSessao === "string" && daSessao !== "" ? id(form, "sessao", "A mentoria") : null;

    const supabase = await createClient();
    const plano = await supabase
      .from("goals")
      .insert({
        professional_id: profissional,
        title: titulo,
        description: descricao,
        target_date: prazo,
        status: "active",
        booking_id: bookingId,
        created_by: sessao.userId,
      })
      .select("id")
      .single();
    if (plano.error !== null) {
      if (plano.error.code === "42501") {
        return falha(
          ehParceiro
            ? "Só dá para criar plano para quem teve mentoria confirmada com você."
            : SEM_ACESSO,
        );
      }
      throw new Error(`criar plano: ${plano.error.message}`);
    }

    if (passos.length > 0) {
      const goalId = (plano.data as { id: string }).id;
      const inseriu = await supabase.from("goal_steps").insert(
        passos.map((p, i) => ({ goal_id: goalId, text: p, position: i, created_by: sessao.userId })),
      );
      if (inseriu.error !== null) throw new Error(`passos do plano: ${inseriu.error.message}`);
    }

    refresh();
    return sucesso(
      passos.length === 0
        ? "Plano criado. Acrescente os passos quando quiser."
        : `Plano criado com ${passos.length} ${passos.length === 1 ? "passo" : "passos"}.`,
    );
  });
}

/** Em andamento, concluído ou deixado de lado. Só o dono do plano muda. */
export async function mudarStatusDoPlanoAcao(_anterior: FormState, form: FormData): Promise<FormState> {
  await requireRole("professional");

  return validando(async () => {
    const plano = id(form, "plano", "O plano");
    const novo = opcao(form, "status", "a situação do plano", STATUS);

    const supabase = await createClient();
    const { data, error } = await supabase
      .from("goals")
      .update({ status: novo, updated_at: new Date().toISOString() })
      .eq("id", plano)
      .select("id");
    if (error !== null) throw new Error(`situação do plano: ${error.message}`);
    if ((data ?? []).length === 0) return falha(SEM_ACESSO);

    refresh();
    return sucesso(
      novo === "done" ? "Plano concluído." : novo === "dropped" ? "Plano deixado de lado." : "Plano reaberto.",
    );
  });
}

/** Marca ou desmarca um passo como feito. Só o dono do plano. */
export async function marcarPassoAcao(_anterior: FormState, form: FormData): Promise<FormState> {
  await requireRole("professional");

  return validando(async () => {
    const passo = id(form, "passo", "O passo");
    const feito = form.get("feito") === "1";

    const supabase = await createClient();
    const { data, error } = await supabase
      .from("goal_steps")
      .update({ done_at: feito ? new Date().toISOString() : null })
      .eq("id", passo)
      .select("id");
    if (error !== null) throw new Error(`marcar passo: ${error.message}`);
    if ((data ?? []).length === 0) return falha(SEM_ACESSO);

    refresh();
    return sucesso(feito ? "Passo feito." : "Passo reaberto.");
  });
}

/**
 * Acrescenta um passo no fim do plano. O dono pode; o Parceiro que criou o
 * plano também (a policy dele só deixa entrar passo ainda não feito).
 */
export async function acrescentarPassoAcao(_anterior: FormState, form: FormData): Promise<FormState> {
  const sessao = await requireRole("partner", "professional");

  return validando(async () => {
    const plano = id(form, "plano", "O plano");
    const passo = texto(form, "texto", "o passo", LIMITES_DO_PLANO.passo);

    const supabase = await createClient();
    const ultimo = await supabase
      .from("goal_steps")
      .select("position")
      .eq("goal_id", plano)
      .order("position", { ascending: false })
      .limit(1);
    if (ultimo.error !== null) throw new Error(`posição do passo: ${ultimo.error.message}`);
    const posicao = ((ultimo.data?.[0] as { position?: number } | undefined)?.position ?? -1) + 1;

    const { error } = await supabase
      .from("goal_steps")
      .insert({ goal_id: plano, text: passo, position: posicao, created_by: sessao.userId });
    if (error !== null) {
      if (error.code === "42501") return falha(SEM_ACESSO);
      throw new Error(`acrescentar passo: ${error.message}`);
    }

    refresh();
    return sucesso("Passo acrescentado.");
  });
}

/** Tira um passo do plano. Só o dono. */
export async function removerPassoAcao(_anterior: FormState, form: FormData): Promise<FormState> {
  await requireRole("professional");

  return validando(async () => {
    const passo = id(form, "passo", "O passo");

    const supabase = await createClient();
    const { data, error } = await supabase.from("goal_steps").delete().eq("id", passo).select("id");
    if (error !== null) throw new Error(`remover passo: ${error.message}`);
    if ((data ?? []).length === 0) return falha(SEM_ACESSO);

    refresh();
    return sucesso("Passo removido.");
  });
}
