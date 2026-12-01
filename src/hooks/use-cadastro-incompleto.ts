import { useCallback, useEffect, useSyncExternalStore } from "react";
import { requisicaoApi } from "@/modules/api/client";
import { useAutenticacao } from "@/contexts/AuthContext";
import { resumirCadastro, type ContaPerfil, type ResumoCadastro } from "@/lib/completar-cadastro";

/**
 * Estado compartilhado do "Complete seu cadastro" (modal, sininho e topo leem o mesmo dado,
 * com uma única ida ao servidor).
 */
type Estado = { login: string | null; conta: (ContaPerfil & Record<string, unknown>) | null; carregando: boolean };

let estado: Estado = { login: null, conta: null, carregando: false };
const ouvintes = new Set<() => void>();
const EVENTO_ABRIR = "semear:abrir-completar-cadastro";

function publicar(novo: Partial<Estado>) {
  estado = { ...estado, ...novo };
  ouvintes.forEach((o) => o());
}

async function carregar(login: string) {
  publicar({ login, carregando: true });
  try {
    const conta = await requisicaoApi<ContaPerfil & Record<string, unknown>>("/api/account", { auth: true });
    if (estado.login === login) publicar({ conta, carregando: false });
  } catch {
    if (estado.login === login) publicar({ conta: null, carregando: false });
  }
}

/** Abre o modal de qualquer lugar (ex.: item do sininho). */
export function abrirCompletarCadastro() {
  window.dispatchEvent(new Event(EVENTO_ABRIR));
}

export function useEventoAbrirCompletarCadastro(aoAbrir: () => void) {
  useEffect(() => {
    window.addEventListener(EVENTO_ABRIR, aoAbrir);
    return () => window.removeEventListener(EVENTO_ABRIR, aoAbrir);
  }, [aoAbrir]);
}

export function useCadastroIncompleto(): {
  conta: (ContaPerfil & Record<string, unknown>) | null;
  resumo: ResumoCadastro | null;
  /** Só membros da igreja completam cadastro (super admin e dependentes não). */
  aplicavel: boolean;
  recarregar: () => Promise<void>;
} {
  const { user } = useAutenticacao();
  const snapshot = useSyncExternalStore(
    (o) => {
      ouvintes.add(o);
      return () => ouvintes.delete(o);
    },
    () => estado,
  );

  const login = user?.email || user?.id || null;
  const aplicavel = Boolean(user) && !user?.isSuperAdmin;

  useEffect(() => {
    if (!aplicavel || !login) return;
    if (estado.login !== login) void carregar(login);
  }, [aplicavel, login]);

  const recarregar = useCallback(async () => {
    if (login) await carregar(login);
  }, [login]);

  const conta = aplicavel && snapshot.login === login ? snapshot.conta : null;
  const resumo = conta && !conta.isDependente ? resumirCadastro(conta) : null;
  return { conta, resumo, aplicavel: aplicavel && Boolean(resumo), recarregar };
}
