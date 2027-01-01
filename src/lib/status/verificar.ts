import "server-only";

import { getSql, modoDaConexaoAtual } from "@/lib/db";
import { loadAppConfigEstrito } from "@/lib/config/load";
import { lerAtrasos, type Atrasos } from "@/lib/cron/atrasos";
import { lerRodadas, type RodadaRegistrada } from "@/lib/cron/rodadas";
import { createAdminClient } from "@/lib/supabase/admin";
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL, hasSupabasePublicEnv } from "@/lib/env";
import { hasDailyApiKey, hasDatabaseUrl, hasSecretKey, requireDailyApiKey } from "@/lib/env.server";
import { DAILY_API } from "@/lib/video/daily";
import { quandoRelativo } from "@/lib/formato";
import type { Terms } from "@/lib/terms";
import {
  avaliarRodada,
  efeitoDaRecarga,
  efeitoDasSessoes,
  efeitoDosPedidos,
  estadoPorTempo,
  juntarCron,
  LIMITE_MS,
  REGRAS_DOS_CRONS,
  type EfeitoDoCron,
  type Medicao,
  type Parte,
} from "./regras";

/**
 * As medições do painel de status (`/admin/status`).
 *
 * Tudo é leitura. Nada aqui escreve no banco, cria sala no Daily ou envia
 * e-mail. As consultas ao banco vão **em sequência** (a conexão de runtime
 * pode ser `max: 1`, ver `lib/db/index.ts`); as chamadas HTTP vão em paralelo
 * com elas. Cada medição tem tempo limite, para uma parte lenta não travar a
 * tela inteira.
 *
 * Fora de desenvolvimento a mensagem de erro não vai para a tela: fica no log.
 */

const TEMPO_LIMITE_MS = 6_000;

class TempoEsgotado extends Error {
  constructor() {
    super("tempo esgotado");
  }
}

async function comLimite<T>(promessa: Promise<T>, ms = TEMPO_LIMITE_MS): Promise<T> {
  let relogio: ReturnType<typeof setTimeout> | undefined;
  const limite = new Promise<never>((_, rejeitar) => {
    relogio = setTimeout(() => rejeitar(new TempoEsgotado()), ms);
  });
  try {
    return await Promise.race([promessa, limite]);
  } finally {
    clearTimeout(relogio);
  }
}

type Resultado<T> = Medicao & { valor?: T; esgotou?: boolean };

async function medir<T>(nome: string, rodar: () => Promise<T>): Promise<Resultado<T>> {
  const comecou = Date.now();
  try {
    const valor = await comLimite(rodar());
    return { ok: true, ms: Date.now() - comecou, valor };
  } catch (erro) {
    console.error(`[status:${nome}]`, erro instanceof Error ? erro.message : erro);
    return { ok: false, ms: Date.now() - comecou, esgotou: erro instanceof TempoEsgotado };
  }
}

function ms(m: Medicao): string {
  return `respondeu em ${m.ms} ms`;
}

// ---------------------------------------------------------------------------
// Banco (sequencial)
// ---------------------------------------------------------------------------

type LeituraDoBanco = {
  conexao: Resultado<void>;
  atrasos: Atrasos | null;
  rodadas: RodadaRegistrada[] | null;
  rodadasFalharam: boolean;
};

async function lerBanco(agora: Date): Promise<LeituraDoBanco> {
  if (!hasDatabaseUrl) {
    return { conexao: { ok: false, ms: 0 }, atrasos: null, rodadas: null, rodadasFalharam: true };
  }

  // Mesma prova do `/api/health`: `select 1` e uma transação. De 22 a 26/12 o
  // primeiro passava e toda transação quebrava.
  const conexao = await medir("banco", async () => {
    const sql = getSql();
    await sql`select 1`;
    await sql.begin(async (tx) => {
      await tx`select 1`;
    });
  });
  if (!conexao.ok) return { conexao, atrasos: null, rodadas: null, rodadasFalharam: true };

  const atrasos = await medir("atrasos", async () => {
    const { limits } = await loadAppConfigEstrito();
    return lerAtrasos(getSql(), {
      agora,
      toleranciaMin: limits.sessionGraceMinutes,
      prazoDoPedidoHoras: limits.pendingExpiresHours,
    });
  });

  const rodadas = await medir("rodadas", () => lerRodadas());

  return {
    conexao,
    atrasos: atrasos.ok ? (atrasos.valor ?? null) : null,
    rodadas: rodadas.ok ? (rodadas.valor ?? null) : null,
    rodadasFalharam: !rodadas.ok,
  };
}

// ---------------------------------------------------------------------------
// Serviços por HTTP (em paralelo)
// ---------------------------------------------------------------------------

