import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { CalendarDays, CheckCircle2, Flag, Loader2, Plus, Target, Trophy, Users } from "lucide-react";
import { LayoutApp } from "@/components/layout";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { usarAutenticacao } from "@/contexts/AuthContext";
import { podeGerenciarDesafios } from "@/auth/permissions";
import { cn } from "@/lib/utils";
import { dataIsoLocal } from "@/lib/devocional";
import { criarDesafio, encerrarDesafio, listarDesafios, participarDesafio, sairDoDesafio } from "@/modules/desafios/api";
import { MODELOS_DESAFIO, capitulosPorDia, dataFimPara, formatarPeriodo, totalCapitulos } from "@/modules/desafios/modelos";
import type { DesafioLeitura } from "@/modules/desafios/types";

const ROTULO_SITUACAO: Record<DesafioLeitura["situacao"], string> = {
  EM_BREVE: "Começa em breve",
  EM_ANDAMENTO: "Em andamento",
  ENCERRADO: "Encerrado",
};

function CartaoDesafio({
  desafio,
  podeGerenciar,
  onAtualizado,
  onEncerrado,
}: {
  desafio: DesafioLeitura;
  podeGerenciar: boolean;
  onAtualizado: (d: DesafioLeitura) => void;
  onEncerrado: (id: number) => void;
}) {
  const navigate = useNavigate();
  const [ocupado, setOcupado] = useState(false);
  const [confirmarEncerrar, setConfirmarEncerrar] = useState(false);
  const encerrado = desafio.situacao === "ENCERRADO";
  const concluiu = desafio.participo && desafio.meusCapitulos >= desafio.totalCapitulos;

  const executar = async (acao: () => Promise<DesafioLeitura>, sucesso: string) => {
    setOcupado(true);
    try {
      onAtualizado(await acao());
      toast.success(sucesso);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível concluir agora.");
    } finally {
      setOcupado(false);
    }
  };

  const primeiroLivro = desafio.livros[0];

  return (
    <Card className={cn("overflow-hidden", concluiu && "border-gold/60")}>
      <div className="bg-gradient-to-br from-deep-blue to-olive p-5 text-white">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <Badge variant="secondary" className="mb-2 bg-white/15 text-white hover:bg-white/15">
              {ROTULO_SITUACAO[desafio.situacao]}
            </Badge>
            <h3 className="text-lg font-semibold leading-snug">{desafio.titulo}</h3>
            {desafio.descricao && <p className="mt-1 text-sm text-white/85">{desafio.descricao}</p>}
          </div>
          {concluiu && <Trophy className="h-8 w-8 shrink-0 text-gold" aria-label="Você concluiu" />}
        </div>
        <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-xs text-white/80">
          <span className="inline-flex items-center gap-1">
            <CalendarDays className="h-3.5 w-3.5" /> {formatarPeriodo(desafio.dataInicio, desafio.dataFim)}
          </span>
          <span className="inline-flex items-center gap-1">
            <Target className="h-3.5 w-3.5" /> {desafio.totalCapitulos} capítulos · ~{desafio.capitulosPorDia}/dia
          </span>
          {!encerrado && (
            <span>
              {desafio.diasRestantes} {desafio.diasRestantes === 1 ? "dia restante" : "dias restantes"}
            </span>
          )}
        </div>
      </div>

      <CardContent className="space-y-4 p-5">
        {desafio.participo && (
          <div className="space-y-1.5">
            <div className="flex items-baseline justify-between text-sm">
              <span className="font-medium">Meu progresso</span>
              <span className="text-muted-foreground">
                {desafio.meusCapitulos} de {desafio.totalCapitulos} · {desafio.meuPercentual.toLocaleString("pt-BR")}%
              </span>
            </div>
            <Progress value={desafio.meuPercentual} className="h-2.5" />
          </div>
        )}

        <div className="space-y-1.5">
          <div className="flex items-baseline justify-between text-sm">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <Users className="h-4 w-4 text-olive" /> A igreja junta
            </span>
            <span className="text-muted-foreground">{desafio.percentualIgreja.toLocaleString("pt-BR")}%</span>
          </div>
          <Progress value={desafio.percentualIgreja} className="h-2.5 [&>div]:bg-gold" />
          <p className="text-xs text-muted-foreground">
            {desafio.participantes} {desafio.participantes === 1 ? "participante" : "participantes"} ·{" "}
            {desafio.capitulosLidosIgreja.toLocaleString("pt-BR")} capítulos lidos
            {desafio.concluidos > 0 && ` · ${desafio.concluidos} já concluíram`}
          </p>
          {desafio.quemConcluiu.length > 0 && (
            <p className="text-xs text-olive">🎉 Concluíram: {desafio.quemConcluiu.join(", ")}</p>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          {!encerrado && !desafio.participo && (
            <Button
              className="gap-2"
              disabled={ocupado}
              onClick={() => executar(() => participarDesafio(desafio.id), "Você entrou no desafio. Boa leitura!")}
            >
              {ocupado ? <Loader2 className="h-4 w-4 animate-spin" /> : <Flag className="h-4 w-4" />} Participar
            </Button>
          )}
          {desafio.participo && !encerrado && primeiroLivro && (
            <Button className="gap-2" onClick={() => navigate("/jornada")}>
              <CheckCircle2 className="h-4 w-4" /> Marcar leitura
            </Button>
          )}
          {desafio.participo && !encerrado && (
            <Button
              variant="ghost"
              disabled={ocupado}
              onClick={() => executar(() => sairDoDesafio(desafio.id), "Você saiu do desafio.")}
            >
              Sair
            </Button>
          )}
          {podeGerenciar && (
            <Button variant="ghost" className="ml-auto text-destructive" onClick={() => setConfirmarEncerrar(true)}>
              Encerrar
            </Button>
          )}
        </div>
      </CardContent>

      <Dialog open={confirmarEncerrar} onOpenChange={setConfirmarEncerrar}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Encerrar “{desafio.titulo}”?</DialogTitle>
            <DialogDescription>O desafio sai da lista de todos. As leituras de cada membro continuam na jornada deles.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmarEncerrar(false)}>
              Cancelar
            </Button>
            <Button
              variant="destructive"
              onClick={async () => {
                try {
                  await encerrarDesafio(desafio.id);
                  onEncerrado(desafio.id);
                  toast.success("Desafio encerrado.");
                } catch (e) {
                  toast.error(e instanceof Error ? e.message : "Não foi possível encerrar.");
                } finally {
                  setConfirmarEncerrar(false);
                }
              }}
            >
              Encerrar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}

function NovoDesafio({ aberto, onFechar, onCriado }: { aberto: boolean; onFechar: () => void; onCriado: (d: DesafioLeitura) => void }) {
  const [modeloId, setModeloId] = useState(MODELOS_DESAFIO[0].id);
  const modelo = MODELOS_DESAFIO.find((m) => m.id === modeloId) ?? MODELOS_DESAFIO[0];
  const [titulo, setTitulo] = useState(modelo.titulo);
  const [descricao, setDescricao] = useState(modelo.descricao);
  const [inicio, setInicio] = useState(() => dataIsoLocal());
  const [dias, setDias] = useState(modelo.dias);
  const [enviando, setEnviando] = useState(false);

  const escolher = (id: string) => {
    const m = MODELOS_DESAFIO.find((x) => x.id === id);
    if (!m) return;
    setModeloId(id);
    setTitulo(m.titulo);
    setDescricao(m.descricao);
    setDias(m.dias);
  };

  const enviar = async () => {
    setEnviando(true);
    try {
      const criado = await criarDesafio({
        titulo,
        descricao,
        livros: modelo.livros,
        dataInicio: inicio,
        dataFim: dataFimPara(inicio, dias),
      });
      onCriado(criado);
      toast.success("Desafio criado. Agora é só convidar a igreja!");
      onFechar();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível criar o desafio.");
    } finally {
      setEnviando(false);
    }
  };

  return (
    <Dialog open={aberto} onOpenChange={(v) => !v && onFechar()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Novo desafio de leitura</DialogTitle>
          <DialogDescription>Escolha um modelo e ajuste o que quiser.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-2 sm:grid-cols-2">
          {MODELOS_DESAFIO.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => escolher(m.id)}
              className={cn(
                "rounded-lg border p-3 text-left text-sm transition-colors",
                m.id === modeloId ? "border-olive bg-olive/10" : "hover:bg-muted",
              )}
            >
              <span className="block font-medium">{m.titulo}</span>
              <span className="text-xs text-muted-foreground">
                {totalCapitulos(m.livros)} capítulos · ~{capitulosPorDia(m.livros, m.dias)}/dia
              </span>
            </button>
          ))}
        </div>
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="titulo-desafio">Título</Label>
            <Input id="titulo-desafio" value={titulo} maxLength={120} onChange={(e) => setTitulo(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="descricao-desafio">Descrição</Label>
            <Textarea id="descricao-desafio" value={descricao} maxLength={500} rows={2} onChange={(e) => setDescricao(e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="inicio-desafio">Começa em</Label>
              <Input id="inicio-desafio" type="date" value={inicio} onChange={(e) => setInicio(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="dias-desafio">Duração (dias)</Label>
              <Input
                id="dias-desafio"
                type="number"
                min={1}
                max={400}
                value={dias}
                onChange={(e) => setDias(Math.max(1, Math.min(400, Number(e.target.value) || 1)))}
              />
            </div>
          </div>
          <p className="text-xs text-muted-foreground">
            Termina em {formatarPeriodo(dataFimPara(inicio, dias), dataFimPara(inicio, dias)).split(" a ")[0]} · cerca de{" "}
            {capitulosPorDia(modelo.livros, dias)} capítulo(s) por dia.
          </p>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onFechar}>
            Cancelar
          </Button>
          <Button onClick={enviar} disabled={enviando || !titulo.trim() || !inicio}>
            {enviando && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Criar desafio
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default function PaginaDesafios() {
  const { user } = usarAutenticacao();
  const podeGerenciar = podeGerenciarDesafios(user);
  const [desafios, setDesafios] = useState<DesafioLeitura[] | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [criando, setCriando] = useState(false);

  useEffect(() => {
    const controle = new AbortController();
    listarDesafios(controle.signal)
      .then(setDesafios)
      .catch(() => !controle.signal.aborted && setErro("Não foi possível carregar os desafios agora."));
    return () => controle.abort();
  }, []);

  const ordenados = useMemo(
    () =>
      [...(desafios ?? [])].sort((a, b) => {
        const peso = (d: DesafioLeitura) => (d.situacao === "EM_ANDAMENTO" ? 0 : d.situacao === "EM_BREVE" ? 1 : 2);
        return peso(a) - peso(b) || a.dataInicio.localeCompare(b.dataInicio);
      }),
    [desafios],
  );

  const atualizar = (d: DesafioLeitura) => setDesafios((lista) => (lista ?? []).map((x) => (x.id === d.id ? d : x)));

  return (
    <LayoutApp>
      <div className="mx-auto max-w-3xl space-y-5 pb-10 animate-fade-in">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-deep-blue text-deep-blue-foreground">
              <Flag className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-xl font-bold">Desafios da igreja</h1>
              <p className="text-sm text-muted-foreground">Lendo a Palavra juntos, um capítulo por vez.</p>
            </div>
          </div>
          {podeGerenciar && (
            <Button className="gap-2" onClick={() => setCriando(true)}>
              <Plus className="h-4 w-4" /> Novo
            </Button>
          )}
        </div>

        {erro && <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">{erro}</p>}

        {!erro && desafios === null && (
          <div className="flex items-center justify-center py-20 text-muted-foreground">
            <Loader2 className="mr-3 h-6 w-6 animate-spin" /> Carregando...
          </div>
        )}

        {desafios !== null && ordenados.length === 0 && (
          <Card className="border-dashed">
            <CardContent className="space-y-3 py-14 text-center">
              <Flag className="mx-auto h-12 w-12 text-muted-foreground" />
              <h2 className="text-lg font-semibold">Nenhum desafio no momento</h2>
              <p className="text-sm text-muted-foreground">
                {podeGerenciar
                  ? "Crie o primeiro desafio e convide a igreja para ler junto."
                  : "Quando a liderança abrir um desafio, ele aparece aqui."}
              </p>
              {podeGerenciar && (
                <Button className="gap-2" onClick={() => setCriando(true)}>
                  <Plus className="h-4 w-4" /> Criar desafio
                </Button>
              )}
            </CardContent>
          </Card>
        )}

        {ordenados.map((d) => (
          <CartaoDesafio
            key={d.id}
            desafio={d}
            podeGerenciar={podeGerenciar}
            onAtualizado={atualizar}
            onEncerrado={(id) => setDesafios((lista) => (lista ?? []).filter((x) => x.id !== id))}
          />
        ))}
      </div>

      {podeGerenciar && (
        <NovoDesafio
          key={criando ? "aberto" : "fechado"}
          aberto={criando}
          onFechar={() => setCriando(false)}
          onCriado={(d) => setDesafios((lista) => [...(lista ?? []), d])}
        />
      )}
    </LayoutApp>
  );
}
