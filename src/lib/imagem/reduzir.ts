/**
 * Reduz uma foto no navegador antes de enviar: lado maior com até `max` px,
 * em JPEG. Foto de celular de 3 a 10 MB vira algo perto de 150 kB — cabe no
 * limite de corpo da Server Action e no teto do bucket, e carrega rápido na
 * vitrine. Mesma ideia do `lib/imagem/reduzir.ts` do Colo.
 */
export async function reduzirFoto(arquivo: File, max: number, qualidade = 0.86): Promise<Blob> {
  const url = URL.createObjectURL(arquivo);
  try {
    const img = await new Promise<HTMLImageElement>((ok, erro) => {
      const i = new Image();
      i.onload = () => ok(i);
      i.onerror = () => erro(new Error("imagem"));
      i.src = url;
    });
    const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(img.naturalWidth * k);
    canvas.height = Math.round(img.naturalHeight * k);
    const ctx = canvas.getContext("2d");
    if (ctx === null) throw new Error("canvas");
    // PNG com transparência vira JPEG: sem fundo, o transparente sairia preto.
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return await new Promise<Blob>((ok, erro) =>
      canvas.toBlob((b) => (b !== null ? ok(b) : erro(new Error("jpeg"))), "image/jpeg", qualidade),
    );
  } finally {
    URL.revokeObjectURL(url);
  }
}
