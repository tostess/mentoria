"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icone } from "@/components/ui/Icone";
import type { GrupoDoAdmin } from "@/lib/roles";

/**
 * Menu lateral do admin no modelo do CISA: grupos com título em caixa alta,
 * item ativo em branco sobre o marinho e contador do que espera decisão.
 */
export function NavAdmin({ grupos }: { grupos: GrupoDoAdmin[] }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Principal" className="flex flex-col gap-5">
      {grupos.map((grupo) => (
        <div key={grupo.titulo}>
          <p className="px-2.5 font-mono text-[10px] uppercase tracking-[0.18em] text-night-text/55">
            {grupo.titulo}
          </p>
          <ul className="mt-1.5 flex flex-col gap-px">
            {grupo.itens.map((item) => {
              // Por segmento, não por string: `/parceiros` não é filho de `/parceiro`.
              const ativo = pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={ativo ? "page" : undefined}
                    className={`group flex items-center gap-2.5 rounded-[9px] px-2.5 py-[9px] text-[13.5px] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${
                      ativo
                        ? "bg-white font-semibold text-ink"
                        : "text-night-text/85 hover:bg-white/10 hover:text-white"
                    }`}
                  >
                    <Icone nome={item.icone} className={ativo ? "text-accent" : "text-night-text/55"} />
                    <span className="flex-1">{item.label}</span>
                    {!!item.contador && (
                      <span
                        className="rounded-full bg-accent px-2 py-0.5 font-mono text-[11px] font-semibold text-on-accent"
                        aria-label={`${item.contador} esperando`}
                      >
                        {item.contador}
                      </span>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}
