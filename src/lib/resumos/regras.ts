/**
 * Resumo da sessão: as regras, sem banco.
 *
 * O resumo é do Profissional. Ele escreve ao fim da sessão (ou depois, na
 * agenda) o que ficou combinado e o que vai fazer, e escolhe quem mais lê:
 * ninguém, o mesmo Parceiro (padrão) ou o Parceiro da sessão seguinte, seja
 * quem for. A regra de quem lê mora na RLS de `session_summaries`; aqui ficam
 * o que a tela precisa para oferecer a escolha e escolher o resumo certo.
 *
 * Módulo puro: sem banco, sem `server-only`.
 */

export const COMPARTILHAMENTOS = ["next_partner", "same_partner", "private"] as const;
export type Compartilhamento = (typeof COMPARTILHAMENTOS)[number];

/** O mesmo Parceiro estava na conversa: ver o resumo quando voltarem a se encontrar é o natural. */
export const COMPARTILHAMENTO_PADRAO: Compartilhamento = "same_partner";

export const LIMITE_DO_RESUMO = 2000;

export function ehCompartilhamento(valor: unknown): valor is Compartilhamento {
  return typeof valor === "string" && (COMPARTILHAMENTOS as readonly string[]).includes(valor);
}

/** Status em que a sessão aconteceu (ou está acontecendo) e cabe resumo. */
const STATUS_COM_RESUMO = new Set(["confirmed", "done"]);

/** Dá para escrever o resumo desta sessão agora? Espelha o trigger `resumo_da_sessao`. */
export function podeResumir(s: { status: string; inicio: Date }, agora: Date): boolean {
  return STATUS_COM_RESUMO.has(s.status) && s.inicio.getTime() <= agora.getTime();
}

/** As três escolhas, com o nome de quem foi o Parceiro desta sessão. */
export function opcoesDeCompartilhamento(
  nomeDoParceiro: string,
  termoParceiro: string,
): { valor: Compartilhamento; rotulo: string; dica: string }[] {
  return [
    {
      valor: "next_partner",
      rotulo: `Sim, levar para o próximo ${termoParceiro}`,
      dica: `Quem atender você na próxima vez lê antes de começar, mesmo que não seja ${nomeDoParceiro}.`,
    },
    {
      valor: "same_partner",
      rotulo: `Só se for com ${nomeDoParceiro} de novo`,
      dica: `${nomeDoParceiro} estava na conversa e lê para retomar de onde pararam. Outro ${termoParceiro} não vê.`,
    },
    {
      valor: "private",
      rotulo: "Não, fica só comigo",
      dica: "Ninguém mais lê."
    },
  ];
}

/** Frase curta de quem lê, para a agenda. */
export function quemLe(c: Compartilhamento, nomeDoParceiro: string, termoParceiro: string): string {
  if (c === "next_partner") return `vai para o próximo ${termoParceiro}`;
  if (c === "same_partner") return `${nomeDoParceiro} lê se vocês se encontrarem de novo`;
  return "só você lê";
}

export type ResumoLido = {
  bookingId: string;
  professionalId: string;
  partnerId: string;
  sessaoEm: Date;
  combinado: string | null;
  proximosPassos: string | null;
  compartilhamento: Compartilhamento;
  atualizadoEm: Date;
};

/**
 * O resumo que o Parceiro vê antes de uma sessão: o mais recente do mesmo
 * Profissional, de uma sessão que começou antes desta. A RLS já tirou o que
 * ele não pode ler; aqui só se escolhe qual mostrar.
 */
export function resumoAnteriorA<T extends Pick<ResumoLido, "professionalId" | "sessaoEm">>(
  resumos: readonly T[],
  sessao: { professionalId: string; inicio: Date },
): T | null {
  let melhor: T | null = null;
  for (const r of resumos) {
    if (r.professionalId !== sessao.professionalId) continue;
    if (r.sessaoEm.getTime() >= sessao.inicio.getTime()) continue;
    if (melhor === null || r.sessaoEm.getTime() > melhor.sessaoEm.getTime()) melhor = r;
  }
  return melhor;
}

/**
 * Sugestão para "o que vou fazer", tirada dos planos de ação que saíram desta
 * sessão: o objetivo e os passos ainda não feitos, um por linha.
 */
export function sugestaoDosPlanos(
  planos: readonly { titulo: string; passos: readonly { texto: string; feito: boolean }[] }[],
): string {
  const linhas: string[] = [];
  for (const p of planos) {
    linhas.push(p.titulo.trim());
    for (const passo of p.passos) {
      if (!passo.feito && passo.texto.trim() !== "") linhas.push(`- ${passo.texto.trim()}`);
    }
  }
  return linhas.filter((l) => l !== "").join("\n").slice(0, LIMITE_DO_RESUMO);
}
