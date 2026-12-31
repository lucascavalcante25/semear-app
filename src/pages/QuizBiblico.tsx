import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Link, Navigate, useParams } from "react-router-dom";
import { Hand, Shuffle, Trophy, Undo2, X } from "lucide-react";
import { LayoutApp } from "@/components/layout";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import {
  BOTAO_PARADO,
  EQUIPES,
  VALORES_PONTOS,
  classificar,
  completarOrdem,
  contarEquipes,
  errou,
  liberar,
  novaPergunta,
  somarPontos,
  tocar,
  type EstadoBotao,
  type Lado,
  type Lance,
} from "@/lib/quiz-biblico";

const TELAS = [
  { id: "sorteio", rotulo: "Sorteio", icone: Shuffle },
  { id: "botao", rotulo: "Botão", icone: Hand },
  { id: "placar", rotulo: "Placar", icone: Trophy },
] as const;

/** Estado salvo neste aparelho: sobrevive a recarregar a página no meio da brincadeira. */
function useSalvo<T>(chave: string, inicial: T) {
  const [valor, setValor] = useState<T>(() => {
    try {
      const salvo = localStorage.getItem(chave);
      return salvo ? (JSON.parse(salvo) as T) : inicial;
    } catch {
      return inicial;
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem(chave, JSON.stringify(valor));
    } catch {
      /* sem armazenamento: segue só na memória */
    }
  }, [chave, valor]);
  return [valor, setValor] as const;
}

let audio: AudioContext | null = null;
function prepararSom() {
  try {
    audio = audio ?? new AudioContext();
    void audio.resume();
  } catch {
    /* aparelho sem áudio */
  }
}
function apitar(frequencia: number, duracao: number, tipo: OscillatorType = "square") {
  if (!audio) return;
  const o = audio.createOscillator();
  const g = audio.createGain();
  o.type = tipo;
  o.frequency.value = frequencia;
  g.gain.setValueAtTime(0.35, audio.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + duracao);
  o.connect(g).connect(audio.destination);
  o.start();
  o.stop(audio.currentTime + duracao);
}

/** Cobre o app inteiro (topo e menus) e mantém a tela do celular acesa. */
function TelaCheia({ children, className, style }: { children: ReactNode; className?: string; style?: React.CSSProperties }) {
  useEffect(() => {
    let trava: WakeLockSentinel | undefined;
    let ativo = true;
    const acender = async () => {
      try {
        if (document.hidden) return;
        const nova = await navigator.wakeLock.request("screen");
        if (ativo) trava = nova;
        else void nova.release();
      } catch {
        /* sem suporte */
      }
    };
    void acender();
    document.addEventListener("visibilitychange", acender);
    const rolagem = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      ativo = false;
      void trava?.release();
      document.removeEventListener("visibilitychange", acender);
      document.body.style.overflow = rolagem;
    };
  }, []);
  return createPortal(
    <div
      className={cn(
        "fixed inset-0 z-[100] flex select-none flex-col overflow-auto overscroll-none",
        "pb-[env(safe-area-inset-bottom,0px)] pt-[env(safe-area-inset-top,0px)]",
        className,
      )}
      style={style}
      onContextMenu={(e) => e.preventDefault()}
    >
      {children}
    </div>,
    document.body,
  );
}

