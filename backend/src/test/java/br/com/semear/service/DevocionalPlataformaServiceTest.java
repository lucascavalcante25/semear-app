package br.com.semear.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import br.com.semear.service.dto.DevocionalDTO;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

class DevocionalPlataformaServiceTest {

    private BibliaService biblia;
    private DevocionalPlataformaService service;

    @BeforeEach
    void setUp() {
        biblia = mock(BibliaService.class);
        when(biblia.nomeLivro(anyString())).thenAnswer(inv -> Optional.of("Livro " + inv.getArgument(0)));
        when(biblia.obterCapitulo(anyString(), anyString(), anyInt())).thenReturn(
            new BibliaService.Capitulo(
                "x",
                "blivre",
                "Bíblia Livre",
                "",
                List.of(
                    new BibliaService.Versiculo("x", "x", 1, 1, "Primeiro."),
                    new BibliaService.Versiculo("x", "x", 1, 2, "Segundo."),
                    new BibliaService.Versiculo("x", "x", 1, 3, "Terceiro.")
                )
            )
        );
        service = new DevocionalPlataformaService(biblia, new ObjectMapper());
    }

    @Test
    void bibliotecaCarregaDoClasspath() {
        assertThat(service.total()).isPositive();
    }

    @Test
    void natalSempreCaiNoMesmoTextoComOuSemAnoBissexto() {
        assertThat(DevocionalPlataformaService.diaNoCalendarioFixo(LocalDate.of(2026, 12, 25))).isEqualTo(360);
        assertThat(DevocionalPlataformaService.diaNoCalendarioFixo(LocalDate.of(2028, 12, 25))).isEqualTo(360);
        assertThat(DevocionalPlataformaService.diaNoCalendarioFixo(LocalDate.of(2028, 2, 29))).isEqualTo(60);
        assertThat(service.doDia(LocalDate.of(2026, 12, 25))).get().extracting(DevocionalDTO::getTitulo).isEqualTo("Nasceu o Salvador");
    }

    @Test
    void sempreHaDevocionalParaQualquerDia() {
        for (LocalDate d = LocalDate.of(2028, 1, 1); d.getYear() == 2028; d = d.plusDays(1)) {
            DevocionalDTO dto = service.doDia(d).orElseThrow();
            assertThat(dto.getTitulo()).isNotBlank();
            assertThat(dto.getConteudo()).isNotBlank().doesNotContain("\\n");
            assertThat(dto.getDataPublicacao()).isEqualTo(d);
            assertThat(dto.getOrigem()).isEqualTo(DevocionalPlataformaService.ORIGEM);
        }
    }

    @Test
    void textoDoVersiculoUsaSoOsVersosDoIntervalo() {
        DevocionalPlataformaService.Entrada e = new DevocionalPlataformaService.Entrada(1, "t", "sl", 1, 2, 3, "c");
        assertThat(service.referencia(e)).isEqualTo("Livro sl 1:2-3");
        // Natal = Lucas 2:11 (um verso só): o mock devolve versos 1..3, então só o 1 não entra.
        DevocionalDTO natal = service.doDia(LocalDate.of(2026, 12, 25)).orElseThrow();
        assertThat(natal.getVersiculoBase()).isEqualTo("Livro lc 2:11");
    }

    @Test
    void bibliotecaNaoTemDiaRepetidoNemForaDoCalendario() throws Exception {
        var resolver = new org.springframework.core.io.support.PathMatchingResourcePatternResolver();
        var vistos = new java.util.HashSet<Integer>();
        var bibliaReal = new BibliaService(mock(br.com.semear.repository.BibliaCapituloRepository.class), new ObjectMapper());
        for (var r : resolver.getResources("classpath*:devocionais/plataforma-*.json")) {
            var lista = new ObjectMapper().readValue(r.getInputStream(), DevocionalPlataformaService.Entrada[].class);
            for (var e : lista) {
                assertThat(e.dia()).isBetween(1, 366);
                assertThat(vistos.add(e.dia())).as("dia repetido: %s", e.dia()).isTrue();
                assertThat(bibliaReal.nomeLivro(e.livro())).as("livro inválido no dia %s", e.dia()).isPresent();
                assertThat(e.versoFim()).isGreaterThanOrEqualTo(e.versoInicio());
            }
        }
    }

    @Test
    void normalizaQuebrasLiterais() {
        assertThat(DevocionalTexto.normalizar("Um.\\n\\nDois.\\nTrês.  \r\n\n\n\nQuatro")).isEqualTo("Um.\n\nDois.\nTrês.\n\nQuatro");
        assertThat(DevocionalTexto.normalizar(null)).isNull();
    }
}
