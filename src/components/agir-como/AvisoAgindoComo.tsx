import { Button } from "@/components/ui/Button";
import { Icone } from "@/components/ui/Icone";
import { voltarAoAdminAcao } from "@/lib/agir-como/acoes";
import { agindoComoAgora } from "@/lib/agir-como/sessao";

/**
 * A faixa no topo enquanto a operadora age como outra pessoa.
 *
 * Fica fixa e com a cor da marca para não ser esquecida: tudo o que se faz
 * aqui é real, no banco de produção, e sai no nome da pessoa.
 */
export async function AvisoAgindoComo() {
  const agindo = await agindoComoAgora();
  if (agindo === null) return null;
  return (
    <div
      role="status"
      className="sticky top-0 z-40 flex flex-wrap items-center justify-between gap-3 bg-accent px-[18px] py-2.5 text-on-accent lg:col-span-2 lg:px-10"
    >
      <p className="flex items-center gap-2 text-[13px]">
        <Icone nome="user-check" />
        <span>
          Você está agindo como <strong>{agindo.alvoNome}</strong>. Tudo o que fizer aqui é real e
          fica no nome da pessoa.
        </span>
      </p>
      <form action={voltarAoAdminAcao}>
        <Button type="submit" variant="ghost" size="sm">
          <Icone nome="log-out" />
          Voltar ao admin
        </Button>
      </form>
    </div>
  );
}
