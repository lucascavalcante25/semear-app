package br.com.semear.service;

import br.com.semear.domain.CampanhaOferta;
import br.com.semear.repository.CampanhaOfertaRepository;
import br.com.semear.service.dto.CampanhaOfertaDTO;
import br.com.semear.web.rest.errors.BadRequestAlertException;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.text.Normalizer;
import java.time.Instant;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Campanhas de oferta da igreja do usuário logado. */
@Service
@Transactional
public class CampanhaOfertaService {

    static final BigDecimal VALOR_MAXIMO = new BigDecimal("99999999.99");

    private final CampanhaOfertaRepository repository;
    private final TenantService tenantService;

    public CampanhaOfertaService(CampanhaOfertaRepository repository, TenantService tenantService) {
        this.repository = repository;
        this.tenantService = tenantService;
    }

    @Transactional(readOnly = true)
    public List<CampanhaOfertaDTO> listar() {
        return repository.findByIgrejaIdAndAtivoIsTrueOrderByCriadoEmDesc(tenantService.getIgrejaIdAtual()).stream().map(CampanhaOfertaService::toDto).toList();
    }

    public CampanhaOfertaDTO criar(CampanhaOfertaDTO.Salvar dados) {
        CampanhaOferta c = new CampanhaOferta();
        c.setIgrejaId(tenantService.getIgrejaIdAtual());
        c.setCriadoEm(Instant.now());
        aplicar(c, dados);
        c = repository.save(c);
        c.setCodigo(gerarCodigo(c.getTitulo(), c.getId()));
        return toDto(repository.save(c));
    }

    public CampanhaOfertaDTO atualizar(Long id, CampanhaOfertaDTO.Salvar dados) {
        CampanhaOferta c = carregarDaIgreja(id);
        aplicar(c, dados);
        c.setAtualizadoEm(Instant.now());
        return toDto(repository.save(c));
    }

    public void encerrar(Long id) {
        CampanhaOferta c = carregarDaIgreja(id);
        c.setAtivo(false);
        c.setAtualizadoEm(Instant.now());
        repository.save(c);
    }

    private void aplicar(CampanhaOferta c, CampanhaOfertaDTO.Salvar dados) {
        String titulo = dados.titulo() == null ? "" : dados.titulo().trim();
        if (titulo.isEmpty() || titulo.length() > 120) {
            throw new BadRequestAlertException("Informe um título de até 120 caracteres", "campanha", "titulo");
        }
        String descricao = dados.descricao() == null ? null : dados.descricao().trim();
        if (descricao != null && descricao.length() > 500) {
            throw new BadRequestAlertException("A descrição pode ter até 500 caracteres", "campanha", "descricao");
        }
        c.setTitulo(titulo);
        c.setDescricao(descricao == null || descricao.isEmpty() ? null : descricao);
        c.setMeta(validarValor(dados.meta(), true));
        BigDecimal arrecadado = validarValor(dados.arrecadado(), true);
        if (arrecadado != null) {
            c.setArrecadado(arrecadado);
        }
        c.setDataFim(dados.dataFim());
    }

    private static BigDecimal validarValor(BigDecimal valor, boolean opcional) {
        if (valor == null) {
            if (opcional) {
                return null;
            }
            throw new BadRequestAlertException("Valor obrigatório", "campanha", "valor");
        }
        if (valor.signum() < 0 || valor.compareTo(VALOR_MAXIMO) > 0) {
            throw new BadRequestAlertException("Valor inválido", "campanha", "valor");
        }
        return valor.setScale(2, RoundingMode.HALF_UP);
    }

    private CampanhaOferta carregarDaIgreja(Long id) {
        CampanhaOferta c = repository.findById(id).orElseThrow(() -> new BadRequestAlertException("Campanha não encontrada", "campanha", "naoencontrada"));
        if (!c.getIgrejaId().equals(tenantService.getIgrejaIdAtual()) || !Boolean.TRUE.equals(c.getAtivo())) {
            throw new BadRequestAlertException("Campanha não encontrada", "campanha", "naoencontrada");
        }
        return c;
    }

    /** Código curto para o extrato: letras do título (sem acento) + id. Ex.: "REFORMADOTEMPLO12". */
    static String gerarCodigo(String titulo, Long id) {
        String sufixo = String.valueOf(id);
        String letras = Normalizer.normalize(titulo == null ? "" : titulo, Normalizer.Form.NFD).replaceAll("[^A-Za-z0-9]", "").toUpperCase();
        int espaco = 25 - sufixo.length();
        return (letras.length() > espaco ? letras.substring(0, espaco) : letras) + sufixo;
    }

    static CampanhaOfertaDTO toDto(CampanhaOferta c) {
        Double percentual = c.getMeta() == null || c.getMeta().signum() == 0
            ? null
            : c.getArrecadado().multiply(BigDecimal.valueOf(100)).divide(c.getMeta(), 1, RoundingMode.HALF_UP).doubleValue();
        return new CampanhaOfertaDTO(c.getId(), c.getTitulo(), c.getDescricao(), c.getMeta(), c.getArrecadado(), percentual, c.getDataFim(), c.getCodigo());
    }
}
