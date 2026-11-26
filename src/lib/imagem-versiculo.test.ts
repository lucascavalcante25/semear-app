import { describe, it, expect } from "vitest";
import { ajustarTexto, quebrarLinhas, textoParaImagem, TEMAS_IMAGEM } from "./imagem-versiculo";

// Medida falsa: cada caractere ocupa `tamanho/2` pixels.
const medirCom = (tamanho: number) => (s: string) => s.length * (tamanho / 2);

describe("imagem do versículo — layout", () => {
  it("quebra o texto nas palavras sem passar da largura", () => {
    const linhas = quebrarLinhas("O Senhor é o meu pastor e nada me faltará", 100, (s) => s.length * 10);
    expect(linhas).toEqual(["O Senhor é", "o meu", "pastor e", "nada me", "faltará"]);
    for (const l of linhas) expect(l.length * 10 <= 100).toBe(true);
  });

  it("palavra maior que a linha fica sozinha em vez de sumir", () => {
    expect(quebrarLinhas("a extraordinariamente b", 50, (s) => s.length * 10)).toEqual(["a", "extraordinariamente", "b"]);
  });

  it("texto curto usa a maior fonte; texto longo diminui até caber", () => {
    const curto = ajustarTexto("Jesus chorou.", 860, 640, medirCom);
    expect(curto.tamanho).toBe(72);
    const longo = ajustarTexto("palavra ".repeat(160).trim(), 860, 640, medirCom);
    expect(longo.tamanho < 72).toBe(true);
    expect(longo.linhas.length * longo.alturaLinha <= 640 || longo.tamanho === 30).toBe(true);
  });

  it("monta o texto sem números de verso e com aspas", () => {
    expect(textoParaImagem([{ verse: 1, text: "No princípio " }, { verse: 2, text: "era o Verbo." }])).toBe(
      "“No princípio era o Verbo.”",
    );
  });

  it("todos os temas têm cores definidas", () => {
    for (const t of TEMAS_IMAGEM) {
      expect(Boolean(t.fundo[0] && t.fundo[1] && t.texto && t.destaque)).toBe(true);
    }
  });
});
