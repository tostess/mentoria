import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { Ficha } from "@/components/ui/Ficha";
import { Icone } from "@/components/ui/Icone";
import type { NomeIcone } from "@/components/ui/icones";
import type { AppConfig } from "@/lib/config/app-config";
import {
  condicao,
  pacotesDaVitrine,
  precoDoPacote,
  precoPorSessao,
  type ConteudoVitrine,
} from "@/lib/vitrine/conteudo";
import { CenaDaConversa, CenaDaSessao } from "./Ilustracoes";

/**
 * Página de vitrine da plataforma, aberta a quem não entrou.
 *
 * Tudo que é número de regra (prazos, validade, preços) vem de `config` — o
 * mesmo `app_config` que a reserva e a compra usam. O que a operadora ainda vai
 * decidir (nome, contato, confirmação dos preços) vem de `conteudo`.
 */

type Props = { config: AppConfig; conteudo: ConteudoVitrine };

const CONTAINER = "mx-auto w-full max-w-[1180px] px-5 sm:px-8";
const FOCO =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";

function Rotulo({ indice, children, claro = false }: { indice: string; children: ReactNode; claro?: boolean }) {
  return (
    <p
      className={`flex items-center gap-3 font-mono text-[11.5px] font-medium uppercase tracking-[0.14em] ${
        claro ? "text-night-text/70" : "text-stone"
      }`}
    >
      <span className={claro ? "text-night-text" : "text-accent"}>{indice}</span>
      <span aria-hidden className={`h-px w-8 ${claro ? "bg-night-text/30" : "bg-line2"}`} />
      {children}
    </p>
  );
}

function Pendente({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-chip border border-dashed border-gold-pale bg-gold-wash px-2 py-0.5 font-mono text-[10.5px] font-medium uppercase tracking-[0.08em] text-gold-text">
      {children}
    </span>
  );
}

function Botao({
  href,
  variante = "primario",
  children,
  className = "",
}: {
  href: string;
  variante?: "primario" | "secundario" | "claro";
  children: ReactNode;
  className?: string;
}) {
  const estilo = {
    primario: "bg-accent text-on-accent hover:bg-deep",
    secundario: "border border-line2 bg-surface text-ink hover:border-accent-line hover:bg-blush",
    claro: "bg-surface text-ink hover:bg-blush",
  }[variante];
  return (
    <Link
      href={href}
      className={`inline-flex items-center justify-center gap-2 rounded-btn px-5 py-3 text-[14.5px] font-semibold transition-colors duration-150 ${estilo} ${FOCO} ${className}`}
    >
      {children}
    </Link>
  );
}

const NAV = [
  { href: "#empresas", rotulo: "Para empresas" },
  { href: "#para-voce", rotulo: "Para você" },
  { href: "#como-funciona", rotulo: "Como funciona" },
  { href: "#pacotes", rotulo: "Pacotes" },
  { href: "#duvidas", rotulo: "Dúvidas" },
];

function Marca({ nome, claro = false }: { nome: string; claro?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <Image src="/marca/mentoria-m.png" alt="" width={34} height={34} className="h-[34px] w-[34px]" priority />
      <span className={`font-display text-[26px] leading-none font-bold ${claro ? "text-night-text" : "text-ink"}`}>
        {nome}
      </span>
    </span>
  );
}

