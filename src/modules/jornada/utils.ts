import type { LeituraCapitulo } from "@/modules/bible/types";
import type { LeituraImportada, LivroJornada } from "./types";

/** Faixas de conquista de um livro, para a cor da medalha. */
export type NivelMedalha = "nenhum" | "iniciado" | "metade" | "concluido";

export function nivelMedalha(livro: Pick<LivroJornada, "lidos" | "totalCapitulos">): NivelMedalha {
  if (livro.totalCapitulos <= 0 || livro.lidos <= 0) return "nenhum";
  if (livro.lidos >= livro.totalCapitulos) return "concluido";
  return livro.lidos * 2 >= livro.totalCapitulos ? "metade" : "iniciado";
}

export function percentualLivro(livro: Pick<LivroJornada, "lidos" | "totalCapitulos">): number {
  if (livro.totalCapitulos <= 0) return 0;
  return Math.min(100, Math.round((livro.lidos / livro.totalCapitulos) * 100));
}

export function separarPorTestamento(livros: LivroJornada[]) {
  return {
    antigo: livros.filter((l) => l.testamento === "ANTIGO"),
    novo: livros.filter((l) => l.testamento === "NOVO"),
  };
}

/**
 * Leituras guardadas só no aparelho (versão anterior) viram pedido de importação.
 * O servidor conta capítulo, não versão: o mesmo capítulo lido em duas versões vira um só.
 */
export function leiturasParaImportar(leituras: LeituraCapitulo[]): LeituraImportada[] {
  const vistos = new Set<string>();
  const resultado: LeituraImportada[] = [];
  for (const l of leituras) {
    const chave = `${l.bookId}:${l.chapter}`;
    if (!l.bookId || !Number.isInteger(l.chapter) || vistos.has(chave)) continue;
    vistos.add(chave);
    resultado.push({ livro: l.bookId, capitulo: l.chapter, lidoEm: l.lidoEm });
  }
  return resultado;
}

/** Texto curto da sequência para cartões e avisos. */
export function textoSequencia(dias: number): string {
  if (dias <= 0) return "Comece hoje";
  return dias === 1 ? "1 dia seguido" : `${dias} dias seguidos`;
}
