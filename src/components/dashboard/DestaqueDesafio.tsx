import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ChevronRight, Flag, Users } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { usarAutenticacao } from "@/contexts/AuthContext";
import { canAccess } from "@/auth/permissions";
import { listarDesafios } from "@/modules/desafios/api";
import { escolherDesafioEmDestaque } from "@/modules/desafios/modelos";
import type { DesafioLeitura } from "@/modules/desafios/types";

export function DestaqueDesafio() {
  const navigate = useNavigate();
  const { user } = usarAutenticacao();
  const podeVer = canAccess(user, "/desafios");
  const [desafio, setDesafio] = useState<DesafioLeitura | null>(null);

  useEffect(() => {
    if (!podeVer) return;
    const controle = new AbortController();
    listarDesafios(controle.signal)
      .then((lista) => setDesafio(escolherDesafioEmDestaque(lista)))
      .catch(() => setDesafio(null));
    return () => controle.abort();
  }, [podeVer]);

  if (!desafio) return null;

  const valor = desafio.participo ? desafio.meuPercentual : desafio.percentualIgreja;
  return (
    <Card
      role="button"
      tabIndex={0}
      onClick={() => navigate("/desafios")}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          navigate("/desafios");
        }
      }}
      className="cursor-pointer border-gold/40 transition-colors hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
    >
      <CardContent className="space-y-3 p-4">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            <Flag className="h-4 w-4 text-gold" /> Desafio da igreja
          </span>
          <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
            <Users className="h-3.5 w-3.5" /> {desafio.participantes}
          </span>
        </div>
        <p className="font-semibold leading-snug">{desafio.titulo}</p>
        <Progress value={valor} className="h-2 [&>div]:bg-gold" />
        <div className="flex items-center justify-between text-sm">
          <span className="text-muted-foreground">
            {desafio.participo
              ? `Você: ${desafio.meusCapitulos} de ${desafio.totalCapitulos} capítulos`
              : `A igreja já leu ${desafio.capitulosLidosIgreja} capítulos`}
          </span>
          <span className="inline-flex items-center font-semibold text-olive">
            {desafio.participo ? "Ver" : "Participar"} <ChevronRight className="h-4 w-4" />
          </span>
        </div>
      </CardContent>
    </Card>
  );
}
