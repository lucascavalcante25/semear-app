package br.com.semear.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

import br.com.semear.domain.ComoEstou;
import br.com.semear.domain.User;
import br.com.semear.repository.ComoEstouRepository;
import br.com.semear.repository.UserRepository;
import br.com.semear.service.dto.ComoEstouDTO;
import br.com.semear.web.rest.errors.BadRequestAlertException;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

class ComoEstouServiceTest {

    private static final Long USUARIO = 10L;
    private static final Long IGREJA = 5L;
    private static final Instant AGORA = Instant.parse("2026-11-26T15:00:00Z");
    private static final LocalDate HOJE = LocalDate.of(2026, 11, 26);

    private ComoEstouRepository repo;
    private UserRepository users;
    private ComoEstouService service;

    @BeforeEach
    void setUp() {
        repo = mock(ComoEstouRepository.class);
        users = mock(UserRepository.class);
        TenantService tenant = mock(TenantService.class);
        User u = new User();
        u.setId(USUARIO);
        when(tenant.getUsuarioAtual()).thenReturn(u);
        when(tenant.getIgrejaIdAtual()).thenReturn(IGREJA);
        when(repo.save(any())).thenAnswer(inv -> inv.getArgument(0));
        service = new ComoEstouService(repo, users, tenant, Clock.fixed(AGORA, JornadaBibliaService.FUSO));
    }

    private static ComoEstou registro(ComoEstou.Humor humor, boolean atendido) {
        ComoEstou r = new ComoEstou();
        r.setId(1L);
        r.setUsuarioId(USUARIO);
        r.setIgrejaId(IGREJA);
        r.setData(HOJE);
        r.setHumor(humor);
        r.setAtendido(atendido);
        return r;
    }

    @Test
    void primeiraRespostaDoDiaCriaRegistroDaIgreja() {
        when(repo.findByUsuarioIdAndData(USUARIO, HOJE)).thenReturn(Optional.empty());

        ComoEstouDTO dto = service.registrar(new ComoEstouDTO.Registrar("GRATO", "  "));

        ArgumentCaptor<ComoEstou> salvo = ArgumentCaptor.forClass(ComoEstou.class);
        verify(repo).save(salvo.capture());
        assertThat(salvo.getValue().getIgrejaId()).isEqualTo(IGREJA);
        assertThat(salvo.getValue().getData()).isEqualTo(HOJE);
        assertThat(salvo.getValue().getComentario()).isNull();
        assertThat(dto.humor()).isEqualTo("GRATO");
    }

    @Test
    void novoPedidoDeConversaVoltaParaAListaMesmoSeOJaTinhaSidoAtendido() {
        when(repo.findByUsuarioIdAndData(USUARIO, HOJE)).thenReturn(Optional.of(registro(ComoEstou.Humor.BEM, true)));

        service.registrar(new ComoEstouDTO.Registrar("QUERO_CONVERSAR", "Estou passando por um momento difícil"));

        ArgumentCaptor<ComoEstou> salvo = ArgumentCaptor.forClass(ComoEstou.class);
        verify(repo).save(salvo.capture());
        assertThat(salvo.getValue().getAtendido()).isFalse();
    }

    @Test
    void recusaOpcaoInvalidaEComentarioLongo() {
        assertThatThrownBy(() -> service.registrar(new ComoEstouDTO.Registrar("FELIZ", null))).isInstanceOf(BadRequestAlertException.class);
        assertThatThrownBy(() -> service.registrar(new ComoEstouDTO.Registrar(null, null))).isInstanceOf(BadRequestAlertException.class);
        assertThatThrownBy(() -> service.registrar(new ComoEstouDTO.Registrar("BEM", "x".repeat(301)))).isInstanceOf(
            BadRequestAlertException.class
        );
    }

    @Test
    void listaDeCuidadoBuscaSoTristesEQuemQuerConversarDosUltimos7Dias() {
        ComoEstou r = registro(ComoEstou.Humor.TRISTE, false);
        when(repo.findByIgrejaIdAndDataGreaterThanEqualAndHumorInAndAtendidoIsFalseOrderByDataDesc(eq(IGREJA), eq(HOJE.minusDays(6)), any()))
            .thenReturn(List.of(r));
        User u = new User();
        u.setId(USUARIO);
        u.setFirstName("Maria");
        u.setLastName("Souza");
        u.setPhone("85999990000");
        when(users.findAllById(List.of(USUARIO))).thenReturn(List.of(u));

        var lista = service.listaDeCuidado();

        assertThat(lista).hasSize(1);
        assertThat(lista.get(0).nome()).isEqualTo("Maria Souza");
        assertThat(lista.get(0).telefone()).isEqualTo("85999990000");
    }

    @Test
    void naoAtendeRegistroDeOutraIgreja() {
        ComoEstou r = registro(ComoEstou.Humor.TRISTE, false);
        r.setIgrejaId(99L);
        when(repo.findById(1L)).thenReturn(Optional.of(r));

        assertThatThrownBy(() -> service.marcarAtendido(1L)).isInstanceOf(BadRequestAlertException.class);
        verify(repo, never()).save(any());
    }

    @Test
    void soTristeEQueroConversarPedemCuidado() {
        assertThat(ComoEstou.Humor.TRISTE.pedeCuidado()).isTrue();
        assertThat(ComoEstou.Humor.QUERO_CONVERSAR.pedeCuidado()).isTrue();
        assertThat(ComoEstou.Humor.CANSADO.pedeCuidado()).isFalse();
    }
}
