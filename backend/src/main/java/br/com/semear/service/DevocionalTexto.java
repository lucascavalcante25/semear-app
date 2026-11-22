package br.com.semear.service;

/** Normalização do texto dos devocionais (quebras de linha digitadas como "\n" literal). */
public final class DevocionalTexto {

    private DevocionalTexto() {}

    public static String normalizar(String texto) {
        if (texto == null) {
            return null;
        }
        return texto
            .replace("\\r\\n", "\n")
            .replace("\\n", "\n")
            .replace("\\r", "\n")
            .replace("\r\n", "\n")
            .replace('\r', '\n')
            .replaceAll("[ \\t]+\n", "\n")
            .replaceAll("\n{3,}", "\n\n")
            .trim();
    }
}
