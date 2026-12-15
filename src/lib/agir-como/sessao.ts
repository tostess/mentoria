import "server-only";

import { cookies } from "next/headers";
import type { Role } from "@/lib/auth/claims";
import { getSession } from "@/lib/auth/session";
import { secretKeyOrNull } from "@/lib/env.server";
import { COOKIE_AGINDO_COMO, lerAgindoComo } from "./token";

/**
 * Quem a operadora está fingindo ser agora, para o aviso no topo da tela.
 *
 * Só vale se o bilhete for legítimo e a sessão aberta for mesmo a da pessoa:
 * um cookie esquecido não pode pôr o aviso na tela de quem não está sendo
 * representado. Sem a chave configurada não há aviso — e também não há como
 * ter entrado, porque a ação exige a mesma chave.
 */
export async function agindoComoAgora(): Promise<{ alvoNome: string; alvoPapel: Role } | null> {
  const chave = secretKeyOrNull();
  if (!chave) return null;
  const cookieStore = await cookies();
  const valor = cookieStore.get(COOKIE_AGINDO_COMO)?.value;
  if (valor === undefined) return null;
  const bilhete = lerAgindoComo(valor, chave);
  if (bilhete === null) return null;
  const sessao = await getSession();
  if (sessao === null || sessao.userId !== bilhete.alvoId) return null;
  return { alvoNome: bilhete.alvoNome, alvoPapel: bilhete.alvoPapel };
}
