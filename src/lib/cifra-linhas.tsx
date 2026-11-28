const PADRAO_CORDA_TAB = /^[EBGDA]\|/i;
const PADRAO_PARTE_TAB = /^parte\s+\d+\s+de\s+\d+$/i;

/** Token típico de acorde (C, Am7, F#m, Bb/D, B4, Gsus4, E9, 7M, N.C.). Nota em maiúscula para não colorir "em"/"a". */
const TOKEN_ACORDE =
  /^(N\.?C\.?|%|[A-G](?:#|b)?(?:m|M|maj|min|dim|aug|sus|add|°|º)?[0-9]*(?:M)?(?:\([^)]+\))?(?:\+|M)?(?:\/[A-G](?:#|b)?[0-9]*)?)$/;

export function ehTokenAcorde(token: string): boolean {
  const t = token.trim();
  if (!t) return false;
  return TOKEN_ACORDE.test(t) || t === "|" || t === "-" || t === "/";
}

export type SegmentoCifra = { texto: string; acorde: boolean };

/** Separa a linha em espaços e tokens, marcando acordes (preserva alinhamento). */
export function segmentarLinhaCifra(linha: string): SegmentoCifra[] {
  if (!linha) return [{ texto: "", acorde: false }];
  return linha.split(/(\s+)/).map((parte) => ({
    texto: parte,
    acorde: !/^\s*$/.test(parte) && TOKEN_ACORDE.test(parte),
  }));
}

export function colorirAcordesNaLinha(linha: string): boolean {
  if (!linha.trim() || ehMarcadorSecao(linha)) return false;
  if (ehLinhaDeAcordes(linha)) return true;
  const t = linha.trim();
  if (t.startsWith("[") && t.includes("]")) {
    const depois = t.slice(t.indexOf("]") + 1).trim();
    return depois.split(/\s+/).some((tok) => TOKEN_ACORDE.test(tok));
  }
  return false;
}

export function agruparEstrofes(linhas: string[]): string[][] {
  const estrofes: string[][] = [];
  let atual: string[] = [];
  for (const linha of linhas) {
    if (linha.trim() === "") {
      if (atual.length > 0) {
        estrofes.push(atual);
        atual = [];
      }
      continue;
    }
    atual.push(linha);
  }
  if (atual.length > 0) estrofes.push(atual);
  return estrofes;
}

/**
 * Estrofes da letra. Se a letra tem linha em branco depois de quase todo verso
 * (cola de alguns sites) e brancos duplos em alguns pontos, os brancos duplos é
 * que separam as estrofes; os simples são só espaçamento entre versos.
 */
export function agruparEstrofesLetra(linhas: string[]): string[][] {
  const blocos = agruparEstrofes(linhas);
  const temBrancoDuplo = linhas.some((l, i) => l.trim() === "" && linhas[i + 1]?.trim() === "");
  const blocosDeUmVerso = blocos.filter((b) => b.length === 1).length;
  if (!temBrancoDuplo || blocosDeUmVerso * 2 < blocos.length) return blocos;

  const estrofes: string[][] = [];
  let atual: string[] = [];
  let brancos = 0;
  for (const linha of linhas) {
    if (linha.trim() === "") {
      brancos += 1;
      continue;
    }
    if (brancos >= 2 && atual.length > 0) {
      estrofes.push(atual);
      atual = [];
    }
    brancos = 0;
    atual.push(linha);
  }
  if (atual.length > 0) estrofes.push(atual);
  return estrofes;
}

/**
 * Estrofes da cifra para exibição.
 *
 * Muita cifra colada de site vem com uma linha em branco depois de TODA linha. Tratando cada
 * branco como fim de estrofe, a linha de acordes ficava longe do verso que ela acompanha.
 * Regras:
 *  - texto em "espaço duplo": brancos simples são ignorados; separam estrofes os brancos
 *    duplos e os marcadores de seção ([Refrão], [Ponte]...);
 *  - em qualquer caso, a linha de acordes nunca se separa do verso logo abaixo dela.
 */
export function agruparEstrofesCifra(linhas: string[]): string[][] {
  const naoVazias = linhas.map((l, i) => ({ l, i })).filter((x) => x.l.trim() !== "");
  let transicoes = 0;
  let comUmBranco = 0;
  for (let k = 1; k < naoVazias.length; k++) {
    transicoes += 1;
    if (naoVazias[k].i - naoVazias[k - 1].i === 2) comUmBranco += 1;
  }
  const espacoDuplo = transicoes >= 4 && comUmBranco / transicoes >= 0.6;

  const estrofes: string[][] = [];
  let atual: string[] = [];
  let brancos = 0;
  const fechar = () => {
    if (atual.length > 0) estrofes.push(atual);
    atual = [];
  };
  for (const linha of linhas) {
    if (linha.trim() === "") {
      brancos += 1;
      continue;
    }
    const anterior = atual[atual.length - 1];
    const acordeEsperandoVerso = anterior !== undefined && ehLinhaDeAcordes(anterior) && !ehLinhaDeAcordes(linha) && !ehMarcadorSecao(linha);
    const separar = ehMarcadorSecao(linha) || (brancos > 0 && !acordeEsperandoVerso && (!espacoDuplo || brancos >= 2));
    if (separar) fechar();
    brancos = 0;
    atual.push(linha);
  }
  fechar();
  return estrofes;
}

/** Linhas típicas de tablatura (E|, B|, etc.) ou marcadores "Parte N de M". */
export function ehLinhaTablatura(linha: string): boolean {
  const texto = linha.trim();
  if (!texto) return false;
  if (PADRAO_CORDA_TAB.test(texto)) return true;
  if (PADRAO_PARTE_TAB.test(texto)) return true;
  if (/^[A-G]\|[-\d\s|]+$/i.test(texto)) return true;
  return false;
}

export function filtrarTablaturas(linhas: string[]): string[] {
  return linhas.filter((linha) => !ehLinhaTablatura(linha));
}

/** Junta linhas para exibição em bloco `<pre>` preservando espaços e alinhamento. */
export function textoCifraParaExibicao(linhas: string[]): string {
  return filtrarTablaturas(linhas)
    .map((linha) => linha.replace(/\t/g, "    "))
    .join("\n");
}

export function ehMarcadorSecao(linha: string): boolean {
  const t = linha.trim();
  return /^\[[^\]]+\]$/.test(t) || /^\([^)]+\)$/.test(t);
}

