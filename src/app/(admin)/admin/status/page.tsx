import type { Metadata } from "next";
import { PageHeader } from "@/components/shell/PageHeader";
import { ButtonLink } from "@/components/ui/ButtonLink";
import { Card } from "@/components/ui/Card";
import { Pill, type PillVariant } from "@/components/ui/Pill";
import { requireRole } from "@/lib/auth/session";
import { loadTerms } from "@/lib/config/load";
import { hora } from "@/lib/formato";
import {
  agruparPartes,
  resumirPainel,
  ROTULO_DO_ESTADO,
  ROTULO_DO_GRUPO,
  type Estado,
} from "@/lib/status/regras";
import { verificarStatus } from "@/lib/status/verificar";

export const metadata: Metadata = { title: "Status do app" };
export const dynamic = "force-dynamic";

/** As medições têm tempo limite de 6 s cada; a página inteira cabe folgada. */
export const maxDuration = 30;

const PILL: Record<Estado, PillVariant> = {
  ok: "on",
  atencao: "wait",
  fora: "bad",
  desconhecido: "neutral",
};

const PONTO: Record<Estado, string> = {
  ok: "bg-success",
  atencao: "bg-gold",
  fora: "bg-danger",
  desconhecido: "bg-off",
};

const FAIXA: Record<Estado, string> = {
  ok: "border-success-line bg-success-soft text-success",
  atencao: "border-gold-line bg-gold-soft text-gold-text",
  fora: "border-danger-line bg-danger-soft text-danger",
  desconhecido: "border-line bg-mist text-stone",
};

/**
 * Status do app (31/12/2026, pedido do João): cada parte importante do
 * Mentoria, se está funcionando, com ponto de atenção ou fora do ar.
 *
 * Mede na hora em que a página abre (nada fica guardado além da última rodada
 * de cada cron). Só leitura: não cria sala, não envia e-mail, não lê conversa.
 * Regras em `lib/status/regras.ts`; medições em `lib/status/verificar.ts`.
 */
export default async function Page() {
  await requireRole("admin", "moderator");
  const t = await loadTerms();
  const painel = await verificarStatus(t);
  const resumo = resumirPainel(painel.partes);
  const grupos = agruparPartes(painel.partes);

  return (
    <>
      <PageHeader
        eyebrow={t.admin}
        title="Status do app"
        description="Cada parte importante do app, conferida agora: funcionando, com ponto de atenção ou fora do ar."
        actions={
          <ButtonLink href="/admin/status" variant="ghost" size="sm">
            Conferir de novo
          </ButtonLink>
        }
      />

      <div
        className={`mb-[18px] flex flex-wrap items-center justify-between gap-3 rounded-[14px] border px-5 py-4 ${FAIXA[resumo.estado]}`}
        role="status"
      >
        <p className="flex items-center gap-2.5 text-[17px] font-semibold">
          <span className={`inline-block size-2.5 rounded-full ${PONTO[resumo.estado]}`} aria-hidden />
          {resumo.titulo}
        </p>
        <p className="text-[12.5px] opacity-80">Conferido às {hora(painel.verificadoEm)}</p>
      </div>

      <div className="grid grid-cols-1 items-start gap-[18px] lg:grid-cols-2">
        {grupos.map(({ grupo, partes }) => (
          <Card key={grupo} title={ROTULO_DO_GRUPO[grupo]}>
            <ul className="flex flex-col divide-y divide-line">
              {partes.map((p) => (
                <li key={p.id} className="flex gap-3 py-3 first:pt-0 last:pb-0">
                  <span
                    className={`mt-[6px] inline-block size-2 shrink-0 rounded-full ${PONTO[p.estado]}`}
                    aria-hidden
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                      <p className="text-[14px] font-medium text-ink">{p.nome}</p>
                      <Pill variant={PILL[p.estado]}>{ROTULO_DO_ESTADO[p.estado]}</Pill>
                    </div>
                    <p className="mt-1 text-[13px] leading-[1.5] text-stone">{p.resumo}</p>
                    {p.detalhe && <p className="mt-1 font-mono text-[11px] text-faint">{p.detalhe}</p>}
                  </div>
                </li>
              ))}
            </ul>
          </Card>
        ))}
      </div>

      <p className="mt-6 font-mono text-[11px] text-faint">
        {[
          painel.versao.ambiente && `ambiente ${painel.versao.ambiente}`,
          painel.versao.commit && `versão ${painel.versao.commit}`,
          painel.modoDaConexao && `conexão ${painel.modoDaConexao}`,
        ]
          .filter(Boolean)
          .join(" · ")}
      </p>
    </>
  );
}
