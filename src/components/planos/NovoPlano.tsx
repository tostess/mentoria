"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { CONTROLE, CONTROLE_MONO, Field, FieldRow } from "@/components/ui/Field";
import { FormFeedback } from "@/components/ui/FormFeedback";
import { useEnvioSemReset } from "@/components/ui/useEnvioSemReset";
import { criarPlanoAcao } from "@/lib/planos/acoes";
import { LIMITES_DO_PLANO } from "@/lib/planos/passos";

/**
 * Formulário de plano novo.
 *
 * Do lado do Parceiro vem `para` (a pessoa atendida) e a lista de mentorias de
 * onde o plano pode sair; do lado do Profissional, nada disso — o plano é dele.
 * Os passos vão numa caixa só, um por linha, que é como se anota numa conversa.
 */
export function NovoPlano({
  para,
  sessoes,
  hoje,
}: {
  para?: string;
  sessoes?: { id: string; rotulo: string }[];
  /** `YYYY-MM-DD`, para o prazo não aceitar data passada. */
  hoje: string;
}) {
  const [estado, aoEnviar, enviando] = useEnvioSemReset(criarPlanoAcao);
  // Deu certo: monta o formulário de novo, vazio, para o próximo plano. Ajuste
  // na renderização comparando com o retorno anterior, como em `NovaFolga`.
  const [visto, setVisto] = useState(estado);
  const [versao, setVersao] = useState(0);
  if (visto !== estado) {
    setVisto(estado);
    if (estado.ok !== null) setVersao((v) => v + 1);
  }

  return (
    <form key={versao} onSubmit={aoEnviar} className="flex flex-col gap-3.5">
      <FormFeedback erro={estado.erro} ok={estado.ok} credencial={null} />
      {para !== undefined && <input type="hidden" name="para" value={para} />}

      <Field htmlFor="plano-titulo" label="Objetivo">
        <input
          id="plano-titulo"
          name="titulo"
          required
          maxLength={LIMITES_DO_PLANO.titulo}
          disabled={enviando}
          placeholder="Ex.: preparar a conversa de promoção"
          className={CONTROLE}
        />
      </Field>

      <Field
        htmlFor="plano-passos"
        label="Passos"
        hint="Um por linha. Dá para acrescentar outros depois."
      >
        <textarea
          id="plano-passos"
          name="passos"
          rows={4}
          disabled={enviando}
          placeholder={"Listar as entregas do semestre\nPedir feedback a dois colegas\nMarcar a conversa com o gestor"}
          className={`${CONTROLE} resize-y`}
        />
      </Field>

      <Field htmlFor="plano-descricao" label="Contexto (opcional)">
        <textarea
          id="plano-descricao"
          name="descricao"
          rows={2}
          maxLength={LIMITES_DO_PLANO.descricao}
          disabled={enviando}
          className={`${CONTROLE} resize-y`}
        />
      </Field>

      <FieldRow>
        <Field htmlFor="plano-prazo" label="Prazo (opcional)">
          <input
            id="plano-prazo"
            name="prazo"
            type="date"
            min={hoje}
            disabled={enviando}
            className={CONTROLE_MONO}
          />
        </Field>
        {sessoes !== undefined && sessoes.length > 0 && (
          <Field htmlFor="plano-sessao" label="Saiu da mentoria">
            <select id="plano-sessao" name="sessao" defaultValue={sessoes[0].id} disabled={enviando} className={CONTROLE}>
              {sessoes.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.rotulo}
                </option>
              ))}
              <option value="">Nenhuma em especial</option>
            </select>
          </Field>
        )}
      </FieldRow>

      <div>
        <Button type="submit" disabled={enviando}>
          {enviando ? "Criando…" : "Criar plano"}
        </Button>
      </div>
    </form>
  );
}