/** Heurística: linha composta majoritariamente por acordes espaçados. */
export function ehLinhaDeAcordes(linha: string): boolean {
  const texto = linha.replace(/\t/g, "    ");
  const trimmed = texto.trim();
  if (!trimmed || ehMarcadorSecao(trimmed)) return false;

  const tokens = trimmed.split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return false;

  let acordes = 0;
  for (const token of tokens) {
    if (TOKEN_ACORDE.test(token) || token === "|" || token === "-" || token === "/") {
      acordes += 1;
    }
  }
  return acordes / tokens.length >= 0.6;
}

function pontoQuebra(texto: string, maxCols: number): number {
  if (texto.length <= maxCols) return texto.length;
  const janela = texto.slice(0, maxCols + 1);
  const espaco = janela.lastIndexOf(" ");
  // Evita quebrar muito cedo (só no início da linha).
  if (espaco >= Math.floor(maxCols * 0.35)) return espaco;
  return maxCols;
}

function removerEspacosComunsNoInicio(a: string, b: string): [string, string] {
  let i = 0;
  const limite = Math.min(a.length, b.length);
  while (i < limite && a[i] === " " && b[i] === " ") i += 1;
  // Se só um lado tem espaços à esquerda, remove o excesso do lado com espaços
  // para a continuação não ficar "empurrada" sem necessidade — mas só o comum
  // preserva o alinhamento acorde↔sílaba.
  return [a.slice(i), b.slice(i)];
}

/** Quebra um par acorde+letra no mesmo índice de coluna (mantém alinhamento). */
export function quebrarParAcordeLetra(acordes: string, letra: string, maxCols: number): string[] {
  const out: string[] = [];
  let a = acordes.replace(/\t/g, "    ");
  let l = letra.replace(/\t/g, "    ");
  const limite = Math.max(12, maxCols);

  while (a.length > limite || l.length > limite) {
    const antes = a.length + l.length;
    const alvo = limite;
    // Prefere fronteira de palavra da letra; se letra curta, usa a dos acordes.
    let col = l.length > limite ? pontoQuebra(l, alvo) : pontoQuebra(a, alvo);
    if (col <= 0) col = alvo;

    out.push(a.slice(0, col).replace(/\s+$/, ""));
    out.push(l.slice(0, col).replace(/\s+$/, ""));
    [a, l] = removerEspacosComunsNoInicio(a.slice(col), l.slice(col));

    // Linha sem espaços (ou quebra inválida): força avanço para não travar.
    if (a.length + l.length >= antes) {
      out.push(a.slice(0, limite));
      out.push(l.slice(0, limite));
      a = a.slice(limite);
      l = l.slice(limite);
    }
  }

  if (a.length > 0 || l.length > 0) {
    out.push(a.replace(/\s+$/, ""));
    out.push(l.replace(/\s+$/, ""));
  }
  return out;
}

