import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { DEFAULT_THEME } from "@/lib/theme";
import {
  cadastroAprovado,
  cadastroRecusado,
  escapar,
  lembrete1h,
  lembrete24h,
  linkDaConversa,
  mensagemNova,
  modeloDoAuth,
  quandoNoFuso,
  type Marca,
} from "./modelos";

const marca: Marca = { nome: "Plataforma", tema: { ...DEFAULT_THEME, platformName: "Plataforma" } };
const url = "https://exemplo.com.br";

// 05/01/2027, 14:00 em Brasília (17:00 UTC). "Agora" é 04/01, 15:00 em Brasília.
const inicio = new Date("2027-01-05T17:00:00Z");
const agora = new Date("2027-01-04T18:00:00Z");

const lembrete = {
  marca,
  urlDoApp: url,
  bookingId: "b-1",
  inicio,
  duracaoMin: 30,
  nome: "Ana Souza",
  fuso: "America/Sao_Paulo",
  lado: "professional" as const,
  outraPessoa: "Carla Dias",
  agora,
};

describe("lembretes", () => {
  it("24 h: amanhã, no fuso de quem recebe, com a frase da ficha para o Profissional", () => {
    const e = lembrete24h(lembrete);
    expect(e.assunto).toBe("Amanhã: sua sessão com Carla Dias às 14:00");
    expect(e.texto).toContain("Olá, Ana!");
    expect(e.texto).toContain("é amanhã, terça, 05/01, às 14:00 (horário de Brasília), e dura 30 minutos.");
    expect(e.texto).toContain("a ficha volta para você");
    expect(e.texto).toContain(`${url}/agenda`);
    expect(e.texto).toContain("Você recebe este e-mail porque tem conta na Plataforma.");
  });

  it("24 h para o Parceiro: sem a frase da ficha e com a agenda dele", () => {
    const e = lembrete24h({ ...lembrete, lado: "partner", nome: "Carla Dias", outraPessoa: "Ana Souza" });
    expect(e.texto).not.toContain("ficha");
    expect(e.texto).toContain(`${url}/parceiro/agenda`);
  });

  it("o dia e a hora seguem o fuso da pessoa", () => {
    const e = lembrete24h({ ...lembrete, fuso: "Europe/Lisbon" });
    expect(e.assunto).toBe("Amanhã: sua sessão com Carla Dias às 17:00");
    expect(e.texto).toContain("horário de Europe/Lisbon");
  });

  it("1 h: leva direto à sala", () => {
    const e = lembrete1h(lembrete);
    expect(e.assunto).toBe("Daqui a 1 hora: sessão com Carla Dias");
    expect(e.html).toContain(`href="${url}/sala/b-1"`);
  });

  it("hoje, amanhã ou o dia da semana", () => {
    const fuso = "America/Sao_Paulo";
    expect(quandoNoFuso(new Date("2027-01-04T22:00:00Z"), agora, fuso)).toBe("hoje");
    expect(quandoNoFuso(inicio, agora, fuso)).toBe("amanhã");
    // 23:30 em Brasília do dia 04 ainda é hoje, mesmo já sendo dia 05 em UTC.
    expect(quandoNoFuso(new Date("2027-01-05T02:30:00Z"), agora, fuso)).toBe("hoje");
  });
});

describe("cadastro", () => {
  it("aprovado leva à entrada", () => {
    const e = cadastroAprovado({ marca, nome: "Ana Souza", urlDoApp: url, termoParceiros: "Parceiros" });
    expect(e.assunto).toBe("Seu cadastro na Plataforma foi aprovado");
    expect(e.html).toContain(`href="${url}/entrar"`);
  });

  it("recusado não fala em entrar, não leva motivo nem rodapé de conta", () => {
    const e = cadastroRecusado({ marca, nome: "Ana Souza" });
    expect(e.assunto).toBe("Sobre o seu cadastro na Plataforma");
    expect(e.texto).not.toMatch(/entr/i);
    expect(e.texto).not.toContain("tem conta");
  });
});

describe("mensagem nova", () => {
  it("não leva o texto da mensagem e abre a conversa do lado certo", () => {
    const e = mensagemNova({
      marca,
      urlDoApp: url,
      nome: "Carla Dias",
      remetente: "Ana Souza",
      remetenteId: "p-1",
      ladoDeQuemRecebe: "partner",
    });
    expect(e.assunto).toBe("Ana Souza mandou uma mensagem na Plataforma");
    expect(e.html).toContain(`href="${url}/parceiro/conversas/p-1"`);
    expect(linkDaConversa(url, "professional", "x")).toBe(`${url}/conversas/x`);
  });
});

describe("segurança do HTML", () => {
  it("escapa o nome de quem escreveu", () => {
    const e = mensagemNova({
      marca,
      urlDoApp: url,
      nome: "Carla",
      remetente: '<script>alert("x")</script>',
      remetenteId: "p-1",
      ladoDeQuemRecebe: "partner",
    });
    expect(e.html).not.toContain("<script>");
    expect(escapar(`<a href="x">'&`)).toBe("&lt;a href=&quot;x&quot;&gt;&#39;&amp;");
  });

  it("usa as cores da marca, não hex fixo", () => {
    const tema = { ...DEFAULT_THEME, accent: "#123456", ink: "#0A0B0C" };
    const e = lembrete1h({ ...lembrete, marca: { nome: "X", tema } });
    expect(e.html).toContain("background:#123456");
    expect(e.html).toContain("color:#0A0B0C");
  });
});

describe("modelos do Supabase Auth", () => {
  const nome = "NOME_DA_PLATAFORMA";
  const marcaDoc: Marca = { nome, tema: { ...DEFAULT_THEME, platformName: nome } };
  const pasta = join(__dirname, "..", "..", "..", "docs", "emails-auth");

  it.each(["confirmar_cadastro", "redefinir_senha", "trocar_email"] as const)(
    "%s: os arquivos de docs/emails-auth batem com o código",
    (tipo) => {
      const e = modeloDoAuth(tipo, marcaDoc);
      expect(readFileSync(join(pasta, `${tipo}.html`), "utf8")).toBe(`${e.html}\n`);
      expect(readFileSync(join(pasta, `${tipo}.assunto.txt`), "utf8")).toBe(`${e.assunto}\n`);
      expect(e.html).toContain('href="{{ .ConfirmationURL }}"');
    },
  );

  it("a troca de e-mail mantém os marcadores do Supabase", () => {
    expect(modeloDoAuth("trocar_email", marcaDoc).html).toContain("{{ .Email }} para {{ .NewEmail }}");
  });
});
