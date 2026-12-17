import { segundos, type PropriedadesSala, type PropriedadesToken } from "./daily";

/**
 * As regras da sala, puras: quando abre, quando fecha, o que o Daily recebe.
 *
 * A sala é o `booking_id` — UUID é nome válido no Daily (letras, dígitos e `-`)
 * e cabe nos 36 caracteres de `user_id`. Nome derivado, e não sorteado, é o que
 * deixa o fechamento perguntar ao Daily pela sala certa sem depender de nada
 * que a entrada tenha gravado.
 */

/** A porta abre dez minutos antes do horário, para testar câmera sem pressa. */
export const ABRE_ANTES_MIN = 10;

/**
 * A chamada termina cinco minutos depois do fim marcado.
 *
 * Constante, e não `app_config`, porque o número está amarrado ao Daily: o
 * Prebuilt mostra o aviso "a reunião terminará em" nos últimos 5 minutos antes do
 * `exp` da sala (medido no spike). Com tolerância de 5, o aviso aparece
 * exatamente no fim marcado. Mudar o número desencontraria o aviso do horário da
 * sessão — é decisão de produto, não ajuste de operação.
 */
export const FECHA_DEPOIS_MIN = 5;

const MINUTO = 60_000;

export type Janela = { abre: Date; fecha: Date };

export function janelaDaSala(inicio: Date, fim: Date): Janela {
  return {
    abre: new Date(inicio.getTime() - ABRE_ANTES_MIN * MINUTO),
    fecha: new Date(fim.getTime() + FECHA_DEPOIS_MIN * MINUTO),
  };
}

export type SessaoParaSala = { status: string; inicio: Date; fim: Date };

export type Porta =
  | { aberta: true; janela: Janela }
  | { aberta: false; janela: Janela; motivo: "cedo" | "encerrada" | "nao-confirmada" };

/**
 * A pessoa pode receber token agora?
 *
 * `nbf` e `exp` do token e da sala repetem a mesma janela — são a segunda cerca,
 * para o dia em que alguém emitir token por outro caminho. A primeira é esta,
 * no servidor, porque a tela de recusa do Daily ("esta chamada ainda não está
 * disponível") não diz a hora em que abre.
 */
export function porta(sessao: SessaoParaSala, agora: Date): Porta {
  const janela = janelaDaSala(sessao.inicio, sessao.fim);
  if (sessao.status !== "confirmed") return { aberta: false, janela, motivo: "nao-confirmada" };
  if (agora.getTime() < janela.abre.getTime()) return { aberta: false, janela, motivo: "cedo" };
  if (agora.getTime() >= janela.fecha.getTime()) return { aberta: false, janela, motivo: "encerrada" };
  return { aberta: true, janela };
}

/**
 * A sala encerra a chamada sozinha em `fim` + 5: `eject_at_room_exp`. Não há
 * cron de encerramento — a hora do fim é conhecida quando a sala nasce, porque a
 * sessão não se estende (decisão de 27/09/2026).
 *
 * `geo` fixa a mídia em São Paulo em qualquer domínio, sem depender da
 * configuração do painel do Daily: sem ele, o servidor da chamada é o mais perto
 * de quem entrar primeiro.
 */
export function propriedadesDaSala(inicio: Date, fim: Date): PropriedadesSala {
  const { abre, fecha } = janelaDaSala(inicio, fim);
  return {
    nbf: segundos(abre),
    exp: segundos(fecha),
    eject_at_room_exp: true,
    max_participants: 2,
    enable_prejoin_ui: true,
    lang: "pt-BR",
    geo: "sa-east-1",
  };
}

/**
 * Só o primeiro nome vai para o Daily, que guarda metadados de reunião nos EUA
 * (LGPD, art. 33). É o que o outro lado vê na chamada, e é o bastante.
 */
export function primeiroNome(nome: string): string {
  return nome.trim().split(/\s+/)[0] ?? "";
}

export type Participante = {
  userId: string;
  nome: string;
  /** O Parceiro é dono da sala: pode silenciar e remover. */
  ehParceiro: boolean;
};

/**
 * Token de uma entrada. Emitido a cada entrada, nunca reaproveitado: o Prebuilt
 * apaga o `?t=` da URL depois de ler, e recarregar a página é entrar sem token.
 *
 * `user_id` = `profiles.id`. É por ele que o fechamento reconhece quem entrou.
 *
 * `retorno` é a tela de fim nossa, em endereço absoluto: quem clica em sair no
 * Prebuilt é levado para lá dentro do iframe, e a página sobe para a janela de
 * cima. Sem ele o iframe ficaria na tela do Daily.
 */
