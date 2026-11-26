/** Dados exibidos na carteirinha digital de membro (lógica pura, testável). */

export function numeroMembro(id?: number | string | null): string {
  const n = Number(id);
  return Number.isFinite(n) && n > 0 ? String(Math.trunc(n)).padStart(6, "0") : "------";
}

/** "2019-03-10" -> "10/03/2019"; aceita data com hora. Vazio quando não há data. */
export function dataCurta(iso?: string | null): string {
  if (!iso) return "";
  const [a, m, d] = iso.slice(0, 10).split("-");
  return a && m && d ? `${d}/${m}/${a}` : "";
}

/** Ano de entrada: a data de membro informada pela secretaria ou, sem ela, a data de cadastro no app. */
export function membroDesde(dataMembro?: string | null, cadastro?: string | null): string {
  const fonte = dataMembro || cadastro;
  return fonte ? fonte.slice(0, 4) : "";
}

/** Conteúdo do QR Code: identifica o membro sem expor dados pessoais. */
export function conteudoQrCarteirinha(igreja: string, id?: number | string | null): string {
  return `SEMEAR:MEMBRO:${numeroMembro(id)}:${igreja.normalize("NFD").replace(/[^\w ]/g, "").trim().slice(0, 40)}`;
}
