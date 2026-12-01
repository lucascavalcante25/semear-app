import { useCallback, useEffect, useMemo, useState } from "react";
import { Loader2, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { DatePicker } from "@/components/ui/date-picker";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { requisicaoApi } from "@/modules/api/client";
import { buscarEnderecoPorCep } from "@/lib/viacep";
import { aplicarMascaraCep, aplicarMascaraTelefone } from "@/lib/mascara-telefone";
import { UFS_BRASIL } from "@/lib/ufs-brasil";
import {
  adiarAte,
  ETAPAS_CADASTRO,
  modalDeveAbrir,
  montarAtualizacaoConta,
  type ContaPerfil,
  type EtapaCadastro,
} from "@/lib/completar-cadastro";
import { useCadastroIncompleto, useEventoAbrirCompletarCadastro } from "@/hooks/use-cadastro-incompleto";

const chaveAdiamento = (login: string) => `semear.completarCadastro.adiadoAte.${login}`;

function lerAdiamento(login: string): number | null {
  try {
    const v = window.localStorage.getItem(chaveAdiamento(login));
    return v ? Number(v) : null;
  } catch {
    return null;
  }
}

function gravarAdiamento(login: string, ate: number) {
  try {
    window.localStorage.setItem(chaveAdiamento(login), String(ate));
  } catch {
    // sem armazenamento local: o modal só volta no próximo login
  }
}

/**
 * Depois de aprovado, o membro completa o cadastro aos poucos. Abre sozinho enquanto faltar algo
 * (com "Fazer depois"); o lembrete no sininho reabre quando a pessoa quiser.
 */
export function ModalCompletarCadastro() {
  const { conta, resumo, aplicavel, recarregar } = useCadastroIncompleto();
  const [aberto, setAberto] = useState(false);
  const [etapa, setEtapa] = useState<EtapaCadastro | null>(null);
  const [rascunho, setRascunho] = useState<Partial<ContaPerfil>>({});
  const [salvando, setSalvando] = useState(false);
  const [buscandoCep, setBuscandoCep] = useState(false);
  const login = conta?.login ?? null;

  // Abre sozinho uma vez por sessão, se não estiver adiado.
  useEffect(() => {
    if (!aplicavel || !resumo || !login) return;
    if (modalDeveAbrir(resumo, lerAdiamento(login), Date.now())) {
      setEtapa(resumo.faltando[0] ?? null);
      setAberto(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- só ao carregar a conta
  }, [aplicavel, login]);

  const abrirPeloLembrete = useCallback(() => {
    if (!resumo || resumo.completo) return;
    setEtapa(resumo.faltando[0] ?? null);
    setRascunho({});
    setAberto(true);
  }, [resumo]);
  useEventoAbrirCompletarCadastro(abrirPeloLembrete);

  const valor = useMemo(() => ({ ...(conta ?? {}), ...rascunho }), [conta, rascunho]);
  const set = (campo: keyof ContaPerfil, v: string) => setRascunho((r) => ({ ...r, [campo]: v }));

  if (!aplicavel || !resumo || !conta || !etapa) return null;

  const info = ETAPAS_CADASTRO.find((e) => e.id === etapa)!;
  const posicao = resumo.faltando.indexOf(etapa);
  const proxima = resumo.faltando[posicao + 1] ?? null;

  const fazerDepois = () => {
    if (login) gravarAdiamento(login, adiarAte(Date.now()));
    setAberto(false);
  };

  const avancar = () => {
    setRascunho({});
    if (proxima) setEtapa(proxima);
    else setAberto(false);
  };

  const salvar = async () => {
    if (Object.keys(rascunho).length === 0) {
      avancar();
      return;
    }
    setSalvando(true);
    try {
      await requisicaoApi("/api/account", { method: "POST", auth: true, body: montarAtualizacaoConta(conta, rascunho) });
      await recarregar();
      toast.success("Salvo!");
      avancar();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível salvar agora.");
    } finally {
      setSalvando(false);
    }
  };

  const buscarCep = async (cep: string) => {
    if (cep.replace(/\D/g, "").length !== 8) return;
    setBuscandoCep(true);
    try {
      const r = await buscarEnderecoPorCep(cep);
      if (r.ok === false) return;
      setRascunho((d) => ({
        ...d,
        logradouro: r.endereco.logradouro || d.logradouro,
        bairro: r.endereco.bairro || d.bairro,
        cidade: r.endereco.localidade || d.cidade,
        estado: r.endereco.uf || d.estado,
      }));
    } finally {
      setBuscandoCep(false);
    }
  };

  return (
    <Dialog open={aberto} onOpenChange={(v) => (v ? setAberto(true) : fazerDepois())}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-olive" />
            Complete seu cadastro
          </DialogTitle>
          <DialogDescription>
            {resumo.faltando.length === 1 ? "Falta 1 etapa rápida." : `Faltam ${resumo.faltando.length} etapas rápidas.`} Você pode
            parar quando quiser.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-1">
          <div className="flex justify-between text-xs text-muted-foreground">
            <span>{info.titulo}</span>
            <span>{resumo.percentual}% completo</span>
          </div>
          <Progress value={resumo.percentual} className="h-2" />
        </div>

        <p className="text-sm text-muted-foreground">{info.descricao}</p>

        <div className="space-y-3">
          {etapa === "contato" && (
            <div className="space-y-1.5">
              <Label htmlFor="cc-email">E-mail</Label>
              <Input
                id="cc-email"
                type="email"
                autoComplete="email"
                value={String(valor.email ?? "")}
                onChange={(e) => set("email", e.target.value)}
              />
            </div>
          )}

          {etapa === "pessoal" && (
            <>
              <div className="space-y-1.5">
                <Label htmlFor="cc-nasc">Data de nascimento</Label>
                <DatePicker
                  id="cc-nasc"
                  value={valor.birthDate ?? undefined}
                  onChange={(v) => set("birthDate", v)}
                  rejeitarFuturo
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="cc-sexo">Sexo</Label>
                <Select value={valor.sexo && valor.sexo !== "NAO_INFORMADO" ? valor.sexo : undefined} onValueChange={(v) => set("sexo", v)}>
                  <SelectTrigger id="cc-sexo">
                    <SelectValue placeholder="Selecione" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="FEMININO">Feminino</SelectItem>
                    <SelectItem value="MASCULINO">Masculino</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </>
          )}

          {etapa === "endereco" && (
            <>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="cc-cep">CEP</Label>
                  <div className="relative">
                    <Input
                      id="cc-cep"
                      inputMode="numeric"
                      autoComplete="postal-code"
                      value={String(valor.cep ?? "")}
                      onChange={(e) => {
                        const cep = aplicarMascaraCep(e.target.value);
                        set("cep", cep);
                        if (cep.replace(/\D/g, "").length === 8) void buscarCep(cep);
                      }}
                    />
                    {buscandoCep && (
                      <Loader2 className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-muted-foreground" />
                    )}
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="cc-numero">Número</Label>
                  <Input id="cc-numero" value={String(valor.numero ?? "")} onChange={(e) => set("numero", e.target.value)} />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="cc-rua">Rua</Label>
                <Input id="cc-rua" value={String(valor.logradouro ?? "")} onChange={(e) => set("logradouro", e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="cc-comp">Complemento (opcional)</Label>
                <Input id="cc-comp" value={String(valor.complemento ?? "")} onChange={(e) => set("complemento", e.target.value)} />
              </div>
              <div className="grid grid-cols-[1fr_1fr_5rem] gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="cc-bairro">Bairro</Label>
                  <Input id="cc-bairro" value={String(valor.bairro ?? "")} onChange={(e) => set("bairro", e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="cc-cidade">Cidade</Label>
                  <Input id="cc-cidade" value={String(valor.cidade ?? "")} onChange={(e) => set("cidade", e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="cc-uf">UF</Label>
                  <Select value={valor.estado ?? undefined} onValueChange={(v) => set("estado", v)}>
                    <SelectTrigger id="cc-uf">
                      <SelectValue placeholder="UF" />
                    </SelectTrigger>
                    <SelectContent>
                      {UFS_BRASIL.map((uf) => (
                        <SelectItem key={uf} value={uf}>
                          {uf}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </>
          )}

          {etapa === "emergencia" && (
            <>
              <div className="space-y-1.5">
                <Label htmlFor="cc-emerg-nome">Nome</Label>
                <Input
                  id="cc-emerg-nome"
                  value={String(valor.nomeContatoEmergencia ?? "")}
                  onChange={(e) => set("nomeContatoEmergencia", e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="cc-emerg-tel">Telefone</Label>
                <Input
                  id="cc-emerg-tel"
                  inputMode="tel"
                  value={String(valor.phoneEmergency ?? "")}
                  onChange={(e) => set("phoneEmergency", aplicarMascaraTelefone(e.target.value))}
                />
              </div>
            </>
          )}
        </div>

        <DialogFooter className="flex-col-reverse gap-2 sm:flex-row sm:justify-between">
          <Button type="button" variant="ghost" onClick={fazerDepois}>
            Fazer depois
          </Button>
          <div className="flex gap-2">
            {proxima && (
              <Button type="button" variant="outline" onClick={avancar} disabled={salvando}>
                Pular
              </Button>
            )}
            <Button
              type="button"
              className="gap-2 bg-olive text-olive-foreground hover:bg-olive/90"
              onClick={() => void salvar()}
              disabled={salvando}
            >
              {salvando && <Loader2 className="h-4 w-4 animate-spin" />}
              {proxima ? "Salvar e continuar" : "Salvar"}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
