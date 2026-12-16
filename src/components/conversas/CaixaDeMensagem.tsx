"use client";

import { useRef, useState, type KeyboardEvent } from "react";
import { Button } from "@/components/ui/Button";
import { CONTROLE } from "@/components/ui/Field";
import { FormFeedback } from "@/components/ui/FormFeedback";
import { Icone } from "@/components/ui/Icone";
import { useEnvioSemReset } from "@/components/ui/useEnvioSemReset";
import { enviarMensagemAcao } from "@/lib/conversas/acoes";
import { LIMITE_DA_MENSAGEM } from "@/lib/conversas/limites";

/**
 * Onde se escreve a mensagem.
 *
 * Enter envia e Shift+Enter quebra a linha, como nos chats que as pessoas já
 * usam. A caixa só esvazia quando o servidor aceitou — se a RLS recusar, o
 * texto continua lá para a pessoa não perder o que escreveu.
 */
export function CaixaDeMensagem({ para, primeiroNome }: { para: string; primeiroNome: string }) {
  const [estado, aoEnviar, enviando] = useEnvioSemReset(enviarMensagemAcao);
  const [texto, setTexto] = useState("");
  const formulario = useRef<HTMLFormElement>(null);

  const [visto, setVisto] = useState(estado);
  if (visto !== estado) {
    setVisto(estado);
    if (estado.ok !== null) setTexto("");
  }

  function aoTeclar(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      if (texto.trim() !== "" && !enviando) formulario.current?.requestSubmit();
    }
  }

  return (
    <form ref={formulario} onSubmit={aoEnviar} className="flex flex-col gap-2">
      {estado.erro !== null && <FormFeedback erro={estado.erro} ok={null} credencial={null} />}
      <input type="hidden" name="para" value={para} />
      <div className="flex items-end gap-2">
        <label htmlFor="mensagem" className="sr-only">
          Mensagem para {primeiroNome}
        </label>
        <textarea
          id="mensagem"
          name="texto"
          rows={2}
          required
          maxLength={LIMITE_DA_MENSAGEM}
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          onKeyDown={aoTeclar}
          placeholder={`Escreva para ${primeiroNome}`}
          className={`${CONTROLE} min-h-[46px] resize-y`}
        />
        <Button type="submit" disabled={enviando || texto.trim() === ""} aria-label="Enviar mensagem">
          <Icone nome="enviar" tamanho={16} />
          <span className="hidden sm:inline">Enviar</span>
        </Button>
      </div>
      <p className="text-[11.5px] text-faint">Enter envia. Shift + Enter pula linha.</p>
    </form>
  );
}
