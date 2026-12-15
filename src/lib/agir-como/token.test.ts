import { describe, expect, it } from "vitest";
import { DURACAO_MS, assinarAgindoComo, lerAgindoComo, type AgindoComo } from "./token";

const CHAVE = "chave-de-teste";
const AGORA = 1_800_000_000_000;
const dados: AgindoComo = {
  adminId: "11111111-1111-4111-8111-111111111111",
  alvoId: "22222222-2222-4222-8222-222222222222",
  alvoNome: "Odilia",
  alvoPapel: "partner",
  expira: AGORA + DURACAO_MS,
};

describe("bilhete do agir como", () => {
  it("lê de volta o que assinou", () => {
    expect(lerAgindoComo(assinarAgindoComo(dados, CHAVE), CHAVE, AGORA)).toEqual(dados);
  });

  it("recusa assinatura de outra chave", () => {
    expect(lerAgindoComo(assinarAgindoComo(dados, "outra"), CHAVE, AGORA)).toBeNull();
  });

  it("recusa corpo trocado com a assinatura antiga", () => {
    const [, sig] = assinarAgindoComo(dados, CHAVE).split(".");
    const forjado = Buffer.from(JSON.stringify({ ...dados, adminId: dados.alvoId })).toString("base64url");
    expect(lerAgindoComo(`${forjado}.${sig}`, CHAVE, AGORA)).toBeNull();
  });

  it("recusa depois de expirar", () => {
    expect(lerAgindoComo(assinarAgindoComo(dados, CHAVE), CHAVE, dados.expira)).toBeNull();
  });

  it("recusa vazio e lixo", () => {
    expect(lerAgindoComo(undefined, CHAVE, AGORA)).toBeNull();
    expect(lerAgindoComo("", CHAVE, AGORA)).toBeNull();
    expect(lerAgindoComo("abc", CHAVE, AGORA)).toBeNull();
    expect(lerAgindoComo("a.b.c", CHAVE, AGORA)).toBeNull();
  });
});
