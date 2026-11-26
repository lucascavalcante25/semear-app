import { livrosBiblia } from "@/data/bible-books";
import type { DesafioLeitura } from "./types";

/** Sugestões prontas para a liderança criar um desafio com um toque. */
export type ModeloDesafio = {
  id: string;
  titulo: string;
  descricao: string;
  livros: string[];
  dias: number;
};

const ids = (testamento: "old" | "new") => livrosBiblia.filter((l) => l.testament === testamento).map((l) => l.id);

export const MODELOS_DESAFIO: ModeloDesafio[] = [
  {
    id: "joao-21",
    titulo: "João em 21 dias",
    descricao: "Um capítulo por dia do Evangelho de João para conhecer Jesus de perto.",
    livros: ["jo2"],
    dias: 21,
  },
  {
    id: "proverbios-31",
    titulo: "Provérbios em 31 dias",
    descricao: "Um capítulo de sabedoria por dia durante um mês.",
    livros: ["pv"],
    dias: 31,
  },
  {
    id: "evangelhos-40",
    titulo: "Os 4 Evangelhos em 40 dias",
    descricao: "A vida de Jesus contada por Mateus, Marcos, Lucas e João.",
    livros: ["mt", "mc", "lc", "jo2"],
    dias: 40,
  },
  {
    id: "atos-28",
    titulo: "Atos em 28 dias",
    descricao: "O nascimento da igreja e o avanço do evangelho.",
    livros: ["at"],
    dias: 28,
  },
  {
    id: "cartas-paulo-30",
    titulo: "Cartas de Paulo em 30 dias",
    descricao: "De Romanos a Filemom: doutrina e vida cristã.",
    livros: ["rm", "1co", "2co", "gl", "ef", "fp", "cl", "1ts", "2ts", "1tm", "2tm", "tt", "fm"],
    dias: 30,
  },
  {
    id: "nt-90",
    titulo: "Novo Testamento em 90 dias",
    descricao: "Os 27 livros do Novo Testamento em três meses.",
    livros: ids("new"),
    dias: 90,
  },
  {
    id: "biblia-365",
    titulo: "Bíblia em 1 ano",
    descricao: "Os 66 livros, de Gênesis a Apocalipse, ao longo do ano.",
    livros: [...ids("old"), ...ids("new")],
    dias: 365,
  },
];

export function totalCapitulos(livros: string[]): number {
  const set = new Set(livros);
  return livrosBiblia.filter((l) => set.has(l.id)).reduce((s, l) => s + l.chapters, 0);
}

export function capitulosPorDia(livros: string[], dias: number): number {
  return dias > 0 ? Math.ceil(totalCapitulos(livros) / dias) : 0;
}

/** Data final (inclusiva) para um desafio de N dias começando em `inicioIso` (yyyy-mm-dd). */
export function dataFimPara(inicioIso: string, dias: number): string {
  const [a, m, d] = inicioIso.split("-").map(Number);
  const fim = new Date(Date.UTC(a, m - 1, d + Math.max(1, dias) - 1));
  return fim.toISOString().slice(0, 10);
}

export function formatarPeriodo(inicioIso: string, fimIso: string): string {
  const fmt = (iso: string) => {
    const [a, m, d] = iso.split("-").map(Number);
    return new Date(a, m - 1, d).toLocaleDateString("pt-BR", { day: "2-digit", month: "short" });
  };
  return `${fmt(inicioIso)} a ${fmt(fimIso)}`;
}

/** Desafio para o cartão do Início: o em andamento em que o usuário participa; senão, um em andamento para convidar. */
export function escolherDesafioEmDestaque(desafios: DesafioLeitura[]): DesafioLeitura | null {
  const andamento = desafios.filter((d) => d.situacao === "EM_ANDAMENTO");
  return andamento.find((d) => d.participo) ?? andamento[0] ?? null;
}
