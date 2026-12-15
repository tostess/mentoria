import Link from "next/link";
import { Avatar } from "@/components/ui/Avatar";
import { EmptyState } from "@/components/ui/EmptyState";
import type { ResumoDaConversa } from "@/lib/conversas/dados";
import { previa, quandoNaLista } from "@/lib/conversas/tela";

/**
 * Quem tem conversa aberta, a mais recente em cima. Serve aos dois lados — só
 * o endereço de cada conversa muda.
 */
export function ListaDeConversas({
  conversas,
  base,
  fuso,
  vazio,
}: {
  conversas: ResumoDaConversa[];
  /** `/conversas` ou `/parceiro/conversas`. */
  base: string;
  fuso: string;
  vazio: { titulo: string; descricao: string };
}) {
  if (conversas.length === 0) {
    return <EmptyState icone="conversa" title={vazio.titulo} description={vazio.descricao} />;
  }
  const agora = new Date();

  return (
    <ul className="flex flex-col divide-y divide-line">
      {conversas.map((c) => (
        <li key={c.outro.id}>
          <Link
            href={`${base}/${c.outro.id}`}
            className="flex items-center gap-3 rounded-[10px] px-2 py-3 transition-colors hover:bg-mist focus-visible:outline-2 focus-visible:outline-accent"
          >
            <Avatar name={c.outro.nome} photoUrl={c.outro.foto} />
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline justify-between gap-3">
                <span className={`truncate text-[14px] ${c.naoLidas > 0 ? "font-semibold text-ink" : "text-ink"}`}>
                  {c.outro.nome}
                </span>
                {c.ultima !== null && (
                  <span className="shrink-0 font-mono text-[10.5px] text-stone">
                    {quandoNaLista(c.ultima.em, agora, fuso)}
                  </span>
                )}
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="truncate text-[12.5px] text-stone">
                  {c.ultima === null
                    ? c.outro.detalhe ?? "Mentoria confirmada. Mande a primeira mensagem."
                    : `${c.ultima.minha ? "Você: " : ""}${previa(c.ultima.texto)}`}
                </span>
                {c.naoLidas > 0 && (
                  <span
                    aria-label={`${c.naoLidas} ${c.naoLidas === 1 ? "mensagem nova" : "mensagens novas"}`}
                    className="grid h-5 min-w-5 shrink-0 place-items-center rounded-full bg-accent px-1.5 font-mono text-[10.5px] font-semibold text-on-accent"
                  >
                    {c.naoLidas}
                  </span>
                )}
              </div>
            </div>
          </Link>
        </li>
      ))}
    </ul>
  );
}
