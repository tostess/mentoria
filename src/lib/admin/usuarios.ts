import type { Terms } from "@/lib/terms";
import type { UsuarioNaLista } from "./tipos";

/**
 * A tela de Usuários do admin (19/12/2026, pedido do João): todas as contas da
 * plataforma numa lista só, e a criação das contas da operação.
 *
 * Puro: sem banco e sem React, para a tabela (cliente) e a página (servidor)
 * dividirem as mesmas regras.
 */

export type Papel = UsuarioNaLista["papel"];

/** A ordem dos filtros e da lista: a operação primeiro, depois quem usa. */
export const ORDEM_DOS_PAPEIS: readonly Papel[] = [
  "admin",
  "moderator",
  "org_admin",
  "partner",
  "professional",
];

export function ehDaOperacao(papel: Papel): boolean {
  return papel === "admin" || papel === "moderator";
}

/** O nome do papel com os termos da empresa — nunca o código do banco. */
export function rotuloDoPapel(u: Pick<UsuarioNaLista, "papel" | "tipoDeConta">, t: Terms): string {
  switch (u.papel) {
    case "admin":
      return t.admin;
    case "moderator":
      return t.moderator;
    case "org_admin":
      return t.orgAdmin;
    case "partner":
      return t.partner;
    case "professional":
      return u.tipoDeConta === "individual" ? t.individual : t.professional;
  }
}

/**
 * Onde a pessoa é cuidada no admin. A conta da operação não tem página própria:
 * ela é cuidada na própria tela de Usuários.
 */
export function linkDoUsuario(u: Pick<UsuarioNaLista, "id" | "papel" | "orgId" | "tipoDeConta">): string | null {
  switch (u.papel) {
    case "partner":
      return `/admin/parceiros/${u.id}`;
    case "professional":
      if (u.tipoDeConta === "individual") return `/admin/contas-pessoais/${u.id}`;
      return u.orgId === null ? null : `/admin/empresas/${u.orgId}/pessoas/${u.id}`;
    case "org_admin":
      return u.orgId === null ? null : `/admin/empresas/${u.orgId}`;
    default:
      return null;
  }
}

/** Ordena pela ordem dos papéis e, dentro de cada um, pelo nome. */
export function ordenarUsuarios<T extends Pick<UsuarioNaLista, "papel" | "nome">>(lista: T[]): T[] {
  return [...lista].sort((a, b) => {
    const p = ORDEM_DOS_PAPEIS.indexOf(a.papel) - ORDEM_DOS_PAPEIS.indexOf(b.papel);
    return p !== 0 ? p : a.nome.localeCompare(b.nome, "pt-BR");
  });
}
