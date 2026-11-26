package br.com.semear.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

import br.com.semear.domain.DesafioLeitura;
import br.com.semear.domain.DesafioParticipante;
import br.com.semear.domain.User;
import br.com.semear.repository.DesafioLeituraRepository;
import br.com.semear.repository.DesafioParticipanteRepository;
import br.com.semear.repository.LeituraCapituloRepository;
import br.com.semear.repository.UserRepository;
import br.com.semear.service.dto.DesafioLeituraDTO;
import br.com.semear.web.rest.errors.BadRequestAlertException;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

class DesafioLeituraServiceTest {

    private static final Long IGREJA = 5L;
    private static final Long USUARIO = 10L;
    private static final Instant AGORA = Instant.parse("2026-12-03T15:00:00Z");

    private DesafioLeituraRepository desafios;
    private DesafioParticipanteRepository participantes;
    private DesafioLeituraService service;

    @BeforeEach
    void setUp() {
        desafios = mock(DesafioLeituraRepository.class);
        participantes = mock(DesafioParticipanteRepository.class);
        LeituraCapituloRepository leituras = mock(LeituraCapituloRepository.class);
        UserRepository users = mock(UserRepository.class);
        TenantService tenant = mock(TenantService.class);
        User u = new User();
        u.setId(USUARIO);
        when(tenant.getUsuarioAtual()).thenReturn(u);
        when(tenant.getIgrejaIdAtual()).thenReturn(IGREJA);
        when(desafios.save(any())).thenAnswer(inv -> {
            DesafioLeitura d = inv.getArgument(0);
            if (d.getId() == null) {
                d.setId(99L);
            }
            return d;
        });
        when(leituras.buscarParaDesafio(any(), any(), any())).thenReturn(List.of());
        service = new DesafioLeituraService(desafios, participantes, leituras, users, tenant, Clock.fixed(AGORA, JornadaBibliaService.FUSO));
    }

    private static DesafioLeituraDTO.Criar pedido(List<String> livros, LocalDate inicio, LocalDate fim) {
        return new DesafioLeituraDTO.Criar("João em 21 dias", null, livros, inicio, fim);
    }

    private static DesafioLeitura desafio(Long igreja, boolean ativo, LocalDate fim) {
        DesafioLeitura d = new DesafioLeitura();
        d.setId(7L);
        d.setIgrejaId(igreja);
        d.setTitulo("t");
        d.setLivros("jo2");
        d.setDataInicio(LocalDate.of(2026, 12, 1));
        d.setDataFim(fim);
        d.setAtivo(ativo);
        return d;
    }

    @Test
    void criarOrdenaLivrosNaOrdemDaBibliaEJaColocaOCriadorNoDesafio() {
        DesafioLeituraDTO dto = service.criar(
            pedido(List.of("jo2", "mt", "xx", "mt"), LocalDate.of(2026, 12, 1), LocalDate.of(2026, 12, 21))
        );

        ArgumentCaptor<DesafioLeitura> salvo = ArgumentCaptor.forClass(DesafioLeitura.class);
        verify(desafios).save(salvo.capture());
        assertThat(salvo.getValue().getLivros()).isEqualTo("mt,jo2");
        assertThat(salvo.getValue().getIgrejaId()).isEqualTo(IGREJA);
        verify(participantes).save(any(DesafioParticipante.class));
        assertThat(dto.participo()).isTrue();
        assertThat(dto.totalCapitulos()).isEqualTo(28 + 21);
        assertThat(dto.capitulosPorDia()).isEqualTo(3); // 49 capítulos em 21 dias
        assertThat(dto.situacao()).isEqualTo("EM_ANDAMENTO");
    }

    @Test
    void criarRecusaPeriodoInvertidoOuSemLivros() {
        assertThatThrownBy(() -> service.criar(pedido(List.of("jo2"), LocalDate.of(2026, 12, 21), LocalDate.of(2026, 12, 1))))
            .isInstanceOf(BadRequestAlertException.class);
        assertThatThrownBy(() -> service.criar(pedido(List.of("xx"), LocalDate.of(2026, 12, 1), LocalDate.of(2026, 12, 21))))
            .isInstanceOf(BadRequestAlertException.class);
        assertThatThrownBy(() -> service.criar(pedido(List.of("jo2"), LocalDate.of(2026, 1, 1), LocalDate.of(2027, 6, 1))))
            .isInstanceOf(BadRequestAlertException.class);
        verify(desafios, never()).save(any());
    }

    @Test
    void naoDeixaParticiparDeDesafioDeOutraIgreja() {
        when(desafios.findById(7L)).thenReturn(Optional.of(desafio(99L, true, LocalDate.of(2026, 12, 21))));

        assertThatThrownBy(() -> service.participar(7L)).isInstanceOf(BadRequestAlertException.class);
        verify(participantes, never()).save(any());
    }

    @Test
    void naoDeixaEntrarEmDesafioEncerradoOuTerminado() {
        when(desafios.findById(7L)).thenReturn(Optional.of(desafio(IGREJA, false, LocalDate.of(2026, 12, 21))));
        assertThatThrownBy(() -> service.participar(7L)).isInstanceOf(BadRequestAlertException.class);

        when(desafios.findById(7L)).thenReturn(Optional.of(desafio(IGREJA, true, LocalDate.of(2026, 12, 2))));
        assertThatThrownBy(() -> service.participar(7L)).isInstanceOf(BadRequestAlertException.class);
    }

    @Test
    void participarDuasVezesNaoDuplica() {
        when(desafios.findById(7L)).thenReturn(Optional.of(desafio(IGREJA, true, LocalDate.of(2026, 12, 21))));
        when(participantes.existsByDesafioIdAndUsuarioId(7L, USUARIO)).thenReturn(true);
        when(participantes.findByDesafioIdIn(List.of(7L))).thenReturn(List.of(new DesafioParticipante(7L, USUARIO, AGORA)));

        DesafioLeituraDTO dto = service.participar(7L);

        verify(participantes, never()).save(any());
        assertThat(dto.participo()).isTrue();
        assertThat(dto.participantes()).isEqualTo(1);
    }

    @Test
    void normalizaLivros() {
        assertThat(DesafioLeituraService.normalizarLivros(null)).isEmpty();
        assertThat(DesafioLeituraService.normalizarLivros(List.of("ap", "gn"))).containsExactly("gn", "ap");
    }
}
