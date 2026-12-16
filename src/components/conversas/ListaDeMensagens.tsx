"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import type { MensagemFormatada as MensagemNaTela } from "@/lib/conversas/tela";

/** De quanto em quanto tempo a conversa aberta busca mensagem nova. */
const INTERVALO_MS = 15_000;

/**
 * As mensagens, da mais antiga para a mais nova, com a rolagem já no fim.
 *
 * Ainda não há tempo real: enquanto a aba está visível, a página se recarrega
 * do servidor a cada 15 segundos. É o suficiente para uma conversa entre
 * mentorias, e não abre um canal novo no banco.
 */
export function ListaDeMensagens({ mensagens }: { mensagens: MensagemNaTela[] }) {
  const fim = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const total = mensagens.length;

  useEffect(() => {
    fim.current?.scrollIntoView({ block: "end" });
  }, [total]);

  useEffect(() => {
    const relogio = window.setInterval(() => {
      if (document.visibilityState === "visible") router.refresh();
    }, INTERVALO_MS);
    return () => window.clearInterval(relogio);
  }, [router]);

  return (
    <div className="flex max-h-[60vh] min-h-[220px] flex-col gap-1.5 overflow-y-auto pr-1">
      {mensagens.map((m) => (
        <div key={m.id} className="flex flex-col">
          {m.dia !== null && (
            <div className="my-3 text-center font-mono text-[10px] uppercase tracking-[0.12em] text-faint">
              {m.dia}
            </div>
          )}
          <div className={`flex ${m.minha ? "justify-end" : "justify-start"}`}>
            <div
              className={`max-w-[78%] rounded-[14px] px-3.5 py-2 text-[13.5px] leading-[1.5] ${
                m.minha ? "rounded-br-[4px] bg-accent-12 text-on-soft" : "rounded-bl-[4px] bg-mist text-ink"
              }`}
            >
              <p className="whitespace-pre-wrap break-words">{m.texto}</p>
              <p className="mt-0.5 text-right font-mono text-[10px] text-stone">
                {m.quando}
                {m.minha && m.lida && " · lida"}
              </p>
            </div>
          </div>
        </div>
      ))}
      <div ref={fim} />
    </div>
  );
}
