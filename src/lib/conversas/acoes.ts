"use server";

import { refresh } from "next/cache";
import { after } from "next/server";
import { requireRole } from "@/lib/auth/session";
import { falha, id, sucesso, texto, validando, type FormState } from "@/lib/forms";
import { avisarEmSegundoPlano } from "@/lib/email/segundo-plano";
import { avisarMensagemNova } from "@/lib/email/avisos";
import { createClient } from "@/lib/supabase/server";
import { LIMITE_DA_MENSAGEM } from "./limites";

/**
 * Manda uma mensagem para a outra ponta da mentoria.
 *
 * Quem envia vem do JWT, nunca do formulário: a tela manda só **para quem**.
 * O lado (Parceiro ou Profissional) também vem da sessão e decide em qual
 * coluna cada um entra. Se não há mentoria confirmada entre os dois, a policy
 * de insert recusa — e a mensagem para a pessoa diz isso, em vez de um erro de
 * banco.
 */
export async function enviarMensagemAcao(_anterior: FormState, form: FormData): Promise<FormState> {
  const sessao = await requireRole("partner", "professional");

  return validando(async () => {
    const para = id(form, "para", "A pessoa");
    const corpo = texto(form, "texto", "a mensagem", LIMITE_DA_MENSAGEM);
    if (para === sessao.userId) return falha("Escolha outra pessoa.");

    const dupla =
      sessao.role === "partner"
        ? { partner_id: sessao.userId, professional_id: para }
        : { partner_id: para, professional_id: sessao.userId };

    const supabase = await createClient();
    const { error } = await supabase
      .from("chat_messages")
      .insert({ ...dupla, sender_id: sessao.userId, body: corpo });

    if (error !== null) {
      // 42501: a RLS recusou — não há mentoria confirmada entre os dois.
      if (error.code === "42501") {
        return falha("A conversa abre quando há uma mentoria confirmada entre vocês.");
      }
      throw new Error(`enviar mensagem: ${error.message}`);
    }

    // B5: o aviso por e-mail sai depois da resposta; falhar nele não desfaz a mensagem.
    const remetenteId = sessao.userId;
    after(() => avisarEmSegundoPlano("mensagem_nova", () => avisarMensagemNova({ remetenteId, destinatarioId: para })));

    refresh();
    return sucesso("Mensagem enviada.");
  });
}
