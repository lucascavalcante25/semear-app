package br.com.semear.service;

import static org.assertj.core.api.Assertions.assertThat;

import br.com.semear.domain.LeituraCapitulo;
import java.time.Instant;
import java.util.List;
import java.util.Set;
import org.junit.jupiter.api.Test;

class ProgressoDesafioTest {

    private static final Instant INICIO = Instant.parse("2026-12-01T03:00:00Z");
    private static final Instant FIM = Instant.parse("2026-12-22T03:00:00Z");
    private static final Instant DENTRO = Instant.parse("2026-12-05T12:00:00Z");

    private static LeituraCapitulo l(long usuario, String livro, int cap, Instant quando) {
        return new LeituraCapitulo(usuario, 1L, livro, cap, quando);
    }

    @Test
    void contaSoLivrosDoDesafioDentroDoPeriodoSemRepetir() {
        var r = ProgressoDesafio.calcular(
            List.of(1L, 2L),
            Set.of("jo2"),
            21,
            List.of(
                l(1, "jo2", 1, DENTRO),
                l(1, "jo2", 1, DENTRO), // repetido
                l(1, "jo2", 2, INICIO.minusSeconds(1)), // antes do início
                l(1, "jo2", 3, FIM), // fim é exclusivo
                l(1, "mt", 1, DENTRO), // livro fora do desafio
                l(2, "jo2", 5, DENTRO),
                l(3, "jo2", 6, DENTRO) // não participa
            ),
            INICIO,
            FIM
        );
        assertThat(r.capitulosDe(1L)).isEqualTo(1);
        assertThat(r.capitulosDe(2L)).isEqualTo(1);
        assertThat(r.capitulosDe(3L)).isZero();
        assertThat(r.capitulosLidos()).isEqualTo(2);
        assertThat(r.concluidos()).isZero();
        // 2 de 42 possíveis (21 x 2 participantes)
        assertThat(r.percentualColetivo()).isEqualTo(4.8);
    }

    @Test
    void contaQuemConcluiu() {
        var leituras = new java.util.ArrayList<LeituraCapitulo>();
        for (int c = 1; c <= 4; c++) {
            leituras.add(l(1, "rt", c, DENTRO));
        }
        leituras.add(l(2, "rt", 1, DENTRO));
        var r = ProgressoDesafio.calcular(List.of(1L, 2L), Set.of("rt"), 4, leituras, INICIO, FIM);
        assertThat(r.concluidos()).isEqualTo(1);
        assertThat(r.percentualColetivo()).isEqualTo(62.5);
    }

    @Test
    void semParticipantesFicaZerado() {
        var r = ProgressoDesafio.calcular(List.of(), Set.of("rt"), 4, List.of(), INICIO, FIM);
        assertThat(r.percentualColetivo()).isZero();
        assertThat(r.concluidos()).isZero();
    }
}
