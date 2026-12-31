"use client";

import "./globals.css";

/**
 * Erro no próprio layout raiz (sessão, marca, vocabulário).
 *
 * Substitui o layout inteiro, então precisa do seu `<html>` e do CSS. As cores
 * são os defaults de `globals.css`: a marca da empresa não chega até aqui.
 */
export default function ErroGeral({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="pt-BR">
      <body className="bg-mist text-ink">
        <main className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center gap-4 px-6 text-center">
          <h1 className="text-2xl font-bold">Algo deu errado</h1>
          <p className="text-stone">Pode ser uma falha passageira. Tente de novo em alguns segundos.</p>
          <button
            type="button"
            onClick={reset}
            className="rounded-[10px] bg-accent px-[17px] py-[10px] text-[13.5px] font-semibold text-on-accent"
          >
            Tentar de novo
          </button>
        </main>
      </body>
    </html>
  );
}
