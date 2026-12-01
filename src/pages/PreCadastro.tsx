import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowLeft, Loader2, ShieldCheck, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { CampoSenha } from "@/components/ui/password-input";
import { DatePicker } from "@/components/ui/date-picker";
import { PublicPageShell } from "@/components/layout/PublicPageShell";
import { SeletorIgreja } from "@/components/igreja/SeletorIgreja";
import { enviarPreCadastro } from "@/modules/auth/preCadastro";
import { listarIgrejasPublicas, type IgrejaPublica } from "@/modules/igreja/api";
import { obterTokenFCM, solicitarPermissaoPush, verificarSuportePush } from "@/modules/notificacoes/push";
import {
  aplicarMascaraCpf,
  aplicarMascaraTelefone,
  apiParaMascaraData,
  dataMascaraParaApi,
} from "@/lib/mascara-telefone";
import {
  primeiroCampoComErro,
  validarPedidoAcesso,
  type ErrosPedidoAcesso,
  type FormPedidoAcesso,
} from "@/lib/pre-cadastro-validacao";
import { PLATAFORMA } from "@/lib/plataforma";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

const FORM_INICIAL: FormPedidoAcesso = {
  igrejaId: undefined,
  nomeCompleto: "",
  cpf: "",
  telefone: "",
  dataNascimento: "",
  email: "",
  senha: "",
  confirmarSenha: "",
  aceitePrivacidade: false,
  receberNotificacoes: true,
};

function Campo({
  id,
  label,
  dica,
  erro,
  children,
}: {
  id: string;
  label: string;
  dica?: string;
  erro?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      {children}
      {erro ? (
        <p className="text-sm text-destructive" role="alert">
          {erro}
        </p>
      ) : (
        dica && <p className="text-xs text-muted-foreground">{dica}</p>
      )}
    </div>
  );
}

/** Tenta ativar as notificações do aparelho junto com o pedido (para avisar quando for aprovado). */
async function prepararPush(): Promise<{ pushToken: string | null; pushPlataforma: string | null; pushNavegador: string | null }> {
  const vazio = { pushToken: null, pushPlataforma: null, pushNavegador: null };
  try {
    if (!(await verificarSuportePush())) return vazio;
    if ((await solicitarPermissaoPush()) !== "granted") return vazio;
    const ua = navigator.userAgent;
    return {
      pushToken: await obterTokenFCM(),
      pushPlataforma: "WEB_PWA",
      pushNavegador: ua.includes("Edg/") ? "Edge" : ua.includes("Chrome/") ? "Chrome" : ua.includes("Firefox/") ? "Firefox" : "Outro",
    };
  } catch {
    return vazio;
  }
}

