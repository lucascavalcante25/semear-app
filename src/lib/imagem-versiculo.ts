/**
 * Gera a imagem de um versículo para compartilhar (1080x1350, formato de post).
 * A parte de layout (quebra de linhas e tamanho de fonte) é pura e testada;
 * o desenho usa canvas e só roda no navegador.
 */

export const LARGURA = 1080;
export const ALTURA = 1350;

export type TemaImagem = {
  id: string;
  nome: string;
  fundo: [string, string];
  texto: string;
  suave: string;
  destaque: string;
};

export const TEMAS_IMAGEM: TemaImagem[] = [
  { id: "aurora", nome: "Aurora", fundo: ["#1e2a4a", "#4f6b3a"], texto: "#ffffff", suave: "rgba(255,255,255,0.75)", destaque: "#e3b55b" },
  { id: "pergaminho", nome: "Pergaminho", fundo: ["#f7f1e3", "#e8dcc0"], texto: "#2b2a26", suave: "rgba(43,42,38,0.65)", destaque: "#8a6d1f" },
  { id: "noite", nome: "Noite", fundo: ["#0b1020", "#1c2541"], texto: "#f1f5f9", suave: "rgba(241,245,249,0.7)", destaque: "#93c5fd" },
  { id: "oliveira", nome: "Oliveira", fundo: ["#3f5a2c", "#7b8f4a"], texto: "#fdfcf7", suave: "rgba(253,252,247,0.75)", destaque: "#f5e6b3" },
];

type Medir = (texto: string) => number;

/** Quebra o texto em linhas que caibam na largura. Palavras maiores que a linha ficam sozinhas. */
export function quebrarLinhas(texto: string, larguraMax: number, medir: Medir): string[] {
  const palavras = texto.replace(/\s+/g, " ").trim().split(" ").filter(Boolean);
  const linhas: string[] = [];
  let atual = "";
  for (const p of palavras) {
    const tentativa = atual ? `${atual} ${p}` : p;
    if (!atual || medir(tentativa) <= larguraMax) {
      atual = tentativa;
    } else {
      linhas.push(atual);
      atual = p;
    }
  }
  if (atual) linhas.push(atual);
  return linhas;
}

/**
 * Escolhe o maior tamanho de fonte (de `tamanhos`, em ordem decrescente) em que o texto cabe na área.
 * `medirCom(tamanho)` devolve a função de medida para aquele tamanho; a altura de linha é 1.35 x tamanho.
 */
export function ajustarTexto(
  texto: string,
  larguraMax: number,
  alturaMax: number,
  medirCom: (tamanho: number) => Medir,
  tamanhos: number[] = [72, 64, 58, 52, 46, 42, 38, 34, 30],
): { tamanho: number; linhas: string[]; alturaLinha: number } {
  for (const tamanho of tamanhos) {
    const linhas = quebrarLinhas(texto, larguraMax, medirCom(tamanho));
    const alturaLinha = Math.round(tamanho * 1.35);
    if (linhas.length * alturaLinha <= alturaMax) {
      return { tamanho, linhas, alturaLinha };
    }
  }
  const menor = tamanhos[tamanhos.length - 1];
  return { tamanho: menor, linhas: quebrarLinhas(texto, larguraMax, medirCom(menor)), alturaLinha: Math.round(menor * 1.35) };
}

/** Texto do versículo sem números de verso, com aspas tipográficas. */
export function textoParaImagem(versos: { verse: number; text: string }[]): string {
  return `“${versos.map((v) => v.text.trim()).join(" ")}”`;
}

export type DadosImagem = {
  texto: string;
  referencia: string;
  versao?: string;
  igreja: string;
  logoUrl?: string;
  tema: TemaImagem;
};

async function carregarLogo(url?: string): Promise<ImageBitmap | null> {
  if (!url) return null;
  try {
    // Busca como blob para não "sujar" o canvas com imagem de outra origem.
    const resposta = await fetch(url, { mode: "cors" });
    if (!resposta.ok) return null;
    return await createImageBitmap(await resposta.blob());
  } catch {
    return null;
  }
}

export async function gerarImagemVersiculo(dados: DadosImagem): Promise<Blob> {
  const canvas = document.createElement("canvas");
  canvas.width = LARGURA;
  canvas.height = ALTURA;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas indisponível");
  const { tema } = dados;

  const grad = ctx.createLinearGradient(0, 0, LARGURA, ALTURA);
  grad.addColorStop(0, tema.fundo[0]);
  grad.addColorStop(1, tema.fundo[1]);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, LARGURA, ALTURA);

  // Aspas grandes decorativas
  ctx.fillStyle = tema.destaque;
  ctx.globalAlpha = 0.25;
  ctx.font = "bold 320px Georgia, serif";
  ctx.textBaseline = "top";
  ctx.fillText("“", 70, 40);
  ctx.globalAlpha = 1;

  const margem = 110;
  const larguraTexto = LARGURA - margem * 2;
  const topo = 300;
  const alturaTexto = 640;
  const familia = "Georgia, 'Times New Roman', serif";
  const { tamanho, linhas, alturaLinha } = ajustarTexto(dados.texto, larguraTexto, alturaTexto, (t) => {
    ctx.font = `italic ${t}px ${familia}`;
    return (s: string) => ctx.measureText(s).width;
  });
  ctx.font = `italic ${tamanho}px ${familia}`;
  ctx.fillStyle = tema.texto;
  ctx.textAlign = "left";
  const inicioY = topo + Math.max(0, (alturaTexto - linhas.length * alturaLinha) / 2);
  linhas.forEach((linha, i) => ctx.fillText(linha, margem, inicioY + i * alturaLinha));

  const yRef = inicioY + linhas.length * alturaLinha + 40;
  ctx.fillStyle = tema.destaque;
  ctx.fillRect(margem, yRef, 60, 4);
  ctx.font = `600 40px system-ui, -apple-system, 'Segoe UI', sans-serif`;
  ctx.fillText(dados.referencia, margem, yRef + 28);
  if (dados.versao) {
    ctx.fillStyle = tema.suave;
    ctx.font = `400 28px system-ui, -apple-system, 'Segoe UI', sans-serif`;
    ctx.fillText(dados.versao, margem, yRef + 82);
  }

  // Rodapé com a igreja
  const logo = await carregarLogo(dados.logoUrl);
  const yRodape = ALTURA - 150;
  ctx.fillStyle = tema.suave;
  ctx.fillRect(margem, yRodape - 30, LARGURA - margem * 2, 1);
  let xNome = margem;
  if (logo) {
    const lado = 72;
    ctx.save();
    ctx.beginPath();
    ctx.arc(margem + lado / 2, yRodape + lado / 2, lado / 2, 0, Math.PI * 2);
    ctx.clip();
    ctx.drawImage(logo, margem, yRodape, lado, lado);
    ctx.restore();
    xNome = margem + lado + 24;
  }
  ctx.fillStyle = tema.texto;
  ctx.font = `600 34px system-ui, -apple-system, 'Segoe UI', sans-serif`;
  ctx.textBaseline = "middle";
  ctx.fillText(dados.igreja, xNome, yRodape + 36);

  return await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Falha ao gerar a imagem"))), "image/png"),
  );
}
