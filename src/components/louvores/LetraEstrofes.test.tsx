import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { LetraEstrofes } from "@/components/louvores/LetraEstrofes";

describe("LetraEstrofes", () => {
  it("separa cada estrofe em um bloco próprio", () => {
    render(
      <LetraEstrofes
        texto={"Homem de guerra é Jeová\nSeu nome é temido\n\nQuem é como o Senhor\nEntre os deuses"}
        tamanhoFonte={18}
      />,
    );
    const estrofes = screen.getAllByTestId("estrofe-letra");
    expect(estrofes).toHaveLength(2);
    expect(estrofes[0]).toHaveTextContent("Homem de guerra é Jeová");
    expect(estrofes[1]).toHaveTextContent("Quem é como o Senhor");
  });

  it("várias linhas em branco seguidas contam como uma separação só", () => {
    render(<LetraEstrofes texto={"Primeira\n\n\n\nSegunda"} tamanhoFonte={18} />);
    expect(screen.getAllByTestId("estrofe-letra")).toHaveLength(2);
  });
});