export function propriedadesDoToken(
  bookingId: string,
  inicio: Date,
  fim: Date,
  quem: Participante,
  retorno?: string,
): PropriedadesToken {
  const { abre, fecha } = janelaDaSala(inicio, fim);
  return {
    room_name: bookingId,
    user_id: quem.userId,
    user_name: primeiroNome(quem.nome),
    is_owner: quem.ehParceiro,
    nbf: segundos(abre),
    exp: segundos(fecha),
    lang: "pt-BR",
    ...(retorno === undefined ? {} : { redirect_on_meeting_exit: retorno }),
  };
}

/** A tela de fim da sessão, relativa. A rota de entrada a torna absoluta. */
export function caminhoDoFim(bookingId: string): string {
  return `/sala/${bookingId}/fim`;
}

/*
 * ---- Sala de teste antecipada (17/12/2026, provisória)
 *
 * Para testar a chamada de uma sessão confirmada antes do horário, sem esperar
 * a porta abrir. É **outra sala** no Daily, `teste-{booking_id}`, de 30 minutos
 * a partir de quem abriu primeiro — nunca a sala da sessão. Isso é o que deixa
 * a cobrança intacta: o fechamento só pergunta ao Daily pela sala `booking_id`
 * (`GET /meetings?room=`), então quem entra na de teste não ganha nem perde
 * presença; a ficha já foi gasta na reserva e segue o caminho de sempre no
 * horário marcado. Nada é gravado no banco: nem `room_name`, nem evento.
 *
 * Só antes da porta de verdade abrir. Dali em diante a sessão é a sessão.
 */

/** Quanto dura a sala de teste, contada de quem a abriu primeiro. */
export const SALA_DE_TESTE_MIN = 30;

/** Abaixo disto a sala de teste que existe é descartada e outra nasce. */
const SOBRA_MINIMA_MIN = 5;

export function nomeDaSalaDeTeste(bookingId: string): string {
  return `teste-${bookingId}`;
}

export type PortaDeTeste =
  | { aberta: true }
  | { aberta: false; motivo: "desligada" | "nao-confirmada" | "ja-abriu" | "encerrada" };

/**
 * Pode abrir a sala de teste agora? Chave ligada no painel, sessão confirmada,
 * e a porta de verdade ainda fechada por ser cedo.
 */
export function portaDeTeste(sessao: SessaoParaSala, agora: Date, ligada: boolean): PortaDeTeste {
  if (!ligada) return { aberta: false, motivo: "desligada" };
  const real = porta(sessao, agora);
  if (real.aberta) return { aberta: false, motivo: "ja-abriu" };
  if (real.motivo === "nao-confirmada") return { aberta: false, motivo: "nao-confirmada" };
  if (real.motivo === "encerrada") return { aberta: false, motivo: "encerrada" };
  return { aberta: true };
}

/**
 * A sala de teste: sem `nbf` (abre já), com `exp` e `eject_at_room_exp` como a
 * de verdade, para o teste mostrar o fim automático também.
 */
export function propriedadesDaSalaDeTeste(agora: Date): PropriedadesSala {
  return {
    exp: segundos(new Date(agora.getTime() + SALA_DE_TESTE_MIN * MINUTO)),
    eject_at_room_exp: true,
    max_participants: 2,
    enable_prejoin_ui: true,
    lang: "pt-BR",
    geo: "sa-east-1",
  };
}

/**
 * A sala de teste que já existe ainda serve? Serve se fecha daqui a mais de
 * cinco minutos — o bastante para o outro lado entrar na mesma. Sem `exp`
 * legível, não serve: melhor recriar do que dar token para sala vencida.
 */
export function salaDeTesteServe(exp: unknown, agora: Date): boolean {
  if (typeof exp !== "number" || !Number.isFinite(exp)) return false;
  return exp * 1000 - agora.getTime() > SOBRA_MINIMA_MIN * MINUTO;
}

/** Token da sala de teste: vale de agora até a sala fechar. */
export function propriedadesDoTokenDeTeste(
  bookingId: string,
  agora: Date,
  exp: number,
  quem: Participante,
  retorno?: string,
): PropriedadesToken {
  return {
    room_name: nomeDaSalaDeTeste(bookingId),
    user_id: quem.userId,
    user_name: primeiroNome(quem.nome),
    is_owner: quem.ehParceiro,
    nbf: segundos(new Date(agora.getTime() - MINUTO)),
    exp,
    lang: "pt-BR",
    ...(retorno === undefined ? {} : { redirect_on_meeting_exit: retorno }),
  };
}
