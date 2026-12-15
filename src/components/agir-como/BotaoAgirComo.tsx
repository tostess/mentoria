"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/Button";
import { Icone } from "@/components/ui/Icone";
import { agirComoAcao } from "@/lib/agir-como/acoes";
import { FORM_INICIAL } from "@/lib/forms";

/**
 * "Agir como": troca a sessão deste navegador pela da pessoa, sem senha, para a
 * operadora ver e testar o que ela vê. Dá certo com um redirecionamento, então
 * o estado só volta com erro.
 */
export function BotaoAgirComo({ id, nome }: { id: string; nome: string }) {
  const [estado, enviar, enviando] = useActionState(agirComoAcao, FORM_INICIAL);
  return (
    <form action={enviar} className="flex flex-col items-end gap-1.5">
      <input type="hidden" name="id" value={id} />
      <Button
        type="submit"
        variant="ghost"
        size="sm"
        disabled={enviando}
        title={`Entrar na conta de ${nome} e ver o app como a pessoa vê`}
      >
        <Icone nome="user-check" />
        {enviando ? "Entrando…" : "Agir como"}
      </Button>
      {estado.erro && (
        <p role="alert" className="max-w-[260px] text-right text-[12px] text-danger">
          {estado.erro}
        </p>
      )}
    </form>
  );
}
