import type { ReactNode } from "react";
import { AppShell } from "@/components/shell/AppShell";
import { requireRole } from "@/lib/auth/session";
import { contarNaoLidas } from "@/lib/conversas/dados";
import { createClient } from "@/lib/supabase/server";

/**
 * A foto do Parceiro é lida aqui, para a miniatura do menu da conta.
 *
 * Pelo mesmo motivo do saldo do Profissional: a sidebar renderiza em paralelo
 * com a página, e consulta Drizzle concorrente entala a conexão de `max: 1`.
 * PostgREST é HTTP, fora do pool, e a RLS deixa a pessoa ler o próprio perfil.
 */
export default async function PartnerLayout({ children }: { children: ReactNode }) {
  const session = await requireRole("partner");
  const supabase = await createClient();
  const { data } = await supabase
    .from("profiles")
    .select("name, photo_url")
    .eq("id", session.userId)
    .maybeSingle();

  const foto =
    typeof data?.photo_url === "string" && data.photo_url !== ""
      ? { url: data.photo_url, nome: String(data.name ?? "") }
      : null;

  const naoLidas = await contarNaoLidas(session.userId, "partner");

  return (
    <AppShell shell="partner" session={session} foto={foto} naoLidas={naoLidas}>
      {children}
    </AppShell>
  );
}
