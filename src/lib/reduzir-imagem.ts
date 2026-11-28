/**
 * Reduz a imagem para no máximo `ladoMaximo` px no maior lado, sem cortar nada.
 * Imagens menores, GIFs (animação) e falhas de leitura voltam como vieram.
 */
export async function reduzirImagem(arquivo: File, ladoMaximo = 1600, qualidade = 0.88): Promise<File> {
  if (arquivo.type === "image/gif") return arquivo;
  try {
    const bitmap = await createImageBitmap(arquivo);
    const { largura, altura } = dimensoesReduzidas(bitmap.width, bitmap.height, ladoMaximo);
    if (largura === bitmap.width && altura === bitmap.height) {
      bitmap.close();
      return arquivo;
    }
    const canvas = document.createElement("canvas");
    canvas.width = largura;
    canvas.height = altura;
    const ctx = canvas.getContext("2d");
    if (!ctx) return arquivo;
    ctx.drawImage(bitmap, 0, 0, largura, altura);
    bitmap.close();
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", qualidade));
    if (!blob) return arquivo;
    const nome = arquivo.name.replace(/\.[^.]+$/, "") || "imagem";
    return new File([blob], `${nome}.jpg`, { type: "image/jpeg" });
  } catch {
    return arquivo;
  }
}

export function dimensoesReduzidas(w: number, h: number, ladoMaximo: number): { largura: number; altura: number } {
  const maior = Math.max(w, h);
  if (maior <= ladoMaximo) return { largura: w, altura: h };
  const escala = ladoMaximo / maior;
  return { largura: Math.round(w * escala), altura: Math.round(h * escala) };
}
