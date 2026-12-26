import type { CSSProperties } from "react";
import type { Metadata } from "next";
import { Vitrine } from "@/components/vitrine/Vitrine";
import { loadAppConfig } from "@/lib/config/load";
import { DEFAULT_THEME, variaveisDoTema } from "@/lib/theme";
import { VITRINE } from "@/lib/vitrine/conteudo";

const DESCRICAO =
  "Mentoria 1:1 de 30 minutos por vídeo com Parceiros de Desenvolvimento escolhidos a dedo. Para empresas e para quem quer crescer por conta própria.";

export const metadata: Metadata = {
  title: { absolute: `${VITRINE.nome} · Mentoria 1:1 com Parceiros de Desenvolvimento` },
  description: DESCRICAO,
  // Enquanto for prévia, fora dos buscadores.
  robots: VITRINE.rascunho ? { index: false, follow: false } : undefined,
  openGraph: { title: VITRINE.nome, description: DESCRICAO, locale: "pt_BR", type: "website" },
};

/**
 * Vitrine pública da plataforma. Abre com ou sem sessão (`OPEN_PREFIXES`).
 *
 * O layout raiz pinta `<html>` com a marca da empresa de quem está logado;
 * aqui as variáveis voltam ao tema padrão, porque a vitrine é da plataforma, e
 * não da empresa de quem por acaso abriu o link.
 */
export default async function ConhecaPage() {
  const config = await loadAppConfig();
  return (
    <div style={variaveisDoTema(DEFAULT_THEME) as CSSProperties} className="min-h-full bg-mist text-ink">
      <Vitrine config={config} conteudo={VITRINE} />
    </div>
  );
}
