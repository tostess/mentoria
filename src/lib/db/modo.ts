/**
 * Como a `DATABASE_URL` chega ao Postgres, e com que opções abrir a conexão.
 *
 * - `transacao`: pooler de transação do Supabase (6543 ou `pgbouncer=true`).
 *   Cada statement pode cair num backend diferente, então prepared statement
 *   não serve e a conexão fica em uma só. É o modo que entala com requisições
 *   simultâneas (ver CLAUDE.md, "Achado na verificação da F4b").
 * - `sessao`: pooler de sessão do Supabase (host `*.pooler.supabase.com`,
 *   porta 5432). Cada conexão do app ganha um backend só dela enquanto
 *   estiver aberta, como numa conexão direta: aceita prepared statement e
 *   consultas em paralelo. As vagas do pooler de sessão são poucas, por isso o
 *   pool por instância é pequeno e devolve a conexão depressa.
 * - `direta`: Postgres sem pooler (local, ou `db.<ref>.supabase.co`).
 */
export type ModoDaConexao = "transacao" | "sessao" | "direta";

export type OpcoesDaConexao = {
  prepare: boolean;
  max: number;
  idle_timeout: number;
  connect_timeout: number;
  /** Só no pooler de transação; nos outros modos vale o padrão do postgres.js. */
  max_pipeline?: number;
};

/**
 * `DATABASE_POOLER=transacao` troca a porta 5432 do pooler do Supabase pela
 * 6543 (mesmo host, usuário e senha), sem mexer na `DATABASE_URL`, que é
 * sensível na Vercel e não pode ser lida para edição. Qualquer outro valor, ou
 * nenhum, deixa a URL como está. Voltar para o pooler de sessão é apagar a
 * variável e publicar de novo.
 */
export function urlDaConexao(url: string, pooler?: string): string {
  if (pooler?.trim().toLowerCase() !== "transacao") return url;
  return url.replace(/(@[^/@?#]+\.pooler\.supabase\.com):5432(?=[/?#]|$)/, "$1:6543");
}

/** Conexões por instância no pooler de sessão, quando a variável não diz. */
export const MAX_SESSAO_PADRAO = 3;

export function modoDaConexao(url: string): ModoDaConexao {
  if (url.includes("pgbouncer=true") || url.includes(":6543")) return "transacao";

  let host = "";
  try {
    host = new URL(url).hostname;
  } catch {
    return "direta";
  }
  return host.endsWith(".pooler.supabase.com") ? "sessao" : "direta";
}

/**
 * `maxSessao` vem de `DATABASE_POOL_MAX`; valor ausente ou inválido cai no
 * padrão. Só vale para o pooler de sessão.
 */
export function opcoesDaConexao(
  url: string,
  maxSessao?: string,
): OpcoesDaConexao {
  const modo = modoDaConexao(url);
  const base = { idle_timeout: 20, connect_timeout: 10 };

  // `max_pipeline: 0`: a conexão só recebe a próxima consulta quando a anterior
  // voltou. A trava antiga aparecia com consultas em fila (pipeline) nesta
  // conexão única; em 17/12/2026 o Supavisor já não travava assim (20 em
  // paralelo no Preview), mas a garantia fica.
  if (modo === "transacao")
    return { ...base, prepare: false, max: 1, max_pipeline: 0 };
  if (modo === "direta") return { ...base, prepare: true, max: 10 };

  const pedido = Number.parseInt(maxSessao ?? "", 10);
  const max =
    Number.isInteger(pedido) && pedido >= 1 && pedido <= 10
      ? pedido
      : MAX_SESSAO_PADRAO;
  return { ...base, prepare: true, max, idle_timeout: 5 };
}
