import "server-only";

/**
 * O que roda em `after()`: um aviso que estoura não pode virar erro sem dono
 * depois da resposta. Registra e segue.
 */
export async function avisarEmSegundoPlano(tipo: string, aviso: () => Promise<string>): Promise<void> {
  try {
    const resultado = await aviso();
    if (resultado === "falhou") console.warn(`[email] ${tipo}: o envio falhou`);
  } catch (erro) {
    console.error(`[email] ${tipo} estourou:`, erro instanceof Error ? erro.message : erro);
  }
}
