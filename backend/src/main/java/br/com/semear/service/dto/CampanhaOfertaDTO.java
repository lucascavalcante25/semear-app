package br.com.semear.service.dto;

import java.math.BigDecimal;
import java.time.LocalDate;

public record CampanhaOfertaDTO(
    Long id,
    String titulo,
    String descricao,
    BigDecimal meta,
    BigDecimal arrecadado,
    Double percentual,
    LocalDate dataFim,
    String codigo
) {
    /** Criação e edição pela tesouraria/liderança. */
    public record Salvar(String titulo, String descricao, BigDecimal meta, BigDecimal arrecadado, LocalDate dataFim) {}
}
