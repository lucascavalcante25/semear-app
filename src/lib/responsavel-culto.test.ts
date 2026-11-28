import { describe, expect, it } from "vitest";
import { nomeLivreDisponivel, paraPayloadResponsavel } from "./responsavel-culto";

describe("responsável de culto sem cadastro", () => {
  it("aceita nome digitado que não está na lista", () => {
    expect(nomeLivreDisponivel("  Joana   Lima ", ["Francisco Wladson"])).toBe("Joana Lima");
  });

  it("não oferece nome igual ao de um membro (ignora acento e maiúscula)", () => {
    expect(nomeLivreDisponivel("francisco wladson", ["Francisco Wladson"])).toBeNull();
    expect(nomeLivreDisponivel("Jose", ["José"])).toBeNull();
  });

  it("vazio não vale", () => {
    expect(nomeLivreDisponivel("   ", [])).toBeNull();
  });

  it("monta o payload por id ou por nome", () => {
    expect(paraPayloadResponsavel({ papel: "PORTARIA", userId: 7, nome: "Ana" })).toEqual({ papel: "PORTARIA", userId: 7 });
    expect(paraPayloadResponsavel({ papel: "RECEPCAO", userId: null, nome: " Joana " })).toEqual({
      papel: "RECEPCAO",
      userId: null,
      nome: "Joana",
    });
  });
});
