import type { Metadata } from "next";
import { NovoOperadorForm } from "@/components/admin/NovoOperadorForm";
import { UsuariosTabela } from "@/components/admin/UsuariosTabela";
import { PageHeader } from "@/components/shell/PageHeader";
import { AcoesConfirmadas } from "@/components/ui/AcoesConfirmadas";
import { Avatar } from "@/components/ui/Avatar";
import { Card } from "@/components/ui/Card";
import { Pill } from "@/components/ui/Pill";
import { alterarAcessoOperadorAcao } from "@/lib/admin/acoes";
import { listarUsuarios } from "@/lib/admin/consultas";
import { ehDaOperacao, rotuloDoPapel } from "@/lib/admin/usuarios";
import { requireRole } from "@/lib/auth/session";
import { loadTerms } from "@/lib/config/load";

export const metadata: Metadata = { title: "Usuários" };

/**
 * Usuários (19/12/2026, pedido do João): todas as contas da plataforma numa
 * lista só, e a equipe da operadora — criar conta de operadora com a mesma
 * visão do admin, ou de moderação, e desligar e religar o acesso.
 *
 * Quem cuida de Parceiro, RH e Profissional continua sendo a página de cada um;
 * a linha leva até ela. Escrita só da operadora, conferida de novo na ação.
 */
export default async function Page() {
  const sessao = await requireRole("admin", "moderator");
  const t = await loadTerms();
  const usuarios = await listarUsuarios();

  const ehOperadora = sessao.role === "admin";
  const equipe = usuarios.filter((u) => ehDaOperacao(u.papel));

  return (
    <>
      <PageHeader
        eyebrow={t.admin}
        title="Usuários"
        description={`Todas as contas da plataforma: a equipe da ${t.admin.toLowerCase()}, os RHs, os ${t.partners} e os ${t.professionals}. Contas da equipe nascem aqui.`}
      />

      <div className="grid grid-cols-1 items-start gap-[18px] lg:grid-cols-[1.55fr_1fr]">
        <Card title={`${usuarios.length} ${usuarios.length === 1 ? "conta" : "contas"}`} icone="users">
          <UsuariosTabela usuarios={usuarios} />
        </Card>

        <div className="flex flex-col gap-[18px]">
          {ehOperadora ? (
            <Card title="Nova conta da equipe" icone="user-plus">
              <NovoOperadorForm termoAdmin={t.admin} termoModeracao={t.moderator} />
            </Card>
          ) : (
            <Card title="Só leitura">
              <p className="text-[13px] leading-[1.5] text-stone">
                A moderação acompanha a lista. Criar e desligar contas da equipe é da {t.admin.toLowerCase()}.
              </p>
            </Card>
          )}

          <Card title={`Equipe da ${t.admin.toLowerCase()}`} icone="shield">
            <ul className="flex flex-col divide-y divide-line">
              {equipe.map((u) => {
                const souEu = u.id === sessao.userId;
                return (
                  <li key={u.id} className="flex flex-col gap-2.5 py-3 first:pt-0 last:pb-0">
                    <div className="flex items-center gap-2.5">
                      <Avatar name={u.nome} photoUrl={u.foto} size="sm" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13.5px] font-medium text-ink">
                          {u.nome}
                          {souEu && <span className="font-normal text-stone"> · você</span>}
                        </p>
                        <p className="truncate text-[12px] text-stone">{u.email}</p>
                      </div>
                      <Pill variant={u.ativo ? "accent" : "off"}>
                        {u.ativo ? rotuloDoPapel(u, t) : "Desativado"}
                      </Pill>
                    </div>
                    {ehOperadora && !souEu && (
                      <AcoesConfirmadas
                        acao={alterarAcessoOperadorAcao}
                        campo="ativo"
                        ocultos={{ id: u.id }}
                        opcoes={
                          u.ativo
                            ? [
                                {
                                  valor: "nao",
                                  rotulo: "Desativar acesso",
                                  icone: "user-x",
                                  pergunta: `Desativar o acesso de ${u.nome}? A próxima entrada é recusada. Dá para reativar depois.`,
                                  confirmar: "Desativar",
                                },
                              ]
                            : [{ valor: "sim", rotulo: "Reativar acesso", icone: "reactivate" }]
                        }
                      />
                    )}
                  </li>
                );
              })}
            </ul>
          </Card>
        </div>
      </div>
    </>
  );
}
