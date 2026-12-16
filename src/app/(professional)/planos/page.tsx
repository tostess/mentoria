import { CartaoDoPlano } from "@/components/planos/CartaoDoPlano";
import { NovoPlano } from "@/components/planos/NovoPlano";
import { PageHeader } from "@/components/shell/PageHeader";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { requireRole } from "@/lib/auth/session";
import { loadAppConfig } from "@/lib/config/load";
import { chaveDoDia } from "@/lib/formato";
import { listarMeusPlanos } from "@/lib/planos/dados";
import { planoNaTela } from "@/lib/planos/tela";
import { carregarFuso } from "@/lib/profissional/dados";

export const metadata = { title: "Planos de ação" };

/**
 * Os planos de ação do Profissional: os que ele criou e os que saíram das
 * mentorias. Só ele vê todos; a empresa não vê nenhum (invariante 10), e cada
 * Parceiro vê só os que criou.
 */
export default async function Page() {
  const sessao = await requireRole("professional");
  const t = (await loadAppConfig()).terms;
  const fuso = await carregarFuso(sessao.userId);
  const planos = await listarMeusPlanos(sessao.userId, t.partner);

  const ativos = planos.filter((p) => p.status === "active");
  const fechados = planos.filter((p) => p.status !== "active");

  return (
    <>
      <PageHeader
        title="Planos de ação"
        description={`O que você combinou fazer depois das mentorias. Só você vê todos os seus planos; a empresa não vê nenhum, e cada ${t.partner.toLowerCase()} vê só os que criou com você.`}
      />

      <div className="grid grid-cols-1 items-start gap-[18px] lg:grid-cols-[1.5fr_1fr]">
        <div className="flex flex-col gap-[18px]">
          {ativos.length === 0 ? (
            <EmptyState
              icone="plano"
              title="Nenhum plano em andamento"
              description={`Crie um plano ao lado, ou peça ao seu ${t.partner.toLowerCase()} para criar um depois da mentoria.`}
            />
          ) : (
            ativos.map((p) => <CartaoDoPlano key={p.id} plano={planoNaTela(p, fuso)} dono podeAcrescentar />)
          )}

          {fechados.length > 0 && (
            <section className="flex flex-col gap-3">
              <h2 className="font-mono text-[10px] uppercase tracking-[0.14em] text-stone">
                Concluídos e deixados de lado
              </h2>
              {fechados.map((p) => (
                <CartaoDoPlano key={p.id} plano={planoNaTela(p, fuso)} dono podeAcrescentar={false} />
              ))}
            </section>
          )}
        </div>

        <Card title="Novo plano" icone="plus">
          <NovoPlano hoje={chaveDoDia(new Date(), fuso)} />
        </Card>
      </div>
    </>
  );
}
