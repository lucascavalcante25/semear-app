/** Gera payload EMV estático PIX (BR Code) para QR Code. */

const formatarCampo = (id: string, valor: string): string => {
  const tamanho = String(valor.length).padStart(2, "0");
  return `${id}${tamanho}${valor}`;
};

const crc16 = (payload: string): string => {
  let crc = 0xffff;
  for (let i = 0; i < payload.length; i++) {
    crc ^= payload.charCodeAt(i) << 8;
    for (let j = 0; j < 8; j++) {
      crc = crc & 0x8000 ? (crc << 1) ^ 0x1021 : crc << 1;
    }
    crc &= 0xffff;
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
};

const tipoChaveParaCodigo = (tipo?: string): string => {
  switch (tipo) {
    case "CPF":
      return "01";
    case "CNPJ":
      return "02";
    case "EMAIL":
      return "03";
    case "TELEFONE":
      return "04";
    case "CHAVE_ALEATORIA":
      return "05";
    default:
      return "02";
  }
};

const normalizar = (texto: string, max: number) =>
  texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9 ]/g, "")
    .toUpperCase()
    .slice(0, max);

/**
 * Normaliza a chave conforme o tipo. CPF/CNPJ só dígitos; telefone no formato +55DDDNÚMERO;
 * e-mail e chave aleatória (EVP) como foram cadastrados, em minúsculas.
 */
export function normalizarChavePix(chave: string, tipo?: string): string {
  const limpa = chave.trim();
  switch (tipo) {
    case "CPF":
    case "CNPJ":
      return limpa.replace(/\D/g, "");
    case "TELEFONE": {
      const digitos = limpa.replace(/\D/g, "");
      return `+${digitos.startsWith("55") && digitos.length >= 12 ? digitos : `55${digitos}`}`;
    }
    case "EMAIL":
    case "CHAVE_ALEATORIA":
      return limpa.toLowerCase();
    default: {
      // Tipo desconhecido: só trata como documento se for apenas números e pontuação de CPF/CNPJ.
      return /^[\d.\-/ ]+$/.test(limpa) ? limpa.replace(/\D/g, "") : limpa;
    }
  }
}

/** Identificador da transação (txid) aceito no Pix estático: até 25 letras e números. */
export function normalizarTxid(txid?: string): string {
  const t = (txid ?? "").normalize("NFD").replace(/[^a-zA-Z0-9]/g, "").slice(0, 25);
  return t || "***";
}

export function gerarPayloadPix(params: {
  chavePix: string;
  tipoChavePix?: string;
  nomeTitular?: string;
  cidade?: string;
  /** Valor em reais; sem valor, quem paga digita no banco. */
  valor?: number;
  /** Identificador que aparece no extrato (ex.: código da campanha). */
  txid?: string;
}): string {
  const chave = normalizarChavePix(params.chavePix, params.tipoChavePix);
  const nome = normalizar(params.nomeTitular || "IGREJA", 25) || "IGREJA";
  const cidade = normalizar(params.cidade || "BRASIL", 15) || "BRASIL";

  const gui = formatarCampo("00", "br.gov.bcb.pix");
  const chaveInfo = formatarCampo("01", chave);
  const merchantAccount = formatarCampo("26", gui + chaveInfo);
  const valor =
    params.valor && params.valor > 0 ? formatarCampo("54", params.valor.toFixed(2)) : "";
  const payloadSemCrc =
    formatarCampo("00", "01") +
    merchantAccount +
    formatarCampo("52", "0000") +
    formatarCampo("53", "986") +
    valor +
    formatarCampo("58", "BR") +
    formatarCampo("59", nome) +
    formatarCampo("60", cidade) +
    formatarCampo("62", formatarCampo("05", normalizarTxid(params.txid))) +
    "6304";

  return payloadSemCrc + crc16(payloadSemCrc);
}

/** Confere o CRC de um BR Code (útil em testes e para validar o que foi gerado). */
export function crcValido(payload: string): boolean {
  if (payload.length < 8) return false;
  return crc16(payload.slice(0, -4)) === payload.slice(-4);
}

export function labelTipoChave(tipo?: string): string {
  switch (tipo) {
    case "CPF":
      return "CPF";
    case "CNPJ":
      return "CNPJ";
    case "EMAIL":
      return "E-mail";
    case "TELEFONE":
      return "Telefone";
    case "CHAVE_ALEATORIA":
      return "Chave aleatória";
    default:
      return "Chave PIX";
  }
}
