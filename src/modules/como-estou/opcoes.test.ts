import { describe, it, expect } from "vitest";
import { OPCOES_HUMOR, linkWhatsapp, pedeCuidado, respostaParaHumor } from "./opcoes";

describe("como você está — opções", () => {
  it("só triste e quero conversar chegam à liderança", () => {
    expect(OPCOES_HUMOR.filter((o) => pedeCuidado(o.valor)).map((o) => o.valor)).toEqual(["TRISTE", "QUERO_CONVERSAR"]);
  });
  it("toda opção tem uma resposta", () => {
    for (const o of OPCOES_HUMOR) expect(respostaParaHumor(o.valor).length > 0).toBe(true);
  });
  it("monta o link do WhatsApp com DDI", () => {
    expect(linkWhatsapp("(85) 99999-0000")).toBe("https://wa.me/5585999990000");
    expect(linkWhatsapp("+55 85 99999-0000")).toBe("https://wa.me/5585999990000");
    expect(linkWhatsapp("123")).toBe(null);
    expect(linkWhatsapp(null)).toBe(null);
  });
});
