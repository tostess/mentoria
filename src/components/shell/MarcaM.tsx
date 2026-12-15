import { useId } from "react";

const PESSOA_ESQUERDA =
  "203.0,607.0 203.0,301.0 203.3,297.9 204.2,294.9 205.7,292.1 207.7,289.7 210.1,287.7 212.9,286.2 215.9,285.3 219.0,285.0 345.0,285.0 428.0,398.0 418.0,586.0 262.0,378.0 262.0,607.0";
const PESSOA_DIREITA =
  "500.0,336.0 582.0,336.0 585.1,336.3 588.1,337.2 590.9,338.7 593.3,340.7 595.3,343.1 596.8,345.9 597.7,348.9 598.0,352.0 598.0,607.0 540.0,607.0 540.0,438.0 422.0,588.0 422.0,500.0 400.0,442.0";

/**
 * Logo "M" da Mentoria desenhado em SVG, para seguir a cor da marca: a pessoa
 * da esquerda usa a cor do texto (--cor-ink) e a da direita a cor de destaque
 * (--cor-accent), as duas já calculadas a partir da cor escolhida em
 * Personalização. Os vãos entre as formas são recortados (máscara), então o
 * logo funciona sobre qualquer fundo.
 */
export function MarcaM({
  className,
  titulo,
  sobreEscuro = false,
}: {
  className?: string;
  titulo: string;
  /** No menu escuro do admin a pessoa da esquerda fica clara, para aparecer. */
  sobreEscuro?: boolean;
}) {
  const corDaEsquerda = sobreEscuro ? "var(--cor-night-text)" : "var(--cor-ink)";
  const id = useId().replace(/:/g, "");
  const recorte = `m-recorte-${id}`;
  const traco = `m-traco-${id}`;
  const area = { x: 159.6, y: 154.1, width: 481.8, height: 481.8 };

  return (
    <svg viewBox="159.6 154.1 481.8 481.8" role="img" aria-label={titulo} className={className}>
      <defs>
        <mask id={recorte}>
          <rect {...area} fill="white" />
          <polygon points={PESSOA_DIREITA} fill="black" stroke="black" strokeWidth={20} strokeLinejoin="round" />
          <circle cx={292} cy={228} r={45} fill="black" />
        </mask>
        <mask id={traco}>
          <rect {...area} fill="white" />
          <line x1={276} y1={290} x2={420} y2={496} stroke="black" strokeWidth={7} />
          <line x1={532} y1={338} x2={422} y2={470} stroke="black" strokeWidth={7} />
        </mask>
      </defs>
      <g mask={`url(#${traco})`}>
        <g mask={`url(#${recorte})`}>
          <polygon points={PESSOA_ESQUERDA} fill={corDaEsquerda} />
        </g>
        <polygon points={PESSOA_DIREITA} fill="var(--cor-accent)" />
      </g>
      <circle cx={292} cy={228} r={45} fill={corDaEsquerda} />
      <circle cx={518} cy={272} r={45} fill="var(--cor-accent)" />
    </svg>
  );
}