function quebrarLinhaSimples(linha: string, maxCols: number): string[] {
  const texto = linha.replace(/\t/g, "    ");
  if (texto.length <= maxCols) return [texto];
  const out: string[] = [];
  let rest = texto;
  while (rest.length > maxCols) {
    const col = pontoQuebra(rest, maxCols);
    out.push(rest.slice(0, col).replace(/\s+$/, ""));
    rest = rest.slice(col).replace(/^\s+/, "");
    if (!rest) break;
  }
  if (rest) out.push(rest);
  return out;
}

/**
 * Requebra a cifra para caber em `maxCols` colunas monoespaçadas,
 * mantendo acordes alinhados com a letra nas estrofes.
 */
export function quebrarCifraParaLargura(linhas: string[], maxCols: number): string[] {
  const fonte = filtrarTablaturas(linhas).map((l) => l.replace(/\t/g, "    "));
  const limite = Math.max(12, Math.floor(maxCols));
  const out: string[] = [];

  for (let i = 0; i < fonte.length; i += 1) {
    const atual = fonte[i];
    const proxima = fonte[i + 1];

    if (
      ehLinhaDeAcordes(atual) &&
      proxima != null &&
      !ehLinhaDeAcordes(proxima) &&
      !ehMarcadorSecao(proxima) &&
      proxima.trim() !== ""
    ) {
      out.push(...quebrarParAcordeLetra(atual, proxima, limite));
      i += 1;
      continue;
    }

    if (atual.trim() === "" || ehMarcadorSecao(atual)) {
      out.push(atual);
      continue;
    }

    out.push(...quebrarLinhaSimples(atual, limite));
  }

  return out;
}

export function textoCifraQuebradaParaExibicao(linhas: string[], maxCols: number): string {
  return quebrarCifraParaLargura(linhas, maxCols).join("\n");
}

