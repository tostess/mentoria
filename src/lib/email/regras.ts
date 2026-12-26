/**
 * Regras puras do envio (quando lembrar, de quanto em quanto avisar, as
 * chaves). Sem banco, sem rede.
 */

export type TipoDeLembrete = "24h" | "1h";

const MINUTO = 60_000;
const HORA = 60 * MINUTO;

/**
 * Pedido confirmado em cima da hora não ganha o lembrete de 24 h: abaixo de
 * 3 h ele chegaria quase junto com a confirmação e com o de 1 h.
 */
export const MINIMO_PARA_O_LEMBRETE_DE_24H = 3 * HORA;

/** No máximo um aviso de mensagem nova por conversa nesse intervalo. */
export const INTERVALO_DO_AVISO_DE_MENSAGEM_HORAS = 3;

/**
 * Qual lembrete cabe agora. O cron roda a cada 15 min e a chave impede o
 * repetido, então basta a janela: o de 1 h sai entre 60 e 45 min antes; o de
 * 24 h, entre 24 h e 23 h 45 antes (ou na primeira rodada depois da
 * confirmação, se ela veio depois disso).
 */
export function lembreteDevido(inicio: Date, agora: Date): TipoDeLembrete | null {
  const falta = inicio.getTime() - agora.getTime();
  if (falta <= 0) return null;
  if (falta <= HORA) return "1h";
  if (falta > MINIMO_PARA_O_LEMBRETE_DE_24H && falta <= 24 * HORA) return "24h";
  return null;
}

/** Invariante 16. Uma chave por pessoa: os dois lados recebem o lembrete. */
export function chaveDoLembrete(tipo: TipoDeLembrete, bookingId: string, userId: string): string {
  return `${tipo === "24h" ? "reminder24" : "reminder1"}_${bookingId}_${userId}`;
}

export function chaveDaAprovacao(userId: string): string {
  return `signup_approved_${userId}`;
}

/** A recusa não tem perfil (o login é apagado), então a chave vai só ao Resend. */
export function chaveDaRecusa(pedidoId: string): string {
  return `signup_rejected_${pedidoId}`;
}

/**
 * A janela do aviso de mensagem. A consulta já recusa um segundo aviso dentro
 * do intervalo; a chave por janela segura duas mensagens mandadas no mesmo
 * instante, que leriam "nenhum aviso recente" juntas.
 */
export function chaveDoAvisoDeMensagem(destinatarioId: string, remetenteId: string, agora: Date): string {
  const janela = Math.floor(agora.getTime() / (INTERVALO_DO_AVISO_DE_MENSAGEM_HORAS * HORA));
  return `msg_${destinatarioId}_${remetenteId}_${janela}`;
}

/** `notif_prefs.email`: ligado por padrão (é o default da coluna). */
export function aceitaEmail(prefs: unknown): boolean {
  if (prefs === null || typeof prefs !== "object") return true;
  const email = (prefs as Record<string, unknown>).email;
  return email !== false;
}
