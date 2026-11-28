import { describe, expect, it } from "vitest";
import { correspondeBusca, normalizarBusca } from "./busca-texto";

describe("busca livre", () => {
  it("ignora acento, maiúscula e pontuação", () => {
    expect(normalizarBusca("Ó Senhor, Tu És Fiel!")).toBe("o senhor tu es fiel");
    expect(normalizarBusca("Coração Igual ao Teu")).toBe("coracao igual ao teu");
  });

  it("encontra louvor digitado sem acento", () => {
    expect(correspondeBusca("coracao igual", "Coração Igual ao Teu", "Diante do Trono")).toBe(true);
    expect(correspondeBusca("GRANDE E O SENHOR", "Grande é o Senhor")).toBe(true);
    expect(correspondeBusca("ja nao sou", "Já Não Sou Eu", null)).toBe(true);
  });

  it("aceita palavras em qualquer ordem e em campos diferentes", () => {
    expect(correspondeBusca("aline rendido", "Rendido Estou", "Aline Barros")).toBe(true);
  });

  it("não encontra quando falta alguma palavra", () => {
    expect(correspondeBusca("rendido fernandinho", "Rendido Estou", "Aline Barros")).toBe(false);
  });

  it("busca vazia mostra tudo", () => {
    expect(correspondeBusca("  ", "Qualquer")).toBe(true);
  });
});
