import { describe, it, expect } from "vitest";
import type { LeituraCapitulo } from "@/modules/bible/types";
import { leiturasParaImportar, nivelMedalha, percentualLivro, separarPorTestamento, textoSequencia } from "./utils";
import type { LivroJornada } from "./types";

const livro = (id: string, testamento: LivroJornada["testamento"], lidos: number, total: number): LivroJornada => ({
  id,
  nome: id,
  testamento,
  totalCapitulos: total,
  lidos,
  concluido: lidos === total,
  capitulosLidos: [],
});

describe("jornada — medalhas e progresso", () => {
  it("classifica a medalha pelo quanto do livro foi lido", () => {
    expect(nivelMedalha({ lidos: 0, totalCapitulos: 4 })).toBe("nenhum");
    expect(nivelMedalha({ lidos: 1, totalCapitulos: 4 })).toBe("iniciado");
    expect(nivelMedalha({ lidos: 2, totalCapitulos: 4 })).toBe("metade");
    expect(nivelMedalha({ lidos: 4, totalCapitulos: 4 })).toBe("concluido");
    expect(nivelMedalha({ lidos: 3, totalCapitulos: 0 })).toBe("nenhum");
  });

  it("calcula o percentual do livro sem passar de 100", () => {
    expect(percentualLivro({ lidos: 75, totalCapitulos: 150 })).toBe(50);
    expect(percentualLivro({ lidos: 10, totalCapitulos: 4 })).toBe(100);
    expect(percentualLivro({ lidos: 1, totalCapitulos: 0 })).toBe(0);
  });

  it("separa os livros por testamento", () => {
    const { antigo, novo } = separarPorTestamento([livro("gn", "ANTIGO", 0, 50), livro("mt", "NOVO", 0, 28)]);
    expect(antigo.map((l) => l.id)).toEqual(["gn"]);
    expect(novo.map((l) => l.id)).toEqual(["mt"]);
  });

  it("escreve a sequência no singular e no plural", () => {
    expect(textoSequencia(0)).toBe("Comece hoje");
    expect(textoSequencia(1)).toBe("1 dia seguido");
    expect(textoSequencia(12)).toBe("12 dias seguidos");
  });
});

describe("jornada — importação das leituras do aparelho", () => {
  const leitura = (bookId: string, chapter: number, version: string): LeituraCapitulo => ({
    id: `${bookId}${chapter}${version}`,
    userId: "1",
    bookId,
    bookName: bookId,
    chapter,
    version,
    lidoEm: "2026-11-20T10:00:00Z",
  });

  it("junta o mesmo capítulo lido em versões diferentes", () => {
    const r = leiturasParaImportar([leitura("sl", 23, "blivre"), leitura("sl", 23, "bpm"), leitura("jo2", 3, "blivre")]);
    expect(r).toEqual([
      { livro: "sl", capitulo: 23, lidoEm: "2026-11-20T10:00:00Z" },
      { livro: "jo2", capitulo: 3, lidoEm: "2026-11-20T10:00:00Z" },
    ]);
  });
});
