import { agruparEstrofesLetra } from "@/lib/cifra-linhas";

type Props = {
  texto: string;
  tamanhoFonte: number;
};

/** Exibe a letra com um bloco por estrofe e espaço claro entre elas. */
export function LetraEstrofes({ texto, tamanhoFonte }: Props) {
  const estrofes = agruparEstrofesLetra(texto.split("\n"));

  return (
    <div
      className="flex flex-col gap-[1.4em] leading-[1.75] tracking-wide text-[#f3f3f3]"
      style={{ fontSize: `${tamanhoFonte}px` }}
    >
      {estrofes.map((estrofe, ei) => (
        <div key={ei} data-testid="estrofe-letra" className="flex flex-col">
          {estrofe.map((linha, li) => (
            <p key={li} className="whitespace-pre-wrap break-words">
              {linha}
            </p>
          ))}
        </div>
      ))}
    </div>
  );
}
