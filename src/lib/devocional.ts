/**
 * Utilitários do devocional diário: normalização de texto e progresso
 * de leitura do usuário (lido / salvo / amém / sequência de dias).
 *
 * O progresso fica no localStorage, por usuário. Toda leitura e escrita
 * está protegida por try/catch porque o storage pode estar indisponível
 * (modo privado, cota cheia, WebView restrita).
 */

/** Converte "\n" literais (barra + n) em quebras reais e limpa espaços. */
export function normalizarTextoDevocional(texto: string | null | undefined): string {
  if (!texto) return "";
  return texto
    .replace(/\\r\\n|\\n|\\r/g, "\n")
    .replace(/\r\n?/g, "\n")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** Divide em parágrafos; aceita tanto linha em branco quanto quebra simples. */
export function paragrafosDevocional(texto: string | null | undefined): string[] {
  const normalizado = normalizarTextoDevocional(texto);
  if (!normalizado) return [];
  const blocos = normalizado.split(/\n\s*\n/);
  const base = blocos.length > 1 ? blocos : normalizado.split("\n");
  return base.map((p) => p.trim()).filter(Boolean);
}

/** Estimativa de leitura em minutos (~200 palavras/min). */
export function minutosDeLeitura(texto: string): number {
  const palavras = texto.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(palavras / 200));
}

export type ProgressoDevocional = {
  lidos: string[]; // datas ISO (yyyy-mm-dd) em que marcou como lido
  salvos: string[]; // chaves de devocionais salvos
  amens: string[]; // chaves em que disse amém
};

const VAZIO: ProgressoDevocional = { lidos: [], salvos: [], amens: [] };

function chaveStorage(usuarioId: string | number | undefined): string {
  return `semear:devocional:${usuarioId ?? "anon"}`;
}

export function dataIsoLocal(d: Date = new Date()): string {
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const dia = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${m}-${dia}`;
}

export function lerProgresso(usuarioId: string | number | undefined): ProgressoDevocional {
  try {
    const bruto = window.localStorage.getItem(chaveStorage(usuarioId));
    if (!bruto) return { ...VAZIO };
    const p = JSON.parse(bruto) as Partial<ProgressoDevocional>;
    return {
      lidos: Array.isArray(p.lidos) ? p.lidos : [],
      salvos: Array.isArray(p.salvos) ? p.salvos : [],
      amens: Array.isArray(p.amens) ? p.amens : [],
    };
  } catch {
    return { ...VAZIO };
  }
}

export function gravarProgresso(usuarioId: string | number | undefined, p: ProgressoDevocional): void {
  try {
    // Mantém só o último ano para não crescer sem limite.
    const limitar = (l: string[]) => Array.from(new Set(l)).slice(-400);
    window.localStorage.setItem(
      chaveStorage(usuarioId),
      JSON.stringify({ lidos: limitar(p.lidos), salvos: limitar(p.salvos), amens: limitar(p.amens) }),
    );
    window.dispatchEvent(new CustomEvent("semear:devocional-progresso"));
  } catch {
    /* storage indisponível: o progresso vale só nesta sessão */
  }
}

export function alternar(lista: string[], item: string): string[] {
  return lista.includes(item) ? lista.filter((i) => i !== item) : [...lista, item];
}

/** Dias seguidos com leitura, contando até hoje (ou até ontem, se hoje ainda não leu). */
export function calcularSequencia(lidos: string[], hoje: Date = new Date()): number {
  const set = new Set(lidos);
  const cursor = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate());
  if (!set.has(dataIsoLocal(cursor))) cursor.setDate(cursor.getDate() - 1);
  let dias = 0;
  while (set.has(dataIsoLocal(cursor))) {
    dias++;
    cursor.setDate(cursor.getDate() - 1);
  }
  return dias;
}

/** Últimos 7 dias (do mais antigo para hoje) com flag de leitura. */
export function ultimosSeteDias(lidos: string[], hoje: Date = new Date()) {
  const set = new Set(lidos);
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() - (6 - i));
    return { data: d, iso: dataIsoLocal(d), lido: set.has(dataIsoLocal(d)) };
  });
}
