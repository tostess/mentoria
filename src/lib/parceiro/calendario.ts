/**
 * A agenda do Parceiro em grade de horários, como o Teams e o Outlook: dia,
 * semana útil, semana e mês.
 *
 * Módulo puro, sem React, sem banco e sem luxon (vai para o cliente). Tudo em
 * minutos e datas **no fuso do Parceiro** (invariante 2): a página converte o
 * instante com `noRelogio` e daqui para frente só há aritmética de calendário.
 *
 * O que está livre continua vindo do motor (`faixasDoDia`, invariante 14) — a
 * grade só pinta por cima o que ele já decide.
 */

import { diaDaSemanaDe, faixasDoDia } from "@/lib/scheduling/dias";
import type { Excecao, Faixa, RegraSemanal } from "@/lib/scheduling";

export type VisaoDaAgenda = "dia" | "util" | "semana" | "mes";

export const VISOES: readonly { chave: VisaoDaAgenda; rotulo: string }[] = [
  { chave: "dia", rotulo: "Dia" },
  { chave: "util", rotulo: "Semana útil" },
  { chave: "semana", rotulo: "Semana" },
  { chave: "mes", rotulo: "Mês" },
];

export function ehVisao(valor: unknown): valor is VisaoDaAgenda {
  return VISOES.some((v) => v.chave === valor);
}

const UM_DIA = 86_400_000;

/** Soma dias a uma data local `YYYY-MM-DD`. */
export function somarDias(iso: string, n: number): string {
  return new Date(Date.parse(`${iso}T00:00:00Z`) + n * UM_DIA).toISOString().slice(0, 10);
}

/** Soma meses e cai no dia 1º: "avançar um mês" no calendário. */
export function somarMeses(iso: string, n: number): string {
  const [a, m] = iso.split("-").map(Number) as [number, number];
  return new Date(Date.UTC(a, m - 1 + n, 1)).toISOString().slice(0, 10);
}

/** Segunda a domingo da semana da data, como no Teams em português. */
export function semanaDe(iso: string): string[] {
  const dow = diaDaSemanaDe(iso);
  const segunda = somarDias(iso, dow === 0 ? -6 : 1 - dow);
  return Array.from({ length: 7 }, (_, i) => somarDias(segunda, i));
}

/** Os dias que a visão mostra em grade. O mês tem a sua própria grade. */
export function diasDaVisao(visao: VisaoDaAgenda, iso: string): string[] {
  if (visao === "dia") return [iso];
  const semana = semanaDe(iso);
  return visao === "util" ? semana.slice(0, 5) : semana;
}

/** Semanas de segunda a domingo cobrindo o mês inteiro da data. */
export function gradeDoMes(iso: string): string[][] {
  const mes = iso.slice(0, 7);
  let inicio = semanaDe(`${mes}-01`)[0] as string;
  const semanas: string[][] = [];
  do {
    semanas.push(Array.from({ length: 7 }, (_, i) => somarDias(inicio, i)));
    inicio = somarDias(inicio, 7);
  } while (inicio.slice(0, 7) === mes && semanas.length < 6);
  return semanas;
}

/** Andar para trás ou para frente: um dia, uma semana ou um mês. */
export function andar(visao: VisaoDaAgenda, iso: string, passo: -1 | 1): string {
  if (visao === "mes") return somarMeses(iso, passo);
  return somarDias(iso, passo * (visao === "dia" ? 1 : 7));
}

const MESES = [
  "janeiro", "fevereiro", "março", "abril", "maio", "junho",
  "julho", "agosto", "setembro", "outubro", "novembro", "dezembro",
];
const DIAS_LONGOS = ["domingo", "segunda-feira", "terça-feira", "quarta-feira", "quinta-feira", "sexta-feira", "sábado"];
export const DIAS_CURTOS = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];

const nomeDoMes = (iso: string) => MESES[Number(iso.slice(5, 7)) - 1] as string;
const diaNum = (iso: string) => Number(iso.slice(8, 10));

export const mesAno = (iso: string) => `${nomeDoMes(iso)} de ${iso.slice(0, 4)}`;

/** "terça-feira, 15 de dezembro" */
export function diaPorExtenso(iso: string): string {
  return `${DIAS_LONGOS[diaDaSemanaDe(iso)]}, ${diaNum(iso)} de ${nomeDoMes(iso)}`;
}

/** "14 a 20 de dezembro de 2026"; atravessando meses, "28 de dezembro a 3 de janeiro de 2027". */
export function tituloDoPeriodo(visao: VisaoDaAgenda, iso: string): string {
  if (visao === "mes") return mesAno(iso);
  const dias = diasDaVisao(visao, iso);
  const a = dias[0] as string;
  const b = dias[dias.length - 1] as string;
  if (a === b) return `${diaPorExtenso(a)} de ${a.slice(0, 4)}`;
  if (a.slice(0, 7) === b.slice(0, 7)) return `${diaNum(a)} a ${diaNum(b)} de ${mesAno(b)}`;
  if (a.slice(0, 4) === b.slice(0, 4)) return `${diaNum(a)} de ${nomeDoMes(a)} a ${diaNum(b)} de ${mesAno(b)}`;
  return `${diaNum(a)} de ${mesAno(a)} a ${diaNum(b)} de ${mesAno(b)}`;
}

