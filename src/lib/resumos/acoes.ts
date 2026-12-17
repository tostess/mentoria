"use server";

import { refresh } from "next/cache";
import { requireRole } from "@/lib/auth/session";
import { loadAppConfig } from "@/lib/config/load";
import { falha, id, opcao, sucesso, textoOpcional, validando, type FormState } from "@/lib/forms";
import { createClient } from "@/lib/supabase/server";
import { COMPARTILHAMENTOS, LIMITE_DO_RESUMO } from "./regras";

/**
 * Escrever e mudar o resumo de uma sessão. Só o Profissional, pela
 * sessão dele: a RLS (`session_summaries_do_profissional`) e o trigger
 * `resumo_da_sessao` garantem que a sessão é dele, que já começou, e copiam
 * empresa, Parceiro e data da própria sessão — nada disso vem do formulário.
 *
 * Sem `audit_logs`: a invariante 12 é sobre ação de admin, moderador e RH.
 */


export async function salvarResumoAcao(_anterior: FormState, form: FormData): Promise<FormState> {
  const sessao = await requireRole("professional");
  const t = (await loadAppConfig()).terms;
  const semAcesso = `Essa ${t.session} não está disponível para resumo.`;

  return validando(async () => {
    const bookingId = id(form, "sessao", `A ${t.session}`);
    const combinado = textoOpcional(form, "combinado", LIMITE_DO_RESUMO);
    const proximos = textoOpcional(form, "proximos", LIMITE_DO_RESUMO);
    const compartilhar = opcao(form, "compartilhar", "com quem compartilhar", COMPARTILHAMENTOS);
    if (combinado === null && proximos === null) {
      return falha("Escreva o que ficou combinado ou o que você vai fazer.");
    }

    const supabase = await createClient();
    const existente = await supabase
      .from("session_summaries")
      .select("id")
      .eq("booking_id", bookingId)
      .eq("professional_id", sessao.userId)
      .maybeSingle();
    if (existente.error !== null) throw new Error(`resumo: ${existente.error.message}`);

    const campos = { agreed: combinado, next_steps: proximos, sharing: compartilhar };
    if (existente.data !== null) {
      const { data, error } = await supabase
        .from("session_summaries")
        .update(campos)
        .eq("booking_id", bookingId)
        .eq("professional_id", sessao.userId)
        .select("id");
      if (error !== null) throw new Error(`atualizar resumo: ${error.message}`);
      if ((data ?? []).length === 0) return falha(semAcesso);
    } else {
      const { error } = await supabase
        .from("session_summaries")
        .insert({ booking_id: bookingId, professional_id: sessao.userId, ...campos });
      if (error !== null) {
        if (error.code === "42501") return falha(semAcesso);
        throw new Error(`criar resumo: ${error.message}`);
      }
    }

    refresh();
    return sucesso(
      compartilhar === "next_partner"
        ? `Resumo salvo. Ele vai para quem atender você na próxima ${t.session}.`
        : compartilhar === "same_partner"
          ? `Resumo salvo. Só quem atendeu você nesta ${t.session} lê, se vocês se encontrarem de novo.`
          : "Resumo salvo. Só você lê.",
    );
  });
}
