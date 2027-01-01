import { DateTime } from "luxon";
import { DEFAULT_THEME, onAccent, type Theme } from "@/lib/theme";
import { chaveDoDia, diaDaSemanaLongo, diaEMes, hora, rotuloDoFuso } from "@/lib/formato";

/**
 * Os e-mails do app (etapa 1, B1 a B5), com os textos de
 * `mentoria/etapa-1-emails/emails-da-plataforma.md` (21/12/2026).
 *
 * Puro: recebe tudo pronto e devolve assunto, HTML e texto. O HTML é simples,
 * com estilo inline, porque cliente de e-mail ignora folha de estilo. Todo dado
 * que vem de pessoa (nome) é escapado.
 *
 * O texto da mensagem do chat **nunca** vai no e-mail (B5): a conversa fica só
 * dentro da plataforma, e o RH não vê nada dela (invariante 10).
 */

export type Email = { assunto: string; html: string; texto: string };

type Botao = { rotulo: string; href: string };

/** O nome e as cores da plataforma, de `resolveTheme(app_config.branding)`. */
export type Marca = { nome: string; tema: Theme };

export const MARCA_PADRAO: Marca = { nome: DEFAULT_THEME.platformName, tema: DEFAULT_THEME };

type Corpo = {
  marca: Marca;
  titulo: string;
  paragrafos: string[];
  botao?: Botao;
  depoisDoBotao?: string[];
  /** Quem tem conta recebe o rodapé; quem foi recusado, não. */
  rodapeDeConta: boolean;
};

