"use client";

import { Button } from "@/components/ui/Button";
import { CONTROLE, Field, ROTULO } from "@/components/ui/Field";
import { FormFeedback } from "@/components/ui/FormFeedback";
import { useEnvioSemReset } from "@/components/ui/useEnvioSemReset";
import { useTerms } from "@/components/config/TermsProvider";
import { salvarResumoAcao } from "@/lib/resumos/acoes";
import {
  COMPARTILHAMENTO_PADRAO,
  LIMITE_DO_RESUMO,
  opcoesDeCompartilhamento,
  type Compartilhamento,
} from "@/lib/resumos/regras";

/**
 * O resumo da sessão, escrito pelo Profissional: o que ficou combinado, o que
 * ele vai fazer e — a pergunta que importa — se leva o resumo para o próximo
 * Parceiro. Serve na tela de fim da sessão e na página do resumo, na agenda.
 */
export function ResumoDaSessaoForm({
  bookingId,
  nomeDoParceiro,
  combinado,
  proximos,
  compartilhamento,
  sugestao,
}: {
  bookingId: string;
  /** Primeiro nome de quem atendeu nesta sessão. */
  nomeDoParceiro: string;
  combinado: string | null;
  proximos: string | null;
  compartilhamento: Compartilhamento | null;
  /** Texto inicial de "o que vou fazer", dos planos desta sessão, quando ainda não há resumo. */
  sugestao?: string;
}) {
  const t = useTerms();
  const [estado, aoEnviar, enviando] = useEnvioSemReset(salvarResumoAcao);
  const opcoes = opcoesDeCompartilhamento(nomeDoParceiro, t.partner);
  const escolhido = compartilhamento ?? COMPARTILHAMENTO_PADRAO;

  return (
    <form onSubmit={aoEnviar} className="flex w-full flex-col gap-3.5 text-left">
      <input type="hidden" name="sessao" value={bookingId} />

      <Field htmlFor={`resumo-combinado-${bookingId}`} label="O que ficou combinado">
        <textarea
          id={`resumo-combinado-${bookingId}`}
          name="combinado"
          rows={3}
          maxLength={LIMITE_DO_RESUMO}
          disabled={enviando}
          defaultValue={combinado ?? ""}
          placeholder="Ex.: focar na conversa com o gestor antes de pedir a promoção"
          className={`${CONTROLE} resize-y`}
        />
      </Field>

      <Field
        htmlFor={`resumo-proximos-${bookingId}`}
        label="O que eu vou fazer"
        hint={sugestao && proximos === null ? "Já trouxemos os planos de ação desta conversa. Ajuste à vontade." : undefined}
      >
        <textarea
          id={`resumo-proximos-${bookingId}`}
          name="proximos"
          rows={3}
          maxLength={LIMITE_DO_RESUMO}
          disabled={enviando}
          defaultValue={proximos ?? sugestao ?? ""}
          placeholder={"Listar as entregas do semestre\nPedir feedback a dois colegas"}
          className={`${CONTROLE} resize-y`}
        />
      </Field>

      <fieldset className="flex flex-col gap-2" disabled={enviando}>
        <legend className={ROTULO}>Levar este resumo para o próximo {t.partner}?</legend>
        {opcoes.map((o) => (
          <label
            key={o.valor}
            className="flex min-h-11 cursor-pointer items-start gap-2.5 rounded-[10px] border border-line2 bg-surface px-3 py-2.5 has-[:checked]:border-accent has-[:checked]:bg-blush"
          >
            <input
              type="radio"
              name="compartilhar"
              value={o.valor}
              defaultChecked={o.valor === escolhido}
              className="mt-[3px] accent-accent"
            />
            <span className="flex flex-col">
              <span className="text-[13.5px] font-medium text-ink">{o.rotulo}</span>
              <span className="text-[12px] leading-[1.45] text-stone">{o.dica}</span>
            </span>
          </label>
        ))}
      </fieldset>

      <FormFeedback erro={estado.erro} ok={estado.ok} credencial={null} />

      <div>
        <Button type="submit" disabled={enviando}>
          {enviando ? "Salvando…" : combinado !== null || proximos !== null ? "Salvar alterações" : "Salvar resumo"}
        </Button>
      </div>
    </form>
  );
}