function decodificarEntidadesHtml(texto: string): string {
  return texto
    .replace(/\u00a0/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&quot;/gi, '"')
    .replace(/&#34;/g, '"')
    .replace(/&gt;/gi, ">")
    .replace(/&#62;/g, ">")
    .replace(/&lt;/gi, "<")
    .replace(/&amp;/gi, "&");
}

/** Extrai cifra de HTML do Cifra Club (`<b>` nos acordes) sem perder linhas de acorde. */
export function cifraAPartirDeHtml(html: string): string {
  let s = html.replace(/\r\n|\r/g, "\n");
  s = s.replace(/<script[\s\S]*?<\/script>/gi, "");
  s = s.replace(/<style[\s\S]*?<\/style>/gi, "");
  s = s.replace(/<br\s*\/?>/gi, "\n");
  // Sites de letra (letras.mus.br etc.) usam um <p> por estrofe: fim de parágrafo = linha em branco.
  s = s.replace(/<\/p>/gi, "\n\n");
  s = s.replace(/<\/(div|tr|li|h[1-6]|pre)>/gi, "\n");
  s = s.replace(/<\/b>\s*<b>/gi, " ");
  s = s.replace(/<\/strong>\s*<strong>/gi, " ");
  s = s.replace(/<[^>]+>/g, "");
  // Quebras de formatação do HTML não viram várias linhas em branco.
  return decodificarEntidadesHtml(s).replace(/\n[ \t]*(?:\n[ \t]*){2,}/g, "\n\n");
}

/** Prefere text/html do Cifra Club; senão usa texto simples. */
export function textoCifraDoClipboard(clipboard: DataTransfer | null): string {
  if (!clipboard) return "";
  const html = clipboard.getData("text/html");
  const plain = clipboard.getData("text/plain") || clipboard.getData("text") || "";
  if (html && /<(?:b|pre|span|div|br)\b/i.test(html)) {
    return cifraAPartirDeHtml(html);
  }
  return plain;
}

/**
 * Limpa cola do Cifra Club / HTML: restos `">`, tags e seções duplicadas.
 * Mantém as linhas de acorde (Em7, D, B4…) — não apaga como se fossem lixo.
 */
export function sanitizarTextoCifraColado(texto: string): string {
  const bruto = /<[a-z][\s\S]*?>/i.test(texto) ? cifraAPartirDeHtml(texto) : texto;
  return sanitizarLinhasCifra(bruto.split(/\r\n|\n|\r/)).join("\n").replace(/\s+$/, "");
}

export function sanitizarLinhasCifra(linhas: string[]): string[] {
  const normalizadas: string[] = [];
  for (const original of linhas) {
    let linha = decodificarEntidadesHtml(original).replace(/\t/g, "    ");

    if (/<[a-z/][\s\S]*?>/i.test(linha) || /<\/[a-z]+>/i.test(linha)) {
      linha = linha
        .replace(/<br\s*\/?>/gi, "\n")
        .replace(/<\/(p|div|tr|li|h[1-6]|pre)>/gi, "\n")
        .replace(/<\/b>\s*<b>/gi, " ")
        .replace(/<[^>]+>/g, "");
    }

    // Cifra Club cola acordes como `">Em7` — tira o prefixo e **mantém** o acorde.
    linha = linha.replace(/["']\s*>\s*(?=[A-G])/g, "");
    linha = linha.replace(/^\s*>\s*(?=[A-G])/g, "");
    linha = linha.replace(/\s+$/, "");

    if (/^\s*[>"']+\s*$/.test(linha)) continue;

    for (const pedaco of linha.split("\n")) {
      const limpa = pedaco.replace(/\s+$/, "");
      if (/^\s*[>"']+\s*$/.test(limpa)) continue;
      normalizadas.push(limpa);
    }
  }
  return deduplicarLinhasCifra(normalizadas);
}

function ehAcordeIsolado(linha: string): boolean {
  const t = linha.trim();
  return TOKEN_ACORDE.test(t);
}

function linhasIguais(a: string, b: string): boolean {
  return a.trim() === b.trim();
}

function ehLinhaDeAcordeUtil(linha: string): boolean {
  return ehAcordeIsolado(linha) || ehLinhaDeAcordes(linha);
}

/** Remove linhas iguais seguidas, seções repetidas e pares acorde+letra duplicados (cola do Cifra Club). */
export function deduplicarLinhasCifra(linhas: string[]): string[] {
  const out: string[] = [];
  for (let i = 0; i < linhas.length; i += 1) {
    const atual = linhas[i];
    const proxima = linhas[i + 1];
    const depois = linhas[i + 2];
    const quarta = linhas[i + 3];

    // Linhas em branco são escolha de quem digitou (separação de estrofes): não deduplicar.
    if (atual.trim() === "") {
      out.push(atual);
      continue;
    }
    if (proxima != null && linhasIguais(atual, proxima)) {
      continue;
    }
    // [Primeira Parte] / D / [Primeira Parte] → um marcador (acorde solto do HTML).
    if (
      ehMarcadorSecao(atual) &&
      proxima != null &&
      depois != null &&
      ehLinhaDeAcordeUtil(proxima) &&
      linhasIguais(depois, atual)
    ) {
      i += 2;
      out.push(atual.trim() === atual ? atual : atual.replace(/\s+$/, ""));
      continue;
    }
    // letra / acorde / mesma letra → acorde + letra (ordem correta da cifra)
    if (
      proxima != null &&
      depois != null &&
      linhasIguais(atual, depois) &&
      atual.trim() !== "" &&
      !ehMarcadorSecao(atual) &&
      !ehLinhaDeAcordeUtil(atual) &&
      ehLinhaDeAcordeUtil(proxima)
    ) {
      out.push(proxima);
      out.push(depois);
      i += 2;
      continue;
    }
    // acorde+letra repetidos em seguida (A B A B)
    if (
      proxima != null &&
      depois != null &&
      quarta != null &&
      linhasIguais(atual, depois) &&
      linhasIguais(proxima, quarta)
    ) {
      i += 1;
      continue;
    }
    out.push(atual);
  }
  while (out.length > 0 && out[out.length - 1].trim() === "") {
    out.pop();
  }
  return out;
}

/** Estima colunas monoespaçadas que cabem na largura útil. */
export function estimarColunasMonospace(larguraPx: number, tamanhoFontePx: number): number {
  if (larguraPx <= 0 || tamanhoFontePx <= 0) return 40;
  // Fator típico de monospace (~0.6em); margem de segurança para padding.
  const larguraChar = tamanhoFontePx * 0.62;
  return Math.max(16, Math.floor((larguraPx - 4) / larguraChar));
}
