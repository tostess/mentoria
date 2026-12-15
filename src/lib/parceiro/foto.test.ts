import { describe, expect, it } from "vitest";
import { caminhoDaFoto, caminhoNoLink, problemaNaFoto, TAMANHO_MAXIMO_DA_FOTO } from "./foto";

const ID = "4b1d2f0e-7c3a-4e5b-9f10-1234567890ab";

describe("foto do Parceiro", () => {
  it("aceita JPG, PNG e WebP até 2 MB", () => {
    expect(problemaNaFoto("image/jpeg", 150_000)).toBeNull();
    expect(problemaNaFoto("image/png", TAMANHO_MAXIMO_DA_FOTO)).toBeNull();
    expect(problemaNaFoto("image/webp", 10)).toBeNull();
  });

  it("recusa vazio, outro tipo e arquivo grande, dizendo o motivo", () => {
    expect(problemaNaFoto("image/jpeg", 0)).toMatch(/Escolha/);
    expect(problemaNaFoto("image/gif", 100)).toMatch(/JPG/);
    expect(problemaNaFoto("application/pdf", 100)).toMatch(/JPG/);
    expect(problemaNaFoto("image/jpeg", TAMANHO_MAXIMO_DA_FOTO + 1)).toMatch(/2 MB/);
  });

  it("guarda na pasta do Parceiro com carimbo e extensão do tipo", () => {
    expect(caminhoDaFoto(ID, "image/jpeg", 1_700_000_000_000)).toBe(`${ID}/1700000000000.jpg`);
    expect(caminhoDaFoto(ID, "image/webp", 5)).toBe(`${ID}/5.webp`);
  });

  it("acha o caminho só em link do bucket e da pasta do próprio Parceiro", () => {
    const base = "https://abc.supabase.co/storage/v1/object/public/fotos/";
    expect(caminhoNoLink(`${base}${ID}/1.jpg`, ID)).toBe(`${ID}/1.jpg`);
    expect(caminhoNoLink(`${base}${ID}/1.jpg?v=2`, ID)).toBe(`${ID}/1.jpg`);
    expect(caminhoNoLink(`${base}outro-id/1.jpg`, ID)).toBeNull();
    expect(caminhoNoLink(`${base}${ID}/../outro/1.jpg`, ID)).toBeNull();
    expect(caminhoNoLink("https://exemplo.com/eu.jpg", ID)).toBeNull();
    expect(caminhoNoLink(null, ID)).toBeNull();
  });
});
