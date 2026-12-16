import { notFound } from "next/navigation";
import { TelaDaConversa } from "@/components/conversas/TelaDaConversa";
import { CartaoDoPlano } from "@/components/planos/CartaoDoPlano";
import { Migalhas } from "@/components/shell/Migalhas";
import { PageHeader } from "@/components/shell/PageHeader";
import { Avatar } from "@/components/ui/Avatar";
import { ButtonLink } from "@/components/ui/ButtonLink";
import { requireRole } from "@/lib/auth/session";
import { loadAppConfig } from "@/lib/config/load";
import { abrirConversa } from "@/lib/conversas/dados";
import { listarMeusPlanos } from "@/lib/planos/dados";
import { planoNaTela } from "@/lib/planos/tela";
import { carregarFuso } from "@/lib/profissional/dados";

export const metadata = { title: "Conversa" };

/**
 * A conversa do Profissional com um Parceiro, e ao lado os planos que esse
 * Parceiro criou — para a pessoa marcar os passos sem trocar de tela.
 */
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const sessao = await requireRole("professional");
  const { id } = await params;
  const t = (await loadAppConfig()).terms;

  const conversa = await abrirConversa(sessao.userId, "professional", id, t.partner);
  if (conversa === null) notFound();

  const fuso = await carregarFuso(sessao.userId);
  const planos = (await listarMeusPlanos(sessao.userId, t.partner)).filter(
    (p) => p.criadoPor?.id === id && p.status === "active",
  );
  const primeiroNome = conversa.outro.nome.split(/\s+/)[0] || conversa.outro.nome;

  return (
    <>
      <PageHeader
        eyebrow={<Migalhas itens={[{ rotulo: "Conversas", href: "/conversas" }, { rotulo: primeiroNome }]} />}
        title={conversa.outro.nome}
        lead={<Avatar name={conversa.outro.nome} photoUrl={conversa.outro.foto} size="lg" />}
        actions={
          <ButtonLink href={`/parceiros/${id}`} variant="ghost" size="sm">
            Marcar mentoria
          </ButtonLink>
        }
      />

      <div className="grid grid-cols-1 items-start gap-[18px] lg:grid-cols-[1.4fr_1fr]">
        <TelaDaConversa
          conversa={conversa}
          fuso={fuso}
          semMentoria={`A conversa fica aberta enquanto houver mentoria confirmada com ${primeiroNome}. Marque uma nova para voltar a conversar.`}
        />

        <div className="flex flex-col gap-[18px]">
          {planos.length === 0 ? (
            <p className="text-[13px] text-stone">
              Os planos de ação que {primeiroNome} criar com você aparecem aqui e em Planos de ação.
            </p>
          ) : (
            planos.map((p) => (
              <CartaoDoPlano key={p.id} plano={planoNaTela(p, fuso)} dono podeAcrescentar />
            ))
          )}
        </div>
      </div>
    </>
  );
}
