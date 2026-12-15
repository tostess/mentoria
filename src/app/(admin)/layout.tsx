import type { ReactNode } from "react";
import { AdminShell } from "@/components/shell/AdminShell";
import { requireRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

/**
 * Operadora e delegado dela dividem a casca; o recorte do moderador é por tela.
 *
 * O contador de cadastros é lido aqui, por PostgREST (HTTP, sob RLS: só
 * admin e moderação enxergam `individual_signups`), e antes de os filhos
 * renderizarem — o mesmo cuidado do saldo no layout do Profissional.
 */
export default async function AdminLayout({ children }: { children: ReactNode }) {
  const session = await requireRole("admin", "moderator");
  const supabase = await createClient();
  const { count } = await supabase
    .from("individual_signups")
    .select("id", { count: "exact", head: true })
    .eq("status", "pending");

  return (
    <AdminShell session={session} contadores={{ cadastros: count ?? 0 }}>
      {children}
    </AdminShell>
  );
}
