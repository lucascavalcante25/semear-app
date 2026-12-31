/**
 * Quiz Bíblico (menu temporário do culto da virada).
 * Regras puras do sorteio, do botão e do placar. Tudo fica salvo só no aparelho usado.
 *
 * Para remover: apague este arquivo e o teste, src/pages/QuizBiblico.tsx, public/quiz/,
 * a rota em App.tsx, o grupo em menu-navegacao.ts (com o filtro nos dois menus) e a
 * linha em auth/permissions.ts.
 */
import { podeVerVisaoGerencial, type UserAccess } from "@/auth/permissions";

export const EQUIPES = [
  { nome: "Leão", faixa: "vermelha", cor: "#97382a", texto: "#fdfcf7", brasao: "/quiz/leao.svg" },
  { nome: "Cordeiro", faixa: "branca", cor: "#fdfcf7", texto: "#1f4d7a", brasao: "/quiz/cordeiro.svg" },
  { nome: "Luz", faixa: "amarela", cor: "#ddb03c", texto: "#2f401c", brasao: "/quiz/luz.svg" },
  { nome: "Videira", faixa: "verde", cor: "#5a7a3a", texto: "#fdfcf7", brasao: "/quiz/videira.svg" },
] as const;

/** O app atende várias igrejas: o menu aparece só para a liderança da Semear. */
export function mostrarQuizNoMenu(user: UserAccess | null | undefined, nomeIgreja: string): boolean {
  return /\bsemear\b/i.test(nomeIgreja) && podeVerVisaoGerencial(user);
}

/* ---------- sorteio ---------- */

function embaralhar(lista: number[], aleatorio: () => number): number[] {
  const r = [...lista];
  for (let i = r.length - 1; i > 0; i--) {
    const j = Math.floor(aleatorio() * (i + 1));
    [r[i], r[j]] = [r[j], r[i]];
  }
  return r;
}

/**
 * Completa a ordem até `total` pessoas. Cada grupo de 4 recebe as 4 equipes embaralhadas,
 * então a diferença entre as equipes nunca passa de 1, mesmo se chegar gente depois.
 */
export function completarOrdem(ordem: number[], total: number, aleatorio: () => number = Math.random): number[] {
  const r = [...ordem];
  while (r.length < total) {
    const usadas = r.slice(r.length - (r.length % EQUIPES.length));
    const faltam = EQUIPES.map((_, i) => i).filter((i) => !usadas.includes(i));
    r.push(...embaralhar(faltam, aleatorio).slice(0, total - r.length));
  }
  return r;
}

export const contarEquipes = (ordem: number[]): number[] =>
  EQUIPES.map((_, i) => ordem.filter((e) => e === i).length);

/* ---------- botão ---------- */

export type Lado = 0 | 1;
export type EstadoBotao = {
  fase: "parado" | "espera" | "valendo" | "venceu" | "passou" | "empate";
  vencedor: Lado | null;
  /** Instante do toque vencedor e da abertura, no relógio dos eventos do navegador. */
  toqueEm: number;
  abertoEm: number;
  fora: [string | null, string | null];
  diferencaMs: number | null;
};

export const BOTAO_PARADO: EstadoBotao = {
  fase: "parado",
  vencedor: null,
  toqueEm: 0,
  abertoEm: 0,
  fora: [null, null],
  diferencaMs: null,
};

export const novaPergunta = (trava: boolean, agora: number): EstadoBotao => ({
  ...BOTAO_PARADO,
  fase: trava ? "espera" : "valendo",
  abertoEm: agora,
});

export function liberar(e: EstadoBotao, agora: number): EstadoBotao {
  return e.fase === "espera" ? { ...e, fase: "valendo", abertoEm: agora } : e;
}

export function tocar(e: EstadoBotao, lado: Lado, instante: number): EstadoBotao {
  const outro: Lado = lado === 0 ? 1 : 0;
  if (e.fase === "espera" && !e.fora[lado]) {
    const fora: EstadoBotao["fora"] = [...e.fora];
    fora[lado] = "Queimou!";
    return { ...e, fora, fase: fora[outro] ? "parado" : "espera" };
  }
  if (e.fase === "valendo" && !e.fora[lado] && instante >= e.abertoEm) {
    return { ...e, fase: "venceu", vencedor: lado, toqueEm: instante };
  }
  if (e.fase === "venceu" && lado !== e.vencedor && !e.fora[lado] && e.diferencaMs === null) {
    const diferenca = instante - e.toqueEm;
    if (diferenca < 1) return { ...e, fase: "empate", vencedor: null };
    if (diferenca < 3000) return { ...e, diferencaMs: diferenca };
  }
  return e;
}

export function errou(e: EstadoBotao): EstadoBotao {
  if (e.fase !== "venceu" || e.vencedor === null) return e;
  const outro: Lado = e.vencedor === 0 ? 1 : 0;
  const fora: EstadoBotao["fora"] = [...e.fora];
  fora[e.vencedor] = "Errou";
  return fora[outro]
    ? { ...e, fora, fase: "parado", vencedor: null, diferencaMs: null }
    : { ...e, fora, fase: "passou", vencedor: outro, diferencaMs: null };
}

/* ---------- placar ---------- */

export type Lance = { equipe: number; pontos: number; hora: string };
export const VALORES_PONTOS = [5, 10, 15, 20, 30] as const;

export const somarPontos = (lances: Lance[], equipe: number): number =>
  lances.reduce((total, l) => (l.equipe === equipe ? total + l.pontos : total), 0);

/** Da maior para a menor pontuação; equipes empatadas dividem a mesma posição. */
export function classificar(lances: Lance[]) {
  const lista = EQUIPES.map((_, equipe) => ({ equipe, pontos: somarPontos(lances, equipe) })).sort(
    (a, b) => b.pontos - a.pontos,
  );
  return lista.map((x) => ({ ...x, posicao: 1 + lista.filter((y) => y.pontos > x.pontos).length }));
}
