/**
 * "Complete seu cadastro": o pedido de acesso pede só o básico; o resto a pessoa
 * preenche depois de aprovada, em etapas curtas.
 */

/** Campos da conta (GET /api/account) usados nas etapas. */
export type ContaPerfil = {
  login?: string;
  firstName?: string | null;
  lastName?: string | null;
  email?: string | null;
  phone?: string | null;
  birthDate?: string | null;
  sexo?: string | null;
  cep?: string | null;
  logradouro?: string | null;
  numero?: string | null;
  complemento?: string | null;
  bairro?: string | null;
  cidade?: string | null;
  estado?: string | null;
  nomeContatoEmergencia?: string | null;
  phoneEmergency?: string | null;
  isDependente?: boolean;
  langKey?: string | null;
  imageUrl?: string | null;
  phoneSecondary?: string | null;
};

export type EtapaCadastro = "contato" | "pessoal" | "endereco" | "emergencia";

export const ETAPAS_CADASTRO: { id: EtapaCadastro; titulo: string; descricao: string }[] = [
  { id: "contato", titulo: "E-mail", descricao: "Para recuperar a senha e receber avisos da igreja." },
  { id: "pessoal", titulo: "Sobre você", descricao: "Data de nascimento e sexo, usados nas escalas e aniversários." },
  { id: "endereco", titulo: "Endereço", descricao: "Digite o CEP que o resto se preenche sozinho." },
  { id: "emergencia", titulo: "Contato de emergência", descricao: "Quem a igreja deve chamar se você precisar." },
];

const texto = (v?: string | null) => Boolean(v && v.trim());
const digitos = (v?: string | null) => (v ?? "").replace(/\D/g, "");

export function etapaCompleta(conta: ContaPerfil, etapa: EtapaCadastro): boolean {
  switch (etapa) {
    case "contato":
      return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test((conta.email ?? "").trim());
    case "pessoal":
      return texto(conta.birthDate) && texto(conta.sexo) && conta.sexo !== "NAO_INFORMADO";
    case "endereco":
      return (
        digitos(conta.cep).length === 8 &&
        texto(conta.logradouro) &&
        texto(conta.numero) &&
        texto(conta.bairro) &&
        texto(conta.cidade) &&
        texto(conta.estado)
      );
    case "emergencia":
      return texto(conta.nomeContatoEmergencia) && digitos(conta.phoneEmergency).length >= 10;
  }
}

export type ResumoCadastro = {
  /** 0 a 100. O básico (nome, CPF e WhatsApp) já conta como a primeira parte. */
  percentual: number;
  faltando: EtapaCadastro[];
  completo: boolean;
};

export function resumirCadastro(conta: ContaPerfil): ResumoCadastro {
  const faltando = ETAPAS_CADASTRO.map((e) => e.id).filter((id) => !etapaCompleta(conta, id));
  const total = ETAPAS_CADASTRO.length + 1;
  const feitas = total - faltando.length;
  return { percentual: Math.round((feitas / total) * 100), faltando, completo: faltando.length === 0 };
}

/** Depois de "Fazer depois", o modal fica guardado por alguns dias (o lembrete no sininho continua). */
export const DIAS_ADIAMENTO = 3;

export function adiarAte(agora: number, dias = DIAS_ADIAMENTO): number {
  return agora + dias * 24 * 60 * 60 * 1000;
}

export function modalDeveAbrir(resumo: ResumoCadastro, adiadoAte: number | null, agora: number): boolean {
  if (resumo.completo) return false;
  return adiadoAte == null || agora >= adiadoAte;
}

/**
 * Corpo do POST /api/account. Esse endpoint grava todos os campos de uma vez,
 * então partimos da conta atual e aplicamos só o que mudou.
 */
export function montarAtualizacaoConta(conta: ContaPerfil & Record<string, unknown>, mudancas: Partial<ContaPerfil>) {
  const final = { ...conta, ...mudancas };
  return {
    firstName: final.firstName ?? null,
    lastName: final.lastName ?? null,
    email: texto(final.email) ? String(final.email).trim().toLowerCase() : null,
    langKey: final.langKey ?? "pt-br",
    imageUrl: final.imageUrl ?? null,
    phone: final.phone ?? null,
    phoneSecondary: final.phoneSecondary ?? null,
    phoneEmergency: final.phoneEmergency ?? null,
    nomeContatoEmergencia: final.nomeContatoEmergencia ?? null,
    logradouro: final.logradouro ?? null,
    numero: final.numero ?? null,
    complemento: final.complemento ?? null,
    bairro: final.bairro ?? null,
    cidade: final.cidade ?? null,
    estado: final.estado ?? null,
    cep: final.cep ?? null,
    birthDate: final.birthDate ?? null,
    sexo: final.sexo ?? null,
  };
}
