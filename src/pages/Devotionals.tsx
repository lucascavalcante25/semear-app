import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { LayoutApp } from "@/components/layout";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  BookMarked,
  Plus,
  Calendar,
  Share2,
  Heart,
  Loader2,
  Bookmark,
  CheckCircle2,
  ExternalLink,
  Clock,
  Flame,
  Quote,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { requisicaoApi, URL_BASE_API } from "@/modules/api/client";
import { usarAutenticacao } from "@/contexts/AuthContext";
import { useIgrejaConfiguracao } from "@/contexts/IgrejaContext";
import { buildBibliaUrl } from "@/lib/versiculo-ref";
import { livrosBiblia, type LivroBiblia } from "@/data/bible-books";
import { obterJornada, registrarDevocionalNaJornada } from "@/modules/jornada/api";
import {
  alternar,
  calcularSequencia,
  gravarProgresso,
  lerProgresso,
  minutosDeLeitura,
  normalizarTextoDevocional,
  paragrafosDevocional,
  ultimosSeteDias,
  type ProgressoDevocional,
} from "@/lib/devocional";

const VERSAO_BIBLIA = "blivre";

const MESES = [
  "JANEIRO", "FEVEREIRO", "MARÇO", "ABRIL", "MAIO", "JUNHO",
  "JULHO", "AGOSTO", "SETEMBRO", "OUTUBRO", "NOVEMBRO", "DEZEMBRO",
];

const DIAS_SEMANA = [
  "DOMINGO", "SEGUNDA", "TERÇA", "QUARTA", "QUINTA", "SEXTA", "SÁBADO",
];

type VersiculoApi = { verse: number; text: string };
type RespostaCapituloApi = { verses: VersiculoApi[] };

function montarReferencia(livro: LivroBiblia, cap: number, vIni: number, vFim: number): string {
  return vIni === vFim
    ? `${livro.name} ${cap}:${vIni}`
    : `${livro.name} ${cap}:${vIni}-${vFim}`;
}

type DevocionalApi = {
  id: number;
  titulo: string;
  conteudo: string;
  versiculoBase?: string;
  textoVersiculo?: string;
  dataPublicacao: string;
  origem?: "IGREJA" | "PLATAFORMA";
};

interface ConteudoDevocionalProps {
  titulo: string;
  mes: string;
  dia: number;
  diaSemana: string;
  versiculoTexto: string;
  versiculoReferencia: string;
  conteudo: string;
  dataIso: string;
  daPlataforma?: boolean;
}

