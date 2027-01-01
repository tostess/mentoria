/**
 * Regras do painel de status (`/admin/status`, 31/12/2026, pedido do João).
 *
 * Cada parte do app ganha um de quatro estados. Módulo puro: recebe o que foi
 * medido e devolve o estado e a frase. As medições moram em `verificar.ts`.
 *
 * - **ok**: funcionando bem.
 * - **atencao**: funciona, mas algo merece olhar (lento, falha solta, atraso).
 * - **fora**: não está funcionando.
 * - **desconhecido**: não há como medir ainda (ex.: cron sem registro).
 */

import type { Terms } from "@/lib/terms";

export type Estado = "ok" | "atencao" | "fora" | "desconhecido";

export type Parte = {
  id: string;
  nome: string;
  grupo: GrupoDaParte;
  estado: Estado;
  /** Uma frase, para quem não é técnico. */
  resumo: string;
  /** Dado de apoio, curto (tempo de resposta, quando rodou). */
  detalhe?: string;
};

export type GrupoDaParte = "base" | "sessoes" | "rotinas" | "avisos";

export const ROTULO_DO_GRUPO: Record<GrupoDaParte, string> = {
  base: "Base do app",
  sessoes: "Sessões",
  rotinas: "Rotinas automáticas",
  avisos: "Avisos por e-mail",
};

export const ROTULO_DO_ESTADO: Record<Estado, string> = {
  ok: "Funcionando",
  atencao: "Atenção",
  fora: "Fora do ar",
  desconhecido: "Sem registro",
};

const PESO: Record<Estado, number> = { desconhecido: 0, ok: 1, atencao: 2, fora: 3 };

/** O pior de dois estados. `desconhecido` só vence quando não há outro. */
export function pior(a: Estado, b: Estado): Estado {
  return PESO[a] >= PESO[b] ? a : b;
}

// ---------------------------------------------------------------------------
// Serviços medidos por tempo de resposta
// ---------------------------------------------------------------------------

export type Medicao = { ok: boolean; ms: number };

/**
 * Banco, autenticação, fotos e vídeo: falhou é fora; respondeu acima do
 * limite é atenção. Os limites ficam folgados: do `gru1` ao Supabase de São
 * Paulo um `select 1` leva dezenas de milissegundos.
 */
export function estadoPorTempo(m: Medicao, limiteMs: number): Estado {
  if (!m.ok) return "fora";
  return m.ms > limiteMs ? "atencao" : "ok";
}

export const LIMITE_MS = {
  banco: 1500,
  autenticacao: 2000,
  fotos: 2500,
  video: 3000,
} as const;

// ---------------------------------------------------------------------------
// Rotinas automáticas (crons)
// ---------------------------------------------------------------------------

export type RegraDoCron = {
  /** Sem rodada há mais que isto: atenção. */
  atencaoMin: number;
  /** Sem rodada há mais que isto: fora. */
  foraMin: number;
};

/**
 * Folga sobre o intervalo do `vercel.json`. O de 15 minutos fica em atenção
 * depois de três rodadas perdidas; o mensal só reclama passado o mês.
 */
export const REGRAS_DOS_CRONS: Record<string, RegraDoCron> = {
  "close-sessions": { atencaoMin: 45, foraMin: 120 },
  "expire-pending": { atencaoMin: 3 * 60, foraMin: 6 * 60 },
  "anonymize-signups": { atencaoMin: 30 * 60, foraMin: 54 * 60 },
  "allocate-monthly": { atencaoMin: 35 * 24 * 60, foraMin: 62 * 24 * 60 },
  "send-reminders": { atencaoMin: 45, foraMin: 120 },
};

export type RodadaDoCron = {
  rodouEm: Date;
  status: number;
  falhasSeguidas: number;
};

export type AvaliacaoDoCron = { estado: Estado; motivo: string | null };

/**
 * O cron está rodando e terminando bem?
 *
 * - Nenhum registro: desconhecido (tabela recém-criada, ou o cron nunca rodou
 *   desde que passou a registrar).
 * - Duas ou mais falhas seguidas (500): fora. Uma: atenção.
 * - 207 (parte falhou): atenção.
 * - Sem rodar há tempo demais: atenção ou fora, pela regra do cron.
 */
