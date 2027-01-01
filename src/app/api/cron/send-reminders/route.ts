import { autorizarCron } from "@/lib/cron/guarda";
import { statusDaRodada } from "@/lib/cron/resposta";
import { registrandoRodada } from "@/lib/cron/rodadas";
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

async function rodar(request: Request): Promise<Response> {
  const recusa = autorizarCron(request);
  if (recusa !== null) return recusa;

  const comecou = Date.now();
  try {
    const resultado = await enviarLembretes(new Date());
    const status = statusDaRodada({
      sucessos: resultado.enviados + resultado.repetidos + resultado.semPermissao,
      erros: resultado.falhas,
    });

    console.log(
      resultado.desligado
        ? `[send-reminders] e-mail desligado (${resultado.motivo})`
        : `[send-reminders] ${resultado.sessoes} sessões, ${resultado.enviados} enviados, ` +
            `${resultado.repetidos} repetidos, ${resultado.semPermissao} sem permissão, ` +
            `${resultado.falhas} falhas, ${Date.now() - comecou}ms`,
    );

    // 207 quando parte falhou; 500 quando só houve falha (ver `lib/cron/resposta.ts`).
    return Response.json(
      { ok: status === 200, ms: Date.now() - comecou, ...resultado },
      { status, headers: { "cache-control": "no-store" } },
    );
  } catch (erro) {
    console.error("[send-reminders] rodada abortada:", erro instanceof Error ? erro.message : erro);
    return Response.json(
      { ok: false, erro: "rodada abortada" },
      { status: 500, headers: { "cache-control": "no-store" } },
    );
  }
}

/** Grava quando rodou e como terminou, para o painel de status (`/admin/status`). */
export const GET = registrandoRodada("send-reminders", rodar);