function ConteudoDevocional({
  titulo,
  mes,
  dia,
  diaSemana,
  versiculoTexto,
  versiculoReferencia,
  conteudo,
  dataIso,
  daPlataforma,
}: ConteudoDevocionalProps) {
  const navigate = useNavigate();
  const { user } = usarAutenticacao();
  const { nomeExibicao } = useIgrejaConfiguracao();
  const [progresso, setProgresso] = useState<ProgressoDevocional>(() => lerProgresso(user?.id));
  const [copiado, setCopiado] = useState(false);

  useEffect(() => {
    setProgresso(lerProgresso(user?.id));
  }, [user?.id]);

  const chave = `${dataIso}:${titulo}`;
  const lido = progresso.lidos.includes(dataIso);
  const salvo = progresso.salvos.includes(chave);
  const amem = progresso.amens.includes(chave);
  const [sequenciaServidor, setSequenciaServidor] = useState<number | null>(null);
  useEffect(() => {
    const controle = new AbortController();
    obterJornada(controle.signal)
      .then((j) => setSequenciaServidor(j.sequencia.atual))
      .catch(() => setSequenciaServidor(null));
    return () => controle.abort();
  }, [user?.id]);
  // A sequência do servidor soma Bíblia e devocional; sem conexão, usa a do aparelho.
  const sequencia = sequenciaServidor ?? calcularSequencia(progresso.lidos);
  const semana = ultimosSeteDias(progresso.lidos);

  const textoLimpo = normalizarTextoDevocional(conteudo);
  const paragrafos = paragrafosDevocional(conteudo);
  const minutos = minutosDeLeitura(textoLimpo);
  const urlVersiculo = buildBibliaUrl(versiculoReferencia);

  const atualizar = (novo: ProgressoDevocional) => {
    setProgresso(novo);
    gravarProgresso(user?.id, novo);
  };

  const compartilhar = async () => {
    const text = `📖 ${titulo}\n\n"${versiculoTexto}" — ${versiculoReferencia}\n\n${textoLimpo}\n\n— Devocional ${nomeExibicao}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: titulo, text });
        return;
      }
      await navigator.clipboard.writeText(text);
      setCopiado(true);
      window.setTimeout(() => setCopiado(false), 2000);
    } catch {
      /* usuário cancelou o compartilhamento */
    }
  };

  return (
    <article className="relative max-w-2xl mx-auto pb-12">
      <div className="pointer-events-none fixed inset-0 -z-10 bg-gradient-to-b from-olive/[0.05] via-background to-gold/[0.05]" />

      {/* Capa */}
      <header className="overflow-hidden rounded-3xl bg-gradient-to-br from-deep-blue via-deep-blue to-olive text-white shadow-lg">
        <div className="flex items-stretch">
          <div className="flex w-24 shrink-0 flex-col items-center justify-center bg-white/10 py-6 md:w-28">
            <span className="text-[11px] font-semibold tracking-[0.25em] text-white/80">{mes.slice(0, 3)}</span>
            <span className="text-5xl font-extralight leading-none md:text-6xl">{dia}</span>
            <span className="mt-1 text-[10px] font-medium tracking-[0.2em] text-white/70">{diaSemana.slice(0, 3)}</span>
          </div>
          <div className="flex min-w-0 flex-1 flex-col justify-center gap-2 p-5 md:p-7">
            <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-medium">
              <Clock className="h-3 w-3" /> {minutos} min de leitura
            </span>
            <h2 className="text-xl font-semibold leading-snug md:text-2xl">{titulo}</h2>
          </div>
        </div>
      </header>

      {/* Versículo */}
      {versiculoTexto && (
        <section className="relative mt-8 rounded-2xl border border-gold/30 bg-gradient-to-br from-gold/10 to-olive/5 p-6 md:p-8">
          <Quote className="absolute -top-4 left-5 h-8 w-8 rounded-full bg-background p-1.5 text-gold shadow-sm" />
          <p className="font-serif text-lg italic leading-relaxed text-foreground md:text-xl">{versiculoTexto}</p>
          {versiculoReferencia && (
            <button
              type="button"
              onClick={() => navigate(urlVersiculo)}
              className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-olive underline-offset-2 transition-colors hover:text-olive-dark hover:underline"
            >
              {versiculoReferencia}
              <ExternalLink className="h-3.5 w-3.5" />
            </button>
          )}
          {daPlataforma && (
            <p className="mt-3 text-[11px] text-muted-foreground">Bíblia Livre (BLIVRE), uso livre com atribuição.</p>
          )}
        </section>
      )}

      {/* Reflexão */}
      <section className="mt-10">
        <h3 className="mb-5 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">
          <span className="h-px w-6 bg-gold" /> Reflexão
        </h3>
        <div className="space-y-5">
          {paragrafos.map((p, i) => (
            <p
              key={i}
              className={cn(
                "text-base leading-8 text-foreground/90 md:text-lg",
                i === 0 && "first-letter:float-left first-letter:mr-2 first-letter:font-serif first-letter:text-5xl first-letter:font-semibold first-letter:leading-[0.9] first-letter:text-olive",
              )}
            >
              {p}
            </p>
          ))}
        </div>
      </section>

      {/* Concluir leitura */}
      <section className="mt-10 rounded-2xl border bg-card p-5 shadow-sm">
        <Button
          size="lg"
          className={cn("w-full gap-2", lido && "bg-green-600 hover:bg-green-700")}
          onClick={() => {
            atualizar({ ...progresso, lidos: alternar(progresso.lidos, dataIso) });
            if (!lido) {
              registrarDevocionalNaJornada()
                .then((j) => setSequenciaServidor(j.sequencia.atual))
                .catch(() => {
                  /* sem conexão: a sequência local continua valendo */
                });
            }
          }}
        >
          <CheckCircle2 className="h-5 w-5" />
          {lido ? "Leitura concluída" : "Concluir leitura de hoje"}
        </Button>

        <div className="mt-5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <Flame className={cn("h-6 w-6", sequencia > 0 ? "text-orange-500" : "text-muted-foreground/40")} />
            <div className="leading-tight">
              <p className="text-lg font-bold">{sequencia} {sequencia === 1 ? "dia" : "dias"}</p>
              <p className="text-xs text-muted-foreground">em sequência</p>
            </div>
          </div>
          <div className="flex gap-1.5" aria-label="Leituras dos últimos 7 dias">
            {semana.map((d) => (
              <div key={d.iso} className="flex flex-col items-center gap-1">
                <span
                  className={cn(
                    "h-7 w-7 rounded-full border-2 text-[10px] font-semibold flex items-center justify-center",
                    d.lido ? "border-olive bg-olive text-white" : "border-muted bg-muted/30 text-muted-foreground",
                  )}
                  title={d.iso}
                >
                  {d.data.getDate()}
                </span>
                <span className="text-[9px] uppercase text-muted-foreground">
                  {DIAS_SEMANA[d.data.getDay()].charAt(0)}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Ações */}
      <section className="mt-4 grid grid-cols-3 gap-2">
        <Button
          variant="outline"
          className={cn("gap-2", amem && "border-gold bg-gold/10")}
          onClick={() => atualizar({ ...progresso, amens: alternar(progresso.amens, chave) })}
        >
          <Heart className={cn("h-4 w-4", amem && "fill-current text-gold")} />
          Amém
        </Button>
        <Button
          variant="outline"
          className={cn("gap-2", salvo && "border-olive bg-olive/10")}
          onClick={() => atualizar({ ...progresso, salvos: alternar(progresso.salvos, chave) })}
        >
          <Bookmark className={cn("h-4 w-4", salvo && "fill-current text-olive")} />
          {salvo ? "Salvo" : "Salvar"}
        </Button>
        <Button variant="outline" className="gap-2" onClick={compartilhar}>
          <Share2 className="h-4 w-4" />
          {copiado ? "Copiado" : "Enviar"}
        </Button>
      </section>
    </article>
  );
}

function FormularioNovoDevocional({
  onSucesso,
  onCancelar,
}: {
  onSucesso: () => void;
  onCancelar: () => void;
}) {
  const [titulo, setTitulo] = useState("");
  const [livroId, setLivroId] = useState<string>("");
  const [capitulo, setCapitulo] = useState<number>(1);
  const [versoInicio, setVersoInicio] = useState<number>(1);
  const [versoFim, setVersoFim] = useState<number>(1);
  const [reflexao, setReflexao] = useState("");
  const [versosCapitulo, setVersosCapitulo] = useState<VersiculoApi[]>([]);
  const [carregandoVersos, setCarregandoVersos] = useState(false);
  const [erroVersos, setErroVersos] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [erroEnvio, setErroEnvio] = useState<string | null>(null);

  const livro = livrosBiblia.find((b) => b.id === livroId) ?? null;

  const buscarCapitulo = useCallback(async () => {
    if (!livro) return;
    setCarregandoVersos(true);
    setErroVersos(null);
    try {
      const data = await requisicaoApi<RespostaCapituloApi>(
        `/api/biblia/${VERSAO_BIBLIA}/${livro.id}/${capitulo}`,
        { auth: true },
      );
      if (!Array.isArray(data?.verses) || data.verses.length === 0) {
        throw new Error("Capítulo não encontrado");
      }
      setVersosCapitulo(data.verses);
      setVersoInicio(1);
      setVersoFim(1);
    } catch (err) {
      setErroVersos((err as Error).message);
      setVersosCapitulo([]);
    } finally {
      setCarregandoVersos(false);
    }
  }, [livro, capitulo]);

  useEffect(() => {
    if (!livro) {
      setVersosCapitulo([]);
      return;
    }
    buscarCapitulo();
  }, [livro?.id, capitulo, buscarCapitulo]);

  const textoVersiculo =
    versosCapitulo.length > 0 && versoInicio >= 1 && versoFim >= versoInicio
      ? versosCapitulo
          .filter((v) => v.verse >= versoInicio && v.verse <= versoFim)
          .map((v) => v.text)
          .join(" ")
      : "";

  const referencia =
    livro && textoVersiculo
      ? montarReferencia(livro, capitulo, versoInicio, versoFim)
      : "";

  const maxVerso = versosCapitulo.length > 0
    ? Math.max(...versosCapitulo.map((v) => v.verse))
    : 1;

  const handlePublicar = async () => {
    if (!titulo.trim() || !textoVersiculo || !reflexao.trim()) {
      setErroEnvio("Preencha título, versículo e reflexão.");
      return;
    }
    if (!URL_BASE_API) {
      setErroEnvio("API não configurada.");
      return;
    }
    setEnviando(true);
    setErroEnvio(null);
    try {
      await requisicaoApi("/api/devocionais", {
        method: "POST",
        auth: true,
        body: JSON.stringify({
          titulo: titulo.trim(),
          versiculoBase: referencia,
          textoVersiculo,
          conteudo: normalizarTextoDevocional(reflexao),
          dataPublicacao: new Date().toISOString().slice(0, 10),
        }),
      });
      onSucesso();
    } catch (err) {
      setErroEnvio((err as Error).message ?? "Erro ao publicar");
    } finally {
      setEnviando(false);
    }
  };

  return (
    <>
      <DialogHeader>
        <DialogTitle>Novo Devocional</DialogTitle>
        <DialogDescription>
          Selecione o versículo na caixa de seleção. O texto será preenchido automaticamente. A reflexão é livre.
        </DialogDescription>
      </DialogHeader>
      <div className="space-y-4 py-4">
        <div className="space-y-2">
          <Label>Título *</Label>
          <Input
            placeholder="Ex: Fé e Expectativa"
            value={titulo}
            onChange={(e) => setTitulo(e.target.value)}
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label>Livro *</Label>
            <Select value={livroId} onValueChange={(v) => { setLivroId(v); setCapitulo(1); }}>
              <SelectTrigger>
                <SelectValue placeholder="Selecione o livro" />
              </SelectTrigger>
              <SelectContent>
                {livrosBiblia.map((b) => (
                  <SelectItem key={b.id} value={b.id}>
                    {b.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Capítulo *</Label>
            <Select
              value={String(capitulo)}
              onValueChange={(v) => setCapitulo(Number(v))}
              disabled={!livro}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {livro &&
                  Array.from({ length: livro.chapters }, (_, i) => i + 1).map((n) => (
                    <SelectItem key={n} value={String(n)}>
                      {n}
                    </SelectItem>
                  ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label>Versículo inicial *</Label>
            <Select
              value={String(versoInicio)}
              onValueChange={(v) => {
                const n = Number(v);
                setVersoInicio(n);
                if (versoFim < n) setVersoFim(n);
              }}
              disabled={!livro || carregandoVersos || versosCapitulo.length === 0}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {Array.from({ length: maxVerso }, (_, i) => i + 1).map((n) => (
                  <SelectItem key={n} value={String(n)}>
                    {n}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Versículo final *</Label>
            <Select
              value={String(versoFim)}
              onValueChange={(v) => setVersoFim(Number(v))}
              disabled={!livro || carregandoVersos || versosCapitulo.length === 0}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {Array.from({ length: maxVerso }, (_, i) => i + 1).map((n) => (
                  <SelectItem key={n} value={String(n)}>
                    {n}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        {carregandoVersos && (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" />
            Carregando versículos...
          </div>
        )}
        {erroVersos && (
          <div className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive">
            {erroVersos}
          </div>
        )}

        <div className="space-y-2">
          <Label>Texto do Versículo *</Label>
          <Textarea
            readOnly
            className="bg-muted/50 cursor-not-allowed min-h-[200px]"
            placeholder="Selecione livro, capítulo e versículo acima"
            value={textoVersiculo}
            rows={12}
          />
        </div>

        <div className="space-y-2">
          <Label>Reflexão *</Label>
          <Textarea
            placeholder="A reflexão sobre o versículo. Parágrafos separados por linha em branco."
            value={reflexao}
            onChange={(e) => setReflexao(e.target.value)}
            rows={6}
          />
        </div>

        {erroEnvio && (
          <div className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive">
            {erroEnvio}
          </div>
        )}

        <div className="flex justify-end gap-2 pt-4">
          <Button variant="outline" onClick={onCancelar} disabled={enviando}>
            Cancelar
          </Button>
          <Button onClick={handlePublicar} disabled={enviando}>
            {enviando ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin mr-2" />
                Publicando...
              </>
            ) : (
              "Publicar"
            )}
          </Button>
        </div>
      </div>
    </>
  );
}

export default function PaginaDevocionais() {
  const { user } = usarAutenticacao();
  const [devocional, setDevocional] = useState<ConteudoDevocionalProps | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [dialogAberto, setDialogAberto] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  const ehAdmin = user?.role === "admin";

  useEffect(() => {
    const buscar = async () => {
      try {
        setCarregando(true);
        setErro(null);
        const hoje = await requisicaoApi<DevocionalApi | undefined>(
          "/api/devocionais/hoje",
          { auth: true }
        );
        if (hoje) {
          const data = new Date(`${hoje.dataPublicacao}T00:00:00`);
          setDevocional({
            titulo: hoje.titulo,
            mes: MESES[data.getMonth()],
            dia: data.getDate(),
            diaSemana: DIAS_SEMANA[data.getDay()],
            versiculoTexto: hoje.textoVersiculo ?? "",
            versiculoReferencia: hoje.versiculoBase ?? "",
            conteudo: hoje.conteudo ?? "",
            dataIso: hoje.dataPublicacao,
            daPlataforma: hoje.origem === "PLATAFORMA",
          });
        } else {
          setDevocional(null);
        }
      } catch (err) {
        console.error("Erro ao buscar devocional:", err);
        setErro("Não foi possível carregar o devocional de hoje.");
        setDevocional(null);
      } finally {
        setCarregando(false);
      }
    };
    buscar();
  }, [refreshKey]);

  return (
    <LayoutApp>
      <div className="space-y-6 animate-fade-in">
        {erro && (
          <div className="rounded-lg bg-amber-50 dark:bg-amber-950/30 p-3 text-sm text-amber-800 dark:text-amber-200 border border-amber-200 dark:border-amber-800">
            {erro}
          </div>
        )}

        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-deep-blue text-deep-blue-foreground">
              <BookMarked className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-xl font-bold">Devocional Diário</h1>
              <p className="text-sm text-muted-foreground">Alimento espiritual para o seu dia</p>
            </div>
          </div>

          {ehAdmin && (
            <Dialog open={dialogAberto} onOpenChange={setDialogAberto}>
              <DialogTrigger asChild>
                <Button className="gap-2">
                  <Plus className="h-4 w-4" />
                  Novo
                </Button>
              </DialogTrigger>
              <DialogContent>
                <FormularioNovoDevocional
                  onSucesso={() => {
                    setDialogAberto(false);
                    setRefreshKey((k) => k + 1);
                  }}
                  onCancelar={() => setDialogAberto(false)}
                />
              </DialogContent>
            </Dialog>
          )}
        </div>

        {carregando && (
          <div className="flex items-center justify-center py-24 rounded-xl border bg-muted/30">
            <Loader2 className="h-10 w-10 animate-spin text-muted-foreground" />
            <span className="ml-3 text-muted-foreground">Carregando...</span>
          </div>
        )}

        {!carregando && devocional && <ConteudoDevocional {...devocional} />}

        {!carregando && !devocional && (
          <Card className="border-dashed">
            <CardContent className="py-16 text-center">
              <Calendar className="h-14 w-14 text-muted-foreground mx-auto mb-4" />
              <h3 className="text-lg font-semibold mb-2">Nenhum devocional para hoje</h3>
              <p className="text-muted-foreground">
                Volte amanhã ou peça a um administrador para publicar.
              </p>
            </CardContent>
          </Card>
        )}
      </div>
    </LayoutApp>
  );
}
