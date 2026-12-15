import { AgendaDoParceiro, type SessaoDoParceiro } from "@/components/parceiro/AgendaDoParceiro";
import { PageHeader } from "@/components/shell/PageHeader";
import { requireRole } from "@/lib/auth/session";
import { limiteDeResposta } from "@/lib/bookings/agenda";
import { rotuloDoStatus } from "@/lib/bookings/rotulos";
import { loadAppConfig } from "@/lib/config/load";
import { prazoRestante, rotuloDoFuso } from "@/lib/formato";
import { carregarExcecoes, carregarPerfil, carregarRegras } from "@/lib/parceiro/dados";
import { noRelogio } from "@/lib/parceiro/grade";
import { carregarSessoesDoParceiro } from "@/lib/parceiro/sessoes";
import { porta } from "@/lib/video/sala";

export const metadata = { title: "Agenda" };

/** Abaixo disso o prazo de resposta aparece em ouro, como em Sessões. */
const HORAS_URGENTE = 12;

/**
 * A agenda do Parceiro em grade de horários, no estilo do Teams.
 *
 * Mesmas leituras de Sessões e Disponibilidade, pela sessão dele (RLS). Todo
 * instante vira data e minuto **no fuso do Parceiro** aqui no servidor
 * (invariante 2); o cliente só desenha. Confirmar e recusar reaproveitam
 * `RespostaAoPedido`, que vai aos mesmos Route Handlers de Sessões.
 */
export default async function Page() {
  const sessao = await requireRole("partner");
  const config = await loadAppConfig();
  const t = config.terms;
  const agora = new Date();

  const perfil = await carregarPerfil(sessao.userId);
  const fuso = perfil?.fuso ?? "America/Sao_Paulo";
  const [sessoes, regras, excecoes] = await Promise.all([
    carregarSessoesDoParceiro(sessao.userId, t.professional),
    carregarRegras(sessao.userId),
    carregarExcecoes(sessao.userId),
  ]);
  const horas = config.limits.pendingExpiresHours;
  const visao = { lado: "partner" as const, parceiro: t.partner };

  const naGrade: SessaoDoParceiro[] = sessoes.map((s) => {
    const inicio = noRelogio(s.inicio, fuso);
    const fim = noRelogio(s.fim, fuso);
    const status = rotuloDoStatus(s.status, s.cancelamento, visao);
    const pedido = s.status === "pending" && s.inicio.getTime() > agora.getTime();
    const limite = pedido ? limiteDeResposta(s, horas) : null;
    return {
      id: s.id,
      dia: inicio.dia,
      inicioMin: inicio.minuto,
      fimMin: fim.dia === inicio.dia ? fim.minuto : 1440,
      status: s.status,
      rotulo: status.rotulo,
      variante: status.variante,
      nome: s.outro.nome,
      foto: s.outro.foto,
      detalhe: [s.outro.cargo, s.outro.empresa].filter(Boolean).join(" · ") || null,
      pedido,
      prazo: limite ? prazoRestante(limite, agora) : null,
      urgente: limite ? limite.getTime() - agora.getTime() < HORAS_URGENTE * 3_600_000 : false,
      salaAberta: porta(s, agora).aberta,
    };
  });

  return (
    <>
      <PageHeader
        eyebrow={t.partner}
        title="Agenda"
        description={`Suas ${t.sessions} em grade, no seu fuso (${rotuloDoFuso(fuso)}). O listrado é fora da sua disponibilidade.`}
      />
      <AgendaDoParceiro
        sessoes={naGrade}
        disponibilidade={{ regras, excecoes }}
        hoje={noRelogio(agora, fuso).dia}
        fuso={fuso}
        termos={{ ficha: t.ficha, sessao: t.session, sessoes: t.sessions, profissional: t.professional }}
      />
    </>
  );
}
