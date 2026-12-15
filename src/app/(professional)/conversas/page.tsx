import { ListaDeConversas } from "@/components/conversas/ListaDeConversas";
import { PageHeader } from "@/components/shell/PageHeader";
import { Card } from "@/components/ui/Card";
import { requireRole } from "@/lib/auth/session";
import { loadAppConfig } from "@/lib/config/load";
import { listarConversas } from "@/lib/conversas/dados";
import { carregarFuso } from "@/lib/profissional/dados";

export const metadata = { title: "Conversas" };

/** As conversas do Profissional com os Parceiros com quem tem mentoria. */
export default async function Page() {
  const sessao = await requireRole("professional");
  const t = (await loadAppConfig()).terms;
  const fuso = await carregarFuso(sessao.userId);
  const conversas = await listarConversas(sessao.userId, "professional", t.partner);

  return (
    <>
      <PageHeader
        title="Conversas"
        description={`A conversa com cada ${t.partner.toLowerCase()} abre quando a mentoria é confirmada.`}
      />
      <Card className="max-w-[760px]">
        <ListaDeConversas
          conversas={conversas}
          base="/conversas"
          fuso={fuso}
          vazio={{
            titulo: "Nenhuma conversa ainda",
            descricao: `Quando uma mentoria for confirmada, o ${t.partner.toLowerCase()} aparece aqui.`,
          }}
        />
      </Card>
    </>
  );
}
