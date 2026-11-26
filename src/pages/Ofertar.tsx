import { useEffect, useMemo, useState } from "react";
import QRCode from "qrcode";
import { toast } from "sonner";
import { Check, Copy, HandCoins, Loader2, Pencil, Plus, Target } from "lucide-react";
import { LayoutApp } from "@/components/layout";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Progress } from "@/components/ui/progress";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useIgrejaConfiguracao } from "@/contexts/IgrejaContext";
import { usarAutenticacao } from "@/contexts/AuthContext";
import { podeGerenciarCampanhas } from "@/auth/permissions";
import { cn } from "@/lib/utils";
import { gerarPayloadPix, labelTipoChave } from "@/lib/pix-payload";
import { atualizarCampanha, criarCampanha, encerrarCampanha, listarCampanhas, type CampanhaOferta } from "@/modules/ofertas/api";
import { formatarReais, lerValorEmReais } from "@/modules/ofertas/valores";

const VALORES_RAPIDOS = [10, 20, 50, 100];

function FormCampanha({
  campanha,
  onFechar,
  onSalva,
}: {
  campanha: CampanhaOferta | null;
  onFechar: () => void;
  onSalva: (c: CampanhaOferta) => void;
}) {
  const [titulo, setTitulo] = useState(campanha?.titulo ?? "");
  const [descricao, setDescricao] = useState(campanha?.descricao ?? "");
  const [meta, setMeta] = useState(campanha?.meta != null ? String(campanha.meta).replace(".", ",") : "");
  const [arrecadado, setArrecadado] = useState(campanha ? String(campanha.arrecadado).replace(".", ",") : "");
  const [dataFim, setDataFim] = useState(campanha?.dataFim ?? "");
  const [salvando, setSalvando] = useState(false);

  const salvar = async () => {
    setSalvando(true);
    try {
      const dados = {
        titulo,
        descricao,
        meta: lerValorEmReais(meta),
        arrecadado: lerValorEmReais(arrecadado),
        dataFim: dataFim || null,
      };
      const salva = campanha ? await atualizarCampanha(campanha.id, dados) : await criarCampanha(dados);
      onSalva(salva);
      toast.success(campanha ? "Campanha atualizada." : "Campanha criada.");
      onFechar();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível salvar.");
    } finally {
      setSalvando(false);
    }
  };

  return (
    <Dialog open onOpenChange={(v) => !v && onFechar()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{campanha ? "Editar campanha" : "Nova campanha"}</DialogTitle>
          <DialogDescription>
            O Pix não avisa o sistema quando alguém oferta: atualize o valor arrecadado conforme o extrato.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="c-titulo">Título</Label>
            <Input id="c-titulo" maxLength={120} value={titulo} onChange={(e) => setTitulo(e.target.value)} placeholder="Reforma do templo" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="c-desc">Descrição</Label>
            <Textarea id="c-desc" maxLength={500} rows={2} value={descricao} onChange={(e) => setDescricao(e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="c-meta">Meta (R$)</Label>
              <Input id="c-meta" inputMode="decimal" value={meta} onChange={(e) => setMeta(e.target.value)} placeholder="opcional" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="c-arr">Arrecadado (R$)</Label>
              <Input id="c-arr" inputMode="decimal" value={arrecadado} onChange={(e) => setArrecadado(e.target.value)} placeholder="0,00" />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="c-fim">Termina em</Label>
            <Input id="c-fim" type="date" value={dataFim} onChange={(e) => setDataFim(e.target.value)} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onFechar}>
            Cancelar
          </Button>
          <Button onClick={salvar} disabled={salvando || !titulo.trim()}>
            {salvando && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Salvar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default function PaginaOfertar() {
  const { pix, nomeExibicao } = useIgrejaConfiguracao();
  const { user } = usarAutenticacao();
  const podeGerenciar = podeGerenciarCampanhas(user);
  const [campanhas, setCampanhas] = useState<CampanhaOferta[]>([]);
  const [campanhaId, setCampanhaId] = useState<number | null>(null);
  const [valorTexto, setValorTexto] = useState("");
  const [qr, setQr] = useState<string | null>(null);
  const [copiado, setCopiado] = useState(false);
  const [editando, setEditando] = useState<CampanhaOferta | "nova" | null>(null);

  useEffect(() => {
    const controle = new AbortController();
    listarCampanhas(controle.signal).then(setCampanhas).catch(() => setCampanhas([]));
    return () => controle.abort();
  }, []);

  const campanha = campanhas.find((c) => c.id === campanhaId) ?? null;
  const valor = lerValorEmReais(valorTexto);

  const payload = useMemo(() => {
    if (!pix?.chavePix) return null;
    return gerarPayloadPix({
      chavePix: pix.chavePix,
      tipoChavePix: pix.tipoChavePix ?? undefined,
      nomeTitular: pix.nomeTitularPix || pix.nomeFantasia || pix.nome || nomeExibicao,
      cidade: pix.cidade ?? undefined,
      valor: valor ?? undefined,
      txid: campanha?.codigo ?? undefined,
    });
  }, [pix, nomeExibicao, valor, campanha]);

  useEffect(() => {
    if (!payload) return;
    QRCode.toDataURL(payload, { margin: 1, width: 640, errorCorrectionLevel: "M" })
      .then(setQr)
      .catch(() => setQr(null));
  }, [payload]);

  const copiar = async () => {
    if (!payload) return;
    try {
      await navigator.clipboard.writeText(payload);
      setCopiado(true);
      toast.success("Pix copia e cola copiado! Cole no app do seu banco.");
      window.setTimeout(() => setCopiado(false), 2000);
    } catch {
      toast.error("Não foi possível copiar.");
    }
  };

  return (
    <LayoutApp>
      <div className="mx-auto max-w-2xl space-y-5 pb-10 animate-fade-in">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-deep-blue text-deep-blue-foreground">
            <HandCoins className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold">Ofertar</h1>
            <p className="text-sm text-muted-foreground">“Deus ama quem dá com alegria.” 2 Coríntios 9:7</p>
          </div>
        </div>

        {!pix?.chavePix ? (
          <Card className="border-dashed">
            <CardContent className="py-12 text-center text-sm text-muted-foreground">
              A igreja ainda não cadastrou a chave Pix. {podeGerenciar && "Cadastre em Config. da Igreja."}
            </CardContent>
          </Card>
        ) : (
          <Card>
            <CardContent className="space-y-5 p-5">
              {campanhas.length > 0 && (
                <div className="space-y-2">
                  <Label>Destino</Label>
                  <div className="flex flex-wrap gap-2">
                    <Button variant={campanhaId === null ? "default" : "outline"} size="sm" onClick={() => setCampanhaId(null)}>
                      Oferta geral
                    </Button>
                    {campanhas.map((c) => (
                      <Button key={c.id} variant={campanhaId === c.id ? "default" : "outline"} size="sm" onClick={() => setCampanhaId(c.id)}>
                        {c.titulo}
                      </Button>
                    ))}
                  </div>
                </div>
              )}

              <div className="space-y-2">
                <Label htmlFor="valor-oferta">Valor (opcional)</Label>
                <div className="flex flex-wrap gap-2">
                  {VALORES_RAPIDOS.map((v) => (
                    <Button key={v} variant={valor === v ? "default" : "outline"} size="sm" onClick={() => setValorTexto(String(v))}>
                      {formatarReais(v)}
                    </Button>
                  ))}
                  <Input
                    id="valor-oferta"
                    inputMode="decimal"
                    placeholder="Outro valor"
                    className="h-9 w-32"
                    value={VALORES_RAPIDOS.includes(valor ?? -1) ? "" : valorTexto}
                    onChange={(e) => setValorTexto(e.target.value)}
                  />
                </div>
              </div>

              <div className="flex flex-col items-center gap-3">
                <div className="rounded-2xl border bg-white p-3">
                  {qr ? <img src={qr} alt="QR Code Pix" className="h-56 w-56" /> : <div className="h-56 w-56 animate-pulse bg-muted" />}
                </div>
                <p className="text-center text-xs text-muted-foreground">
                  {pix.nomeTitularPix || nomeExibicao} · {labelTipoChave(pix.tipoChavePix ?? undefined)}
                  {valor ? ` · ${formatarReais(valor)}` : ""}
                  {campanha ? ` · ${campanha.titulo}` : ""}
                </p>
                <Button className="w-full gap-2 sm:w-auto" onClick={copiar}>
                  {copiado ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />} Copiar Pix copia e cola
                </Button>
              </div>
              {pix.textoAgradecimentoOferta && (
                <p className="rounded-lg bg-muted/50 p-3 text-center text-sm text-muted-foreground">{pix.textoAgradecimentoOferta}</p>
              )}
            </CardContent>
          </Card>
        )}

        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">Campanhas</h2>
          {podeGerenciar && (
            <Button size="sm" variant="outline" className="gap-1.5" onClick={() => setEditando("nova")}>
              <Plus className="h-4 w-4" /> Nova
            </Button>
          )}
        </div>

        {campanhas.length === 0 && (
          <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">Nenhuma campanha aberta no momento.</p>
        )}

        {campanhas.map((c) => (
          <Card key={c.id} className={cn(campanhaId === c.id && "border-olive")}>
            <CardContent className="space-y-3 p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="font-semibold">{c.titulo}</h3>
                  {c.descricao && <p className="text-sm text-muted-foreground">{c.descricao}</p>}
                </div>
                {podeGerenciar && (
                  <Button variant="ghost" size="icon-sm" aria-label="Editar campanha" onClick={() => setEditando(c)}>
                    <Pencil className="h-4 w-4" />
                  </Button>
                )}
              </div>
              {c.meta ? (
                <div className="space-y-1.5">
                  <Progress value={Math.min(100, c.percentual ?? 0)} className="h-2.5 [&>div]:bg-gold" />
                  <p className="flex items-center justify-between text-sm">
                    <span className="font-medium">{formatarReais(c.arrecadado)}</span>
                    <span className="inline-flex items-center gap-1 text-muted-foreground">
                      <Target className="h-3.5 w-3.5" /> {formatarReais(c.meta)} · {(c.percentual ?? 0).toLocaleString("pt-BR")}%
                    </span>
                  </p>
                </div>
              ) : (
                c.arrecadado > 0 && <p className="text-sm">Arrecadado: {formatarReais(c.arrecadado)}</p>
              )}
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant={campanhaId === c.id ? "default" : "outline"} onClick={() => { setCampanhaId(c.id); window.scrollTo({ top: 0, behavior: "smooth" }); }}>
                  Ofertar para esta campanha
                </Button>
                {podeGerenciar && (
                  <Button
                    size="sm"
                    variant="ghost"
                    className="ml-auto text-destructive"
                    onClick={async () => {
                      try {
                        await encerrarCampanha(c.id);
                        setCampanhas((l) => l.filter((x) => x.id !== c.id));
                        if (campanhaId === c.id) setCampanhaId(null);
                        toast.success("Campanha encerrada.");
                      } catch (e) {
                        toast.error(e instanceof Error ? e.message : "Não foi possível encerrar.");
                      }
                    }}
                  >
                    Encerrar
                  </Button>
                )}
              </div>
              {podeGerenciar && c.codigo && <p className="text-[11px] text-muted-foreground">Código no extrato: {c.codigo}</p>}
            </CardContent>
          </Card>
        ))}
      </div>

      {editando && (
        <FormCampanha
          campanha={editando === "nova" ? null : editando}
          onFechar={() => setEditando(null)}
          onSalva={(salva) =>
            setCampanhas((l) => (l.some((x) => x.id === salva.id) ? l.map((x) => (x.id === salva.id ? salva : x)) : [salva, ...l]))
          }
        />
      )}
    </LayoutApp>
  );
}
