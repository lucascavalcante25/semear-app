package br.com.semear.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;

import br.com.semear.repository.BibliaCapituloRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;

class CanonBiblicoTest {

    @Test
    void temOs66LivrosEOs1189CapitulosDoCanonProtestante() {
        assertThat(CanonBiblico.livros()).hasSize(66);
        assertThat(CanonBiblico.livros().stream().filter(l -> l.testamento() == CanonBiblico.Testamento.ANTIGO)).hasSize(39);
        assertThat(CanonBiblico.TOTAL_CAPITULOS).isEqualTo(1189);
    }

    @Test
    void idsBatemComOsDaBibliaServidaPeloBackend() {
        BibliaService biblia = new BibliaService(mock(BibliaCapituloRepository.class), new ObjectMapper());
        CanonBiblico.livros().forEach(l -> assertThat(biblia.nomeLivro(l.id())).as(l.id()).isPresent());
    }

    @Test
    void validaCapitulo() {
        assertThat(CanonBiblico.capituloValido("sl", 150)).isTrue();
        assertThat(CanonBiblico.capituloValido("sl", 151)).isFalse();
        assertThat(CanonBiblico.capituloValido("jo2", 21)).isTrue();
        assertThat(CanonBiblico.capituloValido("jo", 42)).isTrue();
        assertThat(CanonBiblico.capituloValido("xx", 1)).isFalse();
        assertThat(CanonBiblico.capituloValido(null, 1)).isFalse();
        assertThat(CanonBiblico.capituloValido("gn", 0)).isFalse();
    }
}
