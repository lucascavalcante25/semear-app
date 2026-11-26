import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { IdCard } from "lucide-react";
import { LayoutApp } from "@/components/layout";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { usarAutenticacao } from "@/contexts/AuthContext";
import { useIgrejaConfiguracao } from "@/contexts/IgrejaContext";
import { useAvatarUrlCurrentUser } from "@/hooks/use-avatar-url";
import { ROLE_LABELS } from "@/auth/permissions";
import { obterConta, type ContaDTO } from "@/modules/account/api";
import { conteudoQrCarteirinha, dataCurta, membroDesde, numeroMembro } from "@/lib/carteirinha";

const iniciais = (nome?: string) =>
  (nome ?? "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");

/** Carteirinha digital de membro: para mostrar na recepção, em eventos ou em outra igreja. */
export default function PaginaCarteirinha() {
  const { user } = usarAutenticacao();
  const { nomeExibicao, logoUrl } = useIgrejaConfiguracao();
  const avatarUrl = useAvatarUrlCurrentUser();
  const [conta, setConta] = useState<ContaDTO | null>(null);
  const [qr, setQr] = useState<string | null>(null);

  useEffect(() => {
    obterConta().then(setConta).catch(() => setConta(null));
  }, []);

  const id = conta?.id ?? user?.id;
  useEffect(() => {
    QRCode.toDataURL(conteudoQrCarteirinha(nomeExibicao, id), { margin: 1, width: 240 })
      .then(setQr)
      .catch(() => setQr(null));
  }, [nomeExibicao, id]);

  const nome = [conta?.firstName, conta?.lastName].filter(Boolean).join(" ") || user?.name || "";
  const desde = membroDesde(conta?.dataMembroSince, conta?.createdDate);
  const batismo = dataCurta(conta?.dataBatismo);
  const papel = user?.role ? ROLE_LABELS[user.role] : "Membro";

  return (
    <LayoutApp>
      <div className="mx-auto max-w-md space-y-5 pb-10 animate-fade-in">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-deep-blue text-deep-blue-foreground">
            <IdCard className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold">Minha carteirinha</h1>
            <p className="text-sm text-muted-foreground">Mostre na recepção ou em eventos da igreja.</p>
          </div>
        </div>

        <div className="overflow-hidden rounded-3xl bg-gradient-to-br from-deep-blue via-deep-blue to-olive text-white shadow-xl">
          <div className="flex items-center gap-3 border-b border-white/15 px-5 py-4">
            {logoUrl && <img src={logoUrl} alt="" className="h-9 w-9 rounded-full bg-white object-cover" />}
            <div className="min-w-0">
              <p className="truncate font-semibold leading-tight">{nomeExibicao}</p>
              <p className="text-[11px] uppercase tracking-[0.2em] text-white/70">Carteira de membro</p>
            </div>
          </div>

          <div className="flex items-center gap-4 px-5 py-5">
            <Avatar className="h-20 w-20 border-2 border-white/60">
              <AvatarImage src={avatarUrl ?? undefined} alt={nome} />
              <AvatarFallback className="bg-white/20 text-xl text-white">{iniciais(nome)}</AvatarFallback>
            </Avatar>
            <div className="min-w-0 space-y-1">
              <p className="text-lg font-semibold leading-snug">{nome}</p>
              <p className="inline-block rounded-full bg-gold/90 px-2.5 py-0.5 text-xs font-semibold text-deep-blue">{papel}</p>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3 bg-black/15 px-5 py-4 text-sm">
            <div>
              <p className="text-[10px] uppercase tracking-wider text-white/60">Nº</p>
              <p className="font-mono font-semibold">{numeroMembro(id)}</p>
            </div>
            <div>
              <p className="text-[10px] uppercase tracking-wider text-white/60">Membro desde</p>
              <p className="font-semibold">{desde || "—"}</p>
            </div>
            <div>
              <p className="text-[10px] uppercase tracking-wider text-white/60">Batismo</p>
              <p className="font-semibold">{batismo || "—"}</p>
            </div>
          </div>

          <div className="flex justify-center bg-white/5 py-5">
            <div className="rounded-xl bg-white p-2">
              {qr ? <img src={qr} alt="QR Code da carteirinha" className="h-32 w-32" /> : <div className="h-32 w-32" />}
            </div>
          </div>
        </div>

        {!batismo && (
          <p className="text-center text-xs text-muted-foreground">
            Data de batismo e “membro desde” são preenchidas pela secretaria da igreja.
          </p>
        )}
      </div>
    </LayoutApp>
  );
}
