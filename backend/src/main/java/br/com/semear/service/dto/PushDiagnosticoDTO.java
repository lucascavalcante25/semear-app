package br.com.semear.service.dto;

/**
 * Resultado do "Testar no meu celular": mostra em que ponto o push quebra,
 * sem precisar abrir os logs do servidor.
 */
public record PushDiagnosticoDTO(
    boolean pushHabilitadoNoServidor,
    boolean firebaseInicializado,
    boolean pushAtivoNasPreferencias,
    int dispositivosAtivos,
    boolean enviado,
    String erro
) {}