function Confirmar(props: { aberto: boolean; titulo: string; texto: string; acao: string; onSim: () => void; onNao: () => void }) {
  return (
    <Dialog open={props.aberto} onOpenChange={(v) => !v && props.onNao()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{props.titulo}</DialogTitle>
          <DialogDescription>{props.texto}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={props.onNao}>
            Cancelar
          </Button>
          <Button variant="destructive" onClick={props.onSim}>
            {props.acao}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* ---------- sorteio ---------- */

function Sorteio() {
  const [sorteio, setSorteio] = useSalvo<{ ordem: number[]; feitos: number }>("semear.quiz.sorteio", { ordem: [], feitos: 0 });
  const [quantidade, setQuantidade] = useState("");
  const [aberto, setAberto] = useState(false);
  const [confirmar, setConfirmar] = useState(false);
  const [fase, setFase] = useState<"toque" | "girando" | "revelado">("toque");
  const [giro, setGiro] = useState(0);
  const { ordem, feitos } = sorteio;
  const contagem = contarEquipes(ordem.slice(0, feitos));
  const terminou = ordem.length > 0 && feitos >= ordem.length;
  const numero = Number(quantidade);
  const valido = Number.isInteger(numero) && numero >= 4 && numero <= 500;

  useEffect(() => {
    if (fase !== "girando") return;
    const rapido = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const troca = window.setInterval(() => {
      setGiro((g) => (g + 1) % EQUIPES.length);
      apitar(330, 0.06, "triangle");
    }, 120);
    const fim = window.setTimeout(() => {
      setFase("revelado");
      apitar(660, 0.25, "triangle");
      window.setTimeout(() => apitar(880, 0.6, "triangle"), 160);
    }, rapido ? 150 : 1600);
    return () => {
      window.clearInterval(troca);
      window.clearTimeout(fim);
    };
  }, [fase]);

  const abrir = () => {
    prepararSom();
    setFase("toque");
    setAberto(true);
  };
  const sortear = () => {
    if (fase !== "toque" || terminou) return;
    prepararSom();
    setSorteio((s) => ({ ...s, feitos: s.feitos + 1 }));
    setFase("girando");
  };
  const maisUma = () => setSorteio((s) => ({ ...s, ordem: completarOrdem(s.ordem, s.ordem.length + 1) }));

  const equipe = EQUIPES[ordem[feitos - 1] ?? 0];
  const naTela = fase === "girando" ? EQUIPES[giro] : equipe;

  return (
    <>
      {ordem.length === 0 ? (
        <Card>
          <CardContent className="space-y-4 p-5">
            <div className="space-y-2">
              <Label htmlFor="quiz-pessoas">Quantas pessoas vão participar?</Label>
              <Input
                id="quiz-pessoas"
                type="number"
                inputMode="numeric"
                min={4}
                max={500}
                placeholder="Ex.: 42"
                value={quantidade}
                onChange={(e) => setQuantidade(e.target.value)}
                className="h-14 text-2xl font-semibold"
              />
              <p className="text-sm text-muted-foreground">
                {valido
                  ? numero % 4 === 0
                    ? `${numero / 4} pessoas em cada equipe.`
                    : `${Math.floor(numero / 4)} ou ${Math.ceil(numero / 4)} pessoas em cada equipe.`
                  : "De 4 a 500 pessoas. Se chegar mais gente, dá para acrescentar depois."}
              </p>
            </div>
            <Button
              size="lg"
              className="w-full"
              disabled={!valido}
              onClick={() => {
                setSorteio({ ordem: completarOrdem([], numero), feitos: 0 });
                abrir();
              }}
            >
              Começar o sorteio
            </Button>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="space-y-5 p-5">
            <p className="text-lg font-semibold">
              {terminou ? `Sorteio completo: ${ordem.length} pessoas` : `${feitos} de ${ordem.length} pessoas sorteadas`}
            </p>
            <div className="grid grid-cols-4 gap-3">
              {EQUIPES.map((e, i) => (
                <div key={e.nome} className="text-center">
                  <img src={e.brasao} alt={e.nome} className="mx-auto w-full max-w-24" />
                  <p className="mt-1 text-2xl font-bold">{contagem[i]}</p>
                </div>
              ))}
            </div>
            <div className="flex flex-wrap gap-2">
              {!terminou && (
                <Button size="lg" className="flex-1" onClick={abrir}>
                  Continuar o sorteio
                </Button>
              )}
              <Button size="lg" variant="outline" onClick={maisUma}>
                Chegou mais uma pessoa
              </Button>
              <Button size="lg" variant="ghost" className="text-destructive" onClick={() => setConfirmar(true)}>
                Recomeçar
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      <Confirmar
        aberto={confirmar}
        titulo="Recomeçar o sorteio?"
        texto="As equipes já sorteadas neste aparelho serão apagadas."
        acao="Recomeçar"
        onNao={() => setConfirmar(false)}
        onSim={() => {
          setSorteio({ ordem: [], feitos: 0 });
          setQuantidade("");
          setConfirmar(false);
        }}
      />

      {aberto && (
        <TelaCheia
          className={cn(fase === "toque" && "bg-olive-dark text-olive-foreground")}
          style={fase === "toque" ? undefined : { background: naTela.cor, color: naTela.texto }}
        >
          <div className="flex items-center justify-between p-4 text-base font-semibold">
            <span>
              {fase === "toque" ? Math.min(feitos + 1, ordem.length) : feitos} de {ordem.length}
            </span>
            <button type="button" aria-label="Fechar o sorteio" className="rounded-full p-3" onClick={() => setAberto(false)}>
              <X className="h-6 w-6" />
            </button>
          </div>

          {fase === "toque" ? (
            terminou ? (
              <div className="flex flex-1 flex-col items-center justify-center gap-6 p-6 text-center">
                <p className="text-4xl font-black">Equipes formadas!</p>
                <Button size="lg" variant="secondary" onClick={() => setAberto(false)}>
                  Ver o resumo
                </Button>
              </div>
            ) : (
              <button type="button" onClick={sortear} className="flex flex-1 flex-col items-center justify-center gap-8 p-6 text-center">
                <Hand className="h-28 w-28 animate-pulse text-gold motion-reduce:animate-none" />
                <span className="text-5xl font-black leading-tight">Toque na tela</span>
                <span className="text-xl">e descubra a sua equipe</span>
              </button>
            )
          ) : (
            <div className="flex flex-1 flex-col items-center justify-center gap-4 p-6 text-center" aria-live="polite">
              <img src={naTela.brasao} alt="" className="max-h-[52vh] w-[min(72vw,380px)] object-contain" />
              {fase === "revelado" ? (
                <>
                  <p className="text-5xl font-black">Equipe {equipe.nome}!</p>
                  <p className="text-xl font-semibold">Faixa {equipe.faixa}</p>
                  <div className="mt-2 flex w-full max-w-sm flex-col gap-2">
                    <button
                      type="button"
                      className="min-h-14 rounded-xl bg-[#1c2612] text-lg font-bold text-white"
                      onClick={() => setFase("toque")}
                    >
                      {terminou ? "Concluir" : "Próxima pessoa"}
                    </button>
                    <button
                      type="button"
                      className="min-h-11 text-sm underline"
                      onClick={() => {
                        setSorteio((s) => ({ ...s, feitos: Math.max(0, s.feitos - 1) }));
                        setFase("toque");
                      }}
                    >
                      Tocaram sem querer: voltar
                    </button>
                  </div>
                </>
              ) : (
                <p className="text-4xl font-black">Sorteando...</p>
              )}
            </div>
          )}
        </TelaCheia>
      )}
    </>
  );
}

/* ---------- botão ---------- */

function LadoBotao({ lado, estado, onToque }: { lado: Lado; estado: EstadoBotao; onToque: (l: Lado, t: number) => void }) {
  const { fase, vencedor, fora, diferencaMs } = estado;
  let texto = "BATA!";
  let detalhe = "";
  let cor = lado === 0 ? "bg-[#1f4d7a] text-white" : "bg-[#ddb03c] text-[#2f401c]";
  const apagado = "bg-[#2b3324] text-[#a9b09f]";

  if (fase === "venceu" || fase === "passou") {
    if (vencedor === lado) {
      cor = "bg-[#1f9d3a] text-white";
      texto = fase === "venceu" ? "PRIMEIRO!" : "SUA VEZ!";
      if (diferencaMs !== null) detalhe = `por ${(diferencaMs / 1000).toFixed(3).replace(".", ",")} s`;
    } else {
      cor = apagado;
      texto = "";
    }
  } else if (fase === "empate") {
    cor = "bg-[#f8f5ea] text-[#2f401c]";
    texto = "EMPATE!";
  } else if (fora[lado]) {
    cor = apagado;
    texto = fora[lado] ?? "";
  } else if (fase !== "valendo") {
    cor = apagado;
    texto = fase === "espera" ? "ESPERE" : "PRONTOS?";
  }

  return (
    <div
      role="button"
      aria-label={lado === 0 ? "Botão de cima" : "Botão de baixo"}
      data-lado={lado}
      onPointerDown={(e) => {
        e.preventDefault();
        onToque(lado, e.timeStamp);
      }}
      className={cn(
        "m-1.5 flex flex-1 touch-none flex-col items-center justify-center rounded-3xl text-center",
        lado === 0 && "rotate-180",
        cor,
      )}
    >
      <span className="text-[clamp(2.75rem,14vmin,8rem)] font-black leading-none">{texto}</span>
      <span className="mt-3 min-h-8 text-xl font-semibold">{detalhe}</span>
    </div>
  );
}

function Botao() {
  const [aberto, setAberto] = useState(false);
  const [trava, setTrava] = useSalvo("semear.quiz.trava", false);
  const [estado, setEstado] = useState<EstadoBotao>(BOTAO_PARADO);
  const protegidoAte = useRef(0);
  const { fase, vencedor, fora } = estado;
  const queimas = fora.filter(Boolean).length;

  useEffect(() => {
    if (fase === "venceu") {
      protegidoAte.current = performance.now() + 700;
      apitar(vencedor === 0 ? 560 : 880, 0.7);
      navigator.vibrate?.(120);
    }
  }, [fase, vencedor]);
  useEffect(() => {
    if (queimas > 0) apitar(110, 0.5, "sawtooth");
  }, [queimas]);

  const onToque = useCallback((lado: Lado, instante: number) => setEstado((e) => tocar(e, lado, instante)), []);

  useEffect(() => {
    if (!aberto) return;
    const tecla = (ev: KeyboardEvent) => {
      const lado = ["a", "l"].indexOf(ev.key.toLowerCase());
      if (!ev.repeat && lado >= 0) onToque(lado as Lado, ev.timeStamp);
    };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [aberto, onToque]);

  const principal = () => {
    const agora = performance.now();
    if (agora < protegidoAte.current) return;
    if (fase === "valendo") setEstado(BOTAO_PARADO);
    else if (fase === "espera") {
      apitar(1200, 0.15, "sine");
      setEstado((e) => liberar(e, agora));
    } else setEstado(novaPergunta(trava, agora));
  };

  return (
    <>
      <Card>
        <CardContent className="space-y-5 p-5">
          <p className="text-muted-foreground">
            Deite o celular na mesa, com uma pessoa de cada lado. Quem tocar primeiro fica verde, e o outro lado apaga.
          </p>
          <div className="flex items-center justify-between gap-4">
            <Label htmlFor="quiz-trava" className="leading-snug">
              Só vale tocar depois que eu liberar
              <span className="block font-normal text-muted-foreground">Quem tocar antes queima e fica fora da pergunta.</span>
            </Label>
            <Switch id="quiz-trava" checked={trava} onCheckedChange={setTrava} />
          </div>
          <Button
            size="lg"
            className="w-full"
            onClick={() => {
              prepararSom();
              setEstado(BOTAO_PARADO);
              setAberto(true);
            }}
          >
            Abrir os botões
          </Button>
          <p className="text-sm text-muted-foreground">
            Toquem com a ponta dos dedos: a tela pode ignorar a palma da mão. No computador, use as teclas A e L.
          </p>
        </CardContent>
      </Card>

      {aberto && (
        <TelaCheia className="bg-[#141a0e]">
          <LadoBotao lado={0} estado={estado} onToque={onToque} />
          <div className="flex gap-2 px-2 py-1 font-bold text-white">
            <button
              type="button"
              aria-label="Fechar os botões"
              className="min-h-14 rounded-2xl bg-[#3a4530] px-4 disabled:opacity-40"
              disabled={fase === "valendo"}
              onClick={() => setAberto(false)}
            >
              <X className="h-5 w-5" />
            </button>
            <button type="button" className="min-h-14 flex-1 rounded-2xl bg-[#f8f5ea] text-lg text-[#2f401c]" onClick={principal}>
              {fase === "espera" ? "Liberar!" : fase === "valendo" ? "Valendo! (parar)" : "Nova pergunta"}
            </button>
            {fase === "venceu" && (
              <button
                type="button"
                className="min-h-14 rounded-2xl bg-[#97382a] px-5"
                onClick={() => {
                  if (performance.now() >= protegidoAte.current) setEstado(errou);
                }}
              >
                Errou
              </button>
            )}
          </div>
          <LadoBotao lado={1} estado={estado} onToque={onToque} />
        </TelaCheia>
      )}
    </>
  );
}

/* ---------- placar ---------- */

function Placar() {
  const [lances, setLances] = useSalvo<Lance[]>("semear.quiz.placar", []);
  const [confirmar, setConfirmar] = useState(false);
  const [reveladas, setReveladas] = useState<number | null>(null);
  const ranking = classificar(lances);

  return (
    <div className="space-y-4">
      <div className="grid gap-3 md:grid-cols-2">
        {EQUIPES.map((e, i) => (
          <div key={e.nome} className="rounded-xl border p-3 shadow-sm" style={{ background: e.cor, color: e.texto }}>
            <div className="flex items-center gap-3">
              <img src={e.brasao} alt="" className="w-16" />
              <h2 className="flex-1 text-2xl">{e.nome}</h2>
              <span className="text-5xl font-black tabular-nums" data-pontos={i}>
                {somarPontos(lances, i)}
              </span>
            </div>
            <div className="mt-3 flex gap-1.5">
              {VALORES_PONTOS.map((pontos) => (
                <button
                  key={pontos}
                  type="button"
                  aria-label={`Mais ${pontos} pontos para ${e.nome}`}
                  className="min-h-12 flex-1 touch-manipulation rounded-lg bg-[#1c2612] font-bold text-white active:scale-95"
                  onClick={() => {
                    const hora = new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
                    setLances((l) => [...l, { equipe: i, pontos, hora }]);
                  }}
                >
                  +{pontos}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>

      <div className="flex gap-2">
        <Button variant="outline" size="lg" className="flex-1 gap-2" disabled={!lances.length} onClick={() => setLances((l) => l.slice(0, -1))}>
          <Undo2 className="h-4 w-4" /> Desfazer
        </Button>
        <Button
          size="lg"
          className="flex-1 gap-2"
          onClick={() => {
            prepararSom();
            setReveladas(0);
          }}
        >
          <Trophy className="h-4 w-4" /> Resultado
        </Button>
      </div>

      {lances.length > 0 && (
        <Card>
          <CardContent className="p-4">
            <ul className="divide-y text-sm">
              {lances
                .slice(-10)
                .reverse()
                .map((l, k) => (
                  <li key={lances.length - k} className="flex justify-between py-2">
                    <span>
                      {EQUIPES[l.equipe].nome} +{l.pontos}
                    </span>
                    <span className="text-muted-foreground">{l.hora}</span>
                  </li>
                ))}
            </ul>
            <Button variant="ghost" className="mt-2 text-destructive" onClick={() => setConfirmar(true)}>
              Zerar o placar
            </Button>
          </CardContent>
        </Card>
      )}

      <Confirmar
        aberto={confirmar}
        titulo="Zerar o placar?"
        texto="Os pontos das quatro equipes voltam a zero. Não dá para desfazer."
        acao="Zerar"
        onNao={() => setConfirmar(false)}
        onSim={() => {
          setLances([]);
          setConfirmar(false);
        }}
      />

      {reveladas !== null && (
        <TelaCheia className="bg-olive-dark text-olive-foreground">
          <div className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center gap-3 p-5">
            <h2 className="mb-2 text-center text-4xl font-black">Resultado final</h2>
            {ranking.map((r, k) => {
              const e = EQUIPES[r.equipe];
              const visivel = k >= ranking.length - reveladas;
              const primeiro = r.posicao === 1;
              return visivel ? (
                <div
                  key={k}
                  className={cn("flex animate-fade-in items-center gap-4 rounded-2xl p-3", primeiro && "ring-4 ring-gold")}
                  style={{ background: e.cor, color: e.texto }}
                >
                  <span className="w-10 text-2xl font-black">{r.posicao}º</span>
                  <img src={e.brasao} alt="" className={primeiro ? "w-24" : "w-14"} />
                  <span className="flex-1 text-2xl font-bold">{e.nome}</span>
                  <span className="text-3xl font-black">{r.pontos}</span>
                </div>
              ) : (
                <div key={k} className="flex min-h-20 items-center gap-4 rounded-2xl bg-white/10 p-3 text-2xl font-black">
                  <span className="w-10">{k + 1}º</span> ?
                </div>
              );
            })}
            {reveladas < ranking.length && (
              <button
                type="button"
                className="mt-2 min-h-14 rounded-2xl bg-gold text-lg font-bold text-gold-foreground"
                onClick={() => {
                  const n = reveladas + 1;
                  apitar(n === ranking.length ? 880 : 440, 0.5, "triangle");
                  setReveladas(n);
                }}
              >
                Revelar
              </button>
            )}
            <button type="button" className="min-h-12 underline" onClick={() => setReveladas(null)}>
              Voltar ao placar
            </button>
          </div>
        </TelaCheia>
      )}
    </div>
  );
}

export default function QuizBiblico() {
  const { tela } = useParams();
  if (!TELAS.some((t) => t.id === tela)) return <Navigate to="/quiz-biblico/sorteio" replace />;

  return (
    <LayoutApp>
      <div className="space-y-5">
        <h1 className="text-2xl font-bold">Quiz Bíblico</h1>
        <nav className="grid grid-cols-3 gap-1 rounded-xl bg-muted p-1" aria-label="Telas do quiz">
          {TELAS.map((t) => (
            <Link
              key={t.id}
              to={`/quiz-biblico/${t.id}`}
              aria-current={t.id === tela ? "page" : undefined}
              className={cn(
                "flex min-h-11 items-center justify-center gap-2 rounded-lg text-sm font-semibold",
                t.id === tela ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground",
              )}
            >
              <t.icone className="h-4 w-4" /> {t.rotulo}
            </Link>
          ))}
        </nav>
        {tela === "sorteio" && <Sorteio />}
        {tela === "botao" && <Botao />}
        {tela === "placar" && <Placar />}
      </div>
    </LayoutApp>
  );
}
