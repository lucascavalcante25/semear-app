import { describe, expect, it } from "vitest";
import {
  adiarAte,
  etapaCompleta,
  modalDeveAbrir,
  montarAtualizacaoConta,
  resumirCadastro,
  type ContaPerfil,
} from "./completar-cadastro";

const recemAprovada: ContaPerfil = {
  firstName: "Chayanna",
  lastName: "Nascimento Mesquita",
  phone: "(85) 98888-7777",
  birthDate: "1995-04-10",
};

const completa: ContaPerfil = {
  ...recemAprovada,
  email: "chay@gmail.com",
  sexo: "FEMININO",
  cep: "60000-000",
  logradouro: "Rua A",
  numero: "10",
  bairro: "Centro",
  cidade: "Fortaleza",
  estado: "CE",
  nomeContatoEmergencia: "Luana",
  phoneEmergency: "(85) 97777-6666",
};

describe("completar cadastro", () => {
  it("recém-aprovada tem só o básico: 20% e quatro etapas faltando", () => {
    const r = resumirCadastro(recemAprovada);
    expect(r.percentual).toBe(20);
    expect(r.faltando).toEqual(["contato", "pessoal", "endereco", "emergencia"]);
    expect(r.completo).toBe(false);
  });

  it("tudo preenchido = 100%", () => {
    expect(resumirCadastro(completa)).toEqual({ percentual: 100, faltando: [], completo: true });
  });

  it("endereço precisa de CEP com 8 dígitos e número", () => {
    expect(etapaCompleta({ ...completa, numero: "" }, "endereco")).toBe(false);
    expect(etapaCompleta({ ...completa, cep: "6000" }, "endereco")).toBe(false);
  });

  it("sexo 'não informado' não conta como preenchido", () => {
    expect(etapaCompleta({ ...completa, sexo: "NAO_INFORMADO" }, "pessoal")).toBe(false);
  });

  it("'fazer depois' segura o modal por 3 dias", () => {
    const agora = Date.UTC(2026, 11, 1);
    const ate = adiarAte(agora);
    const r = resumirCadastro(recemAprovada);
    expect(modalDeveAbrir(r, ate, agora + 1000)).toBe(false);
    expect(modalDeveAbrir(r, ate, ate)).toBe(true);
    expect(modalDeveAbrir(resumirCadastro(completa), null, agora)).toBe(false);
  });

  it("atualização mantém o que já existia e aplica só a mudança", () => {
    const corpo = montarAtualizacaoConta({ ...completa, langKey: "pt-br" }, { email: " NOVO@Gmail.com " });
    expect(corpo.email).toBe("novo@gmail.com");
    expect(corpo.cidade).toBe("Fortaleza");
    expect(corpo.sexo).toBe("FEMININO");
  });
});
