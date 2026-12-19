import { describe, expect, it } from "vitest";
import { DEFAULT_TERMS } from "@/lib/terms";
import { ehDaOperacao, linkDoUsuario, ordenarUsuarios, rotuloDoPapel } from "./usuarios";

const ID = "11111111-1111-4111-8111-111111111111";
const ORG = "22222222-2222-4222-8222-222222222222";

describe("tela de usuários", () => {
  it("só operadora e moderação são da operação", () => {
    expect(ehDaOperacao("admin")).toBe(true);
    expect(ehDaOperacao("moderator")).toBe(true);
    expect(ehDaOperacao("org_admin")).toBe(false);
    expect(ehDaOperacao("partner")).toBe(false);
    expect(ehDaOperacao("professional")).toBe(false);
  });

  it("o papel sai com os termos, e o avulso aparece como conta pessoal", () => {
    expect(rotuloDoPapel({ papel: "admin", tipoDeConta: null }, DEFAULT_TERMS)).toBe(DEFAULT_TERMS.admin);
    expect(rotuloDoPapel({ papel: "professional", tipoDeConta: "individual" }, DEFAULT_TERMS)).toBe(
      DEFAULT_TERMS.individual,
    );
    expect(rotuloDoPapel({ papel: "professional", tipoDeConta: "empresa" }, DEFAULT_TERMS)).toBe(
      DEFAULT_TERMS.professional,
    );
  });

  it("cada pessoa leva à página em que é cuidada; a operação não tem página", () => {
    expect(linkDoUsuario({ id: ID, papel: "partner", orgId: null, tipoDeConta: null })).toBe(`/admin/parceiros/${ID}`);
    expect(linkDoUsuario({ id: ID, papel: "professional", orgId: ORG, tipoDeConta: "individual" })).toBe(
      `/admin/contas-pessoais/${ID}`,
    );
    expect(linkDoUsuario({ id: ID, papel: "professional", orgId: ORG, tipoDeConta: "empresa" })).toBe(
      `/admin/empresas/${ORG}/pessoas/${ID}`,
    );
    expect(linkDoUsuario({ id: ID, papel: "org_admin", orgId: ORG, tipoDeConta: "empresa" })).toBe(`/admin/empresas/${ORG}`);
    expect(linkDoUsuario({ id: ID, papel: "admin", orgId: null, tipoDeConta: null })).toBeNull();
  });

  it("a operação vem primeiro, e o nome desempata", () => {
    const lista = ordenarUsuarios([
      { papel: "professional" as const, nome: "Ana" },
      { papel: "admin" as const, nome: "Zeca" },
      { papel: "partner" as const, nome: "Bia" },
      { papel: "admin" as const, nome: "Ágata" },
    ]);
    expect(lista.map((u) => u.nome)).toEqual(["Ágata", "Zeca", "Bia", "Ana"]);
  });
});
