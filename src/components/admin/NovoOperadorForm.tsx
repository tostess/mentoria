"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/Button";
import { CONTROLE, Field } from "@/components/ui/Field";
import { FormFeedback } from "@/components/ui/FormFeedback";
import { criarOperadorAcao } from "@/lib/admin/acoes";
import { FORM_INICIAL } from "@/lib/forms";

/**
 * Conta da equipe da operadora. "Operadora" tem a mesma visão e as mesmas ações
 * de quem cria; "Moderação" divide o menu e só acompanha. Nasce com senha
 * provisória, mostrada uma vez, e a pessoa é convidada a trocá-la ao entrar.
 */
export function NovoOperadorForm({ termoAdmin, termoModeracao }: { termoAdmin: string; termoModeracao: string }) {
  const [estado, acao, enviando] = useActionState(criarOperadorAcao, FORM_INICIAL);

  return (
    <form action={acao} className="flex flex-col gap-3.5">
      <FormFeedback erro={estado.erro} ok={estado.ok} credencial={estado.credencial} />

      <Field htmlFor="op-nome" label="Nome">
        <input
          id="op-nome"
          name="nome"
          required
          maxLength={160}
          disabled={enviando}
          className={CONTROLE}
          placeholder="Marina Costa"
        />
      </Field>

      <Field htmlFor="op-email" label="E-mail">
        <input
          id="op-email"
          name="email"
          type="email"
          required
          disabled={enviando}
          className={CONTROLE}
          placeholder="marina@exemplo.com.br"
        />
      </Field>

      <Field
        htmlFor="op-papel"
        label="Papel"
        hint={`${termoAdmin}: vê e faz tudo o que você faz no admin. ${termoModeracao}: vê o admin e não muda contrato, pessoas nem aparência.`}
      >
        <select id="op-papel" name="papel" defaultValue="admin" disabled={enviando} className={CONTROLE}>
          <option value="admin">{termoAdmin} (acesso igual ao seu)</option>
          <option value="moderator">{termoModeracao}</option>
        </select>
      </Field>

      <Button type="submit" disabled={enviando}>
        {enviando ? "Criando…" : "Criar conta"}
      </Button>

      <p className="text-[12px] leading-[1.45] text-stone">
        A senha provisória aparece uma vez só, aqui. A criação fica registrada com o seu nome na Atividade.
      </p>
    </form>
  );
}
