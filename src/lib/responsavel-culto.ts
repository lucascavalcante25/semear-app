import type { PapelCultoResponsavel } from "@/modules/cultos/api";
import { normalizarBusca } from "@/lib/busca-texto";

/** Responsável em edição: membro cadastrado (userId) ou nome digitado (userId nulo). */
export type ResponsavelEditavel = { papel: PapelCultoResponsavel; userId: number | null; nome: string };

/**
 * Nome digitado que pode virar responsável "sem cadastro".
 * Devolve null se estiver vazio ou se já existir um membro com esse mesmo nome
 * (aí o certo é escolher o membro na lista).
 */
export function nomeLivreDisponivel(digitado: string, nomesMembros: string[]): string | null {
  const nome = digitado.trim().replace(/\s+/g, " ");
  if (!nome) return null;
  const alvo = normalizarBusca(nome);
  return nomesMembros.some((n) => normalizarBusca(n) === alvo) ? null : nome;
}

/** Formato enviado à API: membro vai pelo id; quem não tem cadastro vai pelo nome. */
export function paraPayloadResponsavel(r: ResponsavelEditavel) {
  return r.userId != null
    ? { papel: r.papel, userId: r.userId }
    : { papel: r.papel, userId: null, nome: r.nome.trim() };
}