/** O serviço de login do Supabase (o mesmo que o app usa para entrar). */
async function medirAutenticacao(): Promise<Resultado<void>> {
  if (!hasSupabasePublicEnv) return { ok: false, ms: 0 };
  return medir("autenticacao", async () => {
    const resposta = await fetch(`${SUPABASE_URL}/auth/v1/health`, {
      headers: { apikey: SUPABASE_PUBLISHABLE_KEY },
      cache: "no-store",
    });
    if (!resposta.ok) throw new Error(`auth respondeu ${resposta.status}`);
  });
}

/**
 * O caminho das conversas: o chat lê `chat_messages` pelo PostgREST, sob RLS,
 * a cada 15 segundos. A consulta vai **sem login**, então a RLS devolve zero
 * linhas e nenhuma mensagem é lida: só prova que o caminho responde.
 */
async function medirConversas(): Promise<Resultado<void>> {
  if (!hasSupabasePublicEnv) return { ok: false, ms: 0 };
  return medir("conversas", async () => {
    const resposta = await fetch(`${SUPABASE_URL}/rest/v1/chat_messages?select=id&limit=1`, {
      // Só `apikey`: serve para a chave `sb_publishable_` e para a `anon` antiga.
      headers: { apikey: SUPABASE_PUBLISHABLE_KEY },
      cache: "no-store",
    });
    if (!resposta.ok) throw new Error(`rest respondeu ${resposta.status}`);
  });
}

/** O depósito das fotos dos Parceiros. Só lê a configuração do bucket. */
async function medirFotos(): Promise<Resultado<void>> {
  if (!hasSecretKey || !hasSupabasePublicEnv) return { ok: false, ms: 0 };
  return medir("fotos", async () => {
    const { error } = await createAdminClient().storage.getBucket("fotos");
    if (error) throw error;
  });
}

/** A conta do Daily responde com a chave deste ambiente? Só lê o domínio. */
async function medirVideo(): Promise<Resultado<void> | "sem-chave"> {
  if (!hasDailyApiKey) return "sem-chave";
  return medir("video", async () => {
    const resposta = await fetch(`${DAILY_API}/`, {
      headers: { authorization: `Bearer ${requireDailyApiKey()}` },
      cache: "no-store",
    });
    if (!resposta.ok) throw new Error(`daily respondeu ${resposta.status}`);
  });
}

// ---------------------------------------------------------------------------
// Montagem
// ---------------------------------------------------------------------------

function parteDeServico(
  id: string,
  nome: string,
  grupo: Parte["grupo"],
  m: Resultado<void>,
  limiteMs: number,
  frases: { ok: string; lento: string; fora: string },
): Parte {
  const estado = estadoPorTempo(m, limiteMs);
  const resumo = estado === "ok" ? frases.ok : estado === "atencao" ? frases.lento : frases.fora;
  const detalhe = m.ok ? ms(m) : m.esgotou ? `sem resposta em ${TEMPO_LIMITE_MS / 1000} s` : undefined;
  return { id, nome, grupo, estado, resumo, detalhe };
}

type Cron = {
  job: keyof typeof REGRAS_DOS_CRONS;
  nome: string;
  ok: string;
  efeito: (a: Atrasos) => EfeitoDoCron;
};

function crons(t: Terms): Cron[] {
  return [
    {
      job: "close-sessions",
      nome: `Fechar ${t.sessions}`,
      ok: `Fecha as ${t.sessions} que terminaram e registra quem compareceu. Roda a cada 15 minutos.`,
      efeito: (a) => efeitoDasSessoes(a.sessoesSemFechar, t),
    },
    {
      job: "expire-pending",
      nome: "Expirar pedidos",
      ok: `Expira os pedidos de ${t.session} sem resposta e devolve a ${t.ficha}. Roda a cada hora.`,
      efeito: (a) => efeitoDosPedidos(a.pedidosSemExpirar, t),
    },
    {
      job: "allocate-monthly",
      nome: `Recarga mensal de ${t.fichas}`,
      ok: `Recarrega as ${t.fichas} dos colaboradores das ${t.orgs.toLowerCase()}. Roda nos dias 1, 2 e 3.`,
      efeito: (a) => efeitoDaRecarga(a.recargaDoMesFaltando, t),
    },
    {
      job: "anonymize-signups",
      nome: "Limpeza de cadastros recusados",
      ok: "Apaga os dados de cadastros recusados há mais de 90 dias. Roda todo dia.",
      efeito: () => null,
    },
    {
      job: "send-reminders",
      nome: "Lembretes por e-mail",
      ok: `Manda os lembretes de 24 h e 1 h antes da ${t.session}, quando o e-mail estiver ligado. Roda a cada 15 minutos.`,
      efeito: () => null,
    },
  ];
}

