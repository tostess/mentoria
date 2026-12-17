import type { Metadata } from "next";
import Link from "next/link";
import { FeedDeAtividade } from "@/components/admin/FeedDeAtividade";
import { PageHeader } from "@/components/shell/PageHeader";
import { ButtonLink } from "@/components/ui/ButtonLink";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Pill } from "@/components/ui/Pill";
import { Stat } from "@/components/ui/Stat";
import { Icone } from "@/components/ui/Icone";
import { Table, Td, Th } from "@/components/ui/Table";
import {
  listarAcoesRecentes,
  resumoDaPlataforma,
  utilizacaoPorEmpresa,
} from "@/lib/admin/consultas";
import { requireRole } from "@/lib/auth/session";
import { contarPendentes } from "@/lib/cadastro/consultas";
import { loadAppConfig } from "@/lib/config/load";
import { alternarSalaDeTesteAcao } from "@/lib/admin/acoes";
import { Button } from "@/components/ui/Button";
import { cap } from "@/lib/terms";

export const metadata: Metadata = { title: "Painel" };

/**
 * O painel da operadora. Números de verdade, vindos do livro-caixa e da view
 * `org_usage` — nenhum deles é contado em memória.
 *
 * A utilização abre a tela porque é o indicador que sustenta a renovação:
 * empresa que paga e não usa não renova, então subutilização é problema de
 * produto e precisa estar onde se olha primeiro.
 */
