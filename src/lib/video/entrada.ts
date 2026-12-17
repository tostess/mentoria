import "server-only";

import { marcarSala } from "@/lib/bookings";
import { loadAppConfig } from "@/lib/config/load";
import { createClient } from "@/lib/supabase/server";
import { daily, videoConfigurado } from "./index";
import {
  caminhoDoFim,
  nomeDaSalaDeTeste,
  porta,
  portaDeTeste,
  propriedadesDaSala,
  propriedadesDaSalaDeTeste,
  propriedadesDoToken,
  propriedadesDoTokenDeTeste,
  salaDeTesteServe,
  type Janela,
} from "./sala";

/**
 * Entrar na sessão: conferir quem é, conferir a hora, e só então falar com o
 * Daily.
 *
 * A sessão é lida **pela RLS de quem pede** (participante da sessão, ou equipe
 * da operadora), e o participante é conferido de novo no código — a policy deixa
 * a equipe ler, e ler não é entrar. A única escrita, o `room_name`, vai por
 * conexão privilegiada (invariante 4), e antes do Daily: ver `marcarSala`.
 *
 * Nunca há transação aberta em volta das chamadas HTTP ao Daily.
 */

export class EntradaRecusada extends Error {
  readonly status: 404 | 409 | 503;
  readonly janela: Janela | null;

  constructor(status: 404 | 409 | 503, mensagem: string, janela: Janela | null = null) {
    super(mensagem);
    this.name = "EntradaRecusada";
    this.status = status;
    this.janela = janela;
  }
}

export type Entrada = {
  /** Endereço do Prebuilt já com o token. Usar uma vez: o Prebuilt apaga o `?t=`. */
  url: string;
  janela: Janela;
};

type Pedido = {
  bookingId: string;
  userId: string;
  agora: Date;
  /** Origem da aplicação (`https://…`), para o redirecionamento de saída do token. */
  origem: string;
};

type SessaoLida = { inicio: Date; fim: Date; status: string; ehParceiro: boolean };

/** A sessão pela RLS de quem pede, e só se quem pede participa dela. */
async function lerSessaoDoParticipante(pedido: Pedido): Promise<SessaoLida> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("bookings")
    .select("id, partner_id, professional_id, start_at, end_at, status")
    .eq("id", pedido.bookingId)
    .maybeSingle();
  if (error !== null) throw new Error(`sessão: ${error.message}`);

  const linha = (data ?? null) as Record<string, unknown> | null;
  const ehParceiro = linha?.partner_id === pedido.userId;
  const ehProfissional = linha?.professional_id === pedido.userId;
  if (linha === null || (!ehParceiro && !ehProfissional)) {
    throw new EntradaRecusada(404, "Não encontramos essa sessão na sua agenda.");
  }
  return {
    inicio: new Date(String(linha.start_at)),
    fim: new Date(String(linha.end_at)),
    status: String(linha.status),
    ehParceiro,
  };
}

async function nomeDe(userId: string): Promise<string> {
  const supabase = await createClient();
  const perfil = await supabase.from("profiles").select("name").eq("id", userId).maybeSingle();
  if (perfil.error !== null) throw new Error(`perfil: ${perfil.error.message}`);
  return String((perfil.data as Record<string, unknown> | null)?.name ?? "");
}

/**
 * Sala de teste antecipada (provisória, 17/12/2026): a chamada de uma sessão
 * confirmada, **antes** do horário, numa sala separada (`teste-{id}`) de 30
 * minutos. Nada aqui escreve no banco — nem `room_name` —, e o fechamento só
 * lê a sala da sessão; por isso o teste não mexe em presença nem em ficha.
 * Ver o bloco "Sala de teste" em `sala.ts`.
 *
 * A chave mora em `app_config.flags.sala_de_teste` e é lida aqui, no servidor,
 * a cada entrada: desligar no painel fecha a porta na hora.
 */
