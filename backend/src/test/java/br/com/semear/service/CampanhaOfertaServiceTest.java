package br.com.semear.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

import br.com.semear.domain.CampanhaOferta;
import br.com.semear.repository.CampanhaOfertaRepository;
import br.com.semear.service.dto.CampanhaOfertaDTO;
import br.com.semear.web.rest.errors.BadRequestAlertException;
import java.math.BigDecimal;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

class CampanhaOfertaServiceTest {

    private static final Long IGREJA = 5L;
    private CampanhaOfertaRepository repo;
    private CampanhaOfertaService service;

    @BeforeEach
    void setUp() {
        repo = mock(CampanhaOfertaRepository.class);
        TenantService tenant = mock(TenantService.class);
        when(tenant.getIgrejaIdAtual()).thenReturn(IGREJA);
        when(repo.save(any())).thenAnswer(inv -> {
            CampanhaOferta c = inv.getArgument(0);
            if (c.getId() == null) {
                c.setId(12L);
            }
            return c;
        });
        service = new CampanhaOfertaService(repo, tenant);
    }

    @Test
    void criaComCodigoParaOExtratoEPercentualDaMeta() {
        CampanhaOfertaDTO dto = service.criar(
            new CampanhaOfertaDTO.Salvar("Reforma do Templo", null, new BigDecimal("10000"), new BigDecimal("2500"), null)
        );
        assertThat(dto.codigo()).isEqualTo("REFORMADOTEMPLO12");
        assertThat(dto.percentual()).isEqualTo(25.0);
        assertThat(dto.arrecadado()).isEqualByComparingTo("2500.00");
    }

    @Test
    void semMetaNaoTemPercentual() {
        CampanhaOfertaDTO dto = service.criar(new CampanhaOfertaDTO.Salvar("Missões", "Oferta missionária", null, null, null));
        assertThat(dto.percentual()).isNull();
        assertThat(dto.arrecadado()).isEqualByComparingTo("0");
    }

    @Test
    void codigoCabeNoLimiteDoPixESemAcentos() {
        String codigo = CampanhaOfertaService.gerarCodigo("Construção do novo salão de eventos da igreja", 12345L);
        assertThat(codigo).hasSizeLessThanOrEqualTo(25).endsWith("12345").matches("[A-Z0-9]+");
        assertThat(codigo).startsWith("CONSTRUCAO");
    }

    @Test
    void recusaValoresNegativosETituloVazio() {
        assertThatThrownBy(() -> service.criar(new CampanhaOfertaDTO.Salvar("  ", null, null, null, null))).isInstanceOf(
            BadRequestAlertException.class
        );
        assertThatThrownBy(() -> service.criar(new CampanhaOfertaDTO.Salvar("X", null, new BigDecimal("-1"), null, null))).isInstanceOf(
            BadRequestAlertException.class
        );
    }

    @Test
    void naoAlteraCampanhaDeOutraIgreja() {
        CampanhaOferta outra = new CampanhaOferta();
        outra.setId(3L);
        outra.setIgrejaId(99L);
        outra.setAtivo(true);
        when(repo.findById(3L)).thenReturn(Optional.of(outra));

        assertThatThrownBy(() -> service.atualizar(3L, new CampanhaOfertaDTO.Salvar("X", null, null, BigDecimal.TEN, null))).isInstanceOf(
            BadRequestAlertException.class
        );
        assertThatThrownBy(() -> service.encerrar(3L)).isInstanceOf(BadRequestAlertException.class);
        verify(repo, never()).save(any());
    }
}
