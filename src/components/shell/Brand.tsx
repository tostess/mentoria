"use client";

import { useTheme } from "@/components/theme/ThemeProvider";
import { DEFAULT_THEME } from "@/lib/theme";
import { MarcaM } from "./MarcaM";

/**
 * Marca no topo da sidebar. Com a marca padrão aparece o logo "M" da Mentoria
 * no lugar do nome escrito, pintado com as cores da marca escolhida em
 * Personalização; empresa com nome ou logotipo próprio continua com os dela.
 */
export function Brand({ sub, sobreEscuro = false }: { sub: string; sobreEscuro?: boolean }) {
  const theme = useTheme();
  const marcaPadrao = !theme.logoUrl && theme.platformName === DEFAULT_THEME.platformName;

  if (marcaPadrao) {
    return (
      <div className="flex items-center gap-2.5 px-1">
        <MarcaM titulo={theme.platformName} sobreEscuro={sobreEscuro} className="h-10 w-10 shrink-0" />
        <div
          className={`font-mono text-[9.5px] uppercase tracking-[0.12em] ${sobreEscuro ? "text-night-text/60" : "text-muted"}`}
        >
          {sub}
        </div>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2.5 px-1">
      {theme.logoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element -- logotipo da empresa, domínio variável
        <img src={theme.logoUrl} alt={theme.platformName} className="h-8 w-8 rounded-[10px] object-cover" />
      ) : (
        <div
          className="grid h-8 w-8 shrink-0 place-items-center rounded-[10px] bg-accent font-mono text-[14px] font-semibold text-on-accent"
        >
          {theme.platformName.charAt(0).toUpperCase()}
        </div>
      )}
      <div>
        <div className="font-display text-[22px] font-bold leading-none tracking-[-0.01em]">
          {theme.platformName}
        </div>
        <div
          className={`font-mono text-[9.5px] uppercase tracking-[0.12em] ${sobreEscuro ? "text-night-text/60" : "text-muted"}`}
        >
          {sub}
        </div>
      </div>
    </div>
  );
}