export async function entrarNoTeste(pedido: Pedido): Promise<Entrada> {
  if (!videoConfigurado()) {
    throw new EntradaRecusada(503, "O vídeo ainda não está configurado neste ambiente.");
  }
  const ligada = (await loadAppConfig()).flags.salaDeTeste;
  const sessao = await lerSessaoDoParticipante(pedido);
  const pode = portaDeTeste(sessao, pedido.agora, ligada);
  if (!pode.aberta) {
    const mensagem =
      pode.motivo === "desligada"
        ? "O teste antecipado da sala está desligado."
        : pode.motivo === "ja-abriu"
          ? "A sala de verdade já abriu. Entre por ela."
          : pode.motivo === "encerrada"
            ? "Esta sessão já terminou."
            : "Esta sessão não está confirmada.";
    throw new EntradaRecusada(409, mensagem);
  }

  const nome = await nomeDe(pedido.userId);
  const cliente = daily();
  const salaNome = nomeDaSalaDeTeste(pedido.bookingId);

  // A que existe serve se ainda tem tempo: é onde o outro lado já está.
  // Vencida (ou quase), dá lugar a uma nova — o Daily não reabre sala expirada.
  const existente = await cliente.lerSala(salaNome);
  let sala = existente !== null && salaDeTesteServe(existente.config.exp, pedido.agora) ? existente : null;
  if (sala === null) {
    if (existente !== null) await cliente.apagarSala(salaNome);
    sala = (await cliente.garantirSala(salaNome, propriedadesDaSalaDeTeste(pedido.agora))).sala;
  }

  const exp = typeof sala.config.exp === "number" ? sala.config.exp : propriedadesDaSalaDeTeste(pedido.agora).exp;
  if (exp === undefined) throw new Error("sala de teste sem exp");
  const token = await cliente.emitirToken(
    propriedadesDoTokenDeTeste(
      pedido.bookingId,
      pedido.agora,
      exp,
      { userId: pedido.userId, nome, ehParceiro: sessao.ehParceiro },
      `${pedido.origem}${caminhoDoFim(pedido.bookingId)}`,
    ),
  );

  return {
    url: `${sala.url}?t=${encodeURIComponent(token)}`,
    janela: { abre: pedido.agora, fecha: new Date(exp * 1000) },
  };
}

export async function entrarNaSessao(pedido: {
  bookingId: string;
  userId: string;
  agora: Date;
  /** Origem da aplicação (`https://…`), para o redirecionamento de saída do token. */
  origem: string;
}): Promise<Entrada> {
  if (!videoConfigurado()) {
    throw new EntradaRecusada(503, "O vídeo ainda não está configurado neste ambiente.");
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("bookings")
    .select("id, partner_id, professional_id, start_at, end_at, status")
    .eq("id", pedido.bookingId)
    .maybeSingle();
  if (error !== null) throw new Error(`sessão: ${error.message}`);

  const linha = (data ?? null) as Record<string, unknown> | null;
  const ehParceiro = linha?.partner_id === pedido.userId;
  const ehProfissional = linha?.professional_id === pedido.userId;
  if (linha === null || (!ehParceiro && !ehProfissional)) {
    throw new EntradaRecusada(404, "Não encontramos essa sessão na sua agenda.");
  }

  const inicio = new Date(String(linha.start_at));
  const fim = new Date(String(linha.end_at));
  const agora = porta({ status: String(linha.status), inicio, fim }, pedido.agora);
  if (!agora.aberta) {
    const mensagem =
      agora.motivo === "cedo"
        ? "A sala ainda não abriu."
        : agora.motivo === "encerrada"
          ? "Esta sessão já terminou."
          : "Esta sessão não está confirmada.";
    throw new EntradaRecusada(409, mensagem, agora.janela);
  }

  const perfil = await supabase.from("profiles").select("name").eq("id", pedido.userId).maybeSingle();
  if (perfil.error !== null) throw new Error(`perfil: ${perfil.error.message}`);
  const nome = String((perfil.data as Record<string, unknown> | null)?.name ?? "");

  await marcarSala(pedido.bookingId);

  const cliente = daily();
  const { sala } = await cliente.garantirSala(pedido.bookingId, propriedadesDaSala(inicio, fim));
  const token = await cliente.emitirToken(
    propriedadesDoToken(
      pedido.bookingId,
      inicio,
      fim,
      { userId: pedido.userId, nome, ehParceiro },
      `${pedido.origem}${caminhoDoFim(pedido.bookingId)}`,
    ),
  );

  return { url: `${sala.url}?t=${encodeURIComponent(token)}`, janela: agora.janela };
}
