import { requisicaoApi } from "@/modules/api/client";

export type CampanhaOferta = {
  id: number;
  titulo: string;
  descricao?: string | null;
  meta?: number | null;
  arrecadado: number;
  percentual?: number | null;
  dataFim?: string | null;
  codigo?: string | null;
};

export type SalvarCampanha = {
  titulo: string;
  descricao?: string;
  meta?: number | null;
  arrecadado?: number | null;
  dataFim?: string | null;
};

export const listarCampanhas = (signal?: AbortSignal) =>
  requisicaoApi<CampanhaOferta[]>("/api/campanhas-oferta", { auth: true, signal });

export const criarCampanha = (dados: SalvarCampanha) =>
  requisicaoApi<CampanhaOferta>("/api/campanhas-oferta", { method: "POST", auth: true, body: JSON.stringify(dados) });

export const atualizarCampanha = (id: number, dados: SalvarCampanha) =>
  requisicaoApi<CampanhaOferta>(`/api/campanhas-oferta/${id}`, { method: "PUT", auth: true, body: JSON.stringify(dados) });

export const encerrarCampanha = (id: number) =>
  requisicaoApi<void>(`/api/campanhas-oferta/${id}`, { method: "DELETE", auth: true });
