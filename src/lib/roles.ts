import type { NomeIcone } from "@/components/ui/icones";
import { type Role } from "@/lib/auth/claims";
import { cap, type Terms } from "@/lib/terms";

export type { Role };
export { HOME_BY_ROLE } from "@/lib/auth/routes";

/** Casca visual. O `moderator` usa a casca do `admin` — é delegado dela. */
export type Shell = "professional" | "partner" | "org" | "admin";

/**
 * O ícone vai por nome, não por componente: esta lista é montada na `Sidebar`
 * (servidor) e entregue a `NavLinks` (cliente), e só dado serializável
 * atravessa essa fronteira.
 */
export type NavItem = { href: string; label: string; icone: NomeIcone };

/** Aba da barra do celular, com número opcional (mensagens não lidas). */
export type Aba = NavItem & { contador?: number };

/**
 * Fila de decisões (F1.5): a caixa da moderação para candidaturas a Parceiro,
 * denúncias, avaliações baixas e contestações. Ainda não foi implementada, então
 * fica fora do menu e a rota responde 404. Desligada em 19/12/2026 a pedido do
 * João; volta no dia em que a F1.5 for feita. Para religar, troque para `true`.
 */
export const FILA_DE_DECISOES_ATIVA = false;

const FILA_DE_DECISOES: NavItem = { href: "/admin/fila", label: "Fila de decisões", icone: "inbox" };

export const SHELL_BY_ROLE: Record<Role, Shell> = {
  professional: "professional",
  partner: "partner",
  org_admin: "org",
  admin: "admin",
  moderator: "admin",
};

/**
 * Rótulo e navegação são funções dos termos, não constantes.
 *
 * Constante seria avaliada na importação, com o vocabulário default fixado no
 * bundle — e empresa que chama Parceiro de outra coisa veria "Parceiros" na
 * navegação e o termo dela no resto da tela.
 */
export function shellLabel(shell: Shell, t: Terms): string {
  switch (shell) {
    case "professional":
      return t.professional;
    case "partner":
      return t.partner;
    case "org":
      return t.orgAdmin;
    case "admin":
      return t.admin;
  }
}

export function navFor(shell: Shell, t: Terms): NavItem[] {
  switch (shell) {
    case "professional":
      return [
        { href: "/inicio", label: "Início", icone: "home" },
        { href: "/parceiros", label: t.partners, icone: "handshake" },
        { href: "/agenda", label: "Minha agenda", icone: "calendar" },
        { href: "/conversas", label: "Conversas", icone: "conversa" },
        { href: "/planos", label: "Planos de ação", icone: "plano" },
        { href: "/fichas", label: `Minhas ${t.fichas}`, icone: "coins" },
      ];
    case "partner":
      return [
        { href: "/parceiro/inicio", label: "Início", icone: "home" },
        { href: "/parceiro/agenda", label: "Agenda", icone: "calendar" },
        { href: "/parceiro/sessoes", label: cap(t.sessions), icone: "inbox" },
        { href: "/parceiro/conversas", label: "Conversas", icone: "conversa" },
        { href: "/parceiro/disponibilidade", label: "Disponibilidade", icone: "calendar-clock" },
        { href: "/parceiro/perfil", label: "Meu perfil", icone: "user" },
      ];
    case "org":
      return [
        { href: "/empresa/painel", label: "Painel", icone: "dashboard" },
        { href: "/empresa/colaboradores", label: "Colaboradores", icone: "users" },
        { href: "/empresa/fichas", label: `${cap(t.fichas)} do contrato`, icone: "coins" },
      ];
    case "admin":
      return [
        { href: "/admin/painel", label: "Painel", icone: "dashboard" },
        { href: "/admin/empresas", label: t.orgs, icone: "building" },
        { href: "/admin/contas-pessoais", label: t.individuals, icone: "user" },
        { href: "/admin/cadastros", label: "Cadastros", icone: "user-check" },
        { href: "/admin/parceiros", label: t.partners, icone: "handshake" },
        { href: "/admin/usuarios", label: "Usuários", icone: "users" },
        { href: "/admin/atividade", label: "Atividade", icone: "history" },
        ...(FILA_DE_DECISOES_ATIVA ? [FILA_DE_DECISOES] : []),
        { href: "/admin/personalizacao", label: "Personalização", icone: "palette" },
        { href: "/admin/status", label: "Status do app", icone: "atividade" },
      ];
  }
}

/**
 * A barra de abas do celular: as quatro telas que se usa toda semana, ao
 * alcance do polegar. O resto fica em "Mais", que abre o menu completo.
 *
 * Só Profissional e Parceiro: quem usa no celular. RH e operadora trabalham no
 * computador, e lá a sidebar já está sempre à vista.
 *
 * Análise de UX de 17/12/2026: com o menu só atrás do botão de três linhas, a
 * navegação some no celular (NN/g mediu 44% de uso com menu escondido contra
 * 89% com navegação à vista).
 */
export function abasFor(shell: Shell, t: Terms, naoLidas = 0): Aba[] | null {
  const conversas = naoLidas > 0 ? { contador: naoLidas } : {};
  switch (shell) {
    case "professional":
      return [
        { href: "/inicio", label: "Início", icone: "home" },
        { href: "/parceiros", label: t.partners, icone: "handshake" },
        { href: "/agenda", label: "Agenda", icone: "calendar" },
        { href: "/conversas", label: "Conversas", icone: "conversa", ...conversas },
      ];
    case "partner":
      return [
        { href: "/parceiro/inicio", label: "Início", icone: "home" },
        { href: "/parceiro/agenda", label: "Agenda", icone: "calendar" },
        { href: "/parceiro/sessoes", label: cap(t.sessions), icone: "inbox" },
        { href: "/parceiro/conversas", label: "Conversas", icone: "conversa", ...conversas },
      ];
    default:
      return null;
  }
}

/** Item do menu do admin, com contador opcional (o que espera decisão). */
export type ItemDoAdmin = NavItem & { contador?: number };

/** Grupo do menu lateral do admin, no modelo dos outros projetos (CISA). */
export type GrupoDoAdmin = { titulo: string; itens: ItemDoAdmin[] };

/**
 * O menu do admin agrupado por assunto, no modelo do painel do CISA: o que
 * pede decisão primeiro, com contador; depois as pessoas e a plataforma.
 * Mesmas rotas de `navFor("admin")`, que continua servindo a galeria.
 */
export function gruposDoAdmin(t: Terms, contadores: { cadastros: number }): GrupoDoAdmin[] {
  return [
    { titulo: "Painel", itens: [{ href: "/admin/painel", label: "Início", icone: "dashboard" }] },
    {
      titulo: "Decisões",
      itens: [
        { href: "/admin/cadastros", label: "Cadastros", icone: "user-check", contador: contadores.cadastros },
        ...(FILA_DE_DECISOES_ATIVA ? [FILA_DE_DECISOES] : []),
      ],
    },
    {
      titulo: "Pessoas",
      itens: [
        { href: "/admin/empresas", label: t.orgs, icone: "building" },
        { href: "/admin/parceiros", label: t.partners, icone: "handshake" },
        { href: "/admin/contas-pessoais", label: t.individuals, icone: "user" },
      ],
    },
    {
      titulo: "Plataforma",
      itens: [
        { href: "/admin/usuarios", label: "Usuários", icone: "users" },
        { href: "/admin/atividade", label: "Atividade", icone: "history" },
        { href: "/admin/personalizacao", label: "Personalização", icone: "palette" },
        { href: "/admin/status", label: "Status do app", icone: "atividade" },
      ],
    },
  ];
}
