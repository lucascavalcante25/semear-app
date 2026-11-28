import type { PushDiagnostico } from "@/modules/notificacoes/api";

export type ResumoDiagnosticoPush = { ok: boolean; titulo: string; detalhe: string };

/** Traduz o diagnóstico do servidor numa frase que o usuário entende. */
export function resumirDiagnosticoPush(d: PushDiagnostico): ResumoDiagnosticoPush {
  if (d.enviado) {
    return {
      ok: true,
      titulo: "Notificação enviada",
      detalhe:
        `Enviada para ${d.dispositivosAtivos} aparelho(s). Se não apareceu em alguns segundos, ` +
        "confira se as notificações do navegador/app estão permitidas nas configurações do celular.",
    };
  }
  return {
    ok: false,
    titulo: "A notificação não saiu",
    detalhe: d.erro || "Motivo desconhecido. Tente desligar e ligar as notificações de novo.",
  };
}
