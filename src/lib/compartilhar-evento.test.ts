import { describe, it, expect } from "vitest";
import { formatarDataPorExtenso, montarTextoCompartilhamentoEvento } from "./compartilhar-evento";
import type { EventoDTO } from "@/modules/eventos/api";

describe("compartilhar evento — WhatsApp", () => {
  it("escreve a data por extenso no horário de Brasília", () => {
    // 21:30 UTC = 18:30 em Brasília
    expect(formatarDataPorExtenso("2026-11-28T21:30:00Z")).toBe("Sábado, 28 de novembro, às 18h30");
    expect(formatarDataPorExtenso("2026-12-25T22:00:00Z")).toBe("Sexta-feira, 25 de dezembro, às 19h");
    expect(formatarDataPorExtenso(null)).toBe("");
  });

  it("monta texto sem asteriscos e sem emoji", () => {
    const texto = montarTextoCompartilhamentoEvento(
      {
        id: 65101,
        titulo: "Culto de Mulheres",
        dataInicio: "2026-11-28T21:30:00Z",
        local: "Rua Pernambuco, 125, Parque Havaí, Eusébio-CE",
        inscricoesAbertas: true,
        status: "PUBLICADO",
      } as unknown as EventoDTO,
      { nomeIgreja: "Comunidade Ev. Semear" },
    );
    const linhas = texto.split("\n");
    expect(linhas[0]).toBe("Culto de Mulheres");
    expect(linhas).toContain("Sábado, 28 de novembro, às 18h30");
    expect(linhas).toContain("Comunidade Ev. Semear");
    expect(linhas).toContain("Inscrições abertas pelo app.");
    expect(texto.includes("*")).toBe(false);
    expect(/\p{Extended_Pictographic}/u.test(texto)).toBe(false);
  });
});
