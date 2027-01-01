import { describe, expect, it } from "vitest";
import {
  aceitaEmail,
  chaveDoAvisoDeMensagem,
  chaveDoLembrete,
  lembreteDevido,
} from "./regras";

const agora = new Date("2027-01-05T12:00:00Z");
const daqui = (min: number) => new Date(agora.getTime() + min * 60_000);

describe("lembreteDevido", () => {
  it("o de 1 h vale na última hora", () => {
    expect(lembreteDevido(daqui(60), agora)).toBe("1h");
    expect(lembreteDevido(daqui(45), agora)).toBe("1h");
    expect(lembreteDevido(daqui(5), agora)).toBe("1h");
  });

  it("o de 24 h vale de 24 h a 3 h antes", () => {
    expect(lembreteDevido(daqui(24 * 60), agora)).toBe("24h");
    expect(lembreteDevido(daqui(23 * 60 + 50), agora)).toBe("24h");
    expect(lembreteDevido(daqui(3 * 60 + 1), agora)).toBe("24h");
  });

  it("nada fora das janelas", () => {
    expect(lembreteDevido(daqui(0), agora)).toBeNull();
    expect(lembreteDevido(daqui(-10), agora)).toBeNull();
    expect(lembreteDevido(daqui(90), agora)).toBeNull();
    expect(lembreteDevido(daqui(3 * 60), agora)).toBeNull();
    expect(lembreteDevido(daqui(24 * 60 + 1), agora)).toBeNull();
  });

  it("um cron a cada 15 min acerta as duas janelas pelo menos uma vez", () => {
    const inicio = daqui(30 * 60);
    const vistos = new Set<string>();
    for (let t = 0; t <= 30 * 60; t += 15) {
      const tipo = lembreteDevido(inicio, daqui(t));
      if (tipo) vistos.add(tipo);
    }
    expect([...vistos].sort()).toEqual(["1h", "24h"]);
  });
});

describe("chaves", () => {
  it("uma por lado e por tipo", () => {
    expect(chaveDoLembrete("24h", "b1", "u1")).toBe("reminder24_b1_u1");
    expect(chaveDoLembrete("1h", "b1", "u1")).toBe("reminder1_b1_u1");
    expect(chaveDoLembrete("1h", "b1", "u2")).not.toBe(chaveDoLembrete("1h", "b1", "u1"));
  });

  it("o aviso de mensagem tem a mesma chave dentro da janela de 3 h", () => {
    const a = chaveDoAvisoDeMensagem("d", "r", new Date("2027-01-05T09:00:00Z"));
    const b = chaveDoAvisoDeMensagem("d", "r", new Date("2027-01-05T11:59:59Z"));
    const c = chaveDoAvisoDeMensagem("d", "r", new Date("2027-01-05T12:00:00Z"));
    expect(a).toBe(b);
    expect(c).not.toBe(a);
  });
});

describe("aceitaEmail", () => {
  it("segue notif_prefs.email, ligado por padrão", () => {
    expect(aceitaEmail({ email: true, whatsapp: false })).toBe(true);
    expect(aceitaEmail({ email: false })).toBe(false);
    expect(aceitaEmail({})).toBe(true);
    expect(aceitaEmail(null)).toBe(true);
  });
});
