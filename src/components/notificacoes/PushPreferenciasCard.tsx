import { useEffect, useState } from "react";
import { Bell, CheckCircle2, Loader2, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { resumirDiagnosticoPush, type ResumoDiagnosticoPush } from "@/lib/diagnostico-push";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  atualizarPreferenciasNotificacao,
  diagnosticarPush,
  obterPreferenciasNotificacao,
  type PreferenciasNotificacao,
} from "@/modules/notificacoes/api";
import { ErroRequisicaoApi } from "@/modules/api/client";
import {
  ativarPushCompleto,
  desativarPushLocal,
  verificarSuportePush,
} from "@/modules/notificacoes/push";
import { toast } from "sonner";

type CampoPreferencia = Exclude<keyof PreferenciasNotificacao, "devocionalHorario" | "horarioSilenciosoInicio" | "horarioSilenciosoFim">;

/** Das 5h às 22h, de meia em meia hora. */
const HORARIOS_DEVOCIONAL = Array.from({ length: 35 }, (_, i) => {
  const minutos = 5 * 60 + i * 30;
  return `${String(Math.floor(minutos / 60)).padStart(2, "0")}:${minutos % 60 === 0 ? "00" : "30"}`;
});

/** Flags cobertos por "Avisos gerais" (eventos, cultos, escalas, departamentos). */
function payloadAvisosGerais(valor: boolean): PreferenciasNotificacao {
  return {
    avisosGeraisAtivo: valor,
    eventosAtivo: valor,
    escalasAtivo: valor,
    cultosAtivo: valor,
    departamentosAtivo: valor,
  };
}

function mensagemSalvando(campo: CampoPreferencia, ativando: boolean): string {
  if (campo === "pushAtivo") {
    return ativando ? "Ativando notificações push…" : "Desativando notificações push…";
  }
  return ativando ? "Ativando preferência…" : "Desativando preferência…";
}

