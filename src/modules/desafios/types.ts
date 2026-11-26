export type SituacaoDesafio = "EM_BREVE" | "EM_ANDAMENTO" | "ENCERRADO";

export type LivroDesafio = { id: string; nome: string; capitulos: number };

export type DesafioLeitura = {
  id: number;
  titulo: string;
  descricao?: string | null;
  livros: LivroDesafio[];
  dataInicio: string;
  dataFim: string;
  totalCapitulos: number;
  capitulosPorDia: number;
  diasRestantes: number;
  situacao: SituacaoDesafio;
  participo: boolean;
  meusCapitulos: number;
  meuPercentual: number;
  participantes: number;
  concluidos: number;
  capitulosLidosIgreja: number;
  percentualIgreja: number;
  quemConcluiu: string[];
};

export type NovoDesafio = {
  titulo: string;
  descricao?: string;
  livros: string[];
  dataInicio: string;
  dataFim: string;
};
