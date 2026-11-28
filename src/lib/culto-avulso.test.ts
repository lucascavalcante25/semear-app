import { describe, expect, it } from "vitest";
import { diaSemanaDaData, montarCultoAvulso } from "./culto-avulso";

describe("culto avulso", () => {
  it("descobre o dia da semana da data", () => {
    expect(diaSemanaDaData("2026-11-28")).toBe("SABADO");
    expect(diaSemanaDaData("2026-11-29")).toBe("DOMINGO");
    expect(diaSemanaDaData("2027-01-01")).toBe("SEXTA");
  });

  it("monta culto de data única, sem recorrência", () => {
    const c = montarCultoAvulso({ nome: "  Culto de Mulheres ", data: "2026-12-05", horario: "18:30" });
    expect(c.nome).toBe("Culto de Mulheres");
    expect(c.tipo).toBe("EXTRAORDINARIO");
    expect(c.dataEspecifica).toBe("2026-12-05");
    expect(c.diaSemana).toBe("SABADO");
    expect(c.horario).toBe("18:30");
    expect(c.ativo).toBe(true);
  });
});
