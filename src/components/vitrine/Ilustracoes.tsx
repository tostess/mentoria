import { Ficha } from "@/components/ui/Ficha";
import { Icone } from "@/components/ui/Icone";

/**
 * Recortes da própria interface, desenhados com os tokens do sistema — não
 * capturas de tela. Captura de tela levaria nome e dado de gente de verdade
 * para uma página pública; estes recortes mostram o formato sem ninguém nele.
 *
 * São ilustração: nada aqui é clicável, e o leitor de tela recebe uma frase
 * só (`role="img"` + `aria-label`) em vez de botões que não fazem nada.
 */

function Cartao({ className = "", children }: { className?: string; children: React.ReactNode }) {
  return (
    <div
      className={`rounded-card border border-line2 bg-surface shadow-[0_1px_0_rgba(21,33,49,0.04),0_18px_40px_-24px_rgba(21,33,49,0.35)] ${className}`}
    >
      {children}
    </div>
  );
}

export function CenaDaSessao() {
  return (
    <div
      role="img"
      aria-label="Exemplo da tela: uma sessão de 30 minutos confirmada com uma Parceira de Desenvolvimento, paga com uma ficha, e um plano de ação com dois de três passos feitos."
      className="relative mx-auto w-full max-w-[460px] pb-28 sm:pb-24"
    >
      {/* sessão confirmada */}
      <Cartao className="relative z-10 p-5 sm:p-6">
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 rounded-chip bg-success-soft px-2 py-1 font-mono text-[11px] font-medium uppercase tracking-[0.08em] text-success">
            <Icone nome="check" tamanho={12} />
            Confirmada
          </span>
          <span className="font-mono text-[12px] text-stone">qui · 14:00–14:30</span>
        </div>

        <div className="mt-5 flex items-center gap-3.5">
          <div className="grid h-14 w-14 shrink-0 place-items-center rounded-[16px] bg-accent font-mono text-[17px] font-semibold text-on-accent">
            AL
          </div>
          <div className="min-w-0">
            <p className="text-[12px] text-stone">Parceira de Desenvolvimento</p>
            <p className="font-display text-[24px] leading-none font-bold text-ink">Liderança de equipes</p>
          </div>
        </div>

        <div className="mt-5 flex items-center justify-between gap-3 border-t border-line pt-4">
          <span className="inline-flex items-center gap-2 text-[13px] text-stone-dark">
            <Ficha size="m" />1 ficha
          </span>
          <span className="inline-flex items-center gap-2 rounded-btn bg-accent px-3.5 py-2 text-[13px] font-semibold text-on-accent">
            <Icone nome="video" tamanho={15} />
            Entrar na sala
          </span>
        </div>
      </Cartao>

      {/* plano de ação, por baixo e deslocado */}
      <Cartao className="absolute right-0 bottom-0 z-20 w-[78%] p-4 sm:-right-6 sm:w-[72%]">
        <p className="flex items-center gap-2 font-mono text-[11px] font-medium uppercase tracking-[0.08em] text-stone">
          <Icone nome="plano" tamanho={13} />
          Plano de ação
        </p>
        <ul className="mt-3 space-y-2 text-[13px]">
          {[
            { texto: "Mapear as conversas difíceis do mês", feito: true },
            { texto: "Pedir retorno ao gestor", feito: true },
            { texto: "Montar a pauta da próxima 1:1", feito: false },
          ].map((passo) => (
            <li key={passo.texto} className="flex items-start gap-2.5">
              <span
                className={`mt-[2px] grid h-4 w-4 shrink-0 place-items-center rounded-[5px] border ${
                  passo.feito ? "border-accent bg-accent text-on-accent" : "border-line2 bg-surface"
                }`}
              >
                {passo.feito && <Icone nome="check" tamanho={11} />}
              </span>
              <span className={passo.feito ? "text-stone line-through decoration-line2" : "text-ink"}>
                {passo.texto}
              </span>
            </li>
          ))}
        </ul>
      </Cartao>
    </div>
  );
}

export function CenaDaConversa() {
  return (
    <div
      role="img"
      aria-label="Exemplo da conversa depois da sessão: o Parceiro pergunta como foi a reunião com o gestor e o Profissional responde."
      className="mx-auto w-full max-w-[420px]"
    >
      <Cartao className="p-5">
        <p className="flex items-center gap-2 font-mono text-[11px] font-medium uppercase tracking-[0.08em] text-stone">
          <Icone nome="conversa" tamanho={13} />
          Conversa
        </p>
        <div className="mt-4 space-y-2.5 text-[13.5px]">
          <p className="max-w-[85%] rounded-[14px] rounded-tl-[4px] bg-blush px-3.5 py-2.5 text-ink">
            E aí, como foi a conversa com o seu gestor na terça?
          </p>
          <p className="ml-auto max-w-[85%] rounded-[14px] rounded-tr-[4px] bg-accent px-3.5 py-2.5 text-on-accent">
            Melhor do que eu esperava. Usei a pauta que a gente montou.
          </p>
          <p className="max-w-[85%] rounded-[14px] rounded-tl-[4px] bg-blush px-3.5 py-2.5 text-ink">
            Ótimo. Marca o passo como feito, e na próxima a gente segue dali.
          </p>
        </div>
      </Cartao>
    </div>
  );
}
