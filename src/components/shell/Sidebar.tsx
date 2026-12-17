import Link from "next/link";
import { Brand } from "@/components/shell/Brand";
import { MenuDaConta } from "@/components/shell/MenuDaConta";
import { NavLinks } from "@/components/shell/NavLinks";
import { SidebarRecolhivel } from "@/components/shell/SidebarRecolhivel";
import { SidebarTop } from "@/components/shell/SidebarTop";
import { Ficha } from "@/components/ui/Ficha";
import type { Session } from "@/lib/auth/claims";
import { loadTerms } from "@/lib/config/load";
import { abasFor, navFor, shellLabel, type Shell } from "@/lib/roles";

export async function Sidebar({
  shell,
  session,
  saldo,
  foto,
  naoLidas = 0,
}: {
  shell: Shell;
  session: Session;
  saldo?: number | null;
  /** Foto de quem está na conta, lida no layout. */
  foto?: { url: string; nome: string } | null;
  /** Mensagens recebidas e não lidas, para a aba "Conversas" do celular. */
  naoLidas?: number;
}) {
  const t = await loadTerms();

  return (
    <SidebarRecolhivel
      topo={<Brand sub={shellLabel(shell, t)} />}
      abas={abasFor(shell, t, naoLidas)}
      resumo={
        shell === "professional" && saldo !== null && saldo !== undefined ? (
          <Link
            href="/fichas"
            aria-label={`${saldo} ${saldo === 1 ? t.ficha : t.fichas} disponíveis`}
            className="inline-flex h-[42px] items-center gap-1.5 rounded-[10px] border border-line2 bg-surface px-2.5 font-display text-[20px] font-bold leading-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            <Ficha size="s" />
            {saldo}
          </Link>
        ) : undefined
      }
    >
      <SidebarTop shell={shell} terms={t} saldo={saldo} />
      <NavLinks items={navFor(shell, t)} />

      <div className="mt-auto">
        <MenuDaConta
          email={session.email}
          senhaProvisoria={session.senhaProvisoria}
          foto={foto?.url ?? null}
          nome={foto?.nome ?? null}
        />
      </div>
    </SidebarRecolhivel>
  );
}
