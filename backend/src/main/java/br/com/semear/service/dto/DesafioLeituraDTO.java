package br.com.semear.service.dto;

import java.time.LocalDate;
import java.util.List;

/** Desafio de leitura visto pelo usuário logado: dados do desafio, o próprio progresso e o da igreja. */
public record DesafioLeituraDTO(
    Long id,
    String titulo,
    String descricao,
    List<LivroResumo> livros,
    LocalDate dataInicio,
    LocalDate dataFim,
    int totalCapitulos,
    int capitulosPorDia,
    long diasRestantes,
    String situacao,
    boolean participo,
    int meusCapitulos,
    double meuPercentual,
    int participantes,
    int concluidos,
    int capitulosLidosIgreja,
    double percentualIgreja,
    List<String> quemConcluiu
) {
    public record LivroResumo(String id, String nome, int capitulos) {}

    /** Pedido de criação, feito pela liderança. */
    public record Criar(String titulo, String descricao, List<String> livros, LocalDate dataInicio, LocalDate dataFim) {}
}
