import type { ReactNode } from "react";
import { Brand } from "@/components/shell/Brand";
import { MenuDaConta } from "@/components/shell/MenuDaConta";
import { NavAdmin } from "@/components/shell/NavAdmin";
import { SidebarRecolhivel } from "@/components/shell/SidebarRecolhivel";
import type { Session } from "@/lib/auth/claims";
import { loadTerms } from "@/lib/config/load";
import { gruposDoAdmin, shellLabel } from "@/lib/roles";

/**
 * Casca do admin no modelo do painel do CISA: menu lateral escuro, agrupado,
 * com contador do que espera decisão, e a conta no pé. As outras cascas
 * continuam na `AppShell` clara.
 *
 * Os contadores chegam por prop, lidos no layout por PostgREST: a sidebar
 * renderiza em paralelo com a página e uma consulta Drizzle aqui entalaria a
 * conexão de `max: 1` (ver o layout do Profissional).
 */
export async function AdminShell({
  session,
  contadores,
  children,
}: {
  session: Session;
  contadores: { cadastros: number };
  children: ReactNode;
}) {
  const t = await loadTerms();
  return (
    <div className="grid min-h-screen grid-cols-1 max-lg:content-start lg:grid-cols-[256px_1fr]">
      <SidebarRecolhivel escura topo={<Brand sub={shellLabel("admin", t)} sobreEscuro />}>
        <NavAdmin grupos={gruposDoAdmin(t, contadores)} />
        <div className="mt-auto border-t border-white/15 pt-4">
          <MenuDaConta email={session.email} senhaProvisoria={session.senhaProvisoria} sobreEscuro />
        </div>
      </SidebarRecolhivel>
      <main className="w-full max-w-[1140px] px-[18px] pb-[60px] pt-6 lg:px-10 lg:pb-[70px] lg:pt-[34px]">
        {children}
      </main>
    </div>
  );
}
