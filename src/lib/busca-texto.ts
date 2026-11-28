/**
 * Normaliza texto para busca livre: ignora maiúsculas, acentos, cedilha e pontuação.
 * "Ó Senhor, Tu És Fiel!" → "o senhor tu es fiel"
 */
export const normalizarBusca = (texto: string | null | undefined): string =>
  (texto ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

/**
 * Verdadeiro quando cada palavra digitada aparece em algum dos campos (em qualquer ordem).
 * Ex.: "aline rendido" encontra título "Rendido Estou" de "Aline Barros".
 */
export const correspondeBusca = (termo: string, ...campos: Array<string | null | undefined>): boolean => {
  const palavras = normalizarBusca(termo).split(" ").filter(Boolean);
  if (palavras.length === 0) return true;
  const alvo = ` ${campos.map(normalizarBusca).join(" ")} `;
  return palavras.every((p) => alvo.includes(p));
};
