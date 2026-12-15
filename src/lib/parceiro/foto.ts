/**
 * Regras da foto do Parceiro, sem banco e sem navegador — testáveis puras.
 *
 * O bucket `fotos` (migração 20261215190430) confere tipo e tamanho de novo;
 * aqui é para a tela dizer o motivo em português antes de o Storage recusar.
 */

export const BUCKET_DE_FOTOS = "fotos";

/** O teto do bucket. A tela reduz antes de enviar, então uma foto normal fica bem abaixo. */
export const TAMANHO_MAXIMO_DA_FOTO = 2 * 1024 * 1024;

export const TIPOS_DE_FOTO = ["image/jpeg", "image/png", "image/webp"] as const;

/** Lado maior depois da redução no navegador: nítida no cartão grande, leve no celular. */
export const LADO_MAIOR_DA_FOTO = 1000;

const EXTENSOES: Record<(typeof TIPOS_DE_FOTO)[number], string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export function ehTipoDeFoto(tipo: string): tipo is (typeof TIPOS_DE_FOTO)[number] {
  return (TIPOS_DE_FOTO as readonly string[]).includes(tipo);
}

/** Devolve o motivo da recusa, ou `null` quando a foto serve. */
export function problemaNaFoto(tipo: string, tamanho: number): string | null {
  if (tamanho <= 0) return "Escolha uma foto.";
  if (!ehTipoDeFoto(tipo)) return "Envie a foto em JPG, PNG ou WebP.";
  if (tamanho > TAMANHO_MAXIMO_DA_FOTO) return "A foto passou de 2 MB. Tente uma menor.";
  return null;
}

/**
 * `<id do Parceiro>/<carimbo>.<ext>`. A pasta com o id é o que a policy do
 * Storage confere; o carimbo troca o link a cada envio, então nenhum navegador
 * fica mostrando a foto antiga do cache.
 */
export function caminhoDaFoto(parceiroId: string, tipo: (typeof TIPOS_DE_FOTO)[number], agora: number): string {
  return `${parceiroId}/${agora}.${EXTENSOES[tipo]}`;
}

/**
 * O caminho dentro do bucket a partir do link público, para apagar a foto
 * anterior. Só reconhece links deste bucket e da pasta do próprio Parceiro —
 * qualquer outra coisa em `photo_url` fica onde está.
 */
export function caminhoNoLink(link: string | null, parceiroId: string): string | null {
  if (link === null) return null;
  const marca = `/storage/v1/object/public/${BUCKET_DE_FOTOS}/`;
  const i = link.indexOf(marca);
  if (i < 0) return null;
  const caminho = decodeURIComponent(link.slice(i + marca.length).split("?")[0] ?? "");
  return caminho.startsWith(`${parceiroId}/`) && !caminho.includes("..") ? caminho : null;
}
