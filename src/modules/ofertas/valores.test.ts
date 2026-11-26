import { describe, it, expect } from "vitest";
import { lerValorEmReais } from "./valores";

describe("ofertas — valor digitado", () => {
  it("entende o formato brasileiro e o com ponto", () => {
    expect(lerValorEmReais("1.234,56")).toBe(1234.56);
    expect(lerValorEmReais("R$ 50")).toBe(50);
    expect(lerValorEmReais("10,5")).toBe(10.5);
    expect(lerValorEmReais("99.90")).toBe(99.9);
  });
  it("recusa vazio, negativo e texto", () => {
    expect(lerValorEmReais("")).toBe(null);
    expect(lerValorEmReais("-3")).toBe(null);
    expect(lerValorEmReais("abc")).toBe(null);
  });
});
