package br.com.semear.service;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.LocalTime;
import org.junit.jupiter.api.Test;

class LembreteDevocionalTest {

    @Test
    void semHorarioEscolhidoUsaSeisEMeia() {
        assertThat(LembreteDevocional.horarioOuPadrao(null)).isEqualTo(LocalTime.of(6, 30));
        assertThat(LembreteDevocional.ehHora(null, LocalTime.of(6, 30, 5))).isTrue();
        assertThat(LembreteDevocional.ehHora(null, LocalTime.of(6, 45))).isFalse();
    }

    @Test
    void enviaNoBlocoDeQuinzeMinutosDoHorarioEscolhido() {
        LocalTime escolhido = LocalTime.of(21, 0);
        assertThat(LembreteDevocional.ehHora(escolhido, LocalTime.of(21, 0, 1))).isTrue();
        assertThat(LembreteDevocional.ehHora(escolhido, LocalTime.of(21, 14, 59))).isTrue();
        assertThat(LembreteDevocional.ehHora(escolhido, LocalTime.of(21, 15))).isFalse();
        assertThat(LembreteDevocional.ehHora(escolhido, LocalTime.of(20, 59))).isFalse();
    }

    @Test
    void funcionaNoUltimoBlocoDoDia() {
        assertThat(LembreteDevocional.ehHora(LocalTime.of(23, 45), LocalTime.of(23, 50))).isTrue();
        assertThat(LembreteDevocional.ehHora(LocalTime.of(0, 0), LocalTime.of(23, 50))).isFalse();
    }

    @Test
    void normalizaHorarioQuebradoParaOBloco() {
        assertThat(LembreteDevocional.normalizarHorario(LocalTime.of(7, 52, 30))).isEqualTo(LocalTime.of(7, 45));
    }

    @Test
    void mensagemLembraDaSequenciaQuandoAindaNaoLeuHoje() {
        var msg = LembreteDevocional.montar("Gratidão que muda o olhar", new SequenciaDias.Resultado(12, 20, false, false));
        assertThat(msg.titulo()).isEqualTo("Devocional de hoje");
        assertThat(msg.corpo()).isEqualTo("“Gratidão que muda o olhar”. Leia hoje e mantenha sua sequência de 12 dias 🔥");
    }

    @Test
    void mensagemSemSequenciaConvidaParaComecar() {
        var msg = LembreteDevocional.montar(null, new SequenciaDias.Resultado(0, 0, false, false));
        assertThat(msg.corpo()).isEqualTo("Reserve um momento com Deus hoje.");
    }

    @Test
    void mensagemQuandoJaLeuHojeComemora() {
        var msg = LembreteDevocional.montar("T", new SequenciaDias.Resultado(1, 1, true, false));
        assertThat(msg.corpo()).isEqualTo("“T”. Você está em 1 dia seguido 🔥");
    }
}
