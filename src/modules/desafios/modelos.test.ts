import { describe, it, expect } from "vitest";
import { livrosBiblia } from "@/data/bible-books";
import { MODELOS_DESAFIO, capitulosPorDia, dataFimPara, escolherDesafioEmDestaque, totalCapitulos } from "./modelos";
import type { DesafioLeitura } from "./types";

describe("desafios — modelos prontos", () => {
  const idsValidos = new Set(livrosBiblia.map((l) => l.id));

  it("só usam livros que existem", () => {
    for (const m of MODELOS_DESAFIO) {
      for (const id of m.livros) expect(idsValidos.has(id)).toBe(true);
    }
  });

  it("Bíblia em 1 ano tem os 66 livros e 1189 capítulos", () => {
    const biblia = MODELOS_DESAFIO.find((m) => m.id === "biblia-365")!;
    expect(biblia.livros).toHaveLength(66);
    expect(totalCapitulos(biblia.livros)).toBe(1189);
    expect(capitulosPorDia(biblia.livros, 365)).toBe(4);
  });

  it("João em 21 dias dá um capítulo por dia", () => {
    expect(capitulosPorDia(["jo2"], 21)).toBe(1);
  });
});

describe("desafios — datas", () => {
  it("o último dia é inclusivo", () => {
    expect(dataFimPara("2026-12-01", 21)).toBe("2026-12-21");
    expect(dataFimPara("2026-12-20", 31)).toBe("2027-01-19");
    expect(dataFimPara("2026-12-01", 1)).toBe("2026-12-01");
  });
});

describe("desafios — destaque no Início", () => {
  const d = (id: number, situacao: DesafioLeitura["situacao"], participo: boolean) =>
    ({ id, situacao, participo }) as DesafioLeitura;

  it("prefere o desafio em andamento em que o usuário participa", () => {
    expect(escolherDesafioEmDestaque([d(1, "EM_ANDAMENTO", false), d(2, "EM_ANDAMENTO", true)])?.id).toBe(2);
  });
  it("mostra um em andamento mesmo sem participar, para convidar", () => {
    expect(escolherDesafioEmDestaque([d(1, "EM_BREVE", true), d(3, "EM_ANDAMENTO", false)])?.id).toBe(3);
  });
  it("não mostra nada sem desafio em andamento", () => {
    expect(escolherDesafioEmDestaque([d(1, "ENCERRADO", true)])).toBe(null);
  });
});
