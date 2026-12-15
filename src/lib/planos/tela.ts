import { diaEMes, diaEHora } from "@/lib/formato";
import type { Plano, StatusDoPlano } from "./dados";

/** O plano como o componente de cliente recebe: só texto e booleano. */
export type PlanoNaTela = {
  id: string;
  titulo: string;
  descricao: string | null;
  status: StatusDoPlano;
  /** "Até 20/01", ou null sem prazo. */
  prazo: string | null;
  /** "Criado por Ana na mentoria de ter, 08/12 · 09:00", ou null. */
  origem: string | null;
  passos: { id: string; texto: string; feito: boolean }[];
};

/** `2027-01-20` → `20/01`, sem passar por fuso: é uma data, não um instante. */
function dataDoPrazo(iso: string): string {
  const [, mes, dia] = iso.split("-");
  return `${dia}/${mes}`;
}

/**
 * Converte para a tela, no fuso de quem lê. `parceiroLendo`: quem lê é o
 * próprio Parceiro que criou o plano, e a origem fala só da mentoria.
 */
export function planoNaTela(plano: Plano, fuso: string, parceiroLendo = false): PlanoNaTela {
  const mentoria = plano.sessao !== null ? `na mentoria de ${diaEHora(plano.sessao.inicio, fuso)}` : null;
  let origem: string | null = null;
  if (parceiroLendo) {
    origem = mentoria !== null ? `Criado ${mentoria}` : `Criado em ${diaEMes(plano.criadoEm, fuso)}`;
  } else if (plano.criadoPor !== null) {
    origem = [`Criado por ${plano.criadoPor.nome.split(/\s+/)[0]}`, mentoria].filter(Boolean).join(" ");
  }
  return {
    id: plano.id,
    titulo: plano.titulo,
    descricao: plano.descricao,
    status: plano.status,
    prazo: plano.prazo !== null ? `Até ${dataDoPrazo(plano.prazo)}` : null,
    origem,
    passos: plano.passos.map((p) => ({ id: p.id, texto: p.texto, feito: p.feitoEm !== null })),
  };
}
