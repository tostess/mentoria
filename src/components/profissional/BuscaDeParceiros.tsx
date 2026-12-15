"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { FotoDoParceiro } from "@/components/profissional/FotoDoParceiro";
import { Busca, Chip, normalizar } from "@/components/ui/Busca";
import { EmptyState } from "@/components/ui/EmptyState";
import { Icone } from "@/components/ui/Icone";
import { Tag } from "@/components/ui/Tag";

export type CartaoDeParceiro = {
  id: string;
  nome: string;
  foto: string | null;
  chamada: string | null;
  areas: string[];
  /** Tudo o que a busca por texto enxerga, já normalizado no servidor não — aqui. */
  textoDeBusca: string;
  /** `ter, 29/09 · 10:00`, já no fuso do Profissional; null sem horário no horizonte. */
  proximo: string | null;
  /** Para ordenar: instante do primeiro horário, ou infinito. */
  ordem: number;
};

/**
 * Filtro no cliente sobre a lista de ativos que a página trouxe — sem serviço
 * de busca (CLAUDE.md, abaixo de 200 Parceiros).
 *
 * Quem tem horário mais cedo vem primeiro; quem não tem nenhum no horizonte
 * continua na lista, no fim. Pessoa antes de horário, no espírito da
 * invariante 14.
 */
export function BuscaDeParceiros({
  parceiros,
  termoPlural,
  horizonteDias,
}: {
  parceiros: CartaoDeParceiro[];
  termoPlural: string;
  horizonteDias: number;
}) {
  const [texto, setTexto] = useState("");
  const [area, setArea] = useState<string | null>(null);

  const areas = useMemo(
    () => [...new Set(parceiros.flatMap((p) => p.areas))].sort((a, b) => a.localeCompare(b, "pt-BR")),
    [parceiros],
  );

  const visiveis = useMemo(() => {
    const q = normalizar(texto.trim());
    return parceiros
      .filter((p) => area === null || p.areas.includes(area))
      .filter((p) => q === "" || normalizar(p.textoDeBusca).includes(q))
      .sort((a, b) => a.ordem - b.ordem || a.nome.localeCompare(b.nome, "pt-BR"));
  }, [parceiros, texto, area]);

  return (
    <>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <Busca
          valor={texto}
          aoMudar={setTexto}
          rotulo={`Buscar ${termoPlural}`}
          placeholder="Buscar por nome, área ou assunto"
        />
      </div>
      {areas.length > 1 && (
        <div className="mb-[18px] flex flex-wrap gap-2">
          <Chip ativo={area === null} aoClicar={() => setArea(null)}>
            Todas as áreas
          </Chip>
          {areas.map((a) => (
            <Chip key={a} ativo={area === a} aoClicar={() => setArea(area === a ? null : a)}>
              {a}
            </Chip>
          ))}
        </div>
      )}

      {visiveis.length === 0 ? (
        <EmptyState
          icone="search"
          title={parceiros.length === 0 ? `Nenhum ${termoPlural} disponível ainda` : "Ninguém com esse termo"}
          description={parceiros.length === 0 ? "Volte em breve." : "Tente outra área ou apague a busca."}
        />
      ) : (
        <ul className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
          {visiveis.map((p) => (
            <li key={p.id}>
              <Link
                href={`/parceiros/${p.id}`}
                className="group flex h-full flex-col overflow-hidden rounded-[22px] bg-surface ring-1 ring-line transition-[box-shadow,transform] duration-200 hover:-translate-y-0.5 hover:shadow-[0_18px_40px_-28px_var(--cor-ink)] hover:ring-line2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              >
                <div className="relative">
                  <FotoDoParceiro nome={p.nome} foto={p.foto} zoomNoHover />
                  <span
                    className={`absolute bottom-3 left-3 right-3 flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[12px] backdrop-blur-sm ${p.proximo ? "bg-surface/90 text-ink" : "bg-surface/75 text-stone"}`}
                  >
                    <Icone nome="calendar" tamanho={13} className={p.proximo ? "text-accent" : "text-muted"} />
                    {p.proximo ? (
                      <span className="truncate">
                        Próximo horário <span className="font-mono">{p.proximo}</span>
                      </span>
                    ) : (
                      <span className="truncate">Sem horário nos próximos {horizonteDias} dias</span>
                    )}
                  </span>
                </div>
                <div className="flex flex-1 flex-col gap-2 px-4 pb-4 pt-3.5">
                  <div className="flex items-center gap-2">
                    <span className="min-w-0 flex-1 truncate font-display text-[22px] font-semibold leading-none">{p.nome}</span>
                    <Icone nome="chevron-right" tamanho={16} className="text-ghost transition-colors group-hover:text-accent" />
                  </div>
                  {p.chamada && <p className="line-clamp-2 text-[13px] leading-[1.4] text-stone">{p.chamada}</p>}
                  {p.areas.length > 0 && (
                    <div className="mt-auto flex flex-wrap gap-[5px] pt-1">
                      {p.areas.slice(0, 3).map((a) => (
                        <Tag key={a}>{a}</Tag>
                      ))}
                      {p.areas.length > 3 && <Tag>+{p.areas.length - 3}</Tag>}
                    </div>
                  )}
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