export default function PreCadastro() {
  const [searchParams] = useSearchParams();
  const [form, setForm] = useState(FORM_INICIAL);
  const [erros, setErros] = useState<ErrosPedidoAcesso>({});
  const [enviando, setEnviando] = useState(false);
  const [enviado, setEnviado] = useState(false);
  const [igrejas, setIgrejas] = useState<IgrejaPublica[]>([]);
  const [carregandoIgrejas, setCarregandoIgrejas] = useState(true);
  const refs = useRef<Partial<Record<keyof FormPedidoAcesso, HTMLElement | null>>>({});

  useEffect(() => {
    let ativo = true;
    void (async () => {
      const lista = await listarIgrejasPublicas();
      if (!ativo) return;
      setIgrejas(lista);
      setCarregandoIgrejas(false);
      // Link de convite: /pre-cadastro?igreja=ID já escolhe a igreja.
      const doConvite = Number(searchParams.get("igreja"));
      const escolhida =
        lista.find((i) => i.id === doConvite)?.id ?? (lista.length === 1 ? lista[0].id : undefined);
      if (escolhida != null) setForm((f) => (f.igrejaId ? f : { ...f, igrejaId: escolhida }));
    })();
    return () => {
      ativo = false;
    };
  }, [searchParams]);

  const set = <K extends keyof FormPedidoAcesso>(campo: K, valor: FormPedidoAcesso[K]) => {
    setForm((f) => ({ ...f, [campo]: valor }));
    setErros((e) => ({ ...e, [campo]: undefined }));
  };

  const enviar = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const validacao = validarPedidoAcesso(form);
    if (Object.keys(validacao).length > 0) {
      setErros(validacao);
      const campo = primeiroCampoComErro(validacao);
      if (campo) refs.current[campo]?.focus();
      return;
    }

    setEnviando(true);
    try {
      const push = form.receberNotificacoes ? await prepararPush() : null;
      await enviarPreCadastro({
        igrejaId: form.igrejaId,
        nomeCompleto: form.nomeCompleto.trim().replace(/\s+/g, " "),
        cpf: form.cpf,
        telefone: form.telefone,
        dataNascimento: dataMascaraParaApi(form.dataNascimento),
        email: form.email,
        senha: form.senha,
        receberNotificacoes: Boolean(push?.pushToken),
        ...(push ?? {}),
      });
      setEnviado(true);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Não foi possível enviar agora. Tente novamente.");
    } finally {
      setEnviando(false);
    }
  };

  if (enviado) {
    return (
      <PublicPageShell titulo="Pedido enviado!" subtitulo="Agora é só aguardar a liberação da igreja.">
        <Card className="w-full shadow-lg">
          <CardHeader className="space-y-3 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-olive/10">
              <ShieldCheck className="h-7 w-7 text-olive" />
            </div>
            <CardDescription className="text-center text-base">
              Quando a secretaria aprovar, você entra com seu <strong>CPF</strong> e a <strong>senha</strong> que acabou de
              criar. O resto do cadastro (endereço, contato de emergência…) você completa depois, já dentro do app.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild className="w-full bg-olive text-olive-foreground hover:bg-olive/90">
              <Link to="/login">Ir para o login</Link>
            </Button>
          </CardContent>
        </Card>
      </PublicPageShell>
    );
  }

  const mostrarSeletorIgreja = carregandoIgrejas || igrejas.length > 1 || !form.igrejaId;

  return (
    <PublicPageShell
      titulo="Pedir acesso"
      subtitulo={`Leva 1 minuto. Depois de aprovado, você completa o resto dentro do ${PLATAFORMA.nome}.`}
    >
      <form onSubmit={enviar} className="w-full" noValidate>
        <Card>
          <CardContent className="space-y-4 pt-6">
            {mostrarSeletorIgreja && (
              <Campo id="igreja" label="Sua igreja" erro={erros.igrejaId}>
                <SeletorIgreja
                  id="igreja"
                  igrejas={igrejas}
                  value={form.igrejaId}
                  carregando={carregandoIgrejas}
                  erro={erros.igrejaId}
                  onChange={(id) => set("igrejaId", id)}
                />
              </Campo>
            )}

            <Campo id="nomeCompleto" label="Nome completo" erro={erros.nomeCompleto}>
              <Input
                id="nomeCompleto"
                ref={(el) => {
                  refs.current.nomeCompleto = el;
                }}
                autoComplete="name"
                value={form.nomeCompleto}
                onChange={(e) => set("nomeCompleto", e.target.value)}
                aria-invalid={Boolean(erros.nomeCompleto)}
              />
            </Campo>

            <div className="grid gap-4 sm:grid-cols-2">
              <Campo id="cpf" label="CPF" dica="Será o seu login." erro={erros.cpf}>
                <Input
                  id="cpf"
                  ref={(el) => {
                    refs.current.cpf = el;
                  }}
                  inputMode="numeric"
                  autoComplete="username"
                  placeholder="000.000.000-00"
                  value={form.cpf}
                  onChange={(e) => set("cpf", aplicarMascaraCpf(e.target.value))}
                  aria-invalid={Boolean(erros.cpf)}
                />
              </Campo>
              <Campo id="telefone" label="WhatsApp" erro={erros.telefone}>
                <Input
                  id="telefone"
                  ref={(el) => {
                    refs.current.telefone = el;
                  }}
                  inputMode="tel"
                  autoComplete="tel"
                  placeholder="(00) 00000-0000"
                  value={form.telefone}
                  onChange={(e) => set("telefone", aplicarMascaraTelefone(e.target.value))}
                  aria-invalid={Boolean(erros.telefone)}
                />
              </Campo>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Campo id="dataNascimento" label="Data de nascimento" erro={erros.dataNascimento}>
                <DatePicker
                  id="dataNascimento"
                  value={dataMascaraParaApi(form.dataNascimento) || undefined}
                  onChange={(v) => set("dataNascimento", v ? apiParaMascaraData(v) : "")}
                  rejeitarFuturo
                  className={
                    erros.dataNascimento ? "[&_input]:border-destructive [&_input]:focus-visible:ring-destructive" : undefined
                  }
                />
              </Campo>
              <Campo id="email" label="E-mail (opcional)" erro={erros.email}>
                <Input
                  id="email"
                  type="email"
                  ref={(el) => {
                    refs.current.email = el;
                  }}
                  autoComplete="email"
                  placeholder="seuemail@exemplo.com"
                  value={form.email}
                  onChange={(e) => set("email", e.target.value)}
                  aria-invalid={Boolean(erros.email)}
                />
              </Campo>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Campo id="senha" label="Crie uma senha" dica="Mínimo de 8 caracteres." erro={erros.senha}>
                <CampoSenha
                  id="senha"
                  value={form.senha}
                  onChange={(v) => set("senha", v)}
                  autoComplete="new-password"
                  aria-label="Senha"
                  inputClassName={cn(erros.senha && "border-destructive focus-visible:ring-destructive")}
                />
              </Campo>
              <Campo id="confirmarSenha" label="Repita a senha" erro={erros.confirmarSenha}>
                <CampoSenha
                  id="confirmarSenha"
                  value={form.confirmarSenha}
                  onChange={(v) => set("confirmarSenha", v)}
                  autoComplete="new-password"
                  aria-label="Confirmar senha"
                  inputClassName={cn(erros.confirmarSenha && "border-destructive focus-visible:ring-destructive")}
                />
              </Campo>
            </div>

            <div className="space-y-2 rounded-lg border border-border p-3">
              <label htmlFor="receberNotificacoes" className="flex cursor-pointer items-start gap-3">
                <Checkbox
                  id="receberNotificacoes"
                  checked={form.receberNotificacoes}
                  onCheckedChange={(v) => set("receberNotificacoes", v === true)}
                  className="mt-0.5"
                />
                <span className="text-sm">Avise-me neste celular quando meu acesso for liberado</span>
              </label>
              <label htmlFor="aceitePrivacidade" className="flex cursor-pointer items-start gap-3">
                <Checkbox
                  id="aceitePrivacidade"
                  ref={(el) => {
                    refs.current.aceitePrivacidade = el;
                  }}
                  checked={form.aceitePrivacidade}
                  onCheckedChange={(v) => set("aceitePrivacidade", v === true)}
                  className="mt-0.5"
                />
                <span className="text-sm">
                  Autorizo a igreja a usar meus dados para a gestão de membros, conforme a LGPD.
                </span>
              </label>
              {erros.aceitePrivacidade && (
                <p className="text-sm text-destructive" role="alert">
                  {erros.aceitePrivacidade}
                </p>
              )}
            </div>

            <Button
              type="submit"
              className="h-11 w-full gap-2 bg-olive text-olive-foreground hover:bg-olive/90"
              disabled={enviando || carregandoIgrejas || igrejas.length === 0}
            >
              {enviando ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserPlus className="h-4 w-4" />}
              {enviando ? "Enviando…" : "Pedir acesso"}
            </Button>
            {!carregandoIgrejas && igrejas.length === 0 && (
              <p className="text-center text-sm text-muted-foreground">
                Nenhuma igreja aceitando cadastros no momento. Fale com a secretaria.
              </p>
            )}
          </CardContent>
        </Card>

        <Button asChild variant="ghost" className="mt-3 w-full">
          <Link to="/login" className="gap-2">
            <ArrowLeft className="h-4 w-4" />
            Já tenho acesso
          </Link>
        </Button>
      </form>
    </PublicPageShell>
  );
}
