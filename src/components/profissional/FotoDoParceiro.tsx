import { initials } from "@/components/ui/Avatar";

/**
 * A foto grande do Parceiro, com o rosto em destaque: recorte vertical,
 * enquadrado no terço de cima (onde o rosto costuma estar), cantos macios.
 *
 * Sem foto, um fundo suave da marca com as iniciais grandes — a grade continua
 * alinhada e ninguém parece "sem cadastro".
 */
export function FotoDoParceiro({
  nome,
  foto,
  className = "",
  zoomNoHover = false,
}: {
  nome: string;
  foto: string | null;
  className?: string;
  zoomNoHover?: boolean;
}) {
  return (
    <div className={`relative aspect-[4/5] overflow-hidden bg-blush ${className}`}>
      {foto ? (
        // eslint-disable-next-line @next/next/no-img-element -- foto externa, sem domínio conhecido ainda
        <img
          src={foto}
          alt={`Foto de ${nome}`}
          loading="lazy"
          className={`h-full w-full object-cover object-[50%_22%] transition-transform duration-500 ease-out ${zoomNoHover ? "group-hover:scale-[1.04]" : ""}`}
        />
      ) : (
        <div
          aria-label={nome}
          className="grid h-full w-full place-items-center bg-linear-to-b from-blush to-accent-12 font-display text-[clamp(48px,9vw,84px)] font-semibold tracking-tight text-accent"
        >
          {initials(nome)}
        </div>
      )}
    </div>
  );
}
