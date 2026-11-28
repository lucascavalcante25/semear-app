package br.com.semear.service;

import br.com.semear.service.util.NomePessoaUtils;

/** Regras do nome digitado para responsável de culto sem cadastro no app. */
public final class ResponsavelCultoNomes {

    static final int TAMANHO_MAXIMO = 120;

    private ResponsavelCultoNomes() {}

    /** Formata como nome de pessoa e limita o tamanho; devolve null se vier vazio. */
    public static String normalizarNomeLivre(String nome) {
        if (nome == null || nome.isBlank()) {
            return null;
        }
        String formatado = NomePessoaUtils.formatarNome(nome);
        return formatado.length() > TAMANHO_MAXIMO ? formatado.substring(0, TAMANHO_MAXIMO).trim() : formatado;
    }
}
