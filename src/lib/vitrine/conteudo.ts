/**
 * O que a página de vitrine (`/conheca`) ainda espera da operadora, num lugar só.
 *
 * Preço, validade e prazos **não** moram aqui: a vitrine lê os mesmos
 * `app_config.individual_packages`, `individual_policy`, `ficha_policy` e
 * `limits` que a compra e o agendamento usam — mudar um pacote no banco muda a
 * página junto, e as duas nunca discordam.
 *
 * Aqui fica só o que não tem casa no banco ainda: o nome da plataforma (até o
 * domínio sair), o contato comercial e se os preços já foram confirmados.
 * `rascunho: true` mostra a faixa de prévia e marca o que espera confirmação.
 *
 * Puro: sem banco, sem `server-only`.
 */

import type { Pacote } from "@/lib/config/app-config";
import { reais } from "@/lib/formato";

export type ConteudoVitrine = {
  rascunho: boolean;
  nome: string;
  /** Contato comercial para empresas. Null enquanto a operadora não definir. */
  contatoEmpresas: { href: string; rotulo: string } | null;
  /** A operadora já confirmou os preços dos pacotes? */
  precosConfirmados: boolean;
  /** Frase curta de cada pacote, pelo id. Pacote sem frase aparece sem ela. */
  chamadas: Readonly<Record<string, string>>;
  /** Pacote que a página destaca, pelo id. */
  pacoteEmDestaque: string | null;
};

export const VITRINE: ConteudoVitrine = {
  rascunho: true,
  nome: "Mentoria",
  contatoEmpresas: null,
  precosConfirmados: false,
  chamadas: {
    "primeira-conversa": "Para conhecer um Parceiro e sentir o formato.",
    ritmo: "Uma conversa por semana durante um mês, ou no seu tempo.",
    jornada: "Para um objetivo maior, com acompanhamento ao longo dos meses.",
  },
  pacoteEmDestaque: "ritmo",
};

/** Só os pacotes à venda, do menor para o maior. */
export function pacotesDaVitrine(pacotes: readonly Pacote[]): Pacote[] {
  return pacotes.filter((p) => p.ativo).sort((a, b) => a.fichas - b.fichas);
}

/** Preço de cada sessão no pacote, arredondado para baixo ao real: "R$ 112". */
export function precoPorSessao(p: Pacote): string {
  const reaisInteiros = Math.floor(p.precoCentavos / p.fichas / 100);
  return reais(reaisInteiros * 100).replace(/,00$/, "");
}

/** Preço do pacote sem centavos quando é inteiro: "R$ 449". */
export function precoDoPacote(p: Pacote): string {
  return reais(p.precoCentavos).replace(/,00$/, "");
}

/** Como se paga: "à vista, no Pix ou no cartão" ou "ou em até 2x no cartão". */
export function condicao(p: Pacote): string {
  return p.parcelasMax > 1
    ? `ou em até ${p.parcelasMax}x sem juros no cartão`
    : "à vista, no Pix ou no cartão";
}
