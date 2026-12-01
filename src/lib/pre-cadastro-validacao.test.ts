import { describe, expect, it } from "vitest";
import { primeiroCampoComErro, validarPedidoAcesso, type FormPedidoAcesso } from "./pre-cadastro-validacao";

const valido: FormPedidoAcesso = {
  igrejaId: 1,
  nomeCompleto: "Chayanna Nascimento Mesquita",
  cpf: "529.982.247-25",
  telefone: "(85) 98888-7777",
  dataNascimento: "10/04/1995",
  email: "",
  senha: "senhaForte1",
  confirmarSenha: "senhaForte1",
  aceitePrivacidade: true,
  receberNotificacoes: false,
};

describe("pedido de acesso enxuto", () => {
  it("aceita só nome, CPF, WhatsApp, nascimento e senha (e-mail opcional)", () => {
    expect(validarPedidoAcesso(valido)).toEqual({});
  });

  it("e-mail preenchido precisa ser válido", () => {
    expect(validarPedidoAcesso({ ...valido, email: "maria@" }).email).toBeTruthy();
    expect(validarPedidoAcesso({ ...valido, email: "maria@gmail.com" }).email).toBeUndefined();
  });

  it("pede nome e sobrenome", () => {
    expect(validarPedidoAcesso({ ...valido, nomeCompleto: "Chayanna" }).nomeCompleto).toBe("Informe nome e sobrenome.");
  });

  it("WhatsApp precisa de DDD", () => {
    expect(validarPedidoAcesso({ ...valido, telefone: "98888-7777" }).telefone).toBeTruthy();
  });

  it("senhas diferentes e sem aceite de privacidade", () => {
    const erros = validarPedidoAcesso({ ...valido, confirmarSenha: "outra123", aceitePrivacidade: false });
    expect(erros.confirmarSenha).toBe("As senhas não conferem.");
    expect(erros.aceitePrivacidade).toBeTruthy();
  });

  it("foca o primeiro campo com erro na ordem da tela", () => {
    const erros = validarPedidoAcesso({ ...valido, cpf: "123", senha: "" });
    expect(primeiroCampoComErro(erros)).toBe("cpf");
  });
});
