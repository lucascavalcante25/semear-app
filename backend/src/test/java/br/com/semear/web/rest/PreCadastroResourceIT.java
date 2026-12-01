package br.com.semear.web.rest;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.hasItem;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import br.com.semear.IntegrationTest;
import br.com.semear.domain.Igreja;
import br.com.semear.domain.PreCadastro;
import br.com.semear.domain.User;
import br.com.semear.domain.enumeration.PerfilAcesso;
import br.com.semear.domain.enumeration.StatusCadastro;
import br.com.semear.repository.PreCadastroRepository;
import br.com.semear.repository.UserRepository;
import br.com.semear.service.util.SenhaHashUtils;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import java.time.Instant;
import java.time.LocalDate;
import java.util.Map;
import org.apache.commons.lang3.RandomStringUtils;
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
 * Pedido de acesso (pré-cadastro): cadastro enxuto, senha protegida, mensagens claras
 * e listagem restrita à gestão da própria igreja.
 */
@IntegrationTest
@AutoConfigureMockMvc
@WithMockUser
class PreCadastroResourceIT {

    private static final String API = "/api/pre-cadastros";
    private static final String SENHA = "senhaForte123";

    @Autowired
    private ObjectMapper om;

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private PreCadastroRepository preCadastroRepository;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    private Igreja igreja;
    private String cpf;

    @BeforeEach
    void preparar() {
        igreja = userRepository.findOneByLogin("user").map(User::getIgreja).orElseThrow();
        cpf = RandomStringUtils.insecure().nextNumeric(11);
    }

    /** Corpo do pedido enxuto: só nome, CPF, WhatsApp, nascimento e senha. */
    private ObjectNode pedidoEnxuto() {
        ObjectNode json = om.createObjectNode();
        json.put("nomeCompleto", "maria teste da silva");
        json.put("cpf", cpf);
        json.put("login", cpf);
        json.put("telefone", "(85) 98888-" + cpf.substring(7));
        json.put("dataNascimento", "1995-04-10");
        json.put("senha", SENHA);
        json.put("perfilSolicitado", "MEMBRO");
        json.put("status", "PRIMEIROACESSO");
        json.putObject("igreja").put("id", igreja.getId());
        return json;
    }

    private PreCadastro salvarPendente() {
        PreCadastro p = new PreCadastro()
            .nomeCompleto("Joana Pendente")
            .cpf(cpf)
            .login(cpf)
            .telefone("(85) 97777-0000")
            .dataNascimento(LocalDate.of(1990, 1, 1))
            .senha(passwordEncoder.encode(SENHA))
            .perfilSolicitado(PerfilAcesso.MEMBRO)
            .status(StatusCadastro.PRIMEIROACESSO)
            .criadoEm(Instant.now());
        p.setReceberNotificacoes(false);
        p.setIgreja(igreja);
        return preCadastroRepository.saveAndFlush(p);
    }

    @Test
    @Transactional
    void aceitaPedidoSemEmailESemSexoEGuardaSenhaCriptografada() throws Exception {
        mockMvc
            .perform(post(API).contentType(MediaType.APPLICATION_JSON).content(om.writeValueAsBytes(pedidoEnxuto())))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.senha").doesNotExist());

        PreCadastro salvo = preCadastroRepository.findOneByCpf(cpf).orElseThrow();
        assertThat(salvo.getEmail()).isNull();
        assertThat(salvo.getNomeCompleto()).isEqualTo("Maria Teste da Silva");
        assertThat(SenhaHashUtils.ehBcrypt(salvo.getSenha())).isTrue();
        assertThat(passwordEncoder.matches(SENHA, salvo.getSenha())).isTrue();
    }

    @Test
    @Transactional
    void cpfQueJaTemContaRecebeMensagemClara() throws Exception {
        String loginExistente = userRepository.findOneByLogin("user").orElseThrow().getLogin();
        ObjectNode json = pedidoEnxuto();
        json.put("cpf", loginExistente);
        json.put("login", loginExistente);

        mockMvc
            .perform(post(API).contentType(MediaType.APPLICATION_JSON).content(om.writeValueAsBytes(json)))
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.title").value(org.hamcrest.Matchers.containsString("Este CPF já tem conta")));
    }

