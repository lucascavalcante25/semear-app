package br.com.semear.service.dto;

import java.time.LocalDate;
import java.util.List;

/** Resumo da jornada de leitura do usuário: progresso na Bíblia, sequência e livros. */
public record JornadaBibliaDTO(
    int capitulosLidos,
    int totalCapitulos,
    double percentual,
    int livrosConcluidos,
    Sequencia sequencia,
    List<Livro> livros
) {
    public record Sequencia(int atual, int melhor, boolean ativoHoje, boolean protecaoUsada, List<Dia> ultimosSeteDias) {}

    public record Dia(LocalDate data, boolean ativo) {}

    public record Livro(
        String id,
        String nome,
        String testamento,
        int totalCapitulos,
        int lidos,
        boolean concluido,
        List<Integer> capitulosLidos
    ) {}

    /** Pedido para marcar/desmarcar um capítulo. */
    public record MarcarCapitulo(String livro, int capitulo, boolean lido) {}

    /** Leitura feita antes da sincronização (guardada só no aparelho). */
    public record LeituraImportada(String livro, int capitulo, java.time.Instant lidoEm) {}
}
