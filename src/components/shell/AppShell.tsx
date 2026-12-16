import type { ReactNode } from "react";
import { AvisoAgindoComo } from "@/components/agir-como/AvisoAgindoComo";
import { Sidebar } from "@/components/shell/Sidebar";
import type { Session } from "@/lib/auth/claims";
import type { Shell } from "@/lib/roles";

/**
 * Casca comum aos papéis autenticados: sidebar branca de 246px + área principal.
 * Abaixo de 1024px a sidebar vai para cima e deixa de ser fixa.
 */
export function AppShell({
  shell,
  session,
  saldo,
  foto,
  children,
}: {
  shell: Shell;
  session: Session;
  /** Saldo da carteira, quando a casca tem um para mostrar (Profissional). */
  saldo?: number | null;
  /** Foto de quem está na conta (Parceiro), lida no layout. */
  foto?: { url: string; nome: string } | null;
  children: ReactNode;
}) {
  return (
    <div className="grid min-h-screen grid-cols-1 max-lg:content-start lg:grid-cols-[246px_1fr]">
      {/* Só aparece quando a operadora está agindo como esta pessoa. */}
      <AvisoAgindoComo />
      <Sidebar shell={shell} session={session} saldo={saldo} foto={foto} />
      <main className="w-full max-w-[1140px] px-[18px] pb-[60px] pt-6 lg:px-10 lg:pb-[70px] lg:pt-[34px]">
        {children}
      </main>
    </div>
  );
}