export const hhmm = (m: number) =>
  `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

// ---------- Sessões na grade ----------

/** A sessão já no relógio do Parceiro, pronta para a grade (serializável). */
export type SessaoNaGrade = {
  id: string;
  /** Data local do início. */
  dia: string;
  /** Minutos desde a meia-noite local. Sessão que atravessa a meia-noite termina em 1440. */
  inicioMin: number;
  fimMin: number;
  status: string;
};

/** Status que aparecem na grade. Cancelada, recusada e expirada não ocupam horário nem tela. */
export function apareceNaGrade(status: string): boolean {
  return status !== "cancelled" && status !== "expired";
}

export type BlocoNaGrade<S extends SessaoNaGrade = SessaoNaGrade> = {
  sessao: S;
  inicio: number;
  fim: number;
  /** Coluna dentro do grupo de sobreposição e quantas colunas o grupo tem. */
  col: number;
  cols: number;
};

/**
 * As sessões de um dia posicionadas na grade. Sessões que se sobrepõem ficam
 * lado a lado, dividindo a largura pelo maior número ao mesmo tempo — como no
 * Teams. O banco não deixa haver sobreposição ativa (invariante 7), mas uma
 * realizada e uma falta podem dividir o mesmo passado, e a grade não pode
 * esconder uma atrás da outra.
 */
export function blocosDoDia<S extends SessaoNaGrade>(sessoes: readonly S[], dia: string): BlocoNaGrade<S>[] {
  const doDia = sessoes
    .filter((s) => s.dia === dia && apareceNaGrade(s.status))
    .map((s) => ({ sessao: s, inicio: s.inicioMin, fim: Math.max(s.inicioMin + 1, s.fimMin), col: 0, cols: 1 }))
    .sort((x, y) => x.inicio - y.inicio || y.fim - x.fim);

  const saida: BlocoNaGrade<S>[] = [];
  let grupo: BlocoNaGrade<S>[] = [];
  let fimDoGrupo = -1;
  const fechar = () => {
    const cols = grupo.reduce((m, b) => Math.max(m, b.col + 1), 1);
    for (const b of grupo) b.cols = cols;
    saida.push(...grupo);
    grupo = [];
  };
  for (const b of doDia) {
    if (grupo.length > 0 && b.inicio >= fimDoGrupo) fechar();
    const ocupadas = new Set(grupo.filter((g) => g.fim > b.inicio).map((g) => g.col));
    let c = 0;
    while (ocupadas.has(c)) c += 1;
    b.col = c;
    grupo.push(b);
    fimDoGrupo = Math.max(fimDoGrupo, b.fim);
  }
  if (grupo.length > 0) fechar();
  return saida;
}

// ---------- Disponibilidade na grade ----------

export type Disponibilidade = { regras: readonly RegraSemanal[]; excecoes: readonly Excecao[] };

/** Faixas em que o Parceiro atende no dia, pelo motor. */
export function livreNoDia(d: Disponibilidade, dia: string): Faixa[] {
  // `faixasDoDia` só lê regras e exceções; fuso, descanso e teto não entram aqui.
  return faixasDoDia({ fuso: "UTC", bufferMin: 0, maxPorSemana: 1, regras: d.regras, excecoes: d.excecoes }, dia);
}

/** O dia tem folga do dia inteiro marcada? Pinta a coluna de outro jeito. */
export function folgaDoDiaInteiro(d: Disponibilidade, dia: string): boolean {
  return d.excecoes.some((e) => e.dia === dia && e.tipo === "bloqueio" && (e.inicioMin === null || e.fimMin === null));
}

/** O complemento das faixas livres dentro da faixa visível: o que a grade hachura. */
export function foraDoAtendimento(livres: readonly Faixa[], faixa: Faixa): Faixa[] {
  const ordenadas = [...livres].sort((a, b) => a.inicio - b.inicio);
  const saida: Faixa[] = [];
  let cursor = faixa.inicio;
  for (const f of ordenadas) {
    if (f.inicio > cursor) saida.push({ inicio: cursor, fim: Math.min(f.inicio, faixa.fim) });
    cursor = Math.max(cursor, f.fim);
  }
  if (cursor < faixa.fim) saida.push({ inicio: cursor, fim: faixa.fim });
  return saida.filter((x) => x.fim > x.inicio);
}

/**
 * Horas visíveis: a rotina dos dias mostrados e as sessões deles, com folga de
 * hora cheia; nunca menos que 8h às 18h, para a grade não encolher num dia vazio.
 */
export function faixaVisivel(d: Disponibilidade, dias: readonly string[], sessoes: readonly SessaoNaGrade[]): Faixa {
  let inicio = 8 * 60;
  let fim = 18 * 60;
  for (const dia of dias) {
    for (const f of livreNoDia(d, dia)) {
      inicio = Math.min(inicio, f.inicio);
      fim = Math.max(fim, f.fim);
    }
  }
  for (const s of sessoes) {
    if (!dias.includes(s.dia) || !apareceNaGrade(s.status)) continue;
    inicio = Math.min(inicio, s.inicioMin);
    fim = Math.max(fim, s.fimMin);
  }
  return { inicio: Math.max(0, Math.floor(inicio / 60) * 60), fim: Math.min(1440, Math.ceil(fim / 60) * 60) };
}

/** Quanto do dia está aberto, em minutos — o resumo do mês e da semana. */
export function minutosLivres(d: Disponibilidade, dia: string): number {
  return livreNoDia(d, dia).reduce((soma, f) => soma + (f.fim - f.inicio), 0);
}
