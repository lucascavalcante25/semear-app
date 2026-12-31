import { describe, expect, it } from "vitest";
import {
  BOTAO_PARADO,
  classificar,
  completarOrdem,
  contarEquipes,
  errou,
  liberar,
  mostrarQuizNoMenu,
  novaPergunta,
  tocar,
} from "./quiz-biblico";

const diferenca = (ordem: number[]) => {
  const c = contarEquipes(ordem);
  return Math.max(...c) - Math.min(...c);
};

describe("sorteio", () => {
  it("divide igualmente, com no máximo 1 de diferença, em qualquer momento", () => {
    for (let total = 1; total <= 130; total++) {
      const ordem = completarOrdem([], total);
      expect(ordem).toHaveLength(total);
      for (let i = 1; i <= total; i++) expect(diferenca(ordem.slice(0, i))).toBeLessThanOrEqual(1);
    }
  });

  it("aceita gente que chega depois sem mudar quem já foi sorteado", () => {
    const antes = completarOrdem([], 41);
    const depois = completarOrdem(antes, 47);
    expect(depois.slice(0, 41)).toEqual(antes);
    expect(diferenca(depois)).toBeLessThanOrEqual(1);
  });
});

describe("botão", () => {
  it("vence quem toca primeiro e mostra a diferença", () => {
    let e = tocar(novaPergunta(false, 100), 1, 500);
    e = tocar(e, 0, 542);
    expect(e).toMatchObject({ fase: "venceu", vencedor: 1, diferencaMs: 42 });
  });

  it("acusa empate no mesmo instante", () => {
    expect(tocar(tocar(novaPergunta(false, 0), 0, 10), 1, 10).fase).toBe("empate");
  });

  it("quem queima não pode vencer", () => {
    let e = tocar(novaPergunta(true, 0), 0, 5);
    e = tocar(liberar(e, 10), 0, 20);
    expect(e.fase).toBe("valendo");
    expect(tocar(e, 1, 30)).toMatchObject({ fase: "venceu", vencedor: 1 });
  });

  it("passa a vez quando erra e ignora toques com a rodada parada", () => {
    expect(errou(tocar(novaPergunta(false, 0), 0, 1))).toMatchObject({ fase: "passou", vencedor: 1 });
    expect(tocar(BOTAO_PARADO, 0, 1)).toBe(BOTAO_PARADO);
  });
});

describe("placar", () => {
  it("classifica e divide a posição no empate", () => {
    const r = classificar([
      { equipe: 2, hora: "" },
      { equipe: 0, hora: "" },
      { equipe: 2, hora: "" },
      { equipe: 3, hora: "" },
    ]);
    expect(r.map((x) => [x.equipe, x.pontos, x.posicao])).toEqual([[2, 2, 1], [0, 1, 2], [3, 1, 2], [1, 0, 4]]);
  });
});

describe("menu", () => {
  it("aparece só para a liderança da Semear", () => {
    expect(mostrarQuizNoMenu({ role: "pastor" }, "Comunidade Evangélica Semear")).toBe(true);
    expect(mostrarQuizNoMenu({ role: "membro" }, "Semear")).toBe(false);
    expect(mostrarQuizNoMenu({ role: "pastor" }, "Outra Igreja")).toBe(false);
  });
});
