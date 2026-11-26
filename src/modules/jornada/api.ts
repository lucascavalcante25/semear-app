import { requisicaoApi } from "@/modules/api/client";
import { obterLeiturasCapitulos } from "@/modules/bible/service";
import type { JornadaBiblia } from "./types";
import { leiturasParaImportar } from "./utils";

export const EVENTO_JORNADA_ATUALIZADA = "semear:jornada-atualizada";

function avisar(jornada: JornadaBiblia) {
  window.dispatchEvent(new CustomEvent<JornadaBiblia>(EVENTO_JORNADA_ATUALIZADA, { detail: jornada }));
  return jornada;
}

export const obterJornada = (signal?: AbortSignal) =>
  requisicaoApi<JornadaBiblia>("/api/jornada", { auth: true, signal });

export const marcarCapituloNaJornada = async (livro: string, capitulo: number, lido: boolean) =>
  avisar(
    await requisicaoApi<JornadaBiblia>("/api/jornada/capitulos", {
      method: "POST",
      auth: true,
      body: JSON.stringify({ livro, capitulo, lido }),
    }),
  );

export const registrarDevocionalNaJornada = async () =>
  avisar(await requisicaoApi<JornadaBiblia>("/api/jornada/devocional", { method: "POST", auth: true }));

const chaveImportacao = (userId: string) => `semear:jornada-importada:${userId}`;

/**
 * Na primeira visita depois da atualização, envia ao servidor as leituras marcadas antes
 * (que ficavam só neste aparelho). Roda uma vez por usuário e aparelho.
 */
export async function importarLeiturasDoAparelho(userId: string): Promise<JornadaBiblia | null> {
  try {
    if (window.localStorage.getItem(chaveImportacao(userId))) return null;
  } catch {
    return null;
  }
  const pendentes = leiturasParaImportar(obterLeiturasCapitulos(userId));
  let jornada: JornadaBiblia | null = null;
  if (pendentes.length > 0) {
    jornada = avisar(
      await requisicaoApi<JornadaBiblia>("/api/jornada/importar", {
        method: "POST",
        auth: true,
        body: JSON.stringify(pendentes),
      }),
    );
  }
  try {
    window.localStorage.setItem(chaveImportacao(userId), new Date().toISOString());
  } catch {
    /* sem storage: tenta de novo na próxima visita, o servidor ignora repetidos */
  }
  return jornada;
}
