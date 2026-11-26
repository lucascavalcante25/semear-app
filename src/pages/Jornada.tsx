import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { Award, BookOpen, ChevronRight, Flag, Flame, Loader2, ShieldCheck, Trophy } from "lucide-react";
import { LayoutApp } from "@/components/layout";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { usarAutenticacao } from "@/contexts/AuthContext";
import { livrosBiblia } from "@/data/bible-books";
import { cn } from "@/lib/utils";
import {
  EVENTO_JORNADA_ATUALIZADA,
  importarLeiturasDoAparelho,
  marcarCapituloNaJornada,
  obterJornada,
} from "@/modules/jornada/api";
import type { JornadaBiblia, LivroJornada } from "@/modules/jornada/types";
import { nivelMedalha, percentualLivro, separarPorTestamento, textoSequencia } from "@/modules/jornada/utils";

const DIAS_CURTOS = ["D", "S", "T", "Q", "Q", "S", "S"];
const ABREVIACOES = new Map(livrosBiblia.map((l) => [l.id, l.abbrev]));

function Anel({ percentual, tamanho = 120 }: { percentual: number; tamanho?: number }) {
  const traco = 10;
  const raio = (tamanho - traco) / 2;
  const circ = 2 * Math.PI * raio;
  const offset = circ - (Math.min(100, percentual) / 100) * circ;
  return (
    <svg width={tamanho} height={tamanho} className="-rotate-90" aria-hidden>
      <circle cx={tamanho / 2} cy={tamanho / 2} r={raio} strokeWidth={traco} className="fill-none stroke-white/15" />
      <circle
        cx={tamanho / 2}
        cy={tamanho / 2}
        r={raio}
        strokeWidth={traco}
        strokeLinecap="round"
        strokeDasharray={circ}
        strokeDashoffset={offset}
        className="fill-none stroke-gold transition-all duration-700"
      />
    </svg>
  );
}

function Medalha({ livro, ativo, onClick }: { livro: LivroJornada; ativo: boolean; onClick: () => void }) {
  const nivel = nivelMedalha(livro);
  const pct = percentualLivro(livro);
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={ativo}
      aria-label={`${livro.nome}: ${livro.lidos} de ${livro.totalCapitulos} capítulos`}
      className={cn(
        "flex flex-col items-center gap-1 rounded-xl p-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-olive",
        ativo ? "bg-olive/10" : "hover:bg-muted/60",
      )}
    >
      <span
        className={cn(
          "relative flex h-12 w-12 items-center justify-center rounded-full text-xs font-bold",
          nivel === "concluido" && "bg-gradient-to-br from-gold to-amber-600 text-white shadow-md",
          nivel === "metade" && "bg-olive/20 text-olive-dark",
          nivel === "iniciado" && "bg-olive/10 text-olive",
          nivel === "nenhum" && "bg-muted text-muted-foreground",
        )}
        style={
          nivel === "iniciado" || nivel === "metade"
            ? { background: `conic-gradient(hsl(var(--olive)) ${pct * 3.6}deg, hsl(var(--muted)) 0deg)` }
            : undefined
        }
      >
        <span className={cn("flex h-9 w-9 items-center justify-center rounded-full", nivel !== "concluido" && "bg-background")}>
          {nivel === "concluido" ? <Award className="h-5 w-5" /> : ABREVIACOES.get(livro.id) ?? livro.id}
        </span>
      </span>
      <span className="w-full truncate text-center text-[11px] leading-tight text-muted-foreground">{livro.nome}</span>
    </button>
  );
}

