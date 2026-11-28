import { describe, expect, it } from "vitest";
import type { CultoModeloDTO } from "@/modules/cultos/api";
import { aplicarFrequencia, diaSemanaDaData, frequenciaDoModelo } from "./culto-avulso";

const base: CultoModeloDTO = {
  nome: "Culto de Mulheres",
  diaSemana: "DOMINGO",
  horario: "19:00",
  tipo: "RECORRENTE",
  frequencia: "TODA_SEMANA",
  dataAncora: null,
  dataEspecifica: null,
  ativo: true,
  regras: [],
};

describe("frequência do culto", () => {
  it("descobre o dia da semana da data", () => {
    expect(diaSemanaDaData("2026-11-28")).toBe("SABADO");
    expect(diaSemanaDaData("2026-11-29")).toBe("DOMINGO");
    expect(diaSemanaDaData("2027-01-01")).toBe("SEXTA");
  });

  it("'Uma vez' vira culto de data específica", () => {
    const c = aplicarFrequencia(base, "UMA_VEZ");
    expect(c.tipo).toBe("EXTRAORDINARIO");
    expect(frequenciaDoModelo(c)).toBe("UMA_VEZ");
  });

  it("voltar para semanal limpa a data específica", () => {
    const umaVez = { ...aplicarFrequencia(base, "UMA_VEZ"), dataEspecifica: "2026-12-05" };
    const c = aplicarFrequencia(umaVez, "SEMANAS_ALTERNADAS");
    expect(c.tipo).toBe("RECORRENTE");
    expect(c.dataEspecifica).toBeNull();
    expect(frequenciaDoModelo(c)).toBe("SEMANAS_ALTERNADAS");
  });
});
