import { requisicaoApi } from "@/modules/api/client";
import type { Humor } from "./opcoes";

export type ComoEstou = { data: string; humor: Humor; comentario?: string | null };
export type ItemCuidado = {
  id: number;
  usuarioId: number;
  nome: string;
  telefone?: string | null;
  data: string;
  humor: Humor;
  comentario?: string | null;
};

export const obterComoEstouHoje = (signal?: AbortSignal) =>
  requisicaoApi<ComoEstou | undefined>("/api/como-estou/hoje", { auth: true, signal });

export const registrarComoEstou = (humor: Humor, comentario?: string) =>
  requisicaoApi<ComoEstou>("/api/como-estou/hoje", { method: "PUT", auth: true, body: JSON.stringify({ humor, comentario }) });

export const listarCuidadoPastoral = (signal?: AbortSignal) =>
  requisicaoApi<ItemCuidado[]>("/api/como-estou/cuidado", { auth: true, signal });

export const marcarCuidadoAtendido = (id: number) =>
  requisicaoApi<void>(`/api/como-estou/cuidado/${id}/atendido`, { method: "POST", auth: true });