export function avaliarRodada(
  rodada: RodadaDoCron | null,
  regra: RegraDoCron,
  agora: Date,
): AvaliacaoDoCron {
  if (rodada === null) return { estado: "desconhecido", motivo: null };

  const minutos = (agora.getTime() - rodada.rodouEm.getTime()) / 60_000;
  let estado: Estado = "ok";
  let motivo: string | null = null;

  if (rodada.falhasSeguidas >= 2) {
    estado = "fora";
    motivo = `As últimas ${rodada.falhasSeguidas} rodadas falharam.`;
  } else if (rodada.falhasSeguidas === 1 || rodada.status >= 500) {
    estado = "atencao";
    motivo = "A última rodada falhou.";
  } else if (rodada.status === 207) {
    estado = "atencao";
    motivo = "Na última rodada, parte do trabalho falhou.";
  }

  if (minutos > regra.foraMin) {
    estado = "fora";
    motivo = "Parou de rodar.";
  } else if (minutos > regra.atencaoMin && estado === "ok") {
    estado = "atencao";
    motivo = "Está atrasado: não rodou no horário esperado.";
  }

  return { estado, motivo };
}

/** O que cada cron deixou para trás, contado pelo efeito (`lib/cron/atrasos.ts`). */
export type EfeitoDoCron = { estado: Estado; motivo: string } | null;

export function efeitoDasSessoes(sessoesSemFechar: number, t: Terms): EfeitoDoCron {
  if (sessoesSemFechar <= 0) return null;
  return {
    estado: "atencao",
    motivo:
      sessoesSemFechar === 1
        ? `1 ${t.session} já terminou e não foi fechada.`
        : `${sessoesSemFechar} ${t.sessions} já terminaram e não foram fechadas.`,
  };
}

export function efeitoDosPedidos(pedidosSemExpirar: number, t: Terms): EfeitoDoCron {
  if (pedidosSemExpirar <= 0) return null;
  return {
    estado: "atencao",
    motivo:
      pedidosSemExpirar === 1
        ? `1 pedido de ${t.session} já devia ter expirado.`
        : `${pedidosSemExpirar} pedidos de ${t.session} já deviam ter expirado.`,
  };
}

export function efeitoDaRecarga(recargaDoMesFaltando: boolean, t: Terms): EfeitoDoCron {
  if (!recargaDoMesFaltando) return null;
  return { estado: "fora", motivo: `As ${t.fichas} deste mês ainda não foram recarregadas.` };
}

/** Junta o que a rodada diz e o que o efeito diz: vale o pior, com o motivo dele. */
export function juntarCron(
  rodada: AvaliacaoDoCron,
  efeito: EfeitoDoCron,
  frases: { ok: string; semRegistro: string },
): { estado: Estado; resumo: string } {
  if (efeito !== null && PESO[efeito.estado] >= PESO[rodada.estado]) {
    return { estado: efeito.estado, resumo: efeito.motivo };
  }
  if (rodada.motivo !== null) return { estado: rodada.estado, resumo: rodada.motivo };
  if (rodada.estado === "desconhecido") return { estado: "desconhecido", resumo: frases.semRegistro };
  return { estado: rodada.estado, resumo: frases.ok };
}

// ---------------------------------------------------------------------------
// Resumo do painel
// ---------------------------------------------------------------------------

export type ResumoDoPainel = {
  estado: Estado;
  titulo: string;
  fora: number;
  atencao: number;
};

export function resumirPainel(partes: Parte[]): ResumoDoPainel {
  const fora = partes.filter((p) => p.estado === "fora").length;
  const atencao = partes.filter((p) => p.estado === "atencao").length;
  if (fora > 0) {
    return {
      estado: "fora",
      titulo: fora === 1 ? "1 parte está fora do ar" : `${fora} partes estão fora do ar`,
      fora,
      atencao,
    };
  }
  if (atencao > 0) {
    return {
      estado: "atencao",
      titulo: atencao === 1 ? "1 ponto de atenção" : `${atencao} pontos de atenção`,
      fora,
      atencao,
    };
  }
  return { estado: "ok", titulo: "Tudo funcionando", fora, atencao };
}

/** Os grupos na ordem da tela, cada um com as suas partes. */
export function agruparPartes(partes: Parte[]): { grupo: GrupoDaParte; partes: Parte[] }[] {
  const ordem: GrupoDaParte[] = ["base", "sessoes", "rotinas", "avisos"];
  return ordem
    .map((grupo) => ({ grupo, partes: partes.filter((p) => p.grupo === grupo) }))
    .filter((g) => g.partes.length > 0);
}
