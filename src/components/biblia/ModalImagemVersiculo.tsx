import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Download, Loader2, Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useIgrejaConfiguracao } from "@/contexts/IgrejaContext";
import { cn } from "@/lib/utils";
import { TEMAS_IMAGEM, gerarImagemVersiculo, type TemaImagem } from "@/lib/imagem-versiculo";

type Props = {
  aberto: boolean;
  onAbertoChange: (aberto: boolean) => void;
  texto: string;
  referencia: string;
  versao?: string;
};

const nomeArquivo = (referencia: string) =>
  `versiculo-${referencia.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-zA-Z0-9]+/g, "-").toLowerCase()}.png`;

/** Gera um cartão bonito do versículo, com o nome e o logo da igreja, para mandar no WhatsApp ou Instagram. */
export function ModalImagemVersiculo({ aberto, onAbertoChange, texto, referencia, versao }: Props) {
  const { nomeExibicao, logoUrl } = useIgrejaConfiguracao();
  const [tema, setTema] = useState<TemaImagem>(TEMAS_IMAGEM[0]);
  const [imagem, setImagem] = useState<Blob | null>(null);
  const [previa, setPrevia] = useState<string | null>(null);
  const [gerando, setGerando] = useState(false);

  useEffect(() => {
    if (!aberto) return;
    let cancelado = false;
    setGerando(true);
    gerarImagemVersiculo({ texto, referencia, versao, igreja: nomeExibicao, logoUrl, tema })
      .then((blob) => {
        if (cancelado) return;
        setImagem(blob);
        setPrevia((anterior) => {
          if (anterior) URL.revokeObjectURL(anterior);
          return URL.createObjectURL(blob);
        });
      })
      .catch(() => !cancelado && toast.error("Não foi possível gerar a imagem."))
      .finally(() => !cancelado && setGerando(false));
    return () => {
      cancelado = true;
    };
  }, [aberto, texto, referencia, versao, nomeExibicao, logoUrl, tema]);

  useEffect(() => () => {
    if (previa) URL.revokeObjectURL(previa);
  }, [previa]);

  const arquivo = () => (imagem ? new File([imagem], nomeArquivo(referencia), { type: "image/png" }) : null);

  const baixar = () => {
    const f = arquivo();
    if (!f) return;
    const url = URL.createObjectURL(f);
    const a = document.createElement("a");
    a.href = url;
    a.download = f.name;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const compartilhar = async () => {
    const f = arquivo();
    if (!f) return;
    try {
      if (navigator.canShare?.({ files: [f] })) {
        await navigator.share({ files: [f], title: referencia, text: `${referencia} — ${nomeExibicao}` });
      } else {
        baixar();
        toast.info("Imagem baixada. É só anexar onde quiser compartilhar.");
      }
    } catch {
      /* usuário cancelou */
    }
  };

  return (
    <Dialog open={aberto} onOpenChange={onAbertoChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Imagem do versículo</DialogTitle>
          <DialogDescription>Escolha o estilo e compartilhe com quem você ama.</DialogDescription>
        </DialogHeader>

        <div className="relative mx-auto aspect-[4/5] w-full max-w-[320px] overflow-hidden rounded-xl border bg-muted">
          {previa && <img src={previa} alt={`Imagem de ${referencia}`} className="h-full w-full object-cover" />}
          {gerando && (
            <div className="absolute inset-0 flex items-center justify-center bg-background/40">
              <Loader2 className="h-6 w-6 animate-spin" />
            </div>
          )}
        </div>

        <div className="flex justify-center gap-3" role="radiogroup" aria-label="Estilo da imagem">
          {TEMAS_IMAGEM.map((t) => (
            <button
              key={t.id}
              type="button"
              role="radio"
              aria-checked={t.id === tema.id}
              aria-label={t.nome}
              title={t.nome}
              onClick={() => setTema(t)}
              className={cn(
                "h-10 w-10 rounded-full border-2 transition-transform",
                t.id === tema.id ? "scale-110 border-foreground" : "border-transparent",
              )}
              style={{ background: `linear-gradient(135deg, ${t.fundo[0]}, ${t.fundo[1]})` }}
            />
          ))}
        </div>

        <div className="grid grid-cols-2 gap-2">
          <Button variant="outline" className="gap-2" onClick={baixar} disabled={!imagem || gerando}>
            <Download className="h-4 w-4" /> Baixar
          </Button>
          <Button className="gap-2" onClick={compartilhar} disabled={!imagem || gerando}>
            <Share2 className="h-4 w-4" /> Compartilhar
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
