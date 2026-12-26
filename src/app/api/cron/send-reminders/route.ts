import { autorizarCron } from "@/lib/cron/guarda";
import { enviarLembretes } from "@/lib/email/lembretes";

/**
 * `send-reminders` — a cada 15 min (etapa 1).
 *
 * Lembretes de 24 h e 1 h antes da sessão confirmada, para o Parceiro e o
 * Profissional, respeitando `notif_prefs.email`. Idempotente pela chave
 * `reminder24_{bookingId}_{userId}` / `reminder1_…` em `notifications`
 * (invariante 16).
 *
 * Sem `RESEND_API_KEY` e `EMAIL_FROM` responde 200 com `desligado: true` e não
 * toca no banco: o cron pode ir para a produção antes do domínio existir.
 */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(request: Request) {
  const recusa = autorizarCron(request);
  if (recusa !== null) return recusa;

  const comecou = Date.now();
  try {
    const resultado = await enviarLembretes(new Date());
    const houveErro = resultado.falhas > 0;

    console.log(
      resultado.desligado
        ? `[send-reminders] e-mail desligado (${resultado.motivo})`
        : `[send-reminders] ${resultado.sessoes} sessões, ${resultado.enviados} enviados, ` +
            `${resultado.repetidos} repetidos, ${resultado.semPermissao} sem permissão, ` +
            `${resultado.falhas} falhas, ${Date.now() - comecou}ms`,
    );

    return Response.json(
      { ok: !houveErro, ms: Date.now() - comecou, ...resultado },
      { status: houveErro ? 207 : 200, headers: { "cache-control": "no-store" } },
    );
  } catch (erro) {
    console.error("[send-reminders] rodada abortada:", erro instanceof Error ? erro.message : erro);
    return Response.json(
      { ok: false, erro: "rodada abortada" },
      { status: 500, headers: { "cache-control": "no-store" } },
    );
  }
}
