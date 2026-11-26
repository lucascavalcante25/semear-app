import { describe, it, expect } from "vitest";
import { crcValido, gerarPayloadPix, normalizarChavePix, normalizarTxid } from "./pix-payload";

describe("pix — chave", () => {
  it("normaliza cada tipo de chave", () => {
    expect(normalizarChavePix("123.456.789-09", "CPF")).toBe("12345678909");
    expect(normalizarChavePix("12.345.678/0001-90", "CNPJ")).toBe("12345678000190");
    expect(normalizarChavePix("(85) 99999-1234", "TELEFONE")).toBe("+5585999991234");
    expect(normalizarChavePix("+55 85 99999-1234", "TELEFONE")).toBe("+5585999991234");
    expect(normalizarChavePix(" Igreja@Exemplo.com ", "EMAIL")).toBe("igreja@exemplo.com");
  });

  it("não destrói a chave aleatória (antes virava só os dígitos)", () => {
    const evp = "123e4567-e89b-12d3-a456-426614174000";
    expect(normalizarChavePix(evp, "CHAVE_ALEATORIA")).toBe(evp);
    expect(normalizarChavePix(evp)).toBe(evp);
  });
});

describe("pix — BR Code", () => {
  const base = { chavePix: "igreja@exemplo.com", tipoChavePix: "EMAIL", nomeTitular: "Igreja Semente Viva", cidade: "Fortaleza" };

  it("gera código com CRC válido e campos obrigatórios", () => {
    const p = gerarPayloadPix(base);
    expect(crcValido(p)).toBe(true);
    expect(p.startsWith("000201")).toBe(true);
    expect(p).toContain("0014br.gov.bcb.pix");
    expect(p).toContain("0118igreja@exemplo.com");
    expect(p).toContain("5303986");
    expect(p).toContain("5802BR");
    expect(p).toContain("5919IGREJA SEMENTE VIVA");
    expect(p).toContain("6009FORTALEZA");
    expect(p).toContain("62070503***");
  });

  it("inclui valor e identificador da campanha", () => {
    const p = gerarPayloadPix({ ...base, valor: 50, txid: "REFORMA-2026" });
    expect(p).toContain("540550.00");
    expect(p).toContain("0511REFORMA2026");
    expect(crcValido(p)).toBe(true);
  });

  it("ignora valor zero e limita o txid a 25 caracteres", () => {
    expect(gerarPayloadPix({ ...base, valor: 0 })).not.toContain("5404");
    expect(normalizarTxid("A".repeat(40))).toHaveLength(25);
    expect(normalizarTxid("")).toBe("***");
  });

  it("detecta CRC adulterado", () => {
    const p = gerarPayloadPix(base);
    expect(crcValido(p.slice(0, -1) + (p.endsWith("0") ? "1" : "0"))).toBe(false);
  });
});