export default async function Page() {
  const sessao = await requireRole("admin", "moderator");
  const config = await loadAppConfig();
  const t = config.terms;
  const salaDeTeste = config.flags.salaDeTeste;

  // Sequencial, e não `Promise.all`: a conexão de runtime é o pooler de
  // transação com `max: 1`, e duas consultas Drizzle concorrentes numa conexão
  // já usada travam de vez (ver a decisão no CLAUDE.md). Numa conexão só não há
  // paralelismo a ganhar — o `Promise.all` era risco sem prêmio.
  const resumo = await resumoDaPlataforma();
  const utilizacao = await utilizacaoPorEmpresa();
  const recentes = await listarAcoesRecentes();
  const cadastrosEsperando = await contarPendentes();

  const ehOperadora = sessao.role === "admin";
  const empresasComPoucoUso = utilizacao.filter((l) => l.taxa !== null && l.taxa < 40).length;

  return (
    <>
      <PageHeader
        eyebrow={t.admin}
        title="Painel"
        description={`O piloto fechado é operado daqui. ${cap(t.org)}, contrato, ${t.partner} e ${t.ficha} passam todos por estas telas.`}
        actions={
          ehOperadora ? (
            <>
              <ButtonLink href="/admin/parceiros" variant="ghost">
                <Icone nome="user-plus" />
                Novo {t.partner}
              </ButtonLink>
              <ButtonLink href="/admin/empresas">
                <Icone nome="building" />
                Nova {t.org.toLowerCase()}
              </ButtonLink>
            </>
          ) : undefined
        }
      />

      <div className="flex flex-col gap-[18px]">
        <ul className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
          {[
            {
              href: "/admin/cadastros",
              numero: cadastrosEsperando,
              titulo: cadastrosEsperando === 1 ? "Cadastro esperando decisão" : "Cadastros esperando decisão",
              cor: "bg-accent text-on-accent",
            },
            {
              href: "/admin/empresas",
              numero: empresasComPoucoUso,
              titulo:
                empresasComPoucoUso === 1
                  ? `${cap(t.org)} usando menos de 40%`
                  : `${cap(t.orgs)} usando menos de 40%`,
              cor: "bg-deep text-white",
            },
            {
              href: "/admin/empresas",
              numero: resumo.fichasEmContrato,
              titulo: `${cap(t.fichas)} em contrato, não alocadas`,
              cor: "bg-ink-night text-white",
            },
          ].map((c) => (
            <li key={c.titulo}>
              <Link
                href={c.href}
                className={`block rounded-[14px] p-5 transition-transform hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${c.cor}`}
              >
                <span className="block font-display text-[44px] font-bold leading-none tabular-nums">
                  {c.numero}
                </span>
                <span className="mt-2 block text-[13.5px] font-semibold">{c.titulo}</span>
              </Link>
            </li>
          ))}
        </ul>

        <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
          <Stat value={resumo.empresasAtivas} label={`${t.orgs} ativas`} icone="building" />
          <Stat
            value={resumo.fichasContratadas}
            label={`${t.fichas} contratadas`}
            tone="gold"
            icone="contract"
          />
          <Stat
            value={resumo.fichasAlocadas}
            label={`${t.fichas} alocadas`}
            tone="gold"
            icone="coins"
          />
          <Stat value={resumo.parceirosAtivos} label={`${t.partners} ativos`} icone="handshake" />
        </div>

        <div className="grid grid-cols-1 items-start gap-[18px] lg:grid-cols-[1.55fr_1fr]">
          <Card title={`Utilização por ${t.org.toLowerCase()}`} icone="dashboard">
            <p className="mb-4 text-[13px] leading-[1.5] text-stone">
              {cap(t.fichas)} usadas ÷ recebidas, desde o início do contrato. Usada não conta
              pedido que voltou; recebida inclui presente de {t.partner}. É a conta que decide
              renovação.
            </p>

            {utilizacao.length === 0 ? (
              <EmptyState
                icone="building"
                title={`Nenhuma ${t.org.toLowerCase()} ainda`}
                description={
                  <>
                    Crie a primeira em{" "}
                    <Link href="/admin/empresas" className="text-accent underline">
                      {t.orgs}
                    </Link>
                    .
                  </>
                }
              />
            ) : (
              <Table>
                <thead>
                  <tr>
                    <Th>{t.org}</Th>
                    <Th align="right">Recebidas</Th>
                    <Th align="right">Usadas</Th>
                    <Th>Utilização</Th>
                  </tr>
                </thead>
                <tbody>
                  {utilizacao.map((linha) => (
                    <tr key={linha.orgId} className="transition-colors hover:bg-mist">
                      <Td>
                        <Link
                          href={`/admin/empresas/${linha.orgId}`}
                          className="font-semibold text-ink hover:text-accent"
                        >
                          {linha.nome}
                        </Link>
                      </Td>
                      <Td align="right">
                        <span className="font-mono tabular-nums">{linha.recebidas}</span>
                      </Td>
                      <Td align="right">
                        <span className="font-mono tabular-nums">{linha.usadas}</span>
                      </Td>
                      <Td>
                        <TaxaDeUso taxa={linha.taxa} />
                      </Td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            )}
          </Card>

          <div className="flex flex-col gap-[18px]">
            {ehOperadora && (
              <Card
                title="Teste antecipado da sala"
                icone="video"
                action={<Pill variant={salaDeTeste ? "on" : "off"}>{salaDeTeste ? "Ligado" : "Desligado"}</Pill>}
              >
                <p className="text-[13px] leading-[1.5] text-stone">
                  Ligado, {t.professional} e {t.partner} veem “Iniciar consulta agora” em toda {t.session}{" "}
                  confirmada que ainda não começou. Abre uma sala separada, de 30 minutos, que não conta
                  presença nem mexe em {t.fichas}. Provisório, para testar a chamada.
                </p>
                <form action={alternarSalaDeTesteAcao} className="mt-3">
                  <input type="hidden" name="ligar" value={salaDeTeste ? "0" : "1"} />
                  <Button type="submit" size="sm" variant={salaDeTeste ? "ghost" : "primary"}>
                    {salaDeTeste ? "Desligar" : "Ligar"}
                  </Button>
                </form>
              </Card>
            )}
            <Card title="Onde o dinheiro está" icone="wallet">
              <dl className="flex flex-col gap-3">
                <Linha
                  rotulo={`Em contrato, não alocadas`}
                  valor={resumo.fichasEmContrato}
                  nota="Comprado pela empresa e ainda na mão dela."
                />
                <Linha
                  rotulo="Alocadas em carteiras"
                  valor={resumo.fichasAlocadas}
                  nota="Já entregues a alguém. Só voltam ao contrato por devolução."
                />
                <Linha
                  rotulo="Já usadas em sessão"
                  valor={resumo.fichasUsadas}
                  nota="Viraram sessão de 30 minutos."
                />
                <Linha
                  rotulo={cap(t.professionals)}
                  valor={resumo.profissionais}
                  nota="Contas ativas em todas as empresas."
                />
                <Linha
                  rotulo={t.individuals}
                  valor={resumo.contasPessoais}
                  nota={`Compram os próprios pacotes; fora dos números de contrato acima.`}
                />
              </dl>
            </Card>

            <Card
              title="Últimas decisões"
              icone="history"
              action={
                recentes.length > 0 ? (
                  <Link
                    href="/admin/atividade"
                    className="inline-flex items-center gap-1 text-[12.5px] font-semibold text-accent hover:underline"
                  >
                    Ver tudo
                    <Icone nome="chevron-right" tamanho={13} />
                  </Link>
                ) : undefined
              }
            >
              {recentes.length === 0 ? (
                <p className="text-[13px] text-stone">
                  Nada registrado ainda. Toda decisão da operadora aparece aqui, com quem tomou e
                  quando.
                </p>
              ) : (
                <FeedDeAtividade eventos={recentes} t={t} />
              )}
            </Card>
          </div>
        </div>

        {ehOperadora && (
          <Card title="Atalhos" icone="plus">
            <div className="flex flex-wrap gap-2.5">
              <ButtonLink href="/admin/empresas">
                <Icone nome="building" />
                Nova {t.org.toLowerCase()}
              </ButtonLink>
              <ButtonLink href="/admin/parceiros" variant="ghost">
                <Icone nome="user-plus" />
                Novo {t.partner}
              </ButtonLink>
              <ButtonLink href="/admin/cadastros" variant="ghost">
                <Icone nome="user-check" />
                Decidir cadastros
              </ButtonLink>
              <ButtonLink href="/admin/personalizacao" variant="ghost">
                <Icone nome="palette" />
                Marcas das {t.orgs.toLowerCase()}
              </ButtonLink>
            </div>
          </Card>
        )}
      </div>
    </>
  );
}

function Linha({ rotulo, valor, nota }: { rotulo: string; valor: number; nota: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-t border-line pt-3 first:border-t-0 first:pt-0">
      <div className="min-w-0">
        <dt className="text-[13.5px] font-semibold">{rotulo}</dt>
        <dd className="text-[12px] leading-[1.45] text-stone">{nota}</dd>
      </div>
      <dd className="shrink-0 font-mono text-[19px] font-semibold tabular-nums">{valor}</dd>
    </div>
  );
}

/**
 * Faixa de cor, não gradiente: verde acima de 70%, ouro entre 40 e 70, vermelho
 * abaixo. Os cortes são um chute informado, e estão aqui em vez de em
 * `app_config` porque ninguém ainda sabe qual é o número bom — quando souber,
 * a decisão muda de lugar.
 */
function TaxaDeUso({ taxa }: { taxa: number | null }) {
  if (taxa === null) return <span className="text-[12px] text-stone">sem alocação</span>;
  const variante = taxa >= 70 ? "on" : taxa >= 40 ? "wait" : "bad";
  return <Pill variant={variante}>{taxa}%</Pill>;
}
