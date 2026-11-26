import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Check, HeartHandshake, MessageCircle } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { usarAutenticacao } from "@/contexts/AuthContext";
import { dataCurta } from "@/lib/carteirinha";
import { listarCuidadoPastoral, marcarCuidadoAtendido, type ItemCuidado } from "@/modules/como-estou/api";
import { OPCOES_HUMOR, linkWhatsapp } from "@/modules/como-estou/opcoes";

const PAPEIS_PASTORAIS = new Set(["super_admin", "admin", "admin_igreja", "pastor", "copastor"]);

/** Para a liderança pastoral: quem disse estar triste ou quis conversar nos últimos 7 dias. */
export function CuidadoPastoral() {
  const { user } = usarAutenticacao();
  const pode = Boolean(user?.role && PAPEIS_PASTORAIS.has(user.role));
  const [itens, setItens] = useState<ItemCuidado[]>([]);

  useEffect(() => {
    if (!pode) return;
    const controle = new AbortController();
    listarCuidadoPastoral(controle.signal).then(setItens).catch(() => setItens([]));
    return () => controle.abort();
  }, [pode]);

  if (!pode || itens.length === 0) return null;

  const atender = async (id: number) => {
    try {
      await marcarCuidadoAtendido(id);
      setItens((l) => l.filter((i) => i.id !== id));
      toast.success("Marcado como atendido.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível salvar.");
    }
  };

  return (
    <Card className="border-rose-200 dark:border-rose-900">
      <CardContent className="space-y-3 p-4">
        <p className="flex items-center gap-2 font-semibold">
          <HeartHandshake className="h-5 w-5 text-rose-600" /> Cuidado pastoral
          <span className="ml-auto rounded-full bg-rose-100 px-2 py-0.5 text-xs text-rose-700 dark:bg-rose-950 dark:text-rose-300">
            {itens.length}
          </span>
        </p>
        <ul className="divide-y">
          {itens.map((i) => {
            const opcao = OPCOES_HUMOR.find((o) => o.valor === i.humor);
            const whatsapp = linkWhatsapp(i.telefone);
            return (
              <li key={i.id} className="space-y-1.5 py-2.5">
                <div className="flex items-center gap-2">
                  <span aria-hidden>{opcao?.emoji}</span>
                  <span className="font-medium">{i.nome}</span>
                  <span className="ml-auto text-xs text-muted-foreground">{dataCurta(i.data)}</span>
                </div>
                <p className="text-xs text-muted-foreground">{opcao?.rotulo}</p>
                {i.comentario && <p className="rounded-md bg-muted/60 p-2 text-sm">{i.comentario}</p>}
                <div className="flex gap-2">
                  {whatsapp && (
                    <Button asChild size="sm" variant="outline" className="gap-1.5">
                      <a href={whatsapp} target="_blank" rel="noopener noreferrer">
                        <MessageCircle className="h-4 w-4" /> WhatsApp
                      </a>
                    </Button>
                  )}
                  <Button size="sm" variant="ghost" className="gap-1.5" onClick={() => atender(i.id)}>
                    <Check className="h-4 w-4" /> Atendido
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      </CardContent>
    </Card>
  );
}
