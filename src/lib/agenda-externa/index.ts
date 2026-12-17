/**
 * Levar uma sessão para o calendário do celular: link do Google Agenda e
 * arquivo `.ics` (iPhone, Outlook, qualquer outro).
 *
 * Pedido da análise de UX de 17/12/2026: quem agenda pelo celular quer o
 * compromisso no próprio calendário, com lembrete, sem depender de abrir a
 * plataforma para lembrar do horário.
 *
 * Módulo puro: sem banco, sem rede, sem `window`. Os instantes vão em UTC
 * (`...Z`), então o calendário de quem recebe converte para o fuso dele.
 */

export type EventoDeAgenda = {
  /** Identificador estável do evento, para o calendário não duplicar se a pessoa salvar duas vezes. */
  id: string;
  titulo: string;
  inicio: Date;
  fim: Date;
  detalhes: string;
};

/** `2026-12-17T02:40:53.000Z` → `20261217T024053Z`. */
export function instanteCompacto(d: Date): string {
  return d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}

/** Endereço que abre o Google Agenda com o evento preenchido, pronto para salvar. */
export function linkDoGoogleAgenda(e: EventoDeAgenda): string {
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: e.titulo,
    dates: `${instanteCompacto(e.inicio)}/${instanteCompacto(e.fim)}`,
    details: e.detalhes,
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

/** Escapa texto para um campo do iCalendar (RFC 5545, 3.3.11). */
export function escaparIcs(texto: string): string {
  return texto
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r?\n/g, "\\n");
}

/**
 * Conteúdo do arquivo `.ics`, com lembrete 15 minutos antes. Linhas separadas
 * por CRLF, como a norma pede.
 */
export function arquivoIcs(e: EventoDeAgenda, agora: Date = new Date()): string {
  const linhas = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Mentoria//Agenda//PT-BR",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${e.id}@mentoria`,
    `DTSTAMP:${instanteCompacto(agora)}`,
    `DTSTART:${instanteCompacto(e.inicio)}`,
    `DTEND:${instanteCompacto(e.fim)}`,
    `SUMMARY:${escaparIcs(e.titulo)}`,
    `DESCRIPTION:${escaparIcs(e.detalhes)}`,
    "BEGIN:VALARM",
    "TRIGGER:-PT15M",
    "ACTION:DISPLAY",
    `DESCRIPTION:${escaparIcs(e.titulo)}`,
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  return `${linhas.join("\r\n")}\r\n`;
}
