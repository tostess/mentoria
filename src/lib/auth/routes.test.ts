import { describe, expect, it } from "vitest";
import { ROLES, type Role } from "./claims";
import {
  canAccess,
  HOME_BY_ROLE,
  isOpenPath,
  isPublicPath,
  matchesPrefix,
  rolesFor,
  safeNext,
} from "./routes";
import { DEFAULT_TERMS } from "@/lib/terms";
import { abasFor, FILA_DE_DECISOES_ATIVA, gruposDoAdmin, navFor, SHELL_BY_ROLE, type Shell } from "@/lib/roles";

describe("prefixo por segmento", () => {
  /**
   * `/parceiros` é a busca do Profissional e `/parceiro` é a casca do
   * Parceiro. Uma é prefixo textual da outra, então `startsWith` puro mandaria
   * todo Profissional para a casca errada — e como as duas telas existem, o
   * erro não apareceria como 404, apareceria como papel trocado.
   */
  it("não confunde /parceiros com /parceiro", () => {
    expect(matchesPrefix("/parceiros", "/parceiro")).toBe(false);
    expect(rolesFor("/parceiros")).toEqual(["professional"]);
    expect(rolesFor("/parceiro/inicio")).toEqual(["partner"]);
    expect(canAccess("professional", "/parceiros")).toBe(true);
    expect(canAccess("professional", "/parceiro/inicio")).toBe(false);
    expect(canAccess("partner", "/parceiros")).toBe(false);
  });

  it("casa o próprio caminho e o que desce dele", () => {
    expect(matchesPrefix("/admin", "/admin")).toBe(true);
    expect(matchesPrefix("/admin/painel", "/admin")).toBe(true);
    expect(matchesPrefix("/administracao", "/admin")).toBe(false);
  });
});

describe("acesso por papel", () => {
  it("cada papel entra na própria casa", () => {
    for (const role of ROLES) {
      expect(canAccess(role, HOME_BY_ROLE[role])).toBe(true);
    }
  });

  it("moderador acompanha o admin, e só ele", () => {
    expect(canAccess("moderator", "/admin/fila")).toBe(true);
    expect(canAccess("moderator", "/empresa/painel")).toBe(false);
    expect(canAccess("moderator", "/inicio")).toBe(false);
  });

  it("RH não alcança rota de sessão — invariante 10 começa na rota", () => {
    expect(canAccess("org_admin", "/agenda")).toBe(false);
    expect(canAccess("org_admin", "/parceiro/sessoes")).toBe(false);
    expect(canAccess("org_admin", "/sala/qualquer")).toBe(false);
  });

  it("a sala é dos dois lados da sessão e de mais ninguém", () => {
    expect(rolesFor("/sala/abc")).toEqual(["professional", "partner"]);
    expect(rolesFor("/sala/abc/fim")).toEqual(["professional", "partner"]);
    expect(canAccess("admin", "/sala/abc")).toBe(false);
    expect(canAccess("moderator", "/sala/abc")).toBe(false);
  });

  it("rota sem dono é de todos — `/design` não é de papel nenhum", () => {
    expect(rolesFor("/design")).toBeNull();
    expect(canAccess("professional", "/design")).toBe(true);
  });

  it("o cadastro do avulso é público, com a página de confirmação", () => {
    expect(isPublicPath("/cadastro")).toBe(true);
    expect(isPublicPath("/cadastro/confirmado")).toBe(true);
    expect(isPublicPath("/cadastros")).toBe(false);
    expect(rolesFor("/cadastro")).toBeNull();
  });

  it("pedir o link de senha é público; a página do link abre com ou sem sessão", () => {
    expect(isPublicPath("/recuperar-senha")).toBe(true);
    expect(isOpenPath("/redefinir-senha")).toBe(true);
    expect(isPublicPath("/redefinir-senha")).toBe(false);
    expect(safeNext("/redefinir-senha", "professional")).toBeNull();
    expect(safeNext("/recuperar-senha", "admin")).toBeNull();
  });

  it("/admin/cadastros é da equipe da operadora, não do avulso", () => {
    expect(canAccess("admin", "/admin/cadastros")).toBe(true);
    expect(canAccess("moderator", "/admin/cadastros")).toBe(true);
    expect(canAccess("professional", "/admin/cadastros")).toBe(false);
  });

  it("/entrar é pública e nenhuma casca é", () => {
    expect(isPublicPath("/entrar")).toBe(true);
    for (const role of ROLES) {
      expect(isPublicPath(HOME_BY_ROLE[role])).toBe(false);
    }
  });
});

/**
 * A navegação e a tabela de acesso são escritas em arquivos diferentes e têm
 * tudo para divergir. Este teste amarra as duas: um item de menu que o papel
 * não pode abrir é um link para um redirecionamento.
 */
