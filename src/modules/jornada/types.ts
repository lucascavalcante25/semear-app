export type DiaJornada = { data: string; ativo: boolean };

export type SequenciaJornada = {
  atual: number;
  melhor: number;
  ativoHoje: boolean;
  protecaoUsada: boolean;
  ultimosSeteDias: DiaJornada[];
};

export type LivroJornada = {
  id: string;
  nome: string;
  testamento: "ANTIGO" | "NOVO";
  totalCapitulos: number;
  lidos: number;
  concluido: boolean;
  capitulosLidos: number[];
};

export type JornadaBiblia = {
  capitulosLidos: number;
  totalCapitulos: number;
  percentual: number;
  livrosConcluidos: number;
  sequencia: SequenciaJornada;
  livros: LivroJornada[];
};

export type LeituraImportada = { livro: string; capitulo: number; lidoEm?: string };
