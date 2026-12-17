import { describe, expect, it } from "vitest";
import { arquivoIcs, escaparIcs, instanteCompacto, linkDoGoogleAgenda } from "./index";

const evento = {
  id: "abc-123",
  titulo: "Sessão com Ana",
  inicio: new Date("2026-12-18T13:00:00.000Z"),
  fim: new Date("2026-12-18T13:30:00.000Z"),
  detalhes: "Entre pela plataforma; a sala abre 10 minutos antes, sem atraso.",
};

describe("agenda externa", () => {
  it("compacta o instante em UTC", () => {
    expect(instanteCompacto(new Date("2026-12-17T02:40:53.000Z"))).toBe("20261217T024053Z");
  });

  it("monta o link do Google Agenda com início e fim em UTC", () => {
    const url = new URL(linkDoGoogleAgenda(evento));
    expect(url.origin).toBe("https://calendar.google.com");
    expect(url.searchParams.get("action")).toBe("TEMPLATE");
    expect(url.searchParams.get("text")).toBe("Sessão com Ana");
    expect(url.searchParams.get("dates")).toBe("20261218T130000Z/20261218T133000Z");
  });

  it("escapa vírgula, ponto e vírgula, barra e quebra de linha no .ics", () => {
    expect(escaparIcs("a,b;c\\d\ne")).toBe("a\\,b\\;c\\\\d\\ne");
  });

  it("gera o .ics com CRLF, UID estável e lembrete", () => {
    const ics = arquivoIcs(evento, new Date("2026-12-17T00:00:00.000Z"));
    expect(ics.startsWith("BEGIN:VCALENDAR\r\n")).toBe(true);
    expect(ics.endsWith("END:VCALENDAR\r\n")).toBe(true);
    expect(ics).toContain("UID:abc-123@mentoria\r\n");
    expect(ics).toContain("DTSTART:20261218T130000Z\r\n");
    expect(ics).toContain("DTEND:20261218T133000Z\r\n");
    expect(ics).toContain("TRIGGER:-PT15M\r\n");
    expect(ics).toContain("DESCRIPTION:Entre pela plataforma\\; a sala abre 10 minutos antes\\, sem atraso.\r\n");
  });
});