export function escapar(texto: string): string {
  return texto
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** Primeiro nome, para o "Olá". */
export function primeiroNome(nome: string): string {
  return nome.trim().split(/\s+/)[0] || nome.trim();
}

export function rodape(plataforma: string): string {
  return `Você recebe este e-mail porque tem conta na ${plataforma}.`;
}

function montar(c: Corpo): Omit<Email, "assunto"> {
  const { tema } = c.marca;
  const p = (t: string) =>
    `<p style="margin:0 0 16px;font-size:16px;line-height:1.5;color:${tema.ink}">${escapar(t)}</p>`;

  const botao = c.botao
    ? `<p style="margin:24px 0"><a href="${escapar(c.botao.href)}" style="display:inline-block;padding:12px 20px;border-radius:8px;background:${tema.accent};color:${onAccent(tema.accent)};text-decoration:none;font-size:16px;font-weight:600">${escapar(c.botao.rotulo)}</a></p>`
    : "";

  const assinatura = `Equipe ${c.marca.nome}`;
  const rodapeHtml = c.rodapeDeConta
    ? `<p style="margin:32px 0 0;font-size:13px;line-height:1.5;color:${tema.stone}">${escapar(rodape(c.marca.nome))}</p>`
    : "";

  const html = [
    `<!doctype html><html lang="pt-BR"><body style="margin:0;padding:0;background:${tema.mist}">`,
    `<div style="max-width:560px;margin:0 auto;padding:32px 24px;font-family:Arial,Helvetica,sans-serif">`,
    `<h2 style="margin:0 0 20px;font-size:20px;line-height:1.3;color:${tema.ink}">${escapar(c.titulo)}</h2>`,
    ...c.paragrafos.map(p),
    botao,
    ...(c.depoisDoBotao ?? []).map(p),
    p(assinatura),
    rodapeHtml,
    `</div></body></html>`,
  ].join("");

  const linhas = [
    c.titulo,
    ...c.paragrafos,
    ...(c.botao ? [`${c.botao.rotulo}: ${c.botao.href}`] : []),
    ...(c.depoisDoBotao ?? []),
    assinatura,
    ...(c.rodapeDeConta ? [rodape(c.marca.nome)] : []),
  ];

  return { html, texto: linhas.join("\n\n") };
}

// ---------------------------------------------------------------------------
// B1 · Cadastro aprovado
// ---------------------------------------------------------------------------

export function cadastroAprovado(d: {
  marca: Marca;
  nome: string;
  urlDoApp: string;
  termoParceiros: string;
}): Email {
  return {
    assunto: `Seu cadastro na ${d.marca.nome} foi aprovado`,
    ...montar({
      marca: d.marca,
      titulo: `Olá, ${primeiroNome(d.nome)}!`,
      paragrafos: ["Seu cadastro foi aprovado e a sua conta já está pronta."],
      botao: { rotulo: "Entrar", href: `${d.urlDoApp}/entrar` },
      depoisDoBotao: [
        `Entre para conhecer os ${d.termoParceiros} e agendar a sua primeira sessão.`,
        "Qualquer dúvida, é só responder este e-mail.",
      ],
      rodapeDeConta: true,
    }),
  };
}

// ---------------------------------------------------------------------------
// B2 · Cadastro não aprovado
// ---------------------------------------------------------------------------

/**
 * O motivo da recusa é interno e não vai aqui. A recusa apaga o login, então o
 * texto não manda a pessoa entrar, e não há rodapé de conta.
 */
export function cadastroRecusado(d: { marca: Marca; nome: string }): Email {
  return {
    assunto: `Sobre o seu cadastro na ${d.marca.nome}`,
    ...montar({
      marca: d.marca,
      titulo: `Olá, ${primeiroNome(d.nome)}.`,
      paragrafos: [
        `Agradecemos o seu interesse na ${d.marca.nome}. Neste momento, não conseguimos aprovar o seu cadastro.`,
        "Se quiser conversar sobre isso, responda este e-mail que a nossa equipe retorna.",
      ],
      rodapeDeConta: false,
    }),
  };
}

// ---------------------------------------------------------------------------
// B3 e B4 · Lembretes da sessão
// ---------------------------------------------------------------------------

export type DadosDoLembrete = {
  marca: Marca;
  urlDoApp: string;
  bookingId: string;
  inicio: Date;
  duracaoMin: number;
  /** Quem recebe. */
  nome: string;
  fuso: string;
  lado: "partner" | "professional";
  /** O nome da outra ponta. */
  outraPessoa: string;
  agora: Date;
};

/** Onde cada lado vê a própria agenda. */
export function linkDaAgenda(urlDoApp: string, lado: "partner" | "professional"): string {
  return `${urlDoApp}${lado === "partner" ? "/parceiro/agenda" : "/agenda"}`;
}

export function linkDaSala(urlDoApp: string, bookingId: string): string {
  return `${urlDoApp}/sala/${bookingId}`;
}

/** `amanhã` ou `hoje` (ou o dia da semana), no fuso de quem recebe. */
export function quandoNoFuso(inicio: Date, agora: Date, fuso: string): string {
  const hojeLocal = chaveDoDia(agora, fuso);
  const amanhaLocal = DateTime.fromJSDate(agora).setZone(fuso).plus({ days: 1 }).toFormat("yyyy-MM-dd");
  const dia = chaveDoDia(inicio, fuso);
  if (dia === hojeLocal) return "hoje";
  if (dia === amanhaLocal) return "amanhã";
  return diaDaSemanaLongo(inicio, fuso);
}

export function lembrete24h(d: DadosDoLembrete): Email {
  const quando = quandoNoFuso(d.inicio, d.agora, d.fuso);
  const horaLocal = hora(d.inicio, d.fuso);
  const data = `${diaDaSemanaLongo(d.inicio, d.fuso)}, ${diaEMes(d.inicio, d.fuso)}`;
  const fuso = rotuloDoFuso(d.fuso).replace(/^Horário de /, "");
  const prefixo = quando === "amanhã" ? "Amanhã" : quando === "hoje" ? "Hoje" : capitalizar(quando);

  const cancelar =
    d.lado === "professional"
      ? "Se não puder ir, cancele pela agenda. Cancelando dentro do prazo, a ficha volta para você."
      : "Se não puder ir, cancele pela agenda.";

  return {
    assunto: `${prefixo}: sua sessão com ${d.outraPessoa} às ${horaLocal}`,
    ...montar({
      marca: d.marca,
      titulo: `Olá, ${primeiroNome(d.nome)}!`,
      paragrafos: [
        `Sua sessão com ${d.outraPessoa} é ${quando}, ${data}, às ${horaLocal} (horário de ${fuso}), e dura ${d.duracaoMin} minutos.`,
        "A sala abre alguns minutos antes, pelo botão \"Entrar na sala\" no início ou na sua agenda.",
      ],
      botao: { rotulo: "Abrir minha agenda", href: linkDaAgenda(d.urlDoApp, d.lado) },
      depoisDoBotao: [cancelar],
      rodapeDeConta: true,
    }),
  };
}

export function lembrete1h(d: DadosDoLembrete): Email {
  const horaLocal = hora(d.inicio, d.fuso);
  return {
    assunto: `Daqui a 1 hora: sessão com ${d.outraPessoa}`,
    ...montar({
      marca: d.marca,
      titulo: `Olá, ${primeiroNome(d.nome)}!`,
      paragrafos: [`Sua sessão com ${d.outraPessoa} começa às ${horaLocal}.`],
      botao: { rotulo: "Entrar na sala", href: linkDaSala(d.urlDoApp, d.bookingId) },
      depoisDoBotao: ["Vale testar a câmera e o microfone alguns minutos antes."],
      rodapeDeConta: true,
    }),
  };
}

// ---------------------------------------------------------------------------
// B5 · Mensagem nova na conversa
// ---------------------------------------------------------------------------

/** A conversa, vista por quem recebe: o id na rota é o da outra ponta. */
export function linkDaConversa(
  urlDoApp: string,
  ladoDeQuemRecebe: "partner" | "professional",
  idDeQuemMandou: string,
): string {
  return ladoDeQuemRecebe === "partner"
    ? `${urlDoApp}/parceiro/conversas/${idDeQuemMandou}`
    : `${urlDoApp}/conversas/${idDeQuemMandou}`;
}

export function mensagemNova(d: {
  marca: Marca;
  urlDoApp: string;
  nome: string;
  remetente: string;
  remetenteId: string;
  ladoDeQuemRecebe: "partner" | "professional";
}): Email {
  return {
    assunto: `${d.remetente} mandou uma mensagem na ${d.marca.nome}`,
    ...montar({
      marca: d.marca,
      titulo: `Olá, ${primeiroNome(d.nome)}!`,
      paragrafos: [`${d.remetente} mandou uma mensagem nova para você.`],
      botao: {
        rotulo: "Ler e responder",
        href: linkDaConversa(d.urlDoApp, d.ladoDeQuemRecebe, d.remetenteId),
      },
      rodapeDeConta: true,
    }),
  };
}

function capitalizar(t: string): string {
  return t.charAt(0).toUpperCase() + t.slice(1);
}

// ---------------------------------------------------------------------------
// A1 a A3 · Modelos do Supabase Auth (colados no painel)
// ---------------------------------------------------------------------------

export type ModeloDoAuth = "confirmar_cadastro" | "redefinir_senha" | "trocar_email";

/**
 * Os e-mails do login saem do servidor de auth, não daqui: o painel do
 * Supabase (Authentication → Emails) recebe assunto e HTML. Estes são gerados
 * com o mesmo layout dos e-mails do app, com os marcadores do Go template do
 * Supabase (`{{ .ConfirmationURL }}`, `{{ .Email }}`, `{{ .NewEmail }}`)
 * intactos — `escapar` não mexe em chaves nem em ponto. `npm run emails:auth`
 * imprime os três com o nome da plataforma.
 */
export function modeloDoAuth(tipo: ModeloDoAuth, marca: Marca): Email {
  const confirmacao = "{{ .ConfirmationURL }}";
  switch (tipo) {
    case "confirmar_cadastro":
      return {
        assunto: `Confirme seu e-mail para entrar na ${marca.nome}`,
        ...montar({
          marca,
          titulo: "Falta só confirmar seu e-mail",
          paragrafos: [
            `Olá! Recebemos seu cadastro na ${marca.nome}.`,
            "Para confirmar que este e-mail é seu, toque no botão abaixo:",
          ],
          botao: { rotulo: "Confirmar meu e-mail", href: confirmacao },
          depoisDoBotao: [
            "Depois da confirmação, a nossa equipe analisa o seu cadastro e você recebe um aviso por e-mail quando ele for aprovado.",
            "Se você não fez este cadastro, é só ignorar esta mensagem.",
          ],
          rodapeDeConta: false,
        }),
      };
    case "redefinir_senha":
      return {
        assunto: `Crie uma senha nova na ${marca.nome}`,
        ...montar({
          marca,
          titulo: "Vamos criar uma senha nova",
          paragrafos: [`Recebemos um pedido para trocar a senha da sua conta na ${marca.nome}.`],
          botao: { rotulo: "Criar senha nova", href: confirmacao },
          depoisDoBotao: [
            "O link funciona uma vez só. Depois de abrir, você tem 15 minutos para criar a senha nova. Se passar do tempo, peça outro em \"Esqueceu a senha?\" na tela de entrar.",
            "Se não foi você que pediu, ignore este e-mail. Sua senha atual continua valendo.",
          ],
          rodapeDeConta: false,
        }),
      };
    case "trocar_email":
      return {
        assunto: `Confirme seu novo e-mail na ${marca.nome}`,
        ...montar({
          marca,
          titulo: "Confirme o seu novo e-mail",
          paragrafos: [`O e-mail da sua conta na ${marca.nome} vai mudar de {{ .Email }} para {{ .NewEmail }}.`],
          botao: { rotulo: "Confirmar a troca", href: confirmacao },
          depoisDoBotao: ["Se você não pediu essa troca, fale com a nossa equipe respondendo este e-mail."],
          rodapeDeConta: false,
        }),
      };
  }
}