export function PushPreferenciasCard() {
  const [disponivel, setDisponivel] = useState(false);
  const [carregando, setCarregando] = useState(true);
  const [salvando, setSalvando] = useState(false);
  const [campoSalvando, setCampoSalvando] = useState<CampoPreferencia | null>(null);
  const [mensagemStatus, setMensagemStatus] = useState<string | null>(null);
  const [prefs, setPrefs] = useState<PreferenciasNotificacao>({});
  const [testando, setTestando] = useState(false);
  const [resultadoTeste, setResultadoTeste] = useState<ResumoDiagnosticoPush | null>(null);

  const testarNoCelular = async () => {
    setTestando(true);
    setResultadoTeste(null);
    try {
      setResultadoTeste(resumirDiagnosticoPush(await diagnosticarPush()));
    } catch (e) {
      setResultadoTeste({
        ok: false,
        titulo: "Não foi possível testar",
        detalhe: e instanceof Error ? e.message : "Erro ao falar com o servidor.",
      });
    } finally {
      setTestando(false);
    }
  };

  useEffect(() => {
    const carregar = async () => {
      try {
        const suporte = await verificarSuportePush();
        setDisponivel(suporte);
        if (suporte) {
          const dados = await obterPreferenciasNotificacao();
          // Alinha bundling: se avisos gerais ligados, cultos/eventos/etc. também.
          if (dados.pushAtivo && dados.avisosGeraisAtivo && !dados.cultosAtivo) {
            try {
              const sincronizado = await atualizarPreferenciasNotificacao(payloadAvisosGerais(true));
              setPrefs(sincronizado);
              return;
            } catch {
              /* mantém o que veio */
            }
          }
          setPrefs(dados);
        }
      } catch {
        setDisponivel(false);
      } finally {
        setCarregando(false);
      }
    };
    void carregar();
  }, []);

  if (carregando) {
    return (
      <Card>
        <CardContent className="flex justify-center py-8">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </CardContent>
      </Card>
    );
  }

  if (!disponivel) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Bell className="h-4 w-4" />
            Lembretes no celular
          </CardTitle>
          <CardDescription>
            Notificações push não estão disponíveis neste dispositivo ou ambiente.
          </CardDescription>
        </CardHeader>
      </Card>
    );
  }

  const atualizarCampo = async (campo: CampoPreferencia, valor: boolean) => {
    setSalvando(true);
    setCampoSalvando(campo);
    setMensagemStatus(mensagemSalvando(campo, valor));
    try {
      if (campo === "pushAtivo") {
        if (valor) {
          await ativarPushCompleto();
          // Ao ativar, liga avisos (inclui culto) por padrão; deixa o usuário só escolher o opp. do diario.
          const sincronizado = await atualizarPreferenciasNotificacao({
            ...payloadAvisosGerais(true),
            // não força o diário — permanece como estiver / false
          });
          setPrefs(sincronizado);
          if (sincronizado.dispositivoRegistrado && sincronizado.pushAtivo) {
            toast.success("Dispositivo registrado para receber notificações.");
          } else {
            toast.warning("Push ativado, mas o registro do dispositivo não foi confirmado.");
          }
          return;
        }
        await desativarPushLocal();
        const dados = await obterPreferenciasNotificacao();
        setPrefs(dados);
        toast.success("Notificações push desativadas neste dispositivo.");
        return;
      }
      if (campo === "avisosGeraisAtivo") {
        const atualizado = await atualizarPreferenciasNotificacao(payloadAvisosGerais(valor));
        setPrefs(atualizado);
        toast.success("Preferências atualizadas.");
        return;
      }
      const atualizado = await atualizarPreferenciasNotificacao({ [campo]: valor });
      setPrefs(atualizado);
      toast.success("Preferências atualizadas.");
    } catch (erro) {
      const msg =
        erro instanceof ErroRequisicaoApi
          ? erro.message
          : erro instanceof Error
            ? erro.message
            : "Erro ao salvar preferências.";
      toast.error(msg);
    } finally {
      setSalvando(false);
      setCampoSalvando(null);
      setMensagemStatus(null);
    }
  };

  const atualizarHorarioDevocional = async (horario: string) => {
    setSalvando(true);
    try {
      setPrefs(await atualizarPreferenciasNotificacao({ devocionalHorario: `${horario}:00` }));
      toast.success(`Lembrete do devocional às ${horario}.`);
    } catch {
      toast.error("Não foi possível salvar o horário.");
    } finally {
      setSalvando(false);
    }
  };

  const campos: { key: CampoPreferencia; label: string; descricao?: string }[] = [
    {
      key: "avisosGeraisAtivo",
      label: "Avisos gerais",
      descricao: "Inclui eventos, cultos, escalas e ministérios.",
    },
    { key: "devocionalAtivo", label: "Devocional diário" },
  ];

  return (
    <Card className="relative">
      {salvando && mensagemStatus && (
        <div
          className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 rounded-lg bg-background/80 backdrop-blur-[1px]"
          role="status"
          aria-live="polite"
          aria-busy="true"
        >
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <p className="text-sm font-medium text-foreground">{mensagemStatus}</p>
          <p className="text-xs text-muted-foreground">Aguarde um instante…</p>
        </div>
      )}

      <CardHeader>
        <CardTitle className="text-base flex items-center gap-2">
          <Bell className="h-4 w-4" />
          Lembretes no celular
        </CardTitle>
        <CardDescription>
          Notificações importantes da igreja. Lembretes de culto ficam ativos junto com os avisos gerais.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <div className="flex items-center justify-between gap-4">
          <Label htmlFor="pushAtivo" className="flex-1">
            Ativar notificações push
          </Label>
          <Switch
            id="pushAtivo"
            checked={Boolean(prefs.pushAtivo)}
            disabled={salvando}
            onCheckedChange={(v) => void atualizarCampo("pushAtivo", v)}
          />
        </div>

        {salvando && campoSalvando === "pushAtivo" && mensagemStatus && (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
            {mensagemStatus}
          </p>
        )}

        {prefs.pushAtivo && prefs.dispositivoRegistrado && !salvando && (
          <p className="flex items-center gap-2 text-sm text-emerald-600 dark:text-emerald-400">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            Este dispositivo está registrado para receber notificações.
          </p>
        )}

        {prefs.pushAtivo && !prefs.dispositivoRegistrado && !salvando && (
          <p className="text-sm text-amber-600 dark:text-amber-400">
            Permissão concedida, mas o dispositivo ainda não foi registrado no servidor.
          </p>
        )}

        {prefs.pushAtivo && (
          <div className="space-y-4 pl-1 border-l-2 border-muted ml-1">
            {campos.map(({ key, label, descricao }) => (
              <div key={key} className="flex items-center justify-between gap-4 pl-3">
                <div className="min-w-0 flex-1">
                  <Label
                    htmlFor={key}
                    className={salvando && campoSalvando === key ? "opacity-70" : ""}
                  >
                    {label}
                  </Label>
                  {descricao && (
                    <p className="text-xs text-muted-foreground mt-0.5">{descricao}</p>
                  )}
                </div>
                <Switch
                  id={key}
                  checked={Boolean(prefs[key])}
                  disabled={salvando}
                  onCheckedChange={(v) => void atualizarCampo(key, v)}
                />
              </div>
            ))}
            <div className="space-y-2 pl-3">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="gap-1.5"
                disabled={testando || salvando}
                onClick={() => void testarNoCelular()}
              >
                {testando ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                Testar no meu celular
              </Button>
              {resultadoTeste && (
                <div
                  role="status"
                  className={
                    resultadoTeste.ok
                      ? "rounded-md border border-emerald-200 bg-emerald-50 p-2.5 text-xs text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300"
                      : "rounded-md border border-amber-200 bg-amber-50 p-2.5 text-xs text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-300"
                  }
                >
                  <p className="font-semibold">{resultadoTeste.titulo}</p>
                  <p className="mt-0.5">{resultadoTeste.detalhe}</p>
                </div>
              )}
            </div>
            {prefs.devocionalAtivo && (
              <div className="flex items-center justify-between gap-4 pl-3">
                <div className="min-w-0 flex-1">
                  <Label htmlFor="devocionalHorario">Horário do devocional</Label>
                  <p className="text-xs text-muted-foreground mt-0.5">Escolha o melhor momento do seu dia.</p>
                </div>
                <select
                  id="devocionalHorario"
                  className="h-9 rounded-md border bg-background px-2 text-sm"
                  disabled={salvando}
                  value={(prefs.devocionalHorario ?? "06:30").slice(0, 5)}
                  onChange={(e) => void atualizarHorarioDevocional(e.target.value)}
                >
                  {HORARIOS_DEVOCIONAL.map((h) => (
                    <option key={h} value={h}>
                      {h}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
