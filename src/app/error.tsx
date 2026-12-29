"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Icone } from "@/components/ui/Icone";

/**
 * Erro numa tela, abaixo do layout raiz.
 *
 * Sem este arquivo, qualquer erro de um Server Component (uma leitura do banco
 * que falhou, por exemplo) mostrava a página genérica do Next, sem caminho de
 * volta. Aqui a casca e a marca continuam, e "Tentar de novo" refaz a tela.
 * O motivo fica no log do servidor; o `digest` é o que liga os dois.
 */
export default function ErroNaTela({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[tela] erro ao renderizar", error.digest ?? error.message);
  }, [error]);

  return (
    <div className="px-6 pt-16">
      <EmptyState
        icone="alerta"
        title="Algo deu errado ao abrir esta tela"
        description="Pode ser uma falha passageira. Tente de novo em alguns segundos."
        action={
          <Button variant="ghost" onClick={reset}>
            <Icone nome="reactivate" />
            Tentar de novo
          </Button>
        }
      />
    </div>
  );
}
