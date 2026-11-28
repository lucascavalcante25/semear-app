package br.com.semear.service;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class ResponsavelCultoNomesTest {

    @Test
    void formataNomeDigitado() {
        assertThat(ResponsavelCultoNomes.normalizarNomeLivre("  maria   da silva ")).isEqualTo("Maria da Silva");
    }

    @Test
    void vazioViraNulo() {
        assertThat(ResponsavelCultoNomes.normalizarNomeLivre("   ")).isNull();
        assertThat(ResponsavelCultoNomes.normalizarNomeLivre(null)).isNull();
    }

    @Test
    void limitaTamanho() {
        assertThat(ResponsavelCultoNomes.normalizarNomeLivre("a".repeat(300))).hasSizeLessThanOrEqualTo(ResponsavelCultoNomes.TAMANHO_MAXIMO);
    }
}
