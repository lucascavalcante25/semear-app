import { describe, it, expect } from "vitest";
import { dimensoesReduzidas } from "./reduzir-imagem";

describe("reduzir imagem", () => {
  it("mantém a proporção e não corta", () => {
    expect(dimensoesReduzidas(3000, 4000, 1600)).toEqual({ largura: 1200, altura: 1600 });
    expect(dimensoesReduzidas(4000, 1750, 1600)).toEqual({ largura: 1600, altura: 700 });
  });
  it("não aumenta imagem pequena", () => {
    expect(dimensoesReduzidas(800, 600, 1600)).toEqual({ largura: 800, altura: 600 });
  });
});
