import { describe, expect, it, vi } from "vitest";
import { lerConfigDoEmail } from "./config";
import { corpoDoEnvio, enviarPeloResend, FalhaNoEnvio, URL_DO_RESEND, type Ligado } from "./resend";

const email = { assunto: "Assunto", html: "<p>Oi</p>", texto: "Oi" };

function config(extra: Record<string, string> = {}): Ligado {
  const c = lerConfigDoEmail({
    RESEND_API_KEY: "re_teste",
    EMAIL_FROM: "Plataforma <nao-responda@exemplo.com.br>",
    APP_URL: "https://exemplo.com.br",
    VERCEL_ENV: "production",
    ...extra,
  });
  if (!c.ligado) throw new Error(c.motivo);
  return c;
}

describe("corpoDoEnvio", () => {
  it("manda para a pessoa em produção", () => {
    expect(corpoDoEnvio(config({ EMAIL_REPLY_TO: "suporte@exemplo.com.br" }), "ana@x.com", email)).toEqual({
      from: "Plataforma <nao-responda@exemplo.com.br>",
      to: ["ana@x.com"],
      subject: "Assunto",
      html: "<p>Oi</p>",
      text: "Oi",
      reply_to: "suporte@exemplo.com.br",
    });
  });

  it("com caixa de teste, a pessoa de verdade não recebe", () => {
    const corpo = corpoDoEnvio(config({ EMAIL_DESTINO_TESTE: "teste@exemplo.com" }), "ana@x.com", email);
    expect(corpo.to).toEqual(["teste@exemplo.com"]);
    expect(corpo.subject).toBe("[teste para ana@x.com] Assunto");
  });
});

describe("enviarPeloResend", () => {
  it("manda a chave de idempotência e devolve o id", async () => {
    const fetchFalso = vi.fn(async () => Response.json({ id: "email_1" }));
    const r = await enviarPeloResend(config(), "ana@x.com", email, "reminder1_b_u", fetchFalso);
    expect(r.id).toBe("email_1");
    const [url, init] = fetchFalso.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe(URL_DO_RESEND);
    const h = init.headers as Record<string, string>;
    expect(h["idempotency-key"]).toBe("reminder1_b_u");
    expect(h.authorization).toBe("Bearer re_teste");
  });

  it("estoura com o status quando o Resend recusa", async () => {
    const fetchFalso = vi.fn(async () => new Response("domínio não verificado", { status: 403 }));
    await expect(enviarPeloResend(config(), "ana@x.com", email, "k", fetchFalso)).rejects.toBeInstanceOf(
      FalhaNoEnvio,
    );
  });
});
