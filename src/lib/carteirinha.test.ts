import { describe, it, expect } from "vitest";
import { conteudoQrCarteirinha, dataCurta, membroDesde, numeroMembro } from "./carteirinha";

describe("carteirinha", () => {
  it("formata o número do membro com 6 dígitos", () => {
    expect(numeroMembro(42)).toBe("000042");
    expect(numeroMembro("1234567")).toBe("1234567");
    expect(numeroMembro(null)).toBe("------");
  });

  it("formata datas e ano de entrada", () => {
    expect(dataCurta("2019-03-10")).toBe("10/03/2019");
    expect(dataCurta("2024-01-05T12:00:00Z")).toBe("05/01/2024");
    expect(dataCurta(null)).toBe("");
    expect(membroDesde("2015-06-01", "2024-01-01T00:00:00Z")).toBe("2015");
    expect(membroDesde(null, "2024-01-01T00:00:00Z")).toBe("2024");
    expect(membroDesde(null, null)).toBe("");
  });

  it("QR não leva dados pessoais além do número", () => {
    expect(conteudoQrCarteirinha("Igreja Semente Viva", 42)).toBe("SEMEAR:MEMBRO:000042:Igreja Semente Viva");
  });
});
