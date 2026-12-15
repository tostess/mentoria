import { ListaDeConversas } from "@/components/conversas/ListaDeConversas";
import { PageHeader } from "@/components/shell/PageHeader";
import { Card } from "@/components/ui/Card";
import { requireRole } from "@/lib/auth/session";
import { loadAppConfig } from "@/lib/config/load";
import { listarConversas } from "@/lib/conversas/dados";
import { carregarPerfil } from "@/lib/parceiro/dados";

export const metadata = { title: "Conversas" };

/** As conversas do Parceiro com quem ele atende. */
export default async function Page() {
  const sessao = await requireRole("partner");
  const t = (await loadAppConfig()).terms;
  const perfil = await carregarPerfil(sessao.userId);
  const conversas = await listarConversas(sessao.userId, "partner", t.professional);

  return (
    <>
      <PageHeader
        eyebrow={t.partner}
        title="Conversas"
        description="A conversa com cada pessoa abre quando você confirma uma mentoria com ela. É também onde você cria os planos de ação."
      />
      <Card className="max-w-[760px]">
        <ListaDeConversas
          conversas={conversas}
          base="/parceiro/conversas"
          fuso={perfil?.fuso ?? "America/Sao_Paulo"}
          vazio={{
            titulo: "Nenhuma conversa ainda",
            descricao: "Quando você confirmar uma mentoria, a pessoa aparece aqui.",
          }}
        />
      </Card>
    </>
  );
}
