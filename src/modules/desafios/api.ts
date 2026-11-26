import { requisicaoApi } from "@/modules/api/client";
import type { DesafioLeitura, NovoDesafio } from "./types";

export const listarDesafios = (signal?: AbortSignal) =>
  requisicaoApi<DesafioLeitura[]>("/api/desafios", { auth: true, signal });

export const criarDesafio = (novo: NovoDesafio) =>
  requisicaoApi<DesafioLeitura>("/api/desafios", { method: "POST", auth: true, body: JSON.stringify(novo) });

export const participarDesafio = (id: number) =>
  requisicaoApi<DesafioLeitura>(`/api/desafios/${id}/participar`, { method: "POST", auth: true });

export const sairDoDesafio = (id: number) =>
  requisicaoApi<DesafioLeitura>(`/api/desafios/${id}/participar`, { method: "DELETE", auth: true });

export const encerrarDesafio = (id: number) =>
  requisicaoApi<void>(`/api/desafios/${id}`, { method: "DELETE", auth: true });
