import Link from "next/link";
import { AdicionarAAgenda } from "@/components/agenda/AdicionarAAgenda";
import { botaoDaSala, quandoAbreASala } from "@/components/agenda/EntrarNaSala";
import { LinhaDeSessao } from "@/components/agenda/LinhaDeSessao";
import { PageHeader } from "@/components/shell/PageHeader";
import { ButtonLink } from "@/components/ui/ButtonLink";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { FichaStack } from "@/components/ui/Ficha";
import { Icone } from "@/components/ui/Icone";
import { Note } from "@/components/ui/Note";
import { Pill } from "@/components/ui/Pill";
import { requireRole } from "@/lib/auth/session";
import { deOndeVemAFicha, quemVe } from "@/lib/profissional/conta";
import { limiteDeResposta, separarAgenda } from "@/lib/bookings/agenda";
import { loadAppConfig } from "@/lib/config/load";
import { DURACAO_DA_SESSAO_MIN } from "@/lib/config/limites";
import { diaDaSemanaCurto, diaDaSemanaLongo, diaDoMes, diaEHora, duracaoPorExtenso, hora } from "@/lib/formato";
import {
  carregarAgendaDoProfissional,
  carregarCarteira,
  carregarEu,
} from "@/lib/profissional/dados";
import { cap } from "@/lib/terms";

export const metadata = { title: "Início" };

/**
 * O início do Profissional: a próxima conversa, o que espera resposta, e
 * quantas fichas ainda há. Sem sessão marcada, o destaque vira convite para a
 * busca — a subutilização é o problema de produto que decide a renovação.
 */
export default async function Page() {
  const sessao = await requireRole("professional");
  const config = await loadAppConfig();
  const t = config.terms;
  const { nome, fuso } = await carregarEu(sessao.userId);
  const agora = new Date();

  const carteira = await carregarCarteira(sessao.userId);
  const agenda = await carregarAgendaDoProfissional(sessao.userId, t.partner);
  const { pedidos, proximas } = separarAgenda(agenda, agora);
  const proxima = proximas[0] ?? null;
  const salaDaProxima = proxima ? botaoDaSala(proxima, agora, config.flags.salaDeTeste) : undefined;
  const abreDaProxima = proxima ? quandoAbreASala(proxima, agora, fuso) : undefined;
  const saldo = carteira?.saldo ?? 0;
  const horas = config.limits.pendingExpiresHours;

  return (
    <>
      <PageHeader
        eyebrow={t.professional}
        title={saudacao(nome)}
        description="Sua próxima conversa e o que está esperando resposta."
        actions={
          <ButtonLink href="/parceiros">
            <Icone nome="search" tamanho={15} />
            Encontrar um {t.partner}
          </ButtonLink>
        }
      />

      <div className="flex flex-col gap-[18px]">
        {proxima ? (
          <div className="grid grid-cols-[auto_1fr] items-center gap-[18px] rounded-[14px] border border-line bg-surface p-[22px] sm:grid-cols-[auto_1fr_auto]">
            <div className="w-[72px] rounded-[10px] border border-line pb-2.5 pt-[9px] text-center">
              <div className="font-mono text-[9px] uppercase tracking-[0.12em] text-accent">
                {diaDaSemanaCurto(proxima.inicio, fuso)}
              </div>
              <div className="font-display text-[32px] font-bold leading-none">
                {diaDoMes(proxima.inicio, fuso)}
              </div>
            </div>
            <div className="min-w-0">
              <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-stone">
                {salaDaProxima ? "A sala está aberta" : `Próxima ${t.session}`}
              </div>
              <h2 className="mt-1 text-[26px] capitalize">
                {diaDaSemanaLongo(proxima.inicio, fuso)} · {hora(proxima.inicio, fuso)}
              </h2>
              <p className="mt-0.5 text-[12.5px] text-stone">
                Com <b className="text-ink">{proxima.outro.nome}</b> ·{" "}
                {Math.round((proxima.fim.getTime() - proxima.inicio.getTime()) / 60_000)} minutos
                {abreDaProxima && ` · ${abreDaProxima}`}
              </p>
            </div>
            <div className="col-span-2 justify-self-start sm:col-span-1 sm:justify-self-end">
              {salaDaProxima ?? <Pill variant="on">Confirmada</Pill>}
            </div>
            {!salaDaProxima && (
              <AdicionarAAgenda
                id={proxima.id}
                titulo={`${cap(t.session)} com ${proxima.outro.nome}`}
                inicio={proxima.inicio.toISOString()}
                fim={proxima.fim.toISOString()}
                caminho="/agenda"
                className="col-span-2 border-t border-line pt-3 sm:col-span-3"
              />
            )}
          </div>
        ) : (
          <EmptyState
            icone="calendar"
            title={`Nenhuma ${t.session} confirmada`}
            description={
              saldo > 0
                ? `Você tem ${saldo} ${saldo === 1 ? t.ficha : t.fichas}. Cada uma vale uma conversa de ${duracaoPorExtenso(DURACAO_DA_SESSAO_MIN)} com um ${t.partner}.`
                : `${deOndeVemAFicha(sessao.tipoDeConta, t)} Com ${t.ficha} na carteira, você marca por aqui.`
            }
            action={
              saldo > 0 ? <ButtonLink href="/parceiros">Ver {t.partners}</ButtonLink> : undefined
            }
          />
        )}

        <div className="grid grid-cols-1 items-start gap-[18px] lg:grid-cols-[1.5fr_1fr]">
          <Card
            title="Esperando resposta"
            icone="clock"
            action={
              <Link href="/agenda" className="inline-flex items-center gap-1 text-[12.5px] font-semibold text-accent">
                Minha agenda
                <Icone nome="chevron-right" tamanho={13} />
              </Link>
            }
          >
            {pedidos.length === 0 ? (
              <p className="text-[13px] text-stone">Nenhum pedido pendente.</p>
            ) : (
              <ul className="flex flex-col">
                {pedidos.map((s) => {
                  const nome = s.outro.nome.split(/\s+/)[0] || s.outro.nome;
                  return (
                    <LinhaDeSessao
                      key={s.id}
                      sessao={s}
                      fuso={fuso}
                      agora={agora}
                      visao={{ lado: "professional", parceiro: t.partner }}
                      detalhe={`${nome} tem até ${diaEHora(limiteDeResposta(s, horas), fuso)} para responder. Se não responder, a ${t.ficha} volta para você.`}
                    />
                  );
                })}
              </ul>
            )}
          </Card>

          <div className="flex flex-col gap-[18px]">
            <div className="rounded-[14px] bg-gold-soft p-[18px]">
              <div className="flex items-center gap-3 font-display text-[38px] font-bold leading-[0.9]">
                {saldo > 0 && <FichaStack count={saldo} max={config.fichaPolicy.maxBalance} />}
                {saldo}
              </div>
              <div className="mt-2 font-mono text-[9.5px] uppercase tracking-[0.12em] text-gold-text">
                {cap(t.fichas)} disponíveis
                {pedidos.length > 0 && ` · ${pedidos.length} em pedido`}
              </div>
            </div>
            <Note icon={<Icone nome="shield" tamanho={16} />}>{quemVe(sessao.tipoDeConta, t)}</Note>
          </div>
        </div>
      </div>
    </>
  );
}

function saudacao(nome: string): string {
  const primeiro = nome.trim().split(/\s+/)[0];
  return primeiro ? `Olá, ${primeiro}` : "Olá";
}
