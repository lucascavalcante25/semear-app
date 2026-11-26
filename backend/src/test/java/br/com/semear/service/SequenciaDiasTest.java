package br.com.semear.service;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.LocalDate;
import java.util.List;
import java.util.stream.IntStream;
import org.junit.jupiter.api.Test;

class SequenciaDiasTest {

    private static final LocalDate HOJE = LocalDate.of(2026, 11, 26);

    private static List<LocalDate> diasAtras(int... atras) {
        return IntStream.of(atras).mapToObj(HOJE::minusDays).toList();
    }

    @Test
    void semAtividadeNaoHaSequencia() {
        assertThat(SequenciaDias.calcular(List.of(), HOJE)).isEqualTo(new SequenciaDias.Resultado(0, 0, false, false));
    }

    @Test
    void contaDiasSeguidosAteHoje() {
        var r = SequenciaDias.calcular(diasAtras(0, 1, 2, 3), HOJE);
        assertThat(r.atual()).isEqualTo(4);
        assertThat(r.ativoHoje()).isTrue();
        assertThat(r.protecaoUsada()).isFalse();
    }

    @Test
    void hojeAindaSemLeituraNaoQuebraASequencia() {
        var r = SequenciaDias.calcular(diasAtras(1, 2, 3), HOJE);
        assertThat(r.atual()).isEqualTo(3);
        assertThat(r.ativoHoje()).isFalse();
    }

    @Test
    void umDiaPerdidoNaSemanaEhPerdoado() {
        // leu hoje, faltou ontem, leu nos 3 dias antes
        var r = SequenciaDias.calcular(diasAtras(0, 2, 3, 4), HOJE);
        assertThat(r.atual()).isEqualTo(4);
        assertThat(r.protecaoUsada()).isTrue();
    }

    @Test
    void doisDiasSeguidosSemLeituraEncerramASequencia() {
        var r = SequenciaDias.calcular(diasAtras(0, 3, 4, 5), HOJE);
        assertThat(r.atual()).isEqualTo(1);
        assertThat(r.melhor()).isEqualTo(3);
    }

    @Test
    void duasFaltasNaMesmaSemanaEncerramASequencia() {
        // faltas em 1 e 4 dias atrás (3 dias de distância): a segunda não é perdoada
        var r = SequenciaDias.calcular(diasAtras(0, 2, 3, 5, 6), HOJE);
        assertThat(r.atual()).isEqualTo(3);
    }

    @Test
    void faltasComSeteDiasDeDistanciaSaoPerdoadas() {
        // faltas em 1 e 8 dias atrás
        var r = SequenciaDias.calcular(diasAtras(0, 2, 3, 4, 5, 6, 7, 9, 10), HOJE);
        assertThat(r.atual()).isEqualTo(9);
    }

    @Test
    void protecaoAntigaNaoApareceComoUsadaNestaSemana() {
        var r = SequenciaDias.calcular(diasAtras(0, 1, 2, 3, 4, 5, 6, 7, 9), HOJE);
        assertThat(r.atual()).isEqualTo(9);
        assertThat(r.protecaoUsada()).isFalse();
    }

    @Test
    void melhorSequenciaConsideraOHistorico() {
        var r = SequenciaDias.calcular(diasAtras(0, 20, 21, 22, 23, 24, 25), HOJE);
        assertThat(r.atual()).isEqualTo(1);
        assertThat(r.melhor()).isEqualTo(6);
    }

    @Test
    void ignoraDatasFuturas() {
        var r = SequenciaDias.calcular(List.of(HOJE.plusDays(1), HOJE), HOJE);
        assertThat(r.atual()).isEqualTo(1);
    }
}
