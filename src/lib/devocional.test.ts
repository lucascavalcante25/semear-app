import { describe, it, expect } from "vitest";
import {
  alternar,
  calcularSequencia,
  minutosDeLeitura,
  normalizarTextoDevocional,
  paragrafosDevocional,
  ultimosSeteDias,
} from "./devocional";

describe("devocional — texto", () => {
  it("troca \\n literal por quebra de linha de verdade", () => {
    expect(normalizarTextoDevocional("Um.\\n\\nDois.\\nTrês.")).toBe("Um.\n\nDois.\nTrês.");
    expect(normalizarTextoDevocional("  A  \r\n\n\n\nB ")).toBe("A\n\nB");
    expect(normalizarTextoDevocional(null)).toBe("");
  });

  it("divide em parágrafos por linha em branco, ou por linha simples se não houver", () => {
    expect(paragrafosDevocional("A\\n\\nB")).toEqual(["A", "B"]);
    expect(paragrafosDevocional("A\nB")).toEqual(["A", "B"]);
    expect(paragrafosDevocional("")).toEqual([]);
  });

  it("estima ao menos 1 minuto de leitura", () => {
    expect(minutosDeLeitura("poucas palavras")).toBe(1);
    expect(minutosDeLeitura(Array(600).fill("palavra").join(" "))).toBe(3);
  });
});

describe("devocional — progresso local", () => {
  const hoje = new Date(2026, 10, 26);

  it("alterna itens da lista", () => {
    expect(alternar(["a"], "b")).toEqual(["a", "b"]);
    expect(alternar(["a", "b"], "a")).toEqual(["b"]);
  });

  it("conta a sequência até ontem se hoje ainda não leu", () => {
    expect(calcularSequencia(["2026-11-25", "2026-11-24"], hoje)).toBe(2);
    expect(calcularSequencia(["2026-11-26", "2026-11-25"], hoje)).toBe(2);
    expect(calcularSequencia(["2026-11-23"], hoje)).toBe(0);
  });

  it("monta os últimos 7 dias terminando hoje", () => {
    const dias = ultimosSeteDias(["2026-11-26"], hoje);
    expect(dias).toHaveLength(7);
    expect(dias[6].iso).toBe("2026-11-26");
    expect(dias[6].lido).toBe(true);
    expect(dias[0].iso).toBe("2026-11-20");
  });
});
