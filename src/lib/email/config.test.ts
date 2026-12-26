import { describe, expect, it } from "vitest";
import { enderecoDoRemetente, lerConfigDoEmail, nomeDoRemetente, urlDoApp } from "./config";

const base = {
  RESEND_API_KEY: "re_teste",
  EMAIL_FROM: "Plataforma <nao-responda@exemplo.com.br>",
  APP_URL: "https://exemplo.com.br/",
};

describe("lerConfigDoEmail", () => {
  it("fica desligado sem a chave ou sem o remetente", () => {
    expect(lerConfigDoEmail({}).ligado).toBe(false);
    expect(lerConfigDoEmail({ RESEND_API_KEY: "re_x", VERCEL_ENV: "production" }).ligado).toBe(false);
    expect(lerConfigDoEmail({ EMAIL_FROM: base.EMAIL_FROM, VERCEL_ENV: "production" }).ligado).toBe(false);
  });

  it("liga em produção com chave, remetente e endereço", () => {
    const c = lerConfigDoEmail({ ...base, VERCEL_ENV: "production" });
    expect(c).toEqual({
      ligado: true,
      apiKey: "re_teste",
      remetente: base.EMAIL_FROM,
      responderPara: null,
      destinoDeTeste: null,
      urlDoApp: "https://exemplo.com.br",
    });
  });

  it("fora da produção não manda nada sem a caixa de teste", () => {
    expect(lerConfigDoEmail({ ...base, VERCEL_ENV: "preview" }).ligado).toBe(false);
    expect(lerConfigDoEmail({ ...base }).ligado).toBe(false);
    const c = lerConfigDoEmail({ ...base, VERCEL_ENV: "preview", EMAIL_DESTINO_TESTE: "teste@exemplo.com" });
    expect(c.ligado && c.destinoDeTeste).toBe("teste@exemplo.com");
  });

  it("recusa endereços inválidos em vez de mandar torto", () => {
    expect(lerConfigDoEmail({ ...base, VERCEL_ENV: "production", EMAIL_FROM: "sem arroba" }).ligado).toBe(false);
    expect(
      lerConfigDoEmail({ ...base, VERCEL_ENV: "production", EMAIL_DESTINO_TESTE: "x" }).ligado,
    ).toBe(false);
    expect(lerConfigDoEmail({ ...base, VERCEL_ENV: "production", EMAIL_REPLY_TO: "x" }).ligado).toBe(false);
  });

  it("sem endereço do app, fica desligado", () => {
    const { APP_URL: _, ...semUrl } = base;
    void _;
    expect(lerConfigDoEmail({ ...semUrl, VERCEL_ENV: "production" }).ligado).toBe(false);
  });
});

describe("urlDoApp", () => {
  it("prefere APP_URL e cai no domínio de produção da Vercel", () => {
    expect(urlDoApp({ APP_URL: "https://a.com//" })).toBe("https://a.com");
    expect(urlDoApp({ VERCEL_PROJECT_PRODUCTION_URL: "mentoria-bay.vercel.app" })).toBe(
      "https://mentoria-bay.vercel.app",
    );
    expect(urlDoApp({})).toBeNull();
  });
});

describe("remetente", () => {
  it("separa nome e endereço", () => {
    expect(enderecoDoRemetente("Plataforma <a@b.com>")).toBe("a@b.com");
    expect(enderecoDoRemetente("a@b.com")).toBe("a@b.com");
    expect(nomeDoRemetente("Plataforma Viva <a@b.com>")).toBe("Plataforma Viva");
    expect(nomeDoRemetente('"Plataforma" <a@b.com>')).toBe("Plataforma");
    expect(nomeDoRemetente("a@b.com")).toBeNull();
  });
});
