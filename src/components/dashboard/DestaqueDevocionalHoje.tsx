import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { BookMarked, CheckCircle2, ChevronRight, Flame } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { requisicaoApi } from "@/modules/api/client";
import { EVENTO_JORNADA_ATUALIZADA, obterJornada } from "@/modules/jornada/api";
import type { JornadaBiblia } from "@/modules/jornada/types";
import { usarAutenticacao } from "@/contexts/AuthContext";
import { canAccess } from "@/auth/permissions";
import { cn } from "@/lib/utils";
import {
  calcularSequencia,
  dataIsoLocal,
  lerProgresso,
  minutosDeLeitura,
  paragrafosDevocional,
} from "@/lib/devocional";

type DevocionalHoje = {
  titulo: string;
  conteudo: string;
  versiculoBase?: string;
  dataPublicacao: string;
};

/** Cartão do Início que leva ao devocional do dia e mostra a sequência de leitura. */
export function DestaqueDevocionalHoje() {
  const navigate = useNavigate();
  const { user } = usarAutenticacao();
  const podeVer = canAccess(user, "/devocionais");
  const [devocional, setDevocional] = useState<DevocionalHoje | null>(null);
  const [progresso, setProgresso] = useState(() => lerProgresso(user?.id));
  const [sequenciaServidor, setSequenciaServidor] = useState<number | null>(null);

  useEffect(() => {
    if (!podeVer) return;
    const controle = new AbortController();
    obterJornada(controle.signal)
      .then((j) => setSequenciaServidor(j.sequencia.atual))
      .catch(() => setSequenciaServidor(null));
    const ouvir = (e: Event) => setSequenciaServidor((e as CustomEvent<JornadaBiblia>).detail.sequencia.atual);
    window.addEventListener(EVENTO_JORNADA_ATUALIZADA, ouvir);
    return () => {
      controle.abort();
      window.removeEventListener(EVENTO_JORNADA_ATUALIZADA, ouvir);
    };
  }, [podeVer, user?.id]);

  useEffect(() => {
    if (!podeVer) return;
    const controle = new AbortController();
    requisicaoApi<DevocionalHoje | undefined>("/api/devocionais/hoje", { auth: true, signal: controle.signal })
      .then((d) => setDevocional(d ?? null))
      .catch(() => setDevocional(null));
    return () => controle.abort();
  }, [podeVer]);

  useEffect(() => {
    const recarregar = () => setProgresso(lerProgresso(user?.id));
    recarregar();
    window.addEventListener("semear:devocional-progresso", recarregar);
    window.addEventListener("storage", recarregar);
    return () => {
      window.removeEventListener("semear:devocional-progresso", recarregar);
      window.removeEventListener("storage", recarregar);
    };
  }, [user?.id]);

  if (!podeVer || !devocional) return null;

  const lidoHoje = progresso.lidos.includes(devocional.dataPublicacao || dataIsoLocal());
  const sequencia = sequenciaServidor ?? calcularSequencia(progresso.lidos);
  const paragrafos = paragrafosDevocional(devocional.conteudo);
  const resumo = paragrafos[0] ?? "";
  const minutos = minutosDeLeitura(paragrafos.join(" "));

  return (
    <Card
      role="button"
      tabIndex={0}
      onClick={() => navigate("/devocionais")}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          navigate("/devocionais");
        }
      }}
      className="group cursor-pointer overflow-hidden border-0 bg-gradient-to-br from-deep-blue to-olive text-white shadow-md transition-transform hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
    >
      <CardContent className="p-5">
        <div className="flex items-center justify-between gap-3">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-white/80">
            <BookMarked className="h-4 w-4" /> Devocional de hoje
          </span>
          <span
            className={cn(
              "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold",
              sequencia > 0 ? "bg-orange-500/90" : "bg-white/15",
            )}
            title="Dias seguidos de leitura"
          >
            <Flame className="h-3.5 w-3.5" /> {sequencia}
          </span>
        </div>

        <h3 className="mt-3 text-lg font-semibold leading-snug">{devocional.titulo}</h3>
        {devocional.versiculoBase && <p className="mt-0.5 text-xs text-white/75">{devocional.versiculoBase}</p>}
        {resumo && <p className="mt-2 line-clamp-2 text-sm text-white/90">{resumo}</p>}

        <div className="mt-4 flex items-center justify-between text-sm">
          {lidoHoje ? (
            <span className="inline-flex items-center gap-1.5 font-medium text-green-200">
              <CheckCircle2 className="h-4 w-4" /> Leitura concluída
            </span>
          ) : (
            <span className="text-white/80">{minutos} min de leitura</span>
          )}
          <span className="inline-flex items-center gap-0.5 font-semibold">
            {lidoHoje ? "Reler" : "Ler agora"}
            <ChevronRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
          </span>
        </div>
      </CardContent>
    </Card>
  );
}
