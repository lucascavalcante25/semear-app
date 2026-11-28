import type { CultoModeloDTO } from "@/modules/cultos/api";
import type { DiaSemanaCulto } from "@/modules/escalas/automacao-api";

const DIA_POR_INDICE: DiaSemanaCulto[] = ["DOMINGO", "SEGUNDA", "TERCA", "QUARTA", "QUINTA", "SEXTA", "SABADO"];

/** Dia da semana de uma data "yyyy-mm-dd", calculado no calendário local (sem desvio de fuso). */
export const diaSemanaDaData = (iso: string): DiaSemanaCulto => {
  const [a, m, d] = iso.split("-").map(Number);
  return DIA_POR_INDICE[new Date(a, m - 1, d).getDay()];
};

/**
 * Opção única de frequência mostrada no cadastro. "Uma vez" corresponde ao culto
 * EXTRAORDINARIO do backend (acontece só na data informada).
 */
export type OpcaoFrequencia = "TODA_SEMANA" | "SEMANAS_ALTERNADAS" | "UMA_VEZ";

export const LABEL_OPCAO_FREQUENCIA: Record<OpcaoFrequencia, string> = {
  TODA_SEMANA: "Toda semana",
  SEMANAS_ALTERNADAS: "Semanas alternadas",
  UMA_VEZ: "Uma vez (data específica)",
};

export const frequenciaDoModelo = (c: Pick<CultoModeloDTO, "tipo" | "frequencia">): OpcaoFrequencia =>
  c.tipo === "EXTRAORDINARIO" ? "UMA_VEZ" : (c.frequencia ?? "TODA_SEMANA");

export const aplicarFrequencia = (c: CultoModeloDTO, opcao: OpcaoFrequencia): CultoModeloDTO => {
  if (opcao === "UMA_VEZ") {
    return { ...c, tipo: "EXTRAORDINARIO", frequencia: "TODA_SEMANA", dataAncora: null };
  }
  return {
    ...c,
    tipo: "RECORRENTE",
    frequencia: opcao,
    dataEspecifica: null,
    dataAncora: opcao === "SEMANAS_ALTERNADAS" ? (c.dataAncora ?? null) : null,
  };
};
