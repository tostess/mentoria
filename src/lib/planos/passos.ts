import { CampoInvalido } from "@/lib/forms";

/** Limites do plano de ação. Os de texto batem com os `check` das tabelas. */
export const LIMITES_DO_PLANO = {
  titulo: 200,
  descricao: 2000,
  passo: 500,
  passosDeUmaVez: 20,
} as const;

/**
 * Os passos digitados numa caixa só, um por linha.
 *
 * Linha em branco some; marcador de lista no começo ("-", "•", "1.", "2)") sai,
 * porque é o jeito natural de escrever uma lista e o plano já mostra cada passo
 * como item. Passo comprido demais ou passos demais viram mensagem para a
 * pessoa, e não corte silencioso.
 */
export function lerPassos(bruto: string): string[] {
  const passos = bruto
    .split(/\r?\n/)
    .map((linha) => linha.replace(/^\s*(?:[-*•]|\d{1,2}[.)])\s+/, "").trim())
    .filter((linha) => linha !== "");

  if (passos.length > LIMITES_DO_PLANO.passosDeUmaVez) {
    throw new CampoInvalido(
      `São ${passos.length} passos. Coloque até ${LIMITES_DO_PLANO.passosDeUmaVez} de uma vez e acrescente o resto depois.`,
    );
  }
  const longo = passos.find((p) => p.length > LIMITES_DO_PLANO.passo);
  if (longo !== undefined) {
    throw new CampoInvalido(
      `Um passo passou de ${LIMITES_DO_PLANO.passo} caracteres. Divida em passos menores.`,
    );
  }
  return passos;
}
