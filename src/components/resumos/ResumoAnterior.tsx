import { Icone } from "@/components/ui/Icone";
import { diaEMes } from "@/lib/formato";
import type { ResumoLido } from "@/lib/resumos/regras";

/**
 * O resumo da sessão anterior, do lado do Parceiro, antes da próxima conversa.
 * Fechado por padrão (`<details>`), para não empurrar a agenda para baixo; o
 * Parceiro abre quando vai se preparar.
 *
 * Quando a sessão anterior foi com outro Parceiro, não se diz com quem: o
 * Profissional escolheu levar o resumo, não o nome de quem o atendeu.
 */
export function ResumoAnterior({
  resumo,
  parceiroId,
  primeiroNome,
  fuso,
  termoSessao,
}: {
  resumo: ResumoLido;
  /** Quem está lendo. */
  parceiroId: string;
  primeiroNome: string;
  fuso: string;
  termoSessao: string;
}) {
  const comVoce = resumo.partnerId === parceiroId;
  return (
    <details className="group mt-1 w-full rounded-[10px] text-left border border-line bg-mist px-3 py-2 text-[13px]">
      <summary className="flex min-h-9 cursor-pointer list-none items-center gap-1.5 font-medium text-ink">
        <Icone nome="history" tamanho={14} className="text-accent" />
        Resumo da última {termoSessao} de {primeiroNome}
        <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-stone">
          {diaEMes(resumo.sessaoEm, fuso)}
          {comVoce ? " · com você" : ""}
        </span>
      </summary>
      <div className="mt-2 flex flex-col gap-2 pb-1 text-stone-dark">
        {resumo.combinado && (
          <div>
            <p className="font-mono text-[9.5px] uppercase tracking-[0.12em] text-stone">O que ficou combinado</p>
            <p className="whitespace-pre-line">{resumo.combinado}</p>
          </div>
        )}
        {resumo.proximosPassos && (
          <div>
            <p className="font-mono text-[9.5px] uppercase tracking-[0.12em] text-stone">
              O que {primeiroNome} ia fazer
            </p>
            <p className="whitespace-pre-line">{resumo.proximosPassos}</p>
          </div>
        )}
        <p className="text-[11.5px] text-stone">{primeiroNome} escolheu compartilhar este resumo com você.</p>
      </div>
    </details>
  );
}
