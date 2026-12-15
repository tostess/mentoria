"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { registrarAuditoria } from "@/lib/audit";
import type { Role } from "@/lib/auth/claims";
import { HOME_BY_ROLE } from "@/lib/auth/routes";
import { getSession, requireRole } from "@/lib/auth/session";
import { getSql } from "@/lib/db";
import { requireSecretKey } from "@/lib/env.server";
import { falha, type FormState } from "@/lib/forms";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import {
  COOKIE_AGINDO_COMO,
  DURACAO_MS,
  PAPEIS_QUE_ACEITAM_AGIR_COMO,
  assinarAgindoComo,
  lerAgindoComo,
} from "./token";

/**
 * "Agir como": a operadora entra na conta de um Parceiro, Profissional ou RH
 * para ver e testar exatamente o que a pessoa vê, sem pedir a senha dela.
 *
 * Como: o servidor gera um link de entrada (magic link) para a pessoa com a
 * chave `service_role` e o consome na hora, no próprio servidor — nada é
 * enviado por e-mail. A sessão do navegador passa a ser da pessoa, e o JWT, a
 * RLS e as telas se comportam como para ela. Para voltar, o cookie assinado de
 * `token.ts` diz quem era a operadora, e o mesmo caminho a traz de volta.
 *
 * Tudo grava `audit_logs` (invariante 12): quem entrou como quem, e quando
 * voltou. O que se faz enquanto se age como a pessoa é real e fica no nome
 * dela — o banco de testes agora é o de produção.
 */

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Pessoa = { id: string; nome: string; email: string; papel: Role; ativo: boolean; orgId: string | null };

async function buscarPessoa(id: string): Promise<Pessoa | null> {
  const [linha] = await getSql()<
    { id: string; nome: string; email: string; papel: Role; ativo: boolean; org_id: string | null }[]
  >`
    select id, name as nome, email, role as papel, active as ativo, org_id
    from profiles where id = ${id} and deleted_at is null`;
  return linha ? { ...linha, orgId: linha.org_id } : null;
}

/**
 * O token de entrada da pessoa, gerado no servidor. Nada vai por e-mail: o
 * link nunca sai daqui, e o token é usado na mesma requisição.
 */
async function tokenDeEntrada(email: string): Promise<string | null> {
  const { data, error } = await createAdminClient().auth.admin.generateLink({ type: "magiclink", email });
  const tokenHash = data?.properties?.hashed_token;
  if (error !== null || !tokenHash) {
    console.warn(`[agir-como] link recusado: ${error?.code ?? ""} ${error?.message ?? "sem token"}`);
    return null;
  }
  return tokenHash;
}

/**
 * Troca a sessão deste navegador pela dona do token. Sai só daqui (`local`):
 * as outras sessões da conta que sai continuam abertas.
 */
async function trocarSessao(tokenHash: string): Promise<boolean> {
  const supabase = await createClient();
  await supabase.auth.signOut({ scope: "local" });
  const { error } = await supabase.auth.verifyOtp({ type: "email", token_hash: tokenHash });
  if (error !== null) {
    console.warn(`[agir-como] entrada recusada: ${error.code ?? ""} ${error.message}`);
    return false;
  }
  return true;
}

export async function agirComoAcao(_anterior: FormState, form: FormData): Promise<FormState> {
  // Só a operadora. Moderação não entra na conta de ninguém.
  const operadora = await requireRole("admin");

  const id = form.get("id");
  if (typeof id !== "string" || !UUID.test(id)) return falha("Pessoa inválida.");
  if (id === operadora.userId) return falha("Você já está na sua própria conta.");

  const pessoa = await buscarPessoa(id);
  if (pessoa === null) return falha("Essa pessoa não existe mais.");
  if (!PAPEIS_QUE_ACEITAM_AGIR_COMO.includes(pessoa.papel)) {
    return falha("Só dá para agir como Parceiro, Profissional ou RH.");
  }
  if (!pessoa.ativo) return falha("O acesso dessa pessoa está desativado. Reative antes de entrar como ela.");

  // O token vem antes de tudo: se o Supabase recusar, a operadora continua
  // onde estava, sem registro de algo que não aconteceu.
  const token = await tokenDeEntrada(pessoa.email);
  if (token === null) return falha("Não consegui abrir a conta dessa pessoa agora. Tente de novo.");

  await registrarAuditoria(getSql(), {
    ator: { id: operadora.userId, role: operadora.role },
    orgId: pessoa.orgId,
    acao: "agir_como",
    entidade: "profiles",
    entidadeId: pessoa.id,
    depois: { nome: pessoa.nome, papel: pessoa.papel },
  });

  const cookieStore = await cookies();
  cookieStore.set(
    COOKIE_AGINDO_COMO,
    assinarAgindoComo(
      {
        adminId: operadora.userId,
        alvoId: pessoa.id,
        alvoNome: pessoa.nome,
        alvoPapel: pessoa.papel,
        expira: Date.now() + DURACAO_MS,
      },
      requireSecretKey(),
    ),
    { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: DURACAO_MS / 1000 },
  );

  if (!(await trocarSessao(token))) {
    cookieStore.delete(COOKIE_AGINDO_COMO);
    // A sessão da operadora já saiu deste navegador; entrar de novo resolve.
    redirect("/entrar");
  }
  redirect(HOME_BY_ROLE[pessoa.papel]);
}

/** Volta para a conta da operadora. Só vale com o bilhete e na sessão de quem se entrou. */
export async function voltarAoAdminAcao(): Promise<void> {
  const cookieStore = await cookies();
  const bilhete = lerAgindoComo(cookieStore.get(COOKIE_AGINDO_COMO)?.value, requireSecretKey());
  const sessao = await getSession();
  cookieStore.delete(COOKIE_AGINDO_COMO);

  // Sem bilhete válido não há para onde voltar: sai deste navegador e pede a
  // entrada normal. Nunca abre a conta de admin com base num cookie duvidoso.
  const sairDaqui = async (): Promise<never> => {
    await (await createClient()).auth.signOut({ scope: "local" });
    redirect("/entrar");
  };
  if (bilhete === null || sessao === null || sessao.userId !== bilhete.alvoId) return sairDaqui();

  const operadora = await buscarPessoa(bilhete.adminId);
  if (operadora === null || operadora.papel !== "admin" || !operadora.ativo) return sairDaqui();

  await registrarAuditoria(getSql(), {
    ator: { id: operadora.id, role: "admin" },
    acao: "deixar_de_agir_como",
    entidade: "profiles",
    entidadeId: bilhete.alvoId,
    depois: { nome: bilhete.alvoNome, papel: bilhete.alvoPapel },
  });

  const token = await tokenDeEntrada(operadora.email);
  if (token === null || !(await trocarSessao(token))) redirect("/entrar");
  redirect(HOME_BY_ROLE.admin);
}
