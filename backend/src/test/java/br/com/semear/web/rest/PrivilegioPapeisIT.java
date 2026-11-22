package br.com.semear.web.rest;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import br.com.semear.IntegrationTest;
import br.com.semear.domain.Authority;
import br.com.semear.domain.Igreja;
import br.com.semear.domain.User;
import br.com.semear.domain.enumeration.StatusIgreja;
import br.com.semear.repository.AuthorityRepository;
import br.com.semear.repository.IgrejaRepository;
import br.com.semear.repository.UserRepository;
import br.com.semear.security.AuthoritiesConstants;
import br.com.semear.service.dto.AdminUserDTO;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.time.Instant;
import java.util.Set;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

/**
 * Garante que ninguém consegue se promover (ou promover outros) a papéis acima do que pode conceder.
 */
@IntegrationTest
@AutoConfigureMockMvc
@Transactional
class PrivilegioPapeisIT {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper om;

    @Autowired
    private IgrejaRepository igrejaRepository;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private AuthorityRepository authorityRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    private User lider;

    @BeforeEach
    void setUp() {
        Igreja igreja = new Igreja();
        igreja.setNome("Igreja Papeis");
        igreja.setStatus(StatusIgreja.ATIVA);
        igreja.setDataCadastro(Instant.now());
        igreja.setRequerAprovacaoOracaoPublica(true);
        igreja = igrejaRepository.save(igreja);
        lider = criarUsuario("papeislider", igreja, AuthoritiesConstants.LIDER);
    }

    @Test
    @WithMockUser(username = "papeislider", authorities = AuthoritiesConstants.LIDER)
    void liderNaoSePromoveASuperAdmin() throws Exception {
        AdminUserDTO dto = new AdminUserDTO(lider);
        dto.setAuthorities(Set.of(AuthoritiesConstants.LIDER, AuthoritiesConstants.SUPER_ADMIN));

        mockMvc
            .perform(put("/api/membros").contentType(MediaType.APPLICATION_JSON).content(om.writeValueAsBytes(dto)))
            .andExpect(status().isBadRequest());

        User recarregado = userRepository.findOneWithAuthoritiesByLogin("papeislider").orElseThrow();
        assertThat(recarregado.getAuthorities()).extracting(Authority::getName).doesNotContain(AuthoritiesConstants.SUPER_ADMIN);
    }

    @Test
    @WithMockUser(username = "papeislider", authorities = AuthoritiesConstants.LIDER)
    void liderNaoSePromoveAAdminDaIgreja() throws Exception {
        AdminUserDTO dto = new AdminUserDTO(lider);
        dto.setAuthorities(Set.of(AuthoritiesConstants.LIDER, AuthoritiesConstants.ADMIN_IGREJA));

        mockMvc
            .perform(put("/api/membros").contentType(MediaType.APPLICATION_JSON).content(om.writeValueAsBytes(dto)))
            .andExpect(status().isBadRequest());
    }

    private User criarUsuario(String login, Igreja igreja, String role) {
        Authority authority = authorityRepository.findById(role).orElseGet(() -> {
            Authority a = new Authority();
            a.setName(role);
            return authorityRepository.save(a);
        });
        User user = new User();
        user.setLogin(login);
        user.setPassword(passwordEncoder.encode("test"));
        user.setEmail(login + "@test.com");
        user.setActivated(true);
        user.setIgreja(igreja);
        user.getAuthorities().add(authority);
        return userRepository.save(user);
    }
}
