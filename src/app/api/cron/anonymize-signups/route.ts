import { registrandoRodada } from "@/lib/cron/rodadas";
import { autorizarCron } from "@/lib/cron/guarda";
import { limparRecusados } from "@/lib/cadastro";
import { statusDaRodada } from "@/lib/cron/resposta";

/**
 * `anonymize-signups` — uma vez por dia.
 *
 * Duas limpezas do cadastro self-service (A3), as duas idempotentes:
 *
 * 1. Apaga o login de pedido recusado que a recusa não conseguiu apagar (a
 *    chamada ao servidor de auth vem depois do commit e pode falhar).
 * 2. Anonimiza o pedido recusado há mais de 90 dias (LGPD): a linha fica, sem
 *    nome, contato nem o que a pessoa escreveu, e ganha `anonymized_at`.
 *
 * `GET` porque é o que a Vercel Cron dispara; a segurança é do segredo.
 */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const maxDuration = 60;

async function rodar(request: Request): Promise<Response> {
  const recusa = autorizarCron(request);
  if (recusa !== null) return recusa;

  const comecou = Date.now();
  try {
    const resultado = await limparRecusados(new Date());
    const status = statusDaRodada({
      sucessos: resultado.loginsApagados + resultado.anonimizados,
      erros: resultado.loginsComErro,
    });

    console.log(
      `[anonymize-signups] ${resultado.loginsApagados} logins apagados, ` +
        `${resultado.loginsComErro} com erro, ${resultado.anonimizados} anonimizados, ` +
        `${Date.now() - comecou}ms`,
    );

    // 207 quando parte falhou; 500 quando só houve falha (ver `lib/cron/resposta.ts`).
    return Response.json(
      { ok: status === 200, ms: Date.now() - comecou, ...resultado },
      { status, headers: { "cache-control": "no-store" } },
    );
  } catch (erro) {
    console.error("[anonymize-signups] rodada abortada:", erro instanceof Error ? erro.message : erro);
    return Response.json(
      { ok: false, erro: "rodada abortada" },
      { status: 500, headers: { "cache-control": "no-store" } },
    );
  }
}

/** Grava quando rodou e como terminou, para o painel de status (`/admin/status`). */
export const GET = registrandoRodada("anonymize-signups", rodar);
