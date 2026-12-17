"use client";

import { Icone } from "@/components/ui/Icone";
import { arquivoIcs, linkDoGoogleAgenda, type EventoDeAgenda } from "@/lib/agenda-externa";

/**
 * "Salvar no calendário": Google Agenda ou arquivo `.ics` (iPhone, Outlook).
 *
 * Os instantes chegam em ISO e o endereço da plataforma é lido na hora do
 * toque (`window.location.origin`), para o lembrete levar a pessoa de volta à
 * agenda certa — Preview ou produção.
 */
export function AdicionarAAgenda({
  id,
  titulo,
  inicio,
  fim,
  caminho,
  className = "",
}: {
  id: string;
  titulo: string;
  /** ISO, com fuso. */
  inicio: string;
  /** ISO, com fuso. */
  fim: string;
  /** Onde a pessoa entra na sala, a partir da raiz (`/agenda`, `/parceiro/sessoes`). */
  caminho: string;
  className?: string;
}) {
  function evento(): EventoDeAgenda {
    return {
      id,
      titulo,
      inicio: new Date(inicio),
      fim: new Date(fim),
      detalhes: `Entre pela plataforma: ${window.location.origin}${caminho}\nA sala abre 10 minutos antes do horário.`,
    };
  }

  function abrirGoogle() {
    window.open(linkDoGoogleAgenda(evento()), "_blank", "noopener,noreferrer");
  }

  function baixarIcs() {
    const blob = new Blob([arquivoIcs(evento())], { type: "text/calendar;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "sessao.ics";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  }

  const botao =
    "inline-flex min-h-[40px] items-center gap-1.5 rounded-[8px] border border-line2 bg-surface px-3 text-[12.5px] font-semibold text-ink transition-colors hover:border-blush hover:bg-blush focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent lg:min-h-[32px]";

  return (
    <div className={`flex flex-wrap items-center gap-2 ${className}`}>
      <span className="inline-flex items-center gap-1.5 text-[12px] text-stone">
        <Icone nome="calendar-plus" tamanho={14} />
        Salvar no calendário:
      </span>
      <button type="button" className={botao} onClick={abrirGoogle}>
        Google Agenda
      </button>
      <button type="button" className={botao} onClick={baixarIcs}>
        iPhone / Outlook
      </button>
    </div>
  );
}
