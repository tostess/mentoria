"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { RespostaAoPedido } from "@/components/parceiro/RespostaAoPedido";
import { Avatar } from "@/components/ui/Avatar";
import { ButtonLink } from "@/components/ui/ButtonLink";
import { Icone } from "@/components/ui/Icone";
import { Pill, type PillVariant } from "@/components/ui/Pill";
import { noRelogio } from "@/lib/parceiro/grade";
import {
  DIAS_CURTOS,
  VISOES,
  andar,
  blocosDoDia,
  diaPorExtenso,
  diasDaVisao,
  ehVisao,
  faixaVisivel,
  folgaDoDiaInteiro,
  foraDoAtendimento,
  gradeDoMes,
  hhmm,
  livreNoDia,
  mesAno,
  apareceNaGrade,
  tituloDoPeriodo,
  type Disponibilidade,
  type SessaoNaGrade,
  type VisaoDaAgenda,
} from "@/lib/parceiro/calendario";
import { diaDaSemanaDe } from "@/lib/scheduling/dias";

/** A sessão como a página entrega: já no relógio do Parceiro, só dado serializável. */
export type SessaoDoParceiro = SessaoNaGrade & {
  rotulo: string;
  variante: PillVariant;
  nome: string;
  foto: string | null;
  /** "Coordenadora · Faculdade Aurora", da view `partner_professionals`. */
  detalhe: string | null;
  /** Pendente e ainda no futuro: pede resposta. */
  pedido: boolean;
  prazo: string | null;
  urgente: boolean;
  salaAberta: boolean;
};

/** 1 px por minuto: 60 px por hora, como no Colo. */
const PX = 1;
const CHAVE_VISAO = "mentoria-agenda-parceiro-visao";

/** Cor do bloco por status. Tokens, nunca hex (regra da F4). */
function corDoBloco(s: SessaoDoParceiro): string {
  if (s.pedido || s.status === "pending") return "border-dashed border-gold bg-gold-wash text-gold-ink";
  if (s.status === "confirmed") return "border-accent bg-accent-12 text-ink";
  if (s.status === "done") return "border-success bg-success-soft text-ink";
  if (s.status.startsWith("no_show")) return "border-danger bg-danger-soft text-ink";
  return "border-off bg-off-soft text-stone";
}

const LEGENDA: { rotulo: string; classe: string }[] = [
  { rotulo: "Confirmada", classe: "border-accent bg-accent-12" },
  { rotulo: "Pedido", classe: "border-dashed border-gold bg-gold-wash" },
  { rotulo: "Realizada", classe: "border-success bg-success-soft" },
  { rotulo: "Falta", classe: "border-danger bg-danger-soft" },
];

/** Visão guardada no navegador; sem escolha, o celular começa pelo dia. */
function preferenciaSalva(): VisaoDaAgenda | null {
  try {
    const salva = localStorage.getItem(CHAVE_VISAO);
    if (ehVisao(salva)) return salva;
    return window.matchMedia("(max-width: 760px)").matches ? "dia" : null;
  } catch {
    return null;
  }
}

function assinarArmazenamento(avisar: () => void): () => void {
  window.addEventListener("storage", avisar);
  return () => window.removeEventListener("storage", avisar);
}

function useVisao(): [VisaoDaAgenda, (v: VisaoDaAgenda) => void] {
  const salva = useSyncExternalStore(assinarArmazenamento, preferenciaSalva, () => null);
  const [escolhida, setEscolhida] = useState<VisaoDaAgenda | null>(null);
  return [
    escolhida ?? salva ?? "semana",
    (nova) => {
      setEscolhida(nova);
      try {
        localStorage.setItem(CHAVE_VISAO, nova);
      } catch {
        /* navegador sem armazenamento */
      }
    },
  ];
}

