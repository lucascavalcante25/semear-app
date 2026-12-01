import { mensagemErroData, validarCpf, validarEmail } from "@/lib/mascara-telefone";

/** Campos do pedido de acesso enxuto. O resto a pessoa completa depois, já dentro do app. */
export type FormPedidoAcesso = {
  igrejaId?: number;
  nomeCompleto: string;
  cpf: string;
  telefone: string;
  dataNascimento: string; // dd/mm/aaaa
  email: string; // opcional
  senha: string;
  confirmarSenha: string;
  aceitePrivacidade: boolean;
  receberNotificacoes: boolean;
};

export type ErrosPedidoAcesso = Partial<Record<keyof FormPedidoAcesso, string>>;

/** Ordem em que o foco vai para o primeiro campo com erro. */
export const ORDEM_CAMPOS: (keyof FormPedidoAcesso)[] = [
  "igrejaId",
  "nomeCompleto",
  "cpf",
  "telefone",
  "dataNascimento",
  "email",
  "senha",
  "confirmarSenha",
  "aceitePrivacidade",
];

export function validarPedidoAcesso(form: FormPedidoAcesso): ErrosPedidoAcesso {
  const erros: ErrosPedidoAcesso = {};

  if (!form.igrejaId) erros.igrejaId = "Selecione a sua igreja.";

  const nome = form.nomeCompleto.trim().replace(/\s+/g, " ");
  if (!nome) erros.nomeCompleto = "Informe seu nome completo.";
  else if (!nome.includes(" ")) erros.nomeCompleto = "Informe nome e sobrenome.";

  if (!validarCpf(form.cpf)) erros.cpf = "Informe um CPF válido.";

  const digitosTelefone = form.telefone.replace(/\D/g, "");
  if (digitosTelefone.length < 10 || digitosTelefone.length > 11) {
    erros.telefone = "Informe o WhatsApp com DDD.";
  }

  const erroData = mensagemErroData(form.dataNascimento, true);
  if (erroData) erros.dataNascimento = erroData;

  if (form.email.trim() && !validarEmail(form.email)) {
    erros.email = "E-mail inválido. Corrija ou deixe em branco.";
  }

  if (!form.senha) erros.senha = "Crie uma senha.";
  else if (form.senha.length < 8) erros.senha = "A senha deve ter ao menos 8 caracteres.";
  if (!form.confirmarSenha) erros.confirmarSenha = "Repita a senha.";
  else if (form.senha !== form.confirmarSenha) erros.confirmarSenha = "As senhas não conferem.";

  if (!form.aceitePrivacidade) {
    erros.aceitePrivacidade = "Para continuar, autorize o uso dos seus dados pela igreja.";
  }

  return erros;
}

export function primeiroCampoComErro(erros: ErrosPedidoAcesso): keyof FormPedidoAcesso | undefined {
  return ORDEM_CAMPOS.find((campo) => erros[campo]);
}
