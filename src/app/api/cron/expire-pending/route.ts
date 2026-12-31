import { registrandoRodada } from "@/lib/cron/rodadas";
import { autorizarCron } from "@/lib/cron/guarda";
import { loadAppConfigEstrito } from "@/lib/config/load";
import { statusDaRodada } from "@/lib/cron/resposta";
import { expirarPendentes } from "@/lib/bookings";

/**
 * `expire-pending` — de hora em hora.
 *
 * Pedido sem resposta em `pending_expires_hours`, ou cujo horário já chegou,
 * vira `expired` e a ficha volta. Idempotente pela trava da sessão e pela chave
 * `refund_{bookingId}` (invariante 16): rodar de novo não estorna duas vezes, e
 * é a mesma chave da recusa do Parceiro, então os dois caminhos não se somam.
 *
 * `GET` porque é o que a Vercel Cron dispara; a segurança é do segredo e da chave.
 */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Uma transação por sessão, sequencial — a conexão de runtime é `max: 1`. */
export const maxDuration = 60;

async function rodar(request: Request): Promise<Response> {
  const recusa = autorizarCron(request);
  if (recusa !== null) return recusa;

  const comecou = Date.now();
  try {
    const config = await loadAppConfigEstrito();
    const resultado = await expirarPendentes(new Date(), config);
    const status = statusDaRodada({
      sucessos: resultado.feitas + resultado.jaResolvidas,
      erros: resultado.erros.length,
    });

    console.log(
      `[expire-pending] ${resultado.feitas} expiradas, ${resultado.jaResolvidas} já resolvidas, ` +
        `${resultado.erros.length} erros, ${Date.now() - comecou}ms`,
    );

    // 207 quando parte falhou; 500 quando só houve falha (ver `lib/cron/resposta.ts`).
    return Response.json(
      { ok: status === 200, ms: Date.now() - comecou, ...resultado },
      { status, headers: { "cache-control": "no-store" } },
    );
  } catch (erro) {
    console.error("[expire-pending] rodada abortada:", erro instanceof Error ? erro.message : erro);
    return Response.json(
      { ok: false, erro: "rodada abortada" },
      { status: 500, headers: { "cache-control": "no-store" } },
    );
  }
}

/** Grava quando rodou e como terminou, para o painel de status (`/admin/status`). */
export const GET = registrandoRodada("expire-pending", rodar);
