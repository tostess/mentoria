import { notFound } from "next/navigation";
import { StubPage } from "@/components/shell/StubPage";
import { loadTerms } from "@/lib/config/load";
import { FILA_DE_DECISOES_ATIVA } from "@/lib/roles";

export default async function Page() {
  // Desligada até a F1.5 ser implementada (ver FILA_DE_DECISOES_ATIVA).
  if (!FILA_DE_DECISOES_ATIVA) notFound();
  const t = await loadTerms();
  return <StubPage eyebrow={t.admin} title={"Fila de decisões"} phase="F1.5" />;
}
