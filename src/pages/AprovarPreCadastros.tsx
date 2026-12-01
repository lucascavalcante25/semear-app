import { toast } from "sonner";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { LayoutApp } from "@/components/layout";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import {
  listarPreCadastrosParaAprovacao,
  obterPreCadastroPorId,
  listarPossiveisDuplicados,
  type PossivelDuplicado,
  aprovarPreCadastro,
  rejeitarPreCadastro,
  excluirPreCadastro,
  cpfValidoParaAprovacao,
  type PreCadastroCompleto,
} from "@/modules/auth/preCadastro";
import {
  FULL_ACCESS_PERMISSIONS,
  MEMBRO_DEFAULT_PERMISSIONS,
  MODULE_LABELS,
  permissionsToModules,
  ROLE_ALLOWED_MODULES,
  MODULOS_DESATIVADOS,
  ROLE_LABELS,
  type ModuleKey,
  type Role,
} from "@/auth/permissions";
import { useAutenticacao } from "@/contexts/AuthContext";
import { useNotificacoes } from "@/contexts/NotificationsContext";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Check, X, User, ChevronLeft, Loader2, Trash2 } from "lucide-react";

const PERFIS_APROVACAO: Role[] = [
  "membro",
  "lider",
  "pastor",
  "copastor",
  "secretaria",
  "tesouraria",
  "admin",
];

