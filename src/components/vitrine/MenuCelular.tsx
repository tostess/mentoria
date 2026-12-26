"use client";

import Link from "next/link";
import { useRef } from "react";
import { Icone } from "@/components/ui/Icone";

const FOCO =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";

/**
 * Menu da vitrine no celular. É um `<details>`: abre e fecha pelo teclado e
 * funciona antes de o JavaScript chegar. O script só fecha o menu depois de
 * um toque num link da própria página — sem ele, o menu ficaria aberto por
 * cima da seção para onde a pessoa acabou de ir.
 */
export function MenuCelular({ itens }: { itens: readonly { href: string; rotulo: string }[] }) {
  const ref = useRef<HTMLDetailsElement>(null);
  const fechar = () => {
    if (ref.current) ref.current.open = false;
  };
  return (
    <details ref={ref} className="relative lg:hidden">
      <summary
        className={`grid h-10 w-10 cursor-pointer list-none place-items-center rounded-btn border border-line2 bg-surface text-ink [&::-webkit-details-marker]:hidden ${FOCO}`}
        aria-label="Menu"
      >
        <Icone nome="menu" tamanho={18} />
      </summary>
      <nav
        aria-label="Seções da página"
        className="absolute right-0 mt-2 w-60 rounded-card border border-line2 bg-surface p-2 shadow-[0_18px_40px_-20px_rgba(21,33,49,0.4)]"
      >
        <ul className="text-[15px]">
          {itens.map((item) => (
            <li key={item.href}>
              <a
                href={item.href}
                onClick={fechar}
                className={`block rounded-[8px] px-3 py-2.5 text-ink hover:bg-blush ${FOCO}`}
              >
                {item.rotulo}
              </a>
            </li>
          ))}
          <li className="mt-1 border-t border-line pt-1">
            <Link
              href="/entrar"
              className={`block rounded-[8px] px-3 py-2.5 font-semibold text-accent hover:bg-blush ${FOCO}`}
            >
              Entrar
            </Link>
          </li>
        </ul>
      </nav>
    </details>
  );
}
