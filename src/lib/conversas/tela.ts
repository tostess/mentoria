import { chaveDoDia, diaDaSemanaLongo, diaEMes, hora } from "@/lib/formato";

/**
 * As mensagens como a tela as mostra, no fuso de quem lê.
 *
 * Fica fora do componente para o fuso ser aplicado no servidor, onde ele é
 * conhecido, e para dar para testar sem React.
 */

type Entrada = { id: string; texto: string; em: Date; minha: boolean; lidaEm: Date | null };

export type MensagemFormatada = {
  id: string;
  texto: string;
  minha: boolean;
  quando: string;
  dia: string | null;
  lida: boolean;
};

/** "Hoje", "Ontem", "terça, 08/12". */
export function rotuloDoDia(data: Date, agora: Date, fuso: string): string {
  const chave = chaveDoDia(data, fuso);
  if (chave === chaveDoDia(agora, fuso)) return "Hoje";
  if (chave === chaveDoDia(new Date(agora.getTime() - 86_400_000), fuso)) return "Ontem";
  return `${diaDaSemanaLongo(data, fuso)}, ${diaEMes(data, fuso)}`;
}

export function formatarMensagens(mensagens: Entrada[], agora: Date, fuso: string): MensagemFormatada[] {
  let diaAnterior: string | null = null;
  return mensagens.map((m) => {
    const chave = chaveDoDia(m.em, fuso);
    const dia = chave === diaAnterior ? null : rotuloDoDia(m.em, agora, fuso);
    diaAnterior = chave;
    return { id: m.id, texto: m.texto, minha: m.minha, quando: hora(m.em, fuso), dia, lida: m.lidaEm !== null };
  });
}

/** Prévia da última mensagem na lista de conversas: uma linha, sem quebra. */
export function previa(texto: string, max = 90): string {
  const linha = texto.replace(/\s+/g, " ").trim();
  return linha.length > max ? `${linha.slice(0, max - 1).trimEnd()}…` : linha;
}

/** Quando foi a última mensagem, curto: "14:32", "Ontem", "08/12". */
export function quandoNaLista(data: Date, agora: Date, fuso: string): string {
  const rotulo = rotuloDoDia(data, agora, fuso);
  if (rotulo === "Hoje") return hora(data, fuso);
  if (rotulo === "Ontem") return rotulo;
  return diaEMes(data, fuso);
}