function Cabecalho({ nome }: { nome: string }) {
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-mist/95 backdrop-blur-sm">
      <div className={`${CONTAINER} flex h-16 items-center justify-between gap-6`}>
        <Link href="/conheca" className={`rounded-btn ${FOCO}`} aria-label={`${nome}, início da página`}>
          <Marca nome={nome} />
        </Link>

        <nav aria-label="Seções da página" className="hidden lg:block">
          <ul className="flex items-center gap-7 text-[14px] text-stone-dark">
            {NAV.map((item) => (
              <li key={item.href}>
                <a href={item.href} className={`rounded-[4px] hover:text-ink ${FOCO}`}>
                  {item.rotulo}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <div className="flex items-center gap-2">
          <Link
            href="/entrar"
            className={`hidden rounded-btn px-3 py-2 text-[14px] font-semibold text-ink hover:bg-blush sm:inline-flex ${FOCO}`}
          >
            Entrar
          </Link>
          <Botao href="#pacotes" className="hidden px-4 py-2.5 text-[14px] sm:inline-flex">
            Começar
          </Botao>

          {/* No celular, o menu é um <details>: abre e fecha sem JavaScript e pelo teclado. */}
          <details className="group relative lg:hidden">
            <summary
              className={`grid h-10 w-10 cursor-pointer list-none place-items-center rounded-btn border border-line2 bg-surface text-ink [&::-webkit-details-marker]:hidden ${FOCO}`}
              aria-label="Abrir o menu"
            >
              <Icone nome="menu" tamanho={18} />
            </summary>
            <nav
              aria-label="Seções da página"
              className="absolute right-0 mt-2 w-60 rounded-card border border-line2 bg-surface p-2 shadow-[0_18px_40px_-20px_rgba(21,33,49,0.4)]"
            >
              <ul className="text-[15px]">
                {NAV.map((item) => (
                  <li key={item.href}>
                    <a href={item.href} className={`block rounded-[8px] px-3 py-2.5 text-ink hover:bg-blush ${FOCO}`}>
                      {item.rotulo}
                    </a>
                  </li>
                ))}
                <li className="mt-1 border-t border-line pt-1">
                  <Link href="/entrar" className={`block rounded-[8px] px-3 py-2.5 font-semibold text-accent hover:bg-blush ${FOCO}`}>
                    Entrar
                  </Link>
                </li>
              </ul>
            </nav>
          </details>
        </div>
      </div>
    </header>
  );
}

function Hero({ nome, config }: { nome: string; config: AppConfig }) {
  return (
    <section aria-labelledby="titulo" className="overflow-hidden">
      <div className={`${CONTAINER} grid items-center gap-14 pt-12 pb-20 sm:pt-16 lg:grid-cols-[1.08fr_1fr] lg:gap-10 lg:pt-24 lg:pb-28`}>
        <div>
          <p className="font-mono text-[11.5px] font-medium uppercase tracking-[0.14em] text-stone">
            Mentoria 1:1 · 30 minutos · por vídeo
          </p>
          <h1
            id="titulo"
            className="mt-5 text-[clamp(2.9rem,7.2vw,5.4rem)] leading-[0.92] tracking-[-0.02em] text-ink"
          >
            Meia hora com quem já passou por <span className="text-accent">onde você quer chegar.</span>
          </h1>
          <p className="mt-6 max-w-[34rem] text-[17px] leading-relaxed text-stone-dark">
            {nome} conecta profissionais a Parceiros de Desenvolvimento escolhidos a dedo, em conversas
            individuais por vídeo. Para empresas que querem desenvolver o próprio time e para quem quer
            crescer por conta própria.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Botao href="#pacotes">
              Quero mentoria para mim
              <Icone nome="chevron-right" tamanho={16} />
            </Botao>
            <Botao href="#empresas" variante="secundario">
              Levar para minha empresa
            </Botao>
          </div>
          <ul className="mt-9 flex flex-wrap gap-x-6 gap-y-2 text-[13px] text-stone-dark">
            <li className="flex items-center gap-2">
              <Icone nome="check" tamanho={14} className="text-accent" />
              Sem instalar nada
            </li>
            <li className="flex items-center gap-2">
              <Icone nome="check" tamanho={14} className="text-accent" />
              Funciona no celular
            </li>
            <li className="flex items-center gap-2">
              <Icone nome="check" tamanho={14} className="text-accent" />
              Cancelou com {config.fichaPolicy.cancelWindowHours} h de antecedência, a ficha volta
            </li>
          </ul>
        </div>

        <CenaDaSessao />
      </div>
    </section>
  );
}

function Item({ icone, titulo, children }: { icone: NomeIcone; titulo: string; children: ReactNode }) {
  return (
    <li className="flex gap-4">
      <span className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-[10px] bg-accent-10 text-accent">
        <Icone nome={icone} tamanho={17} />
      </span>
      <div>
        <p className="font-semibold text-ink">{titulo}</p>
        <p className="mt-1 text-[14.5px] leading-relaxed text-stone-dark">{children}</p>
      </div>
    </li>
  );
}

function DoisCaminhos({ config, conteudo }: Props) {
  const contato = conteudo.contatoEmpresas;
  const { validadeMeses, arrependimentoDias } = config.individualPolicy;
  return (
    <section aria-label="Para empresas e para você" className="border-y border-line bg-surface">
      <div className={`${CONTAINER} grid lg:grid-cols-2`}>
        <div id="empresas" className="scroll-mt-20 border-line py-16 lg:border-r lg:py-24 lg:pr-14">
          <Rotulo indice="01">Para empresas</Rotulo>
          <h2 className="mt-5 text-[clamp(2.1rem,4vw,3.1rem)] text-ink">
            Desenvolvimento que o colaborador escolhe, e o RH acompanha.
          </h2>
          <ul className="mt-9 space-y-6">
            <Item icone="building" titulo="Um bloco de fichas para o time">
              A empresa contrata as fichas e o RH distribui entre as pessoas que escolher.
            </Item>
            <Item icone="calendar-clock" titulo="Cada um marca a própria conversa">
              O colaborador escolhe o Parceiro e o horário. Ninguém precisa agendar por ele.
            </Item>
            <Item icone="shield" titulo="O RH vê o uso, não a conversa">
              O painel mostra quanto do bloco foi usado. O que se conversa fica entre o colaborador e o
              Parceiro.
            </Item>
            <Item icone="palette" titulo="Com a cara da sua empresa">
              A plataforma pode usar as cores, o nome e o logotipo da empresa para o seu time.
            </Item>
          </ul>
          <div className="mt-10">
            <Botao href={contato?.href ?? "#contato"}>{contato?.rotulo ?? "Falar com a equipe"}</Botao>
          </div>
        </div>

        <div id="para-voce" className="scroll-mt-20 border-t border-line py-16 lg:border-t-0 lg:py-24 lg:pl-14">
          <Rotulo indice="02">Para você</Rotulo>
          <h2 className="mt-5 text-[clamp(2.1rem,4vw,3.1rem)] text-ink">
            Sua mentoria, no seu ritmo, sem depender da empresa.
          </h2>
          <ul className="mt-9 space-y-6">
            <Item icone="user-plus" titulo="Conta própria">
              Você se cadastra, confirma o e-mail e a equipe libera o seu acesso.
            </Item>
            <Item icone="wallet" titulo="Pacotes de fichas">
              Compre uma conversa avulsa ou um pacote, por Pix ou cartão.
            </Item>
            <Item icone="calendar" titulo={`Fichas valem ${validadeMeses} meses`}>
              Use no seu tempo. A gente avisa antes de alguma ficha vencer.
            </Item>
            <Item icone="refund" titulo={`${arrependimentoDias} dias para desistir`}>
              Mudou de ideia antes de usar alguma ficha? Devolvemos o valor do pacote.
            </Item>
          </ul>
          <div className="mt-10">
            <Botao href="#pacotes" variante="secundario">
              Ver os pacotes
            </Botao>
          </div>
        </div>
      </div>
    </section>
  );
}

function ComoFunciona({ config }: { config: AppConfig }) {
  const passos = [
    {
      titulo: "Fichas na carteira",
      texto: "Cada ficha vale uma conversa de 30 minutos. Elas chegam pela sua empresa ou pelo pacote que você compra.",
    },
    {
      titulo: "Escolha com quem conversar",
      texto: "Veja a foto, a apresentação e os próximos horários livres de cada Parceiro antes de decidir.",
    },
    {
      titulo: "Peça um horário",
      texto: `O Parceiro confirma em até ${config.limits.pendingExpiresHours} horas. Se ele não puder, a ficha volta para você sozinha.`,
    },
    {
      titulo: "Converse e siga em frente",
      texto: "A sala abre no navegador, no computador ou no celular. Depois, vocês continuam pela conversa e pelo plano de ação.",
    },
  ];
  return (
    <section id="como-funciona" aria-labelledby="titulo-como" className="scroll-mt-16 bg-ink-night text-night-text">
      <div className={`${CONTAINER} py-20 lg:py-28`}>
        <div className="grid gap-6 lg:grid-cols-[1fr_1.4fr] lg:items-end">
          <div>
            <Rotulo indice="03" claro>
              Como funciona
            </Rotulo>
            <h2 id="titulo-como" className="mt-5 text-[clamp(2.3rem,4.6vw,3.6rem)] text-surface">
              Quatro passos, nenhum formulário a mais.
            </h2>
          </div>
          <p className="max-w-[32rem] text-[16px] leading-relaxed text-night-text/80 lg:justify-self-end">
            A mesma conversa serve para quem chega pela empresa e para quem chega sozinho. Só muda de onde
            vêm as fichas.
          </p>
        </div>

        <ol className="mt-14 grid gap-px overflow-hidden rounded-card bg-night-text/15 sm:grid-cols-2 lg:grid-cols-4">
          {passos.map((passo, i) => (
            <li key={passo.titulo} className="bg-ink-night p-6 lg:p-7">
              <span className="font-mono text-[13px] text-accent-line">{String(i + 1).padStart(2, "0")}</span>
              <h3 className="mt-8 text-[26px] leading-[1.05] text-surface">{passo.titulo}</h3>
              <p className="mt-3 text-[14.5px] leading-relaxed text-night-text/75">{passo.texto}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

function AFicha({ config }: { config: AppConfig }) {
  const horas = config.fichaPolicy.cancelWindowHours;
  const regras = [
    { titulo: `Cancelou com mais de ${horas} horas?`, texto: "A ficha volta para a sua carteira." },
    {
      titulo: "O Parceiro desmarcou em cima da hora ou não apareceu?",
      texto: "A ficha volta, e você ganha mais uma.",
    },
    {
      titulo: `Pedido sem resposta em ${config.limits.pendingExpiresHours} horas?`,
      texto: "O pedido expira e a ficha volta sozinha.",
    },
    {
      titulo: "A conversa foi boa demais?",
      texto: "Durante a sessão, o Parceiro pode presentear você com uma ficha.",
    },
  ];
  return (
    <section aria-labelledby="titulo-ficha" className="bg-gold-wash">
      <div className={`${CONTAINER} grid gap-12 py-20 lg:grid-cols-[0.9fr_1.1fr] lg:gap-20 lg:py-28`}>
        <div>
          <Rotulo indice="04">A ficha</Rotulo>
          <div className="mt-8 flex items-center gap-4">
            <Ficha size="xl" />
            <span aria-hidden className="font-display text-[40px] leading-none font-bold text-gold-deep">=</span>
            <span className="font-display text-[40px] leading-none font-bold text-gold-deep">30 min</span>
          </div>
          <h2 id="titulo-ficha" className="mt-8 text-[clamp(2.1rem,4vw,3.1rem)] text-ink">
            Uma ficha, uma conversa. Justo para os dois lados.
          </h2>
          <p className="mt-5 max-w-[30rem] text-[16px] leading-relaxed text-stone-dark">
            Você não paga por mês nem por minuto. Cada ficha marca uma sessão, e as regras de devolução são
            as mesmas para todo mundo.
          </p>
        </div>

        <dl className="grid gap-px self-center overflow-hidden rounded-card border border-gold-line bg-gold-line sm:grid-cols-2">
          {regras.map((r) => (
            <div key={r.titulo} className="bg-surface p-6">
              <dt className="font-semibold text-ink">{r.titulo}</dt>
              <dd className="mt-2 text-[14.5px] leading-relaxed text-stone-dark">{r.texto}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}

function Parceiros({ conteudo }: { conteudo: ConteudoVitrine }) {
  return (
    <section aria-labelledby="titulo-parceiros">
      <div className={`${CONTAINER} grid gap-12 py-20 lg:grid-cols-2 lg:gap-20 lg:py-28`}>
        <div>
          <Rotulo indice="05">Parceiros de Desenvolvimento</Rotulo>
          <h2 id="titulo-parceiros" className="mt-5 text-[clamp(2.1rem,4vw,3.1rem)] text-ink">
            Ninguém se cadastra como Parceiro. Cada um é convidado.
          </h2>
          <p className="mt-5 max-w-[32rem] text-[16px] leading-relaxed text-stone-dark">
            A equipe convida, conhece e acompanha cada Parceiro de Desenvolvimento. Assim, do outro lado da
            tela está alguém que a gente sabe quem é e como trabalha.
          </p>
          {conteudo.rascunho && (
            <p className="mt-6">
              <Pendente>Espaço para Parceiros reais, com autorização de cada um</Pendente>
            </p>
          )}
        </div>

        <div className="self-center rounded-card border border-line2 bg-surface p-6 sm:p-8">
          <p className="font-mono text-[11.5px] font-medium uppercase tracking-[0.14em] text-stone">
            Antes de escolher, você vê
          </p>
          <ul className="mt-6 divide-y divide-line">
            {[
              { icone: "user" as const, titulo: "Foto e apresentação", texto: "Quem é, de onde vem e como gosta de conduzir a conversa." },
              { icone: "handshake" as const, titulo: "Em que pode ajudar", texto: "Os temas em que cada Parceiro tem estrada." },
              { icone: "calendar-clock" as const, titulo: "Próximos horários livres", texto: "Direto na lista, sem troca de mensagens para marcar." },
            ].map((linha) => (
              <li key={linha.titulo} className="flex gap-4 py-4 first:pt-0 last:pb-0">
                <Icone nome={linha.icone} tamanho={18} className="mt-0.5 text-accent" />
                <div>
                  <p className="font-semibold text-ink">{linha.titulo}</p>
                  <p className="mt-0.5 text-[14.5px] text-stone-dark">{linha.texto}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

function Depois() {
  return (
    <section aria-labelledby="titulo-depois" className="border-y border-line bg-blush">
      <div className={`${CONTAINER} grid items-center gap-12 py-20 lg:grid-cols-[1fr_1fr] lg:gap-20 lg:py-28`}>
        <div className="order-2 lg:order-1">
          <CenaDaConversa />
        </div>
        <div className="order-1 lg:order-2">
          <Rotulo indice="06">Depois da sessão</Rotulo>
          <h2 id="titulo-depois" className="mt-5 text-[clamp(2.1rem,4vw,3.1rem)] text-ink">
            A conversa não termina quando a sala fecha.
          </h2>
          <ul className="mt-9 space-y-6">
            <Item icone="conversa" titulo="Conversa com o Parceiro">
              Depois de uma sessão confirmada, vocês trocam mensagens pela plataforma.
            </Item>
            <Item icone="plano" titulo="Plano de ação">
              Passos combinados na conversa, que você marca como feitos.
            </Item>
            <Item icone="pencil" titulo="Resumo da sessão">
              Você registra o que ficou da conversa e escolhe quem lê, para a próxima começar de onde esta parou.
            </Item>
          </ul>
        </div>
      </div>
    </section>
  );
}

function Confianca() {
  return (
    <section aria-labelledby="titulo-confianca">
      <div className={`${CONTAINER} py-20 lg:py-28`}>
        <Rotulo indice="07">Privacidade</Rotulo>
        <h2 id="titulo-confianca" className="mt-5 max-w-[46rem] text-[clamp(2.1rem,4vw,3.1rem)] text-ink">
          O que é dito na mentoria fica na mentoria.
        </h2>
        <div className="mt-12 grid gap-10 sm:grid-cols-2 lg:grid-cols-3">
          {[
            {
              titulo: "O RH não lê a conversa",
              texto: "A empresa vê quantas fichas foram usadas. Não vê o que foi conversado, nem com qual Parceiro.",
            },
            {
              titulo: "Conta pessoal é sua",
              texto: "Quem tem conta pela empresa e conta pessoal usa logins separados. O RH nunca alcança a conta pessoal.",
            },
            {
              titulo: "Cada empresa no seu espaço",
              texto: "Os dados de uma empresa ficam separados das outras no próprio banco de dados, e toda ação administrativa fica registrada.",
            },
          ].map((b) => (
            <div key={b.titulo} className="border-t-2 border-ink pt-5">
              <h3 className="text-[24px] text-ink">{b.titulo}</h3>
              <p className="mt-2.5 text-[15px] leading-relaxed text-stone-dark">{b.texto}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function Pacotes({ config, conteudo }: Props) {
  const pacotes = pacotesDaVitrine(config.pacotes);
  const { validadeMeses, arrependimentoDias } = config.individualPolicy;
  return (
    <section id="pacotes" aria-labelledby="titulo-pacotes" className="scroll-mt-16 border-t border-line bg-surface">
      <div className={`${CONTAINER} py-20 lg:py-28`}>
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <Rotulo indice="08">Pacotes para você</Rotulo>
            <h2 id="titulo-pacotes" className="mt-5 text-[clamp(2.1rem,4vw,3.1rem)] text-ink">
              Comece com uma conversa. Fique se fizer sentido.
            </h2>
          </div>
          {conteudo.rascunho && !conteudo.precosConfirmados && <Pendente>Preços a confirmar</Pendente>}
        </div>

        <ul className="mt-12 grid gap-5 lg:grid-cols-3">
          {pacotes.map((p) => {
            const destaque = p.id === conteudo.pacoteEmDestaque;
            return (
              <li
                key={p.id}
                className={`relative flex flex-col rounded-card border p-7 ${
                  destaque ? "border-accent bg-mist shadow-[0_0_0_1px_var(--cor-accent)]" : "border-line2 bg-surface"
                }`}
              >
                {destaque && (
                  <span className="absolute -top-3 left-7 rounded-chip bg-accent px-2.5 py-1 font-mono text-[10.5px] font-medium uppercase tracking-[0.1em] text-on-accent">
                    O mais escolhido para começar
                  </span>
                )}
                <div className="flex items-start justify-between gap-4">
                  <h3 className="text-[28px] leading-none text-ink">{p.nome}</h3>
                  <span className="inline-flex items-center gap-1.5 font-mono text-[12.5px] text-gold-text">
                    <Ficha size="s" />
                    {p.fichas} {p.fichas === 1 ? "ficha" : "fichas"}
                  </span>
                </div>
                {conteudo.chamadas[p.id] && (
                  <p className="mt-3 min-h-[3em] text-[14.5px] leading-relaxed text-stone-dark">{conteudo.chamadas[p.id]}</p>
                )}
                <p className="mt-6 font-display text-[52px] leading-none font-bold tracking-[-0.02em] text-ink">
                  {precoDoPacote(p)}
                </p>
                <p className="mt-2 text-[13.5px] text-stone">{condicao(p)}</p>
                <p className="mt-5 border-t border-line pt-4 font-mono text-[12.5px] text-stone-dark">
                  {precoPorSessao(p)} por conversa · vale {validadeMeses} meses
                </p>
                <div className="mt-auto pt-7">
                  <Botao href="/cadastro" variante={destaque ? "primario" : "secundario"} className="w-full">
                    Criar minha conta
                  </Botao>
                </div>
              </li>
            );
          })}
        </ul>

        <p className="mt-8 max-w-[44rem] text-[13.5px] leading-relaxed text-stone">
          As fichas compradas valem {validadeMeses} meses a partir do pagamento. Se você desistir em até{" "}
          {arrependimentoDias} dias sem ter usado nenhuma ficha do pacote, devolvemos o valor. Empresas
          contratam blocos de fichas sob medida.
        </p>
      </div>
    </section>
  );
}

function Duvidas({ config }: { config: AppConfig }) {
  const { cancelWindowHours } = config.fichaPolicy;
  const { minNoticeHours, bookingHorizonDays } = config.limits;
  const { validadeMeses, arrependimentoDias } = config.individualPolicy;
  const perguntas = [
    {
      p: "Preciso instalar algum aplicativo?",
      r: "Não. A sala de vídeo abre no navegador, no computador ou no celular.",
    },
    {
      p: "Quanto dura uma sessão?",
      r: "30 minutos. A sala abre 10 minutos antes do horário marcado.",
    },
    {
      p: "Com quanta antecedência eu marco?",
      r: `Com pelo menos ${minNoticeHours} horas de antecedência e até ${bookingHorizonDays} dias à frente, nos horários livres do Parceiro.`,
    },
    {
      p: "Posso cancelar?",
      r: `Pode, até a sala abrir. Cancelando com mais de ${cancelWindowHours} horas de antecedência, a ficha volta para a sua carteira.`,
    },
    {
      p: "O RH da minha empresa vê o que eu converso?",
      r: "Não. A empresa vê só quantas fichas o time usou. O conteúdo da conversa, o plano de ação e com quem você conversou ficam com você.",
    },
    {
      p: "Posso ter conta pela empresa e uma conta pessoal?",
      r: "Pode. São dois logins, cada um com o seu e-mail, e um não enxerga o outro.",
    },
    {
      p: "As fichas vencem?",
      r: `As fichas que você compra valem ${validadeMeses} meses, e avisamos antes de vencer. As fichas da empresa seguem o que foi combinado com ela.`,
    },
    {
      p: "E se eu me arrepender da compra?",
      r: `Você tem ${arrependimentoDias} dias para desistir, desde que nenhuma ficha do pacote tenha sido usada. Devolvemos o valor pago.`,
    },
  ];
  return (
    <section id="duvidas" aria-labelledby="titulo-duvidas" className="scroll-mt-16">
      <div className={`${CONTAINER} grid gap-10 py-20 lg:grid-cols-[0.8fr_1.2fr] lg:gap-20 lg:py-28`}>
        <div>
          <Rotulo indice="09">Dúvidas</Rotulo>
          <h2 id="titulo-duvidas" className="mt-5 text-[clamp(2.1rem,4vw,3.1rem)] text-ink">
            Perguntas que sempre aparecem.
          </h2>
        </div>
        <div className="border-t border-line2">
          {perguntas.map((q) => (
            <details key={q.p} className="group border-b border-line2">
              <summary
                className={`flex cursor-pointer list-none items-center justify-between gap-6 py-5 text-[16.5px] font-semibold text-ink [&::-webkit-details-marker]:hidden ${FOCO}`}
              >
                {q.p}
                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full border border-line2 text-stone transition-transform duration-150 group-open:rotate-45">
                  <Icone nome="plus" tamanho={14} />
                </span>
              </summary>
              <p className="-mt-1 max-w-[40rem] pb-6 text-[15px] leading-relaxed text-stone-dark">{q.r}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

function Fechamento({ conteudo }: { conteudo: ConteudoVitrine }) {
  const contato = conteudo.contatoEmpresas;
  return (
    <section id="contato" aria-labelledby="titulo-contato" className="scroll-mt-16 px-3 pb-3 sm:px-5 sm:pb-5">
      <div className="rounded-[22px] bg-accent text-on-accent">
        <div className={`${CONTAINER} grid gap-10 py-16 lg:grid-cols-[1.3fr_1fr] lg:items-end lg:py-24`}>
          <h2 id="titulo-contato" className="text-[clamp(2.4rem,5vw,4.2rem)] leading-[0.95] text-on-accent">
            A próxima conversa pode mudar a forma como você trabalha.
          </h2>
          <div className="flex flex-col gap-3 lg:items-end">
            <Botao href="/cadastro" variante="claro" className="w-full sm:w-auto">
              Criar minha conta
            </Botao>
            {contato ? (
              <Link
                href={contato.href}
                className={`inline-flex items-center gap-2 rounded-btn px-2 py-2 text-[14.5px] font-semibold text-on-accent underline decoration-on-accent/40 underline-offset-4 hover:decoration-on-accent ${FOCO}`}
              >
                Sou empresa: {contato.rotulo.toLowerCase()}
              </Link>
            ) : (
              conteudo.rascunho && (
                <span className="rounded-chip border border-dashed border-on-accent/50 px-3 py-2 font-mono text-[11px] uppercase tracking-[0.08em] text-on-accent/90">
                  Contato comercial para empresas: a definir
                </span>
              )
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

function Rodape({ nome, config }: { nome: string; config: AppConfig }) {
  const { termsUrl, privacyUrl } = config.legal;
  return (
    <footer className="border-t border-line">
      <div className={`${CONTAINER} flex flex-col gap-6 py-10 text-[13.5px] text-stone sm:flex-row sm:items-center sm:justify-between`}>
        <Marca nome={nome} />
        <ul className="flex flex-wrap gap-x-6 gap-y-2">
          <li>
            <Link href="/entrar" className={`rounded-[4px] hover:text-ink ${FOCO}`}>
              Entrar
            </Link>
          </li>
          {termsUrl && (
            <li>
              <a href={termsUrl} className={`rounded-[4px] hover:text-ink ${FOCO}`}>
                Termos de uso
              </a>
            </li>
          )}
          {privacyUrl && (
            <li>
              <a href={privacyUrl} className={`rounded-[4px] hover:text-ink ${FOCO}`}>
                Política de privacidade
              </a>
            </li>
          )}
        </ul>
      </div>
    </footer>
  );
}

export function Vitrine({ config, conteudo }: Props) {
  return (
    <>
      <a
        href="#conteudo"
        className="sr-only z-50 rounded-btn bg-ink px-4 py-2 text-surface focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Pular para o conteúdo
      </a>
      {conteudo.rascunho && (
        <div className="bg-gold-soft text-gold-ink">
          <p className={`${CONTAINER} py-2 text-center font-mono text-[11.5px] tracking-[0.04em]`}>
            Prévia da página: nome, contato e preços ainda serão confirmados.
          </p>
        </div>
      )}
      <Cabecalho nome={conteudo.nome} />
      <main id="conteudo">
        <Hero nome={conteudo.nome} config={config} />
        <DoisCaminhos config={config} conteudo={conteudo} />
        <ComoFunciona config={config} />
        <AFicha config={config} />
        <Parceiros conteudo={conteudo} />
        <Depois />
        <Confianca />
        <Pacotes config={config} conteudo={conteudo} />
        <Duvidas config={config} />
        <Fechamento conteudo={conteudo} />
      </main>
      <Rodape nome={conteudo.nome} config={config} />
    </>
  );
}
