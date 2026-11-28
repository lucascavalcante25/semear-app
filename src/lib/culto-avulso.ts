import type { CultoModeloDTO } from "@/modules/cultos/api";
import type { DiaSemanaCulto } from "@/modules/escalas/automacao-api";

const DIA_POR_INDICE: DiaSemanaCulto[] = ["DOMINGO", "SEGUNDA", "TERCA", "QUARTA", "QUINTA", "SEXTA", "SABADO"];

/** Dia da semana de uma data "yyyy-mm-dd", calculado no calendário local (sem desvio de fuso). */
export const diaSemanaDaData = (iso: string): DiaSemanaCulto => {
  const [a, m, d] = iso.split("-").map(Number);
  return DIA_POR_INDICE[new Date(a, m - 1, d).getDay()];
};

export type DadosCultoAvulso = { nome: string; data: string; horario: string };

/** Culto que acontece uma única vez, na data informada (não se repete nas outras semanas). */
export const montarCultoAvulso = ({ nome, data, horario }: DadosCultoAvulso): CultoModeloDTO => ({
  nome: nome.trim(),
  diaSemana: diaSemanaDaData(data),
  horario,
  tipo: "EXTRAORDINARIO",
  dataEspecifica: data,
  frequencia: "TODA_SEMANA",
  dataAncora: null,
  ativo: true,
  regras: [],
});