/** Mini calendário do mês, à esquerda, como no Teams. */
function MiniMes({
  dia,
  hoje,
  marcados,
  aoEscolher,
}: {
  dia: string;
  hoje: string;
  marcados: Set<string>;
  aoEscolher: (d: string) => void;
}) {
  const [ref, setRef] = useState(dia);
  return (
    <div className="rounded-[14px] border border-line bg-surface p-3">
      <div className="mb-2 flex items-center justify-between">
        <b className="text-[13px] font-semibold first-letter:uppercase">{mesAno(ref)}</b>
        <span className="flex gap-1">
          <button type="button" aria-label="Mês anterior" onClick={() => setRef(andar("mes", ref, -1))} className="grid h-6 w-6 place-items-center rounded-md text-stone hover:bg-mist">
            <Icone nome="chevron-left" tamanho={14} />
          </button>
          <button type="button" aria-label="Próximo mês" onClick={() => setRef(andar("mes", ref, 1))} className="grid h-6 w-6 place-items-center rounded-md text-stone hover:bg-mist">
            <Icone nome="chevron-right" tamanho={14} />
          </button>
        </span>
      </div>
      <div className="grid grid-cols-7 gap-0.5 text-center">
        {["S", "T", "Q", "Q", "S", "S", "D"].map((l, i) => (
          <span key={i} aria-hidden="true" className="font-mono text-[9.5px] text-muted">
            {l}
          </span>
        ))}
        {gradeDoMes(ref)
          .flat()
          .map((d) => (
            <button
              type="button"
              key={d}
              onClick={() => aoEscolher(d)}
              aria-label={diaPorExtenso(d)}
              aria-current={d === dia ? "date" : undefined}
              className={[
                "relative h-7 rounded-md font-mono text-[11px]",
                d === dia ? "bg-accent text-on-accent" : d === hoje ? "font-bold text-accent" : "hover:bg-mist",
                d.slice(0, 7) !== ref.slice(0, 7) && d !== dia ? "text-pale" : "",
              ].join(" ")}
            >
              {Number(d.slice(8))}
              {marcados.has(d) && d !== dia && (
                <span className="absolute bottom-0.5 left-1/2 h-1 w-1 -translate-x-1/2 rounded-full bg-accent" />
              )}
            </button>
          ))}
      </div>
    </div>
  );
}

/**
 * A agenda do Parceiro no estilo do Teams: grade de horários (dia, semana útil,
 * semana) ou mês, mini calendário, pedidos à espera, linha de agora e detalhe
 * em gaveta. O Parceiro não marca sessão — quem marca é o Profissional —, então
 * clicar no vazio não cria nada; a disponibilidade se muda em Disponibilidade.
 */
