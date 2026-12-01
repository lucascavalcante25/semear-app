package br.com.semear.service.util;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.LocalDate;
import org.junit.jupiter.api.Test;

class PossivelDuplicadoUtilsTest {

    private static final LocalDate NASC = LocalDate.of(1990, 11, 9);

    @Test
    void mesmoNascimentoENomeParecidoEhDuplicado() {
        assertThat(
            PossivelDuplicadoUtils.provavelDuplicado(
                "Francisca Luana do Nascimento",
                NASC,
                null,
                "Francisca Luana do Nascimento Oliveira",
                NASC,
                null
            )
        ).isTrue();
    }

    @Test
    void irmasComSobrenomeIgualNaoSaoDuplicadas() {
        assertThat(PossivelDuplicadoUtils.nomesParecidos("Chayanna Nascimento Mesquita", "Francisca Luana do Nascimento")).isFalse();
    }

    @Test
    void nascimentoDiferenteNaoBasta() {
        assertThat(
            PossivelDuplicadoUtils.provavelDuplicado("Ana Souza", NASC, null, "Ana Souza", NASC.plusDays(1), null)
        ).isFalse();
    }

    @Test
    void mesmoTelefoneIgnoraFormatoEDdd() {
        assertThat(PossivelDuplicadoUtils.mesmoTelefone("(85) 99958-4674", "+55 85 999584674")).isTrue();
        assertThat(PossivelDuplicadoUtils.mesmoTelefone("(85) 99958-4674", "(85) 99958-4675")).isFalse();
    }

    @Test
    void ignoraAcentoEMaiuscula() {
        assertThat(PossivelDuplicadoUtils.nomesParecidos("JOSÉ Antônio Silva", "jose antonio da silva")).isTrue();
    }
}
