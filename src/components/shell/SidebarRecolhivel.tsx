"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import { Icone } from "@/components/ui/Icone";
import type { Aba } from "@/lib/roles";

/**
 * A sidebar que, abaixo de 1024px, vira barra de topo com botão de menu.
 *
 * Antes ela só descia para o topo da página, inteira — marca, saldo, os
 * links e o "Sair" empilhados — e o conteúdo começava depois de meia tela de
 * navegação. Agora a barra fica fixa no topo com a marca, e o resto abre sob
 * demanda.
 *
 * Com `abas`, o celular ganha também a barra de baixo, ao alcance do polegar:
 * as telas do dia a dia e "Mais", que abre o mesmo menu do topo. `resumo` é o
 * que vale ver sem abrir o menu (o saldo de fichas do Profissional).
 *
 * O menu fecha sozinho quando a rota muda: guarda-se o caminho em que ele foi
 * aberto, e aberto é "aberto neste caminho". Navegar muda o caminho e o menu
 * some, sem efeito colateral para sincronizar.
 */
export function SidebarRecolhivel({
  topo,
  children,
  escura = false,
  abas,
  resumo,
}: {
  topo: ReactNode;
  children: ReactNode;
  /** Fundo escuro, no modelo do admin (menu lateral marinho). */
  escura?: boolean;
  /** Abas da barra de baixo, só no celular. */
  abas?: Aba[] | null;
  /** Ao lado do botão de menu, só no celular. */
  resumo?: ReactNode;
}) {
  const pathname = usePathname();
  const [abertoEm, setAbertoEm] = useState<string | null>(null);
  const aberto = abertoEm === pathname;
  const alternar = () => setAbertoEm(aberto ? null : pathname);

  return (
    <>
      <aside
        className={`sticky top-0 z-30 flex max-h-screen flex-col gap-[22px] overflow-y-auto px-4 py-3 lg:h-screen lg:py-[22px] ${
          escura
            ? "bg-ink-night text-night-text"
            : "border-b border-line bg-surface lg:border-b-0 lg:border-r"
        }`}
      >
        <div className="flex items-center justify-between gap-3">
          {topo}
          <div className="flex shrink-0 items-center gap-2 lg:hidden">
            {resumo}
            <button
              type="button"
              className={`grid h-[42px] w-[42px] shrink-0 place-items-center rounded-[10px] border transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
                escura ? "border-white/25 text-white hover:bg-white/10" : "border-line2 text-ink hover:bg-blush"
              }`}
              aria-expanded={aberto}
              aria-controls="menu-principal"
              aria-label={aberto ? "Fechar menu" : "Abrir menu"}
              onClick={alternar}
              onKeyDown={(e) => {
                if (e.key === "Escape") setAbertoEm(null);
              }}
            >
              <Icone nome={aberto ? "x" : "menu"} tamanho={18} />
            </button>
          </div>
        </div>

        <div
          id="menu-principal"
          className={`${aberto ? "flex" : "hidden"} flex-1 flex-col gap-[22px] pb-2 lg:flex lg:pb-0`}
        >
          {children}
        </div>
      </aside>

      {abas && abas.length > 0 && (
        <nav
          aria-label="Atalhos"
          className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden"
        >
          <ul className="mx-auto flex max-w-[560px]">
            {abas.map((aba) => {
              // Por segmento, como no menu: `/parceiros` não é filho de `/parceiro`.
              const ativa = !aberto && (pathname === aba.href || pathname.startsWith(`${aba.href}/`));
              return (
                <li key={aba.href} className="min-w-0 flex-1">
                  <Link
                    href={aba.href}
                    aria-current={ativa ? "page" : undefined}
                    className={`flex min-h-[58px] flex-col items-center justify-center gap-1 px-1 text-[11px] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent ${
                      ativa ? "font-semibold text-accent" : "text-stone"
                    }`}
                  >
                    <span className="relative">
                      <Icone nome={aba.icone} tamanho={21} />
                      {aba.contador !== undefined && aba.contador > 0 && (
                        <span className="absolute -right-2.5 -top-1.5 grid h-[17px] min-w-[17px] place-items-center rounded-full bg-accent px-1 font-mono text-[10px] font-semibold leading-none text-on-accent">
                          {aba.contador > 9 ? "9+" : aba.contador}
                        </span>
                      )}
                    </span>
                    <span className="max-w-full truncate">{aba.label}</span>
                    {aba.contador !== undefined && aba.contador > 0 && (
                      <span className="sr-only">{`, ${aba.contador} não ${aba.contador === 1 ? "lida" : "lidas"}`}</span>
                    )}
                  </Link>
                </li>
              );
            })}
            <li className="min-w-0 flex-1">
              <button
                type="button"
                aria-expanded={aberto}
                aria-controls="menu-principal"
                onClick={() => {
                  alternar();
                  if (!aberto) window.scrollTo({ top: 0 });
                }}
                className={`flex min-h-[58px] w-full flex-col items-center justify-center gap-1 px-1 text-[11px] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent ${
                  aberto ? "font-semibold text-accent" : "text-stone"
                }`}
              >
                <Icone nome={aberto ? "x" : "mais"} tamanho={21} />
                <span>{aberto ? "Fechar" : "Mais"}</span>
              </button>
            </li>
          </ul>
        </nav>
      )}
    </>
  );
}
