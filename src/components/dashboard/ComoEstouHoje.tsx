import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { obterComoEstouHoje, registrarComoEstou } from "@/modules/como-estou/api";
import { OPCOES_HUMOR, pedeCuidado, respostaParaHumor, type Humor } from "@/modules/como-estou/opcoes";

/** Pergunta rápida do dia. Triste ou "quero conversar" avisam a liderança pastoral. */
export function ComoEstouHoje() {
  const [carregado, setCarregado] = useState(false);
  const [humor, setHumor] = useState<Humor | null>(null);
  const [respondido, setRespondido] = useState(false);
  const [comentario, setComentario] = useState("");
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    const controle = new AbortController();
    obterComoEstouHoje(controle.signal)
      .then((r) => {
        if (r) {
          setHumor(r.humor);
          setComentario(r.comentario ?? "");
          setRespondido(true);
        }
      })
      .catch(() => undefined)
      .finally(() => !controle.signal.aborted && setCarregado(true));
    return () => controle.abort();
  }, []);

  const enviar = async (h: Humor, texto?: string) => {
    setEnviando(true);
    try {
      await registrarComoEstou(h, texto);
      setHumor(h);
      setRespondido(true);
      toast.success(respostaParaHumor(h));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível salvar agora.");
    } finally {
      setEnviando(false);
    }
  };

  if (!carregado) return null;

  return (
    <Card>
      <CardContent className="space-y-3 p-4">
        <p className="font-semibold">Como você está hoje?</p>
        <div className="grid grid-cols-5 gap-1.5">
          {OPCOES_HUMOR.map((o) => (
            <button
              key={o.valor}
              type="button"
              disabled={enviando}
              aria-pressed={humor === o.valor}
              onClick={() => (pedeCuidado(o.valor) ? setHumor(o.valor) : enviar(o.valor))}
              className={cn(
                "flex flex-col items-center gap-1 rounded-xl border p-2 text-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-olive",
                humor === o.valor ? "border-olive bg-olive/10" : "hover:bg-muted",
              )}
            >
              <span className="text-2xl" aria-hidden>
                {o.emoji}
              </span>
              <span className="text-[10px] leading-tight text-muted-foreground">
                {o.valor === "QUERO_CONVERSAR" ? "Conversar" : o.rotulo}
              </span>
            </button>
          ))}
        </div>

        {pedeCuidado(humor) && (!respondido || comentario) && (
          <div className="space-y-2">
            <Textarea
              rows={2}
              maxLength={300}
              value={comentario}
              onChange={(e) => setComentario(e.target.value)}
              placeholder="Se quiser, conte um pouco (opcional)"
            />
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] text-muted-foreground">Só o pastor, o copastor e a administração da igreja veem.</p>
              <Button size="sm" disabled={enviando} onClick={() => humor && enviar(humor, comentario)}>
                {enviando && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />} Enviar
              </Button>
            </div>
          </div>
        )}

        {respondido && humor && <p className="text-sm text-muted-foreground">{respostaParaHumor(humor)}</p>}
      </CardContent>
    </Card>
  );
}
