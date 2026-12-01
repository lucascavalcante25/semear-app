import { UserCheck } from "lucide-react";
import { DropdownMenuItem, DropdownMenuSeparator } from "@/components/ui/dropdown-menu";
import { abrirCompletarCadastro, useCadastroIncompleto } from "@/hooks/use-cadastro-incompleto";

/** Fica no sininho enquanto o cadastro do membro não estiver completo. */
export function LembreteCadastroSininho() {
  const { resumo, aplicavel } = useCadastroIncompleto();
  if (!aplicavel || !resumo || resumo.completo) return null;

  return (
    <>
      <DropdownMenuItem
        className="flex cursor-pointer flex-col items-start gap-1 bg-olive-light/30 focus:bg-olive-light/40"
        onClick={abrirCompletarCadastro}
      >
        <span className="flex items-center gap-2 text-sm font-medium">
          <UserCheck className="h-4 w-4 text-olive-dark" />
          Complete seu cadastro ({resumo.percentual}%)
        </span>
        <span className="text-xs text-muted-foreground">
          {resumo.faltando.length === 1 ? "Falta 1 etapa rápida." : `Faltam ${resumo.faltando.length} etapas rápidas.`}
        </span>
      </DropdownMenuItem>
      <DropdownMenuSeparator />
    </>
  );
}
