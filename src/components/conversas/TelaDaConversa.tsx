import type { ReactNode } from "react";
import { Card } from "@/components/ui/Card";
import { Note } from "@/components/ui/Note";
import { Icone } from "@/components/ui/Icone";
import type { Conversa } from "@/lib/conversas/dados";
import { formatarMensagens } from "@/lib/conversas/tela";
import { CaixaDeMensagem } from "./CaixaDeMensagem";
import { ListaDeMensagens } from "./ListaDeMensagens";

/**
 * A conversa aberta: as mensagens e a caixa de envio. Quando não há mais
 * mentoria confirmada entre os dois (ex.: foi cancelada), a conversa continua
 * legível e a caixa dá lugar a um aviso.
 */
export function TelaDaConversa({
  conversa,
  fuso,
  semMentoria,
}: {
  conversa: Conversa;
  fuso: string;
  semMentoria: ReactNode;
}) {
  const primeiroNome = conversa.outro.nome.split(/\s+/)[0] || conversa.outro.nome;
  const mensagens = formatarMensagens(conversa.mensagens, new Date(), fuso);

  return (
    <Card>
      <div className="flex flex-col gap-4">
        {mensagens.length === 0 ? (
          <p className="py-10 text-center text-[13px] text-stone">
            Nenhuma mensagem ainda. Comece a conversa com {primeiroNome}.
          </p>
        ) : (
          <ListaDeMensagens mensagens={mensagens} />
        )}
        {conversa.podeEnviar ? (
          <CaixaDeMensagem para={conversa.outro.id} primeiroNome={primeiroNome} />
        ) : (
          <Note icon={<Icone nome="info" tamanho={16} />}>{semMentoria}</Note>
        )}
      </div>
    </Card>
  );
}