export default function PaginaJornada() {
  const navigate = useNavigate();
  const { user } = usarAutenticacao();
  const [jornada, setJornada] = useState<JornadaBiblia | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [livroAberto, setLivroAberto] = useState<string | null>(null);
  const [salvando, setSalvando] = useState<string | null>(null);

  useEffect(() => {
    const controle = new AbortController();
    (async () => {
      try {
        if (user?.id) {
          const importada = await importarLeiturasDoAparelho(user.id).catch(() => null);
          if (importada) {
            setJornada(importada);
            return;
          }
        }
        setJornada(await obterJornada(controle.signal));
      } catch (e) {
        if (!controle.signal.aborted) setErro("Não foi possível carregar sua jornada agora.");
      }
    })();
    const ouvir = (e: Event) => setJornada((e as CustomEvent<JornadaBiblia>).detail);
    window.addEventListener(EVENTO_JORNADA_ATUALIZADA, ouvir);
    return () => {
      controle.abort();
      window.removeEventListener(EVENTO_JORNADA_ATUALIZADA, ouvir);
    };
  }, [user?.id]);

  const livro = useMemo(() => jornada?.livros.find((l) => l.id === livroAberto) ?? null, [jornada, livroAberto]);
  const { antigo, novo } = useMemo(() => separarPorTestamento(jornada?.livros ?? []), [jornada]);

  const alternarCapitulo = useCallback(
    async (alvo: LivroJornada, capitulo: number) => {
      const lido = !alvo.capitulosLidos.includes(capitulo);
      const chave = `${alvo.id}:${capitulo}`;
      setSalvando(chave);
      try {
        const nova = await marcarCapituloNaJornada(alvo.id, capitulo, lido);
        const antes = alvo.concluido;
        const depois = nova.livros.find((l) => l.id === alvo.id)?.concluido;
        if (!antes && depois) toast.success(`Parabéns! Você terminou ${alvo.nome} 🎉`);
      } catch {
        toast.error("Não foi possível salvar. Tente de novo.");
      } finally {
        setSalvando(null);
      }
    },
    [],
  );

  if (erro) {
    return (
      <LayoutApp>
        <Card className="border-dashed">
          <CardContent className="py-12 text-center text-muted-foreground">{erro}</CardContent>
        </Card>
      </LayoutApp>
    );
  }

  if (!jornada) {
    return (
      <LayoutApp>
        <div className="flex items-center justify-center py-24 text-muted-foreground">
          <Loader2 className="mr-3 h-6 w-6 animate-spin" /> Carregando sua jornada...
        </div>
      </LayoutApp>
    );
  }

  const { sequencia } = jornada;
  const grade = (lista: LivroJornada[]) => (
    <div className="grid grid-cols-4 gap-1 sm:grid-cols-6 md:grid-cols-8">
      {lista.map((l) => (
        <Medalha key={l.id} livro={l} ativo={l.id === livroAberto} onClick={() => setLivroAberto(l.id === livroAberto ? null : l.id)} />
      ))}
    </div>
  );

  return (
    <LayoutApp>
      <div className="mx-auto max-w-3xl space-y-5 pb-10 animate-fade-in">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-deep-blue text-deep-blue-foreground">
            <Trophy className="h-6 w-6" />
          </div>
          <div className="min-w-0 flex-1">
            <h1 className="text-xl font-bold">Minha jornada na Bíblia</h1>
            <p className="text-sm text-muted-foreground">Cada capítulo lido conta. Um passo por dia.</p>
          </div>
          <Button variant="outline" size="sm" className="gap-1.5" onClick={() => navigate("/desafios")}>
            <Flag className="h-4 w-4" /> Desafios
          </Button>
        </div>

        {/* Progresso geral */}
        <Card className="overflow-hidden border-0 bg-gradient-to-br from-deep-blue via-deep-blue to-olive text-white shadow-lg">
          <CardContent className="flex items-center gap-5 p-5">
            <div className="relative shrink-0">
              <Anel percentual={jornada.percentual} />
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-2xl font-bold">{jornada.percentual.toLocaleString("pt-BR")}%</span>
                <span className="text-[10px] uppercase tracking-wider text-white/70">da Bíblia</span>
              </div>
            </div>
            <div className="min-w-0 space-y-2">
              <p className="text-lg font-semibold leading-snug">
                {jornada.capitulosLidos.toLocaleString("pt-BR")} de {jornada.totalCapitulos.toLocaleString("pt-BR")} capítulos
              </p>
              <p className="flex items-center gap-1.5 text-sm text-white/85">
                <Award className="h-4 w-4 text-gold" /> {jornada.livrosConcluidos}{" "}
                {jornada.livrosConcluidos === 1 ? "livro concluído" : "livros concluídos"}
              </p>
              <Button size="sm" variant="secondary" className="gap-1.5" onClick={() => navigate("/biblia")}>
                <BookOpen className="h-4 w-4" /> Continuar lendo
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Sequência */}
        <Card>
          <CardContent className="space-y-4 p-5">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <Flame className={cn("h-9 w-9", sequencia.atual > 0 ? "text-orange-500" : "text-muted-foreground/40")} />
                <div>
                  <p className="text-xl font-bold leading-none">{textoSequencia(sequencia.atual)}</p>
                  <p className="mt-1 text-xs text-muted-foreground">Melhor sequência: {sequencia.melhor} dias</p>
                </div>
              </div>
              {!sequencia.ativoHoje && sequencia.atual > 0 && (
                <span className="rounded-full bg-orange-100 px-2.5 py-1 text-xs font-medium text-orange-700 dark:bg-orange-950 dark:text-orange-300">
                  Leia hoje para manter
                </span>
              )}
            </div>
            <div className="flex justify-between">
              {sequencia.ultimosSeteDias.map((d) => {
                const data = new Date(`${d.data}T12:00:00`);
                return (
                  <div key={d.data} className="flex flex-col items-center gap-1">
                    <span
                      className={cn(
                        "flex h-9 w-9 items-center justify-center rounded-full border-2 text-xs font-semibold",
                        d.ativo ? "border-orange-500 bg-orange-500 text-white" : "border-muted text-muted-foreground",
                      )}
                    >
                      {d.ativo ? <Flame className="h-4 w-4" /> : data.getDate()}
                    </span>
                    <span className="text-[10px] text-muted-foreground">{DIAS_CURTOS[data.getDay()]}</span>
                  </div>
                );
              })}
            </div>
            <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
              <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-olive" />
              {sequencia.protecaoUsada
                ? "Sua proteção desta semana já foi usada: um dia sem leitura não zerou sua sequência."
                : "Você tem 1 dia de folga protegido por semana. Perder um dia não zera a sequência."}
            </p>
          </CardContent>
        </Card>

        {/* Livros */}
        <Card>
          <CardContent className="p-4">
            <Tabs defaultValue="antigo">
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="antigo">Antigo Testamento</TabsTrigger>
                <TabsTrigger value="novo">Novo Testamento</TabsTrigger>
              </TabsList>
              <TabsContent value="antigo" className="mt-4">{grade(antigo)}</TabsContent>
              <TabsContent value="novo" className="mt-4">{grade(novo)}</TabsContent>
            </Tabs>
          </CardContent>
        </Card>

        {/* Capítulos do livro aberto */}
        {livro && (
          <Card className="animate-fade-in">
            <CardContent className="space-y-4 p-5">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-semibold">{livro.nome}</h2>
                  <p className="text-sm text-muted-foreground">
                    {livro.lidos} de {livro.totalCapitulos} capítulos · toque para marcar
                  </p>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  className="gap-1"
                  onClick={() => {
                    const proximo = Array.from({ length: livro.totalCapitulos }, (_, i) => i + 1).find(
                      (c) => !livro.capitulosLidos.includes(c),
                    );
                    navigate(`/biblia?bookId=${livro.id}&chapter=${proximo ?? 1}`);
                  }}
                >
                  Ler <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
              <div className="grid grid-cols-6 gap-2 sm:grid-cols-10">
                {Array.from({ length: livro.totalCapitulos }, (_, i) => i + 1).map((c) => {
                  const lido = livro.capitulosLidos.includes(c);
                  const ocupado = salvando === `${livro.id}:${c}`;
                  return (
                    <button
                      key={c}
                      type="button"
                      disabled={ocupado}
                      onClick={() => alternarCapitulo(livro, c)}
                      aria-pressed={lido}
                      aria-label={`Capítulo ${c} ${lido ? "lido" : "não lido"}`}
                      className={cn(
                        "flex h-10 items-center justify-center rounded-lg border text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-olive",
                        lido ? "border-olive bg-olive text-white" : "hover:bg-muted",
                        ocupado && "opacity-60",
                      )}
                    >
                      {ocupado ? <Loader2 className="h-4 w-4 animate-spin" /> : c}
                    </button>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </LayoutApp>
  );
}