export function AgendaDoParceiro({
  sessoes,
  disponibilidade,
  hoje,
  fuso,
  termos,
}: {
  sessoes: SessaoDoParceiro[];
  disponibilidade: Disponibilidade;
  hoje: string;
  fuso: string;
  termos: { ficha: string; sessao: string; sessoes: string; profissional: string };
}) {
  const [visao, setVisao] = useVisao();
  const [dia, setDia] = useState(hoje);
  const [aberta, setAberta] = useState<string | null>(null);
  const [agora, setAgora] = useState(() => noRelogio(new Date(), fuso));
  useEffect(() => {
    const t = setInterval(() => setAgora(noRelogio(new Date(), fuso)), 60_000);
    return () => clearInterval(t);
  }, [fuso]);

  const dias = diasDaVisao(visao, dia);
  const faixa = faixaVisivel(disponibilidade, dias, sessoes);
  const horas = Array.from({ length: (faixa.fim - faixa.inicio) / 60 }, (_, i) => faixa.inicio + i * 60);
  const sel = sessoes.find((s) => s.id === aberta) ?? null;
  const marcados = useMemo(
    () => new Set(sessoes.filter((s) => s.status === "pending" || s.status === "confirmed").map((s) => s.dia)),
    [sessoes],
  );
  const pedidos = sessoes
    .filter((s) => s.pedido)
    .sort((a, b) => a.dia.localeCompare(b.dia) || a.inicioMin - b.inicioMin);
  const corpo = useRef<HTMLDivElement>(null);

  // Ao abrir ou trocar de período, rola até perto de agora (ou do começo da grade).
  useEffect(() => {
    const el = corpo.current;
    if (!el) return;
    const alvo = dias.includes(agora.dia) ? agora.minuto - 90 : faixa.inicio;
    el.scrollTop = Math.max(0, (alvo - faixa.inicio) * PX);
  }, [visao, dia]); // eslint-disable-line react-hooks/exhaustive-deps

  const colunas = `3.25rem repeat(${dias.length}, minmax(0, 1fr))`;
  const abrirDia = (d: string) => {
    setDia(d);
    setVisao("dia");
  };

  return (
    <div className="grid grid-cols-1 items-start gap-[18px] lg:grid-cols-[230px_minmax(0,1fr)]">
      <aside className="flex flex-col gap-3 max-lg:hidden">
        <MiniMes key={dia.slice(0, 7)} dia={dia} hoje={hoje} marcados={marcados} aoEscolher={(d) => setDia(d)} />
        <div className="flex flex-col gap-1.5 rounded-[14px] border border-line bg-surface p-3">
          {LEGENDA.map((l) => (
            <span key={l.rotulo} className="flex items-center gap-2 text-[12px] text-stone">
              <span className={`h-3 w-3 rounded-[3px] border-l-[3px] ${l.classe}`} />
              {l.rotulo}
            </span>
          ))}
          <span className="flex items-center gap-2 text-[12px] text-stone">
            <span className="agenda-fora h-3 w-3 rounded-[3px] border border-line" />
            Fora da disponibilidade
          </span>
        </div>
        {pedidos.length > 0 && (
          <div className="rounded-[14px] border border-gold-line bg-gold-wash p-3">
            <b className="text-[12.5px] font-semibold text-gold-ink">Esperando sua resposta</b>
            <ul className="mt-1.5 flex flex-col gap-1">
              {pedidos.slice(0, 6).map((s) => (
                <li key={s.id}>
                  <button
                    type="button"
                    onClick={() => {
                      setDia(s.dia);
                      setAberta(s.id);
                    }}
                    className="w-full rounded-md px-1.5 py-1 text-left text-[12px] hover:bg-gold-soft"
                  >
                    {s.nome.split(/\s+/)[0]} · {s.dia.slice(8)}/{s.dia.slice(5, 7)} {hhmm(s.inicioMin)}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
        <Link href="/parceiro/disponibilidade" className="flex items-center gap-1.5 px-1 text-[12.5px] text-accent hover:underline">
          <Icone nome="calendar-clock" tamanho={14} />
          Mudar minha disponibilidade
        </Link>
      </aside>

      <div className="min-w-0">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => setDia(hoje)} className="h-8 rounded-[10px] border border-line2 bg-surface px-3 text-[13px] font-medium hover:bg-mist">
            Hoje
          </button>
          <button type="button" aria-label="Anterior" onClick={() => setDia(andar(visao, dia, -1))} className="grid h-8 w-8 place-items-center rounded-[10px] text-stone hover:bg-mist">
            <Icone nome="chevron-left" tamanho={16} />
          </button>
          <button type="button" aria-label="Próximo" onClick={() => setDia(andar(visao, dia, 1))} className="grid h-8 w-8 place-items-center rounded-[10px] text-stone hover:bg-mist">
            <Icone nome="chevron-right" tamanho={16} />
          </button>
          <h2 className="min-w-0 flex-1 truncate text-[20px] first-letter:uppercase">{tituloDoPeriodo(visao, dia)}</h2>
          <div role="tablist" aria-label="Visão" className="flex rounded-[10px] border border-line2 bg-surface p-0.5">
            {VISOES.map((v) => (
              <button
                key={v.chave}
                type="button"
                role="tab"
                aria-selected={visao === v.chave}
                onClick={() => setVisao(v.chave)}
                className={`rounded-[8px] px-2.5 py-1 text-[12.5px] ${visao === v.chave ? "bg-accent text-on-accent" : "text-stone hover:text-ink"} ${v.chave === "util" ? "max-sm:hidden" : ""}`}
              >
                {v.rotulo}
              </button>
            ))}
          </div>
        </div>

        {visao === "mes" ? (
          <div className="grid grid-cols-7 overflow-hidden rounded-[14px] border border-line bg-surface">
            {DIAS_CURTOS.slice(1).concat(DIAS_CURTOS[0] as string).map((d) => (
              <span key={d} className="border-b border-line py-1.5 text-center font-mono text-[10px] uppercase tracking-[0.1em] text-stone">
                {d}
              </span>
            ))}
            {gradeDoMes(dia)
              .flat()
              .map((d) => {
                const doDia = sessoes
                  .filter((s) => s.dia === d && apareceNaGrade(s.status))
                  .sort((a, b) => a.inicioMin - b.inicioMin);
                const folga = folgaDoDiaInteiro(disponibilidade, d);
                return (
                  <div
                    key={d}
                    className={`flex min-h-[92px] flex-col gap-0.5 border-b border-r border-line p-1 ${d.slice(0, 7) !== dia.slice(0, 7) ? "bg-mist" : ""} ${folga ? "agenda-folga" : ""}`}
                  >
                    <button
                      type="button"
                      onClick={() => abrirDia(d)}
                      aria-label={`Abrir ${diaPorExtenso(d)}`}
                      className={`grid h-6 w-6 place-items-center self-start rounded-full font-mono text-[11px] ${d === agora.dia ? "bg-accent text-on-accent" : "hover:bg-blush"}`}
                    >
                      {Number(d.slice(8))}
                    </button>
                    {folga && <span className="px-1 text-[10.5px] text-off">Folga</span>}
                    {doDia.slice(0, 3).map((s) => (
                      <button
                        type="button"
                        key={s.id}
                        onClick={() => setAberta(s.id)}
                        className={`truncate rounded-[5px] border-l-[3px] px-1 py-px text-left text-[11px] ${corDoBloco(s)}`}
                      >
                        <span className="font-mono">{hhmm(s.inicioMin)}</span> {s.nome.split(/\s+/)[0]}
                      </button>
                    ))}
                    {doDia.length > 3 && (
                      <button type="button" onClick={() => abrirDia(d)} className="px-1 text-left text-[11px] text-accent">
                        +{doDia.length - 3}
                      </button>
                    )}
                  </div>
                );
              })}
          </div>
        ) : (
          <div className="overflow-hidden rounded-[14px] border border-line bg-surface">
            <div className="grid border-b border-line" style={{ gridTemplateColumns: colunas }}>
              <span />
              {dias.map((d) => (
                <button
                  type="button"
                  key={d}
                  onClick={() => abrirDia(d)}
                  aria-label={`Abrir ${diaPorExtenso(d)}`}
                  className="flex flex-col items-center py-2 hover:bg-mist"
                >
                  <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-stone">
                    {visao === "dia" ? diaPorExtenso(d).split(",")[0] : DIAS_CURTOS[diaDaSemanaDe(d)]}
                  </span>
                  <b className={`grid h-8 w-8 place-items-center rounded-full text-[17px] font-semibold ${d === agora.dia ? "bg-accent text-on-accent" : ""}`}>
                    {Number(d.slice(8))}
                  </b>
                </button>
              ))}
            </div>
            <div ref={corpo} className="max-h-[64vh] overflow-y-auto">
              <div className="relative grid" style={{ gridTemplateColumns: colunas, height: (faixa.fim - faixa.inicio) * PX }}>
                <div className="relative">
                  {horas.map((h) => (
                    <span key={h} className="absolute right-1.5 -translate-y-1/2 font-mono text-[10px] text-muted" style={{ top: (h - faixa.inicio) * PX }}>
                      {h === faixa.inicio ? "" : hhmm(h)}
                    </span>
                  ))}
                </div>
                {dias.map((d) => {
                  const folga = folgaDoDiaInteiro(disponibilidade, d);
                  const fora = folga ? [faixa] : foraDoAtendimento(livreNoDia(disponibilidade, d), faixa);
                  return (
                    <div key={d} className="relative border-l border-line">
                      {horas.map((h) => (
                        <span key={h} className="absolute inset-x-0 border-t border-line" style={{ top: (h - faixa.inicio) * PX }} />
                      ))}
                      {fora.map((f, i) => (
                        <span
                          key={i}
                          className={`absolute inset-x-0 ${folga ? "agenda-folga" : "agenda-fora"}`}
                          style={{ top: (f.inicio - faixa.inicio) * PX, height: (f.fim - f.inicio) * PX }}
                        >
                          {folga && i === 0 && <span className="block p-1.5 text-[11px] text-off">Folga</span>}
                        </span>
                      ))}
                      {d === agora.dia && agora.minuto >= faixa.inicio && agora.minuto <= faixa.fim && (
                        <span aria-hidden="true" className="absolute inset-x-0 z-10 border-t-2 border-danger" style={{ top: (agora.minuto - faixa.inicio) * PX }}>
                          <span className="absolute -left-1 -top-[5px] h-2 w-2 rounded-full bg-danger" />
                        </span>
                      )}
                      {blocosDoDia(sessoes, d).map((b) => {
                        const s = b.sessao;
                        const alto = (b.fim - b.inicio) * PX;
                        return (
                          <button
                            type="button"
                            key={s.id}
                            onClick={() => setAberta(s.id)}
                            aria-label={`${s.nome}, ${hhmm(b.inicio)} a ${hhmm(b.fim)}, ${s.rotulo}`}
                            className={`absolute z-[5] flex flex-col overflow-hidden rounded-[6px] border-l-[3px] px-1.5 py-0.5 text-left text-[11.5px] leading-tight shadow-[0_1px_0_0_var(--cor-line)] ${corDoBloco(s)} ${aberta === s.id ? "ring-2 ring-accent" : ""}`}
                            style={{
                              top: (b.inicio - faixa.inicio) * PX + 1,
                              height: Math.max(20, alto - 2),
                              left: `calc(${(b.col / b.cols) * 100}% + 2px)`,
                              width: `calc(${100 / b.cols}% - 4px)`,
                            }}
                          >
                            <b className="truncate font-semibold">{s.nome}</b>
                            {alto >= 34 && (
                              <span className="truncate font-mono text-[10.5px] opacity-80">
                                {hhmm(b.inicio)}–{hhmm(b.fim)}
                                {s.pedido ? " · pedido" : ""}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
        <p className="mt-2 text-[12px] text-stone">
          Quem marca é o {termos.profissional}: os horários abertos vêm da sua disponibilidade. Toque numa {termos.sessao} para ver os detalhes.
        </p>
      </div>

      {sel && (
        <div className="fixed inset-0 z-40 flex justify-end bg-ink/20" onClick={() => setAberta(null)} role="presentation">
          <aside
            aria-label={`Detalhe da ${termos.sessao}`}
            onClick={(e) => e.stopPropagation()}
            onKeyDown={(e) => e.key === "Escape" && setAberta(null)}
            className="flex h-full w-full max-w-[380px] flex-col gap-4 overflow-y-auto bg-surface p-5 shadow-xl"
          >
            <div className="flex items-start justify-between gap-3">
              <Pill variant={sel.variante}>{sel.rotulo}</Pill>
              <button type="button" aria-label="Fechar" autoFocus onClick={() => setAberta(null)} className="grid h-8 w-8 place-items-center rounded-full text-stone hover:bg-mist">
                <Icone nome="x" tamanho={16} />
              </button>
            </div>
            <div className="flex items-center gap-3">
              <Avatar name={sel.nome} photoUrl={sel.foto} size="lg" />
              <div className="min-w-0">
                <div className="text-[18px] font-semibold">{sel.nome}</div>
                {sel.detalhe && <div className="text-[13px] text-stone">{sel.detalhe}</div>}
              </div>
            </div>
            <div className="rounded-[12px] bg-mist p-3 text-[13.5px]">
              <div className="first-letter:uppercase">{diaPorExtenso(sel.dia)}</div>
              <div className="font-mono text-[13px]">
                {hhmm(sel.inicioMin)}–{hhmm(sel.fimMin)}
              </div>
            </div>
            {sel.pedido && sel.prazo && (
              <RespostaAoPedido
                bookingId={sel.id}
                primeiroNome={sel.nome.split(/\s+/)[0] || sel.nome}
                prazo={sel.prazo}
                urgente={sel.urgente}
                termoFicha={termos.ficha}
              />
            )}
            {sel.salaAberta && (
              <ButtonLink href={`/sala/${sel.id}`}>
                <Icone nome="video" tamanho={15} />
                Entrar na sala
              </ButtonLink>
            )}
            <Link href="/parceiro/sessoes" className="text-[13px] text-accent hover:underline">
              Cancelar, corrigir presença e histórico em {termos.sessoes}
            </Link>
          </aside>
        </div>
      )}
    </div>
  );
}
