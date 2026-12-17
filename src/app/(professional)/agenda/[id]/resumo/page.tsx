import { notFound } from "next/navigation";
import { ResumoDaSessaoForm } from "@/components/resumos/ResumoDaSessaoForm";
import { Migalhas } from "@/components/shell/Migalhas";
import { PageHeader } from "@/components/shell/PageHeader";
import { Card } from "@/components/ui/Card";
import { requireRole } from "@/lib/auth/session";
import { loadAppConfig } from "@/lib/config/load";
import { intervalo } from "@/lib/formato";
import { ehId } from "@/lib/forms";
import { resumoDaSessao, sugestaoDaSessao } from "@/lib/resumos/dados";
import { podeResumir } from "@/lib/resumos/regras";
import { cap } from "@/lib/terms";
import { carregarSala } from "@/lib/video/dados";
import { primeiroNome } from "@/lib/video/sala";

export const metadata = { title: "Resumo da sessão" };

/**
 * O resumo de uma sessão que já aconteceu, para escrever depois ou mudar quem
 * lê. É só do Profissional: o Parceiro lê o que foi compartilhado na agenda
 * dele e na sala, nunca por aqui.
 */
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const sessao = await requireRole("professional");
  const t = (await loadAppConfig()).terms;
  const { id } = await params;

  const sala = ehId(id) ? await carregarSala(id, sessao.userId, "professional", t.partner) : null;
  if (sala === null) notFound();
  const resumo = await resumoDaSessao(id, sessao.userId);
  if (resumo === null && !podeResumir({ status: sala.status, inicio: sala.inicio }, new Date())) notFound();

  const nome = primeiroNome(sala.outro.nome) || sala.outro.nome;
  const sugestao = resumo === null ? await sugestaoDaSessao(id) : "";

  return (
    <>
      <PageHeader
        eyebrow={<Migalhas itens={[{ rotulo: "Minha agenda", href: "/agenda" }, { rotulo: "Resumo" }]} />}
        title={`${cap(t.session)} com ${sala.outro.nome}`}
        description={intervalo(sala.inicio, sala.fim, sala.fuso)}
      />
      <Card className="flex max-w-2xl flex-col gap-3">
        <p className="text-[13px] text-stone">
          Anote o que ficou combinado para não ter de contar tudo de novo na próxima {t.session}. Você decide quem
          mais lê, e pode mudar quando quiser.
        </p>
        <ResumoDaSessaoForm
          bookingId={id}
          nomeDoParceiro={nome}
          combinado={resumo?.combinado ?? null}
          proximos={resumo?.proximosPassos ?? null}
          compartilhamento={resumo?.compartilhamento ?? null}
          sugestao={sugestao}
        />
      </Card>
    </>
  );
}