function partesDosCrons(banco: LeituraDoBanco, agora: Date, t: Terms): Parte[] {
  return crons(t).map(({ job, nome, ok, efeito }) => {
    const registro = banco.rodadas?.find((r) => r.job === job) ?? null;
    const rodada = avaliarRodada(
      registro
        ? { rodouEm: registro.lastRunAt, status: registro.lastStatus, falhasSeguidas: registro.consecutiveFailures }
        : null,
      REGRAS_DOS_CRONS[job],
      agora,
    );
    const ef = banco.atrasos ? efeito(banco.atrasos) : null;

    const semRegistro = !banco.conexao.ok
      ? "Sem banco, não dá para conferir."
      : banco.rodadas === null && !banco.rodadasFalharam
        ? "Ainda não registra quando roda: falta aplicar a atualização do banco deste painel."
        : "Ainda não há rodada registrada.";

    const { estado, resumo } = juntarCron(rodada, ef, { ok, semRegistro });

    const partesDoDetalhe: string[] = [];
    if (registro) {
      partesDoDetalhe.push(`rodou ${quandoRelativo(registro.lastRunAt, agora)}`);
      if (registro.lastOkAt && registro.lastOkAt.getTime() !== registro.lastRunAt.getTime()) {
        partesDoDetalhe.push(`última vez sem erro ${quandoRelativo(registro.lastOkAt, agora)}`);
      }
    }

    return {
      id: `cron-${job}`,
      nome,
      grupo: "rotinas",
      estado: !banco.conexao.ok ? "fora" : estado,
      resumo,
      detalhe: partesDoDetalhe.length > 0 ? partesDoDetalhe.join(" · ") : undefined,
    } satisfies Parte;
  });
}

export type PainelDeStatus = {
  partes: Parte[];
  verificadoEm: Date;
  /** Sessão, transação ou direta: só para conferência técnica. */
  modoDaConexao: string | null;
  /** O código no ar, quando a Vercel informa. */
  versao: { ambiente: string | null; commit: string | null };
};

export async function verificarStatus(t: Terms, agora = new Date()): Promise<PainelDeStatus> {
  const [banco, autenticacao, conversas, fotos, video] = await Promise.all([
    lerBanco(agora),
    medirAutenticacao(),
    medirConversas(),
    medirFotos(),
    medirVideo(),
  ]);

  const partes: Parte[] = [
    parteDeServico("banco", "Banco de dados", "base", banco.conexao, LIMITE_MS.banco, {
      ok: "Lendo e gravando normalmente.",
      lento: "Respondendo, mas mais devagar que o normal.",
      fora: `Não respondeu. Agenda, ${t.fichas} e conversas param junto.`,
    }),
    parteDeServico("autenticacao", "Login", "base", autenticacao, LIMITE_MS.autenticacao, {
      ok: "Entrar, sair e trocar senha funcionando.",
      lento: "Respondendo, mas devagar. Entrar pode demorar.",
      fora: "O serviço de login não respondeu. Ninguém consegue entrar.",
    }),
    parteDeServico("fotos", `Fotos dos ${t.partners}`, "base", fotos, LIMITE_MS.fotos, {
      ok: "O depósito das fotos está respondendo.",
      lento: "Respondendo, mas devagar. As fotos podem demorar a aparecer.",
      fora: "O depósito das fotos não respondeu. Fotos não carregam nem sobem.",
    }),
    video === "sem-chave"
      ? {
          id: "video",
          nome: `Vídeo (sala da ${t.session})`,
          grupo: "sessoes",
          estado: "fora",
          resumo: "A chave do Daily não está configurada neste ambiente. A sala diz que o vídeo não está configurado.",
        }
      : parteDeServico("video", `Vídeo (sala da ${t.session})`, "sessoes", video, LIMITE_MS.video, {
          ok: "A conta do Daily responde: as salas abrem.",
          lento: "O Daily está respondendo devagar. A sala pode demorar a abrir.",
          fora: "O Daily não respondeu. As salas podem não abrir e as presenças não fecham.",
        }),
    parteDeServico("conversas", "Conversas", "sessoes", conversas, LIMITE_MS.autenticacao, {
      ok: "O caminho das mensagens está respondendo.",
      lento: "Respondendo, mas devagar. Mensagens podem demorar a chegar.",
      fora: "O caminho das mensagens não respondeu. As conversas não atualizam.",
    }),
    ...partesDosCrons(banco, agora, t),
    {
      id: "emails",
      nome: "E-mails",
      grupo: "avisos",
      estado: "atencao",
      resumo:
        "Confirmação de cadastro e troca de senha saem pelo envio padrão do Supabase, que tem limite por hora e só entrega para a equipe do projeto. Os e-mails próprios do app esperam o domínio da cliente.",
    },
  ];

  return {
    partes,
    verificadoEm: agora,
    modoDaConexao: modoDaConexaoAtual(),
    versao: {
      ambiente: process.env.VERCEL_ENV ?? null,
      commit: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? null,
    },
  };
}