describe("navegação e acesso não divergem", () => {
  const SHELLS: Shell[] = ["professional", "partner", "org", "admin"];

  it.each(SHELLS)("todo item da casca %s é acessível a quem a usa", (shell) => {
    const donos = ROLES.filter((role) => SHELL_BY_ROLE[role] === shell);
    expect(donos.length).toBeGreaterThan(0);

    for (const item of navFor(shell, DEFAULT_TERMS)) {
      for (const role of ROLES) {
        expect(canAccess(role, item.href)).toBe(donos.includes(role));
      }
    }
  });
});

describe("abas do celular", () => {
  it("são atalhos do próprio menu: toda aba está na navegação da casca", () => {
    const shells: Shell[] = ["professional", "partner", "org", "admin"];
    for (const shell of shells) {
      const menu = navFor(shell, DEFAULT_TERMS).map((i) => i.href);
      for (const aba of abasFor(shell, DEFAULT_TERMS) ?? []) {
        expect(menu).toContain(aba.href);
      }
    }
  });

  it("só Profissional e Parceiro têm abas, no máximo quatro (a quinta é Mais)", () => {
    expect(abasFor("org", DEFAULT_TERMS)).toBeNull();
    expect(abasFor("admin", DEFAULT_TERMS)).toBeNull();
    expect(abasFor("professional", DEFAULT_TERMS)?.length).toBe(4);
    expect(abasFor("partner", DEFAULT_TERMS)?.length).toBe(4);
  });

  it("o número de não lidas vai só na aba de conversas", () => {
    const abas = abasFor("professional", DEFAULT_TERMS, 3) ?? [];
    expect(abas.filter((a) => a.contador !== undefined).map((a) => [a.href, a.contador])).toEqual([
      ["/conversas", 3],
    ]);
    expect((abasFor("partner", DEFAULT_TERMS, 0) ?? []).some((a) => a.contador !== undefined)).toBe(false);
  });
});

describe("safeNext", () => {
  const pro: Role = "professional";

  it("aceita caminho interno que o papel abre", () => {
    expect(safeNext("/agenda", pro)).toBe("/agenda");
    expect(safeNext("/agenda?dia=hoje", pro)).toBe("/agenda?dia=hoje");
  });

  it("recusa destino externo", () => {
    expect(safeNext("//evil.example", pro)).toBeNull();
    expect(safeNext("https://evil.example", pro)).toBeNull();
    expect(safeNext("evil.example", pro)).toBeNull();
  });

  it("recusa a barra invertida, que o navegador lê como barra", () => {
    // `new URL("/\\evil.example", base)` vai para https://evil.example/.
    expect(safeNext("/\\evil.example", pro)).toBeNull();
    expect(safeNext("/\\/evil.example", pro)).toBeNull();
    expect(safeNext("/\\\\evil.example", pro)).toBeNull();
    expect(safeNext("/agenda\\..\\x", pro)).toBeNull();
  });

  it("recusa espaço e caractere de controle no destino", () => {
    expect(safeNext("/\t/evil.example", pro)).toBeNull();
    expect(safeNext("/ /evil.example", pro)).toBeNull();
    expect(safeNext("/\n/evil.example", pro)).toBeNull();
  });

  it("aceita o destino codificado, que não sai do site", () => {
    expect(safeNext("/agenda?nome=Ana%20Silva", pro)).toBe("/agenda?nome=Ana%20Silva");
  });

  it("recusa rota de outro papel — só produziria um segundo desvio", () => {
    expect(safeNext("/admin/painel", pro)).toBeNull();
    expect(safeNext("/parceiro/inicio", pro)).toBeNull();
  });

  it("recusa voltar para a própria entrada", () => {
    expect(safeNext("/entrar", pro)).toBeNull();
  });

  it("vazio é ausência de destino", () => {
    expect(safeNext(null, pro)).toBeNull();
    expect(safeNext("", pro)).toBeNull();
  });
});

describe("fila de decisões desligada", () => {
  it("fica fora dos menus do admin enquanto não for implementada", () => {
    expect(FILA_DE_DECISOES_ATIVA).toBe(false);
    const menu = navFor("admin", DEFAULT_TERMS).map((i) => i.href);
    const grupos = gruposDoAdmin(DEFAULT_TERMS, { cadastros: 0 }).flatMap((g) => g.itens.map((i) => i.href));
    expect(menu).not.toContain("/admin/fila");
    expect(grupos).not.toContain("/admin/fila");
  });
});

describe("tela de usuários", () => {
  it("aparece nos dois menus do admin e só abre para a operação", () => {
    const menu = navFor("admin", DEFAULT_TERMS).map((i) => i.href);
    const grupos = gruposDoAdmin(DEFAULT_TERMS, { cadastros: 0 }).flatMap((g) => g.itens.map((i) => i.href));
    expect(menu).toContain("/admin/usuarios");
    expect(grupos).toContain("/admin/usuarios");
    expect(canAccess("admin", "/admin/usuarios")).toBe(true);
    expect(canAccess("partner", "/admin/usuarios")).toBe(false);
    expect(canAccess("org_admin", "/admin/usuarios")).toBe(false);
  });
});
