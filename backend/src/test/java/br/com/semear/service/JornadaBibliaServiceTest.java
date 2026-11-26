package br.com.semear.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

import br.com.semear.domain.DiaComDeus;
import br.com.semear.domain.LeituraCapitulo;
import br.com.semear.domain.User;
import br.com.semear.repository.DiaComDeusRepository;
import br.com.semear.repository.LeituraCapituloRepository;
import br.com.semear.service.dto.JornadaBibliaDTO;
import br.com.semear.web.rest.errors.BadRequestAlertException;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

class JornadaBibliaServiceTest {

    private static final Long USUARIO = 10L;
    private static final Long IGREJA = 5L;
    // 26/11/2026 12:00 em Brasília
    private static final Instant AGORA = Instant.parse("2026-11-26T15:00:00Z");
    private static final LocalDate HOJE = LocalDate.of(2026, 11, 26);

    private LeituraCapituloRepository leituras;
    private DiaComDeusRepository dias;
    private JornadaBibliaService service;

    @BeforeEach
    void setUp() {
        leituras = mock(LeituraCapituloRepository.class);
        dias = mock(DiaComDeusRepository.class);
        TenantService tenant = mock(TenantService.class);
        User usuario = new User();
        usuario.setId(USUARIO);
        when(tenant.getUsuarioAtual()).thenReturn(usuario);
        when(tenant.getIgrejaIdAtual()).thenReturn(IGREJA);
        when(leituras.findByUsuarioId(USUARIO)).thenReturn(List.of());
        when(dias.findByUsuarioId(USUARIO)).thenReturn(List.of());
        service = new JornadaBibliaService(leituras, dias, tenant, Clock.fixed(AGORA, JornadaBibliaService.FUSO));
    }

    @Test
    void recusaCapituloForaDoLivro() {
        assertThatThrownBy(() -> service.marcarCapitulo(new JornadaBibliaDTO.MarcarCapitulo("rt", 5, true)))
            .isInstanceOf(BadRequestAlertException.class);
        verify(leituras, never()).save(any());
    }

    @Test
    void marcarCapituloGravaLeituraDaIgrejaEContaODia() {
        when(leituras.findByUsuarioIdAndLivroIdAndCapitulo(USUARIO, "sl", 23)).thenReturn(Optional.empty());

        service.marcarCapitulo(new JornadaBibliaDTO.MarcarCapitulo("sl", 23, true));

        ArgumentCaptor<LeituraCapitulo> salva = ArgumentCaptor.forClass(LeituraCapitulo.class);
        verify(leituras).save(salva.capture());
        assertThat(salva.getValue().getIgrejaId()).isEqualTo(IGREJA);
        assertThat(salva.getValue().getUsuarioId()).isEqualTo(USUARIO);
        assertThat(salva.getValue().getLidoEm()).isEqualTo(AGORA);
        ArgumentCaptor<DiaComDeus> dia = ArgumentCaptor.forClass(DiaComDeus.class);
        verify(dias).save(dia.capture());
        assertThat(dia.getValue().getData()).isEqualTo(HOJE);
        assertThat(dia.getValue().getOrigem()).isEqualTo(DiaComDeus.ORIGEM_BIBLIA);
    }

    @Test
    void marcarDeNovoOMesmoCapituloNaoDuplica() {
        when(leituras.findByUsuarioIdAndLivroIdAndCapitulo(USUARIO, "sl", 23))
            .thenReturn(Optional.of(new LeituraCapitulo(USUARIO, IGREJA, "sl", 23, AGORA)));

        service.marcarCapitulo(new JornadaBibliaDTO.MarcarCapitulo("sl", 23, true));

        verify(leituras, never()).save(any());
    }

    @Test
    void desmarcarOUnicoCapituloDoDiaTiraODiaDaSequencia() {
        LeituraCapitulo leitura = new LeituraCapitulo(USUARIO, IGREJA, "sl", 23, AGORA);
        when(leituras.findByUsuarioIdAndLivroIdAndCapitulo(USUARIO, "sl", 23)).thenReturn(Optional.of(leitura));
        when(leituras.countByUsuarioIdAndLidoEmBetween(eq(USUARIO), any(), any())).thenReturn(0L);

        service.marcarCapitulo(new JornadaBibliaDTO.MarcarCapitulo("sl", 23, false));

        verify(leituras).delete(leitura);
        verify(dias).deleteByUsuarioIdAndDataAndOrigem(USUARIO, HOJE, DiaComDeus.ORIGEM_BIBLIA);
    }

