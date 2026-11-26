/** Formatação e leitura de valores em reais (sem dependências, testável). */

export const formatarReais = (valor?: number | null) =>
  (valor ?? 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

/** "1.234,56" ou "1234.56" -> 1234.56; vazio -> null. */
export function lerValorEmReais(texto: string): number | null {
  const t = texto.trim().replace(/[R$\s]/g, "");
  if (!t) return null;
  const normalizado = t.includes(",") ? t.replace(/\./g, "").replace(",", ".") : t;
  const n = Number(normalizado);
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : null;
}
