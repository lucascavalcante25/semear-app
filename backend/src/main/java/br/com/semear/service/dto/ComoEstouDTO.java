package br.com.semear.service.dto;

import java.time.LocalDate;

public record ComoEstouDTO(LocalDate data, String humor, String comentario) {
    public record Registrar(String humor, String comentario) {}

    /** Item da lista de cuidado pastoral. */
    public record Cuidado(Long id, Long usuarioId, String nome, String telefone, LocalDate data, String humor, String comentario) {}
}