    @Test
    void desmarcarComOutraLeituraNoDiaMantemODia() {
        LeituraCapitulo leitura = new LeituraCapitulo(USUARIO, IGREJA, "sl", 23, AGORA);
        when(leituras.findByUsuarioIdAndLivroIdAndCapitulo(USUARIO, "sl", 23)).thenReturn(Optional.of(leitura));
        when(leituras.countByUsuarioIdAndLidoEmBetween(eq(USUARIO), any(), any())).thenReturn(1L);

        service.marcarCapitulo(new JornadaBibliaDTO.MarcarCapitulo("sl", 23, false));

        verify(dias, never()).deleteByUsuarioIdAndDataAndOrigem(anyLong(), any(), anyString());
    }

    @Test
    void montaProgressoPorLivroEPercentual() {
        when(leituras.findByUsuarioId(USUARIO)).thenReturn(
            List.of(
                new LeituraCapitulo(USUARIO, IGREJA, "rt", 1, AGORA),
                new LeituraCapitulo(USUARIO, IGREJA, "rt", 2, AGORA),
                new LeituraCapitulo(USUARIO, IGREJA, "rt", 3, AGORA),
                new LeituraCapitulo(USUARIO, IGREJA, "rt", 4, AGORA),
                new LeituraCapitulo(USUARIO, IGREJA, "gn", 1, AGORA)
            )
        );
        when(dias.findByUsuarioId(USUARIO)).thenReturn(
            List.of(new DiaComDeus(USUARIO, HOJE, "BIBLIA"), new DiaComDeus(USUARIO, HOJE.minusDays(1), "DEVOCIONAL"))
        );

        JornadaBibliaDTO j = service.obter();

        assertThat(j.capitulosLidos()).isEqualTo(5);
        assertThat(j.totalCapitulos()).isEqualTo(1189);
        assertThat(j.percentual()).isEqualTo(0.4);
        assertThat(j.livrosConcluidos()).isEqualTo(1);
        assertThat(j.livros()).hasSize(66);
        var rute = j.livros().stream().filter(l -> l.id().equals("rt")).findFirst().orElseThrow();
        assertThat(rute.concluido()).isTrue();
        assertThat(rute.capitulosLidos()).containsExactly(1, 2, 3, 4);
        assertThat(j.sequencia().atual()).isEqualTo(2);
        assertThat(j.sequencia().ultimosSeteDias()).hasSize(7);
        assertThat(j.sequencia().ultimosSeteDias().get(6).data()).isEqualTo(HOJE);
        assertThat(j.sequencia().ultimosSeteDias().get(6).ativo()).isTrue();
    }

    @Test
    void importarIgnoraInvalidosRepetidosEDataFutura() {
        when(leituras.findByUsuarioId(USUARIO)).thenReturn(List.of(new LeituraCapitulo(USUARIO, IGREJA, "gn", 1, AGORA)));

        service.importar(
            List.of(
                new JornadaBibliaDTO.LeituraImportada("gn", 1, AGORA), // já existe
                new JornadaBibliaDTO.LeituraImportada("gn", 2, Instant.parse("2026-11-20T12:00:00Z")),
                new JornadaBibliaDTO.LeituraImportada("gn", 2, AGORA), // repetida no pedido
                new JornadaBibliaDTO.LeituraImportada("gn", 99, AGORA), // inválida
                new JornadaBibliaDTO.LeituraImportada("ex", 1, AGORA.plusSeconds(86400 * 30)) // futura
            )
        );

        ArgumentCaptor<LeituraCapitulo> salvas = ArgumentCaptor.forClass(LeituraCapitulo.class);
        verify(leituras, times(2)).save(salvas.capture());
        assertThat(salvas.getAllValues()).extracting(LeituraCapitulo::getLivroId, LeituraCapitulo::getCapitulo)
            .containsExactly(org.assertj.core.groups.Tuple.tuple("gn", 2), org.assertj.core.groups.Tuple.tuple("ex", 1));
        assertThat(salvas.getAllValues().get(1).getLidoEm()).isEqualTo(AGORA);
    }

    @Test
    void devocionalContaODiaUmaVezSo() {
        when(dias.existsByUsuarioIdAndDataAndOrigem(USUARIO, HOJE, DiaComDeus.ORIGEM_DEVOCIONAL)).thenReturn(false, true);

        service.registrarDevocional();
        service.registrarDevocional();

        verify(dias, times(1)).save(any(DiaComDeus.class));
    }
}
