package br.com.semear.security.jwt;

import br.com.semear.security.AssinaturaAccessFilter;
import br.com.semear.service.AssinaturaIgrejaService;
import br.com.semear.service.TenantService;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.mockito.Mockito;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;

/**
 * Os testes de JWT sobem só a fatia de segurança; o SecurityConfiguration exige o
 * filtro de assinatura. Aqui ele recebe dependências simuladas (rotas de login não passam por ele).
 */
@TestConfiguration
public class AssinaturaFilterTestConfiguration {

    @Bean
    public AssinaturaAccessFilter assinaturaAccessFilter() {
        return new AssinaturaAccessFilter(
            Mockito.mock(TenantService.class),
            Mockito.mock(AssinaturaIgrejaService.class),
            new ObjectMapper()
        );
    }
}