    @Test
    @Transactional
    void emailDeOutraContaRecebeMensagemClara() throws Exception {
        String emailExistente = userRepository.findOneByLogin("user").orElseThrow().getEmail();
        ObjectNode json = pedidoEnxuto();
        json.put("email", emailExistente);

        mockMvc
            .perform(post(API).contentType(MediaType.APPLICATION_JSON).content(om.writeValueAsBytes(json)))
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.title").value(org.hamcrest.Matchers.containsString("e-mail já está em uso")));
    }

    @Test
    @Transactional
    void membroComumNaoListaPedidos() throws Exception {
        salvarPendente();
        mockMvc.perform(get(API)).andExpect(status().isForbidden());
    }

    @Test
    @Transactional
    @WithMockUser(authorities = "ROLE_ADMIN")
    void gestaoListaPedidosDaIgrejaSemExporSenha() throws Exception {
        PreCadastro p = salvarPendente();
        mockMvc
            .perform(get(API + "?size=500"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.[*].id").value(hasItem(p.getId().intValue())))
            .andExpect(jsonPath("$.[*].senha").isEmpty());
    }

    @Test
    @Transactional
    void statusPublicoDevolveSoASituacao() throws Exception {
        salvarPendente();
        mockMvc
            .perform(post(API + "/status").contentType(MediaType.APPLICATION_JSON).content(om.writeValueAsBytes(Map.of("identificador", cpf))))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.status").value("PRIMEIROACESSO"))
            .andExpect(jsonPath("$.nomeCompleto").doesNotExist());
    }

    @Test
    @Transactional
    @WithMockUser(authorities = "ROLE_ADMIN")
    void rejeitarPorPatch() throws Exception {
        PreCadastro p = salvarPendente();
        mockMvc
            .perform(
                patch(API + "/" + p.getId())
                    .contentType("application/merge-patch+json")
                    .content(om.writeValueAsBytes(Map.of("id", p.getId(), "status", "REJEITADO")))
            )
            .andExpect(status().isOk());
        assertThat(preCadastroRepository.findById(p.getId()).orElseThrow().getStatus()).isEqualTo(StatusCadastro.REJEITADO);
    }

    @Test
    @Transactional
    @WithMockUser(authorities = "ROLE_ADMIN")
    void avisaPossivelDuplicadoPorTelefone() throws Exception {
        PreCadastro p = salvarPendente();
        User existente = userRepository.findOneByLogin("user").orElseThrow();
        existente.setPhone("85977770000");
        userRepository.saveAndFlush(existente);

        mockMvc
            .perform(get(API + "/" + p.getId() + "/possiveis-duplicados"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.[*].login").value(hasItem("user")));
    }

    @Test
    @Transactional
    @WithMockUser(authorities = "ROLE_ADMIN")
    void aprovarCriaContaComASenhaDoPedido() throws Exception {
        PreCadastro p = salvarPendente();
        mockMvc
            .perform(
                post(API + "/" + p.getId() + "/aprovar")
                    .contentType(MediaType.APPLICATION_JSON)
                    .content(om.writeValueAsBytes(Map.of("perfilAprovado", "MEMBRO")))
            )
            .andExpect(status().isOk());

        User criado = userRepository.findOneByLogin(cpf).orElseThrow();
        assertThat(criado.getEmail()).isNull();
        assertThat(passwordEncoder.matches(SENHA, criado.getPassword())).isTrue();
        assertThat(criado.getIgreja().getId()).isEqualTo(igreja.getId());
    }

    @Test
    @Transactional
    void pedidoSemSenhaEhRecusado() throws Exception {
        ObjectNode json = pedidoEnxuto();
        json.remove("senha");
        mockMvc
            .perform(post(API).contentType(MediaType.APPLICATION_JSON).content(om.writeValueAsBytes(json)))
            .andExpect(status().isBadRequest());
        assertThat(preCadastroRepository.findOneByCpf(cpf)).isEmpty();
    }
}
