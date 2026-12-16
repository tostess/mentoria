import { notFound } from "next/navigation";
import { TelaDaConversa } from "@/components/conversas/TelaDaConversa";
import { CartaoDoPlano } from "@/components/planos/CartaoDoPlano";
import { NovoPlano } from "@/components/planos/NovoPlano";
import { Migalhas } from "@/components/shell/Migalhas";
import { PageHeader } from "@/components/shell/PageHeader";
import { Avatar } from "@/components/ui/Avatar";
import { Card } from "@/components/ui/Card";
import { requireRole } from "@/lib/auth/session";
import { loadAppConfig } from "@/lib/config/load";
import { abrirConversa } from "@/lib/conversas/dados";
import { chaveDoDia, diaEHora } from "@/lib/formato";
import { carregarPerfil } from "@/lib/parceiro/dados";
import { listarPlanosQueCriei, mentoriasComAPessoa } from "@/lib/planos/dados";
import { planoNaTela } from "@/lib/planos/tela";

export const metadata = { title: "Conversa" };

/**
 * A conversa do Parceiro com uma pessoa que ele atende, e ao lado os planos de
 * ação que ele criou para ela. O plano nasce aqui porque é aqui que o Parceiro
 * está quando a mentoria termina.
 */
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const sessao = await requireRole("partner");
  const { id } = await params;
  const t = (await loadAppConfig()).terms;

  const conversa = await abrirConversa(sessao.userId, "partner", id, t.professional);
  if (conversa === null) notFound();

  const perfil = await carregarPerfil(sessao.userId);
  const fuso = perfil?.fuso ?? "America/Sao_Paulo";
  const planos = await listarPlanosQueCriei(sessao.userId, id, t.professional);
  const mentorias = await mentoriasComAPessoa(sessao.userId, id);
  const primeiroNome = conversa.outro.nome.split(/\s+/)[0] || conversa.outro.nome;

  return (
    <>
      <PageHeader
        eyebrow={<Migalhas itens={[{ rotulo: "Conversas", href: "/parceiro/conversas" }, { rotulo: primeiroNome }]} />}
        title={conversa.outro.nome}
        description={conversa.outro.detalhe ?? undefined}
        lead={<Avatar name={conversa.outro.nome} photoUrl={conversa.outro.foto} size="lg" />}
      />

      <div className="grid grid-cols-1 items-start gap-[18px] lg:grid-cols-[1.4fr_1fr]">
        <TelaDaConversa
          conversa={conversa}
          fuso={fuso}
          semMentoria={`A conversa fica aberta enquanto houver mentoria confirmada com ${primeiroNome}. Dá para ler o histórico, mas não mandar mensagem nova.`}
        />

        <div className="flex flex-col gap-[18px]">
          <Card title="Planos de ação" icone="plano">
            {mentorias.length > 0 ? (
              <NovoPlano
                para={id}
                hoje={chaveDoDia(new Date(), fuso)}
                sessoes={mentorias.map((m) => ({ id: m.id, rotulo: diaEHora(m.inicio, fuso) }))}
              />
            ) : (
              <p className="text-[13px] text-stone">
                Para criar um plano, é preciso ter uma mentoria confirmada com {primeiroNome}.
              </p>
            )}
            <p className="mt-3 text-[12px] text-stone">
              {primeiroNome} vê o plano em Planos de ação e marca os passos. Você acompanha aqui.
            </p>
          </Card>

          {planos.map((p) => (
            <CartaoDoPlano key={p.id} plano={planoNaTela(p, fuso, true)} dono={false} podeAcrescentar />
          ))}
        </div>
      </div>
    </>
  );
}