export default function AprovarPreCadastros() {
  const { user } = useAutenticacao();
  const { refreshNotificacoes } = useNotificacoes();
  const navigate = useNavigate();
  const [lista, setLista] = useState<PreCadastroCompleto[]>([]);
  const [detalhe, setDetalhe] = useState<PreCadastroCompleto | null>(null);
  const [duplicados, setDuplicados] = useState<PossivelDuplicado[]>([]);
  const [perfilSelecionado, setPerfilSelecionado] = useState<Role>("membro");
  const [modulesSelecionados, setModulesSelecionados] = useState<ModuleKey[]>(
    MEMBRO_DEFAULT_PERMISSIONS.map((p) => p.module),
  );
  const [carregando, setCarregando] = useState(true);
  const [processando, setProcessando] = useState<string | null>(null);
  const [confirmarExclusao, setConfirmarExclusao] = useState(false);

  const podeAprovar = ["admin", "pastor", "copastor", "secretaria"].includes(user?.role ?? "");

  useEffect(() => {
    if (!podeAprovar) {
      navigate("/", { replace: true });
      return;
    }
    const carregar = async () => {
      setCarregando(true);
      try {
        const dados = await listarPreCadastrosParaAprovacao();
        setLista(dados);
      } catch {
        setLista([]);
      } finally {
        setCarregando(false);
      }
    };
    void carregar();
  }, [podeAprovar, navigate]);

  const abrirDetalhe = async (id: string | number) => {
    const item = await obterPreCadastroPorId(id);
    setDetalhe(item ?? null);
    setDuplicados(item ? await listarPossiveisDuplicados(id) : []);
  };

  const voltarLista = () => setDetalhe(null);

  useEffect(() => {
    if (!detalhe) return;
    const perfil = (detalhe.perfilSolicitado ?? "").toString().toLowerCase();
    if (PERFIS_APROVACAO.includes(perfil as Role)) {
      setPerfilSelecionado(perfil as Role);
      return;
    }
    setPerfilSelecionado("membro");
  }, [detalhe]);

  useEffect(() => {
    if (perfilSelecionado === "membro") {
      setModulesSelecionados(MEMBRO_DEFAULT_PERMISSIONS.map((p) => p.module));
    } else {
      setModulesSelecionados(ROLE_ALLOWED_MODULES[perfilSelecionado] ?? []);
    }
  }, [perfilSelecionado]);

  const handleAprovar = async (id: string | number, perfil: Role) => {
    if (detalhe && !cpfValidoParaAprovacao(detalhe.cpf)) {
      toast.error("CPF inválido neste pré-cadastro. Rejeite ou exclua o registro.");
      return;
    }
    setProcessando(String(id));
    try {
      const isMembro = perfil === "membro";
      const isFullAccess = ["admin", "pastor", "copastor", "lider", "secretaria"].includes(perfil);
      const modulesParaEnviar =
        isMembro
          ? permissionsToModules(MEMBRO_DEFAULT_PERMISSIONS)
          : isFullAccess
            ? permissionsToModules(FULL_ACCESS_PERMISSIONS)
            : permissionsToModules(
                modulesSelecionados.map((m) => ({ module: m, access: "WRITE" as const })),
              );
      await aprovarPreCadastro(id, perfil, modulesParaEnviar);
      setLista((prev) => prev.filter((i) => String(i.id) !== String(id)));
      setDetalhe(null);
      await refreshNotificacoes();
    } catch (err) {
      console.error(err);
    } finally {
      setProcessando(null);
    }
  };

  const handleRejeitar = async (id: string | number) => {
    setProcessando(String(id));
    try {
      await rejeitarPreCadastro(id);
      setLista((prev) => prev.filter((i) => String(i.id) !== String(id)));
      setDetalhe(null);
      await refreshNotificacoes();
    } catch (err) {
      console.error(err);
    } finally {
      setProcessando(null);
    }
  };

  const handleExcluir = async (id: string | number) => {
    setProcessando(String(id));
    try {
      await excluirPreCadastro(id);
      setLista((prev) => prev.filter((i) => String(i.id) !== String(id)));
      setDetalhe(null);
      setConfirmarExclusao(false);
      await refreshNotificacoes();
    } catch (err) {
      console.error(err);
    } finally {
      setProcessando(null);
    }
  };

  if (!podeAprovar) {
    return null;
  }

  const formatarCpf = (cpf?: string) => {
    if (!cpf) return "-";
    const d = cpf.replace(/\D/g, "");
    if (d.length < 11) return cpf;
    return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}`;
  };

  if (detalhe) {
    return (
      <LayoutApp>
      <div className="space-y-6">
        <Button variant="ghost" size="sm" onClick={voltarLista}>
          <ChevronLeft className="mr-2 h-4 w-4" />
          Voltar
        </Button>
        <Card>
          <CardHeader>
            <h2 className="text-xl font-semibold">Dados do solicitante</h2>
          </CardHeader>
          <CardContent className="space-y-4">
            {!cpfValidoParaAprovacao(detalhe.cpf) && (
              <p className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:bg-amber-950/30 dark:text-amber-100">
                Este registro tem CPF inválido (dados de teste ou cadastro incompleto). Rejeite ou exclua — não é
                possível aprovar.
              </p>
            )}
            {duplicados.length > 0 && (
              <div className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:bg-amber-950/30 dark:text-amber-100">
                <p className="font-medium">Pode ser alguém que já tem conta:</p>
                <ul className="mt-1 list-disc pl-5">
                  {duplicados.map((d) => (
                    <li key={d.id}>{d.nome}</li>
                  ))}
                </ul>
                <p className="mt-1">
                  Mesmo nascimento com nome parecido, ou mesmo telefone. Confira antes de aprovar para não criar
                  conta duplicada (se for parente com o mesmo celular, pode aprovar).
                </p>
              </div>
            )}
            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <span className="text-sm text-muted-foreground">Nome completo</span>
                <p className="font-medium">{detalhe.nomeCompleto ?? "-"}</p>
              </div>
              <div>
                <span className="text-sm text-muted-foreground">CPF</span>
                <p className="font-medium">{formatarCpf(detalhe.cpf)}</p>
              </div>
              <div>
                <span className="text-sm text-muted-foreground">E-mail</span>
                <p className="font-medium">{detalhe.email || "Não informado (completa depois)"}</p>
              </div>
              <div>
                <span className="text-sm text-muted-foreground">Telefone</span>
                <p className="font-medium">{detalhe.telefone ?? "-"}</p>
              </div>
              <div>
                <span className="text-sm text-muted-foreground">Perfil solicitado</span>
                <p className="font-medium">
                  {detalhe.perfilSolicitado
                    ? ROLE_LABELS[(detalhe.perfilSolicitado.toLowerCase() as Role) ?? "membro"] ??
                      detalhe.perfilSolicitado
                    : "-"}
                </p>
              </div>
              <div>
                <span className="text-sm text-muted-foreground">Data de nascimento</span>
                <p className="font-medium">{detalhe.dataNascimento ?? "-"}</p>
              </div>
            </div>
            {detalhe.endereco && (
              <div>
                <span className="text-sm text-muted-foreground">Endereço</span>
                <p className="font-medium">
                  {detalhe.endereco.logradouro}, {detalhe.endereco.numero} -{" "}
                  {detalhe.endereco.bairro}, {detalhe.endereco.cidade}/{detalhe.endereco.estado} -{" "}
                  {detalhe.endereco.cep}
                </p>
              </div>
            )}
            {detalhe.observacoes && (
              <div>
                <span className="text-sm text-muted-foreground">Observações</span>
                <p className="font-medium">{detalhe.observacoes}</p>
              </div>
            )}
            <div className="grid gap-4 pt-4 lg:grid-cols-2">
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label>Perfil a conceder</Label>
                  <Select
                    value={perfilSelecionado}
                    onValueChange={(value) => setPerfilSelecionado(value as Role)}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Selecione o perfil" />
                    </SelectTrigger>
                    <SelectContent>
                      {PERFIS_APROVACAO.map((perfil) => (
                        <SelectItem key={perfil} value={perfil}>
                          {ROLE_LABELS[perfil]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label>Módulos de acesso</Label>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {(ROLE_ALLOWED_MODULES[perfilSelecionado] ?? []).filter((mod) => !MODULOS_DESATIVADOS.has(mod)).map((mod) => {
                      const checked = modulesSelecionados.includes(mod);
                      return (
                        <label
                          key={mod}
                          className="flex items-center gap-2 rounded-md border px-3 py-2 text-sm cursor-pointer"
                        >
                          <Checkbox
                            checked={checked}
                            onCheckedChange={(value) => {
                              const isChecked = value === true;
                              setModulesSelecionados((prev) => {
                                const next = new Set(prev);
                                if (isChecked) next.add(mod);
                                else next.delete(mod);
                                return Array.from(next);
                              });
                            }}
                          />
                          <span>{MODULE_LABELS[mod]}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="flex flex-col items-stretch gap-2 sm:flex-row sm:items-end">
                <Button
                  className="sm:flex-1"
                  onClick={() => handleAprovar(detalhe.id!, perfilSelecionado)}
                  disabled={!!processando || !cpfValidoParaAprovacao(detalhe.cpf)}
                >
                  {processando === String(detalhe.id) ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : (
                    <Check className="mr-2 h-4 w-4" />
                  )}
                  Aprovar
                </Button>
                <Button
                  variant="destructive"
                  onClick={() => handleRejeitar(detalhe.id!)}
                  disabled={!!processando}
                >
                  <X className="mr-2 h-4 w-4" />
                  Rejeitar
                </Button>
                <Button
                  variant="outline"
                  className="border-destructive/40 text-destructive hover:bg-destructive/10"
                  onClick={() => setConfirmarExclusao(true)}
                  disabled={!!processando}
                >
                  <Trash2 className="mr-2 h-4 w-4" />
                  Excluir
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <AlertDialog open={confirmarExclusao} onOpenChange={setConfirmarExclusao}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir solicitação</AlertDialogTitle>
            <AlertDialogDescription>
              Tem certeza que deseja excluir esta solicitação de pré-cadastro? Esta ação não pode ser desfeita.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => handleExcluir(detalhe.id!)}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      </LayoutApp>
    );
  }

  return (
    <LayoutApp>
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Pré-cadastros pendentes</h1>
        <p className="text-muted-foreground">
          Solicitações aguardando sua aprovação. Clique para ver os dados e aprovar ou rejeitar.
        </p>
      </div>

      {carregando ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </div>
      ) : lista.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-muted-foreground">
            Nenhum pré-cadastro pendente no momento.
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2">
          {lista.map((item) => (
            <Card
              key={item.id}
              className="cursor-pointer hover:bg-muted/50 transition-colors"
              onClick={() => abrirDetalhe(item.id!)}
            >
              <CardContent className="flex items-center justify-between gap-3 py-4">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-muted">
                    <User className="h-5 w-5 text-muted-foreground" />
                  </div>
                  <div>
                    <p className="font-medium">{item.nomeCompleto ?? "Sem nome"}</p>
                    <p className="text-sm text-muted-foreground">
                      {item.email ?? formatarCpf(item.cpf)} • Perfil:{" "}
                      {item.perfilSolicitado ?? "-"}
                    </p>
                  </div>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1">
                <Badge variant="secondary">{item.status ?? "PENDENTE"}</Badge>
                {!cpfValidoParaAprovacao(item.cpf) && (
                  <Badge variant="outline" className="text-amber-700 border-amber-300">
                    CPF inválido
                  </Badge>
                )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
    </LayoutApp>
  );
}
