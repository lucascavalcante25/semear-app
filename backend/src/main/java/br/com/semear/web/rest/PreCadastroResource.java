package br.com.semear.web.rest;

import br.com.semear.domain.Igreja;
import br.com.semear.domain.PreCadastro;
import br.com.semear.domain.enumeration.PerfilAcesso;
import br.com.semear.domain.enumeration.StatusCadastro;
import br.com.semear.domain.enumeration.StatusIgreja;
import br.com.semear.domain.Endereco;
import br.com.semear.repository.EnderecoRepository;
import br.com.semear.repository.IgrejaRepository;
import br.com.semear.repository.PreCadastroRepository;
import br.com.semear.repository.UserRepository;
import br.com.semear.security.AuthoritiesConstants;
import br.com.semear.service.PreCadastroService;
import br.com.semear.service.TenantService;
import br.com.semear.service.util.NomePessoaUtils;
import br.com.semear.service.util.PossivelDuplicadoUtils;
import br.com.semear.service.util.SenhaHashUtils;
import br.com.semear.domain.User;
import java.util.Map;
import org.springframework.security.crypto.password.PasswordEncoder;
import br.com.semear.web.rest.vm.AprovarPreCadastroVM;
import br.com.semear.web.rest.errors.BadRequestAlertException;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import java.net.URI;
import java.net.URISyntaxException;
import java.time.Instant;
import java.util.List;
import java.util.Objects;
import java.util.Optional;
import org.apache.commons.lang3.StringUtils;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;
import tech.jhipster.web.util.HeaderUtil;
import tech.jhipster.web.util.PaginationUtil;
import tech.jhipster.web.util.ResponseUtil;

/**
 * REST controller for managing {@link br.com.semear.domain.PreCadastro}.
 */
@RestController
@RequestMapping("/api/pre-cadastros")
@Transactional
public class PreCadastroResource {

    private static final Logger LOG = LoggerFactory.getLogger(PreCadastroResource.class);

    private static final String ENTITY_NAME = "preCadastro";

    @Value("${jhipster.clientApp.name}")
    private String applicationName;

    private final PreCadastroRepository preCadastroRepository;
    private final PreCadastroService preCadastroService;
    private final UserRepository userRepository;
    private final EnderecoRepository enderecoRepository;
    private final IgrejaRepository igrejaRepository;
    private final TenantService tenantService;
    private final PasswordEncoder passwordEncoder;

    /** Perfis que analisam pedidos de acesso. */
    private static final String GESTAO = "hasAnyAuthority('ROLE_SUPER_ADMIN', 'ROLE_ADMIN', 'ROLE_ADMIN_IGREJA', 'ROLE_PASTOR', 'ROLE_COPASTOR', 'ROLE_SECRETARIA')";

    public PreCadastroResource(
        PreCadastroRepository preCadastroRepository,
        PreCadastroService preCadastroService,
        UserRepository userRepository,
        EnderecoRepository enderecoRepository,
        IgrejaRepository igrejaRepository,
        TenantService tenantService,
        PasswordEncoder passwordEncoder
    ) {
        this.passwordEncoder = passwordEncoder;
        this.preCadastroRepository = preCadastroRepository;
        this.preCadastroService = preCadastroService;
        this.userRepository = userRepository;
        this.enderecoRepository = enderecoRepository;
        this.igrejaRepository = igrejaRepository;
        this.tenantService = tenantService;
    }

    /**
     * {@code POST  /pre-cadastros} : Create a new preCadastro.
     *
     * @param preCadastro the preCadastro to create.
     * @return the {@link ResponseEntity} with status {@code 201 (Created)} and with body the new preCadastro, or with status {@code 400 (Bad Request)} if the preCadastro has already an ID.
     * @throws URISyntaxException if the Location URI syntax is incorrect.
     */
    @PostMapping("")
    public ResponseEntity<PreCadastro> createPreCadastro(@Valid @RequestBody PreCadastro preCadastro) throws URISyntaxException {
        LOG.debug("REST request to save PreCadastro : {}", preCadastro);
        if (preCadastro.getId() != null) {
            throw new BadRequestAlertException("A new preCadastro cannot already have an ID", ENTITY_NAME, "idexists");
        }
        preCadastro.setEmail(StringUtils.isNotBlank(preCadastro.getEmail()) ? preCadastro.getEmail().trim().toLowerCase() : null);
        if (StringUtils.isNotBlank(preCadastro.getCpf())) {
            preCadastro.setCpf(preCadastro.getCpf().replaceAll("\\D", ""));
        }
        if (StringUtils.isNotBlank(preCadastro.getLogin())) {
            preCadastro.setLogin(preCadastro.getLogin().trim());
        }
        normalizarNomesPreCadastro(preCadastro);

        // Login é o CPF. Se já existe conta com ele, a pessoa só precisa entrar (ou recuperar a senha).
        if (preCadastro.getLogin() != null && userRepository.findOneByLogin(preCadastro.getLogin()).isPresent()) {
            throw new BadRequestAlertException(
                "Este CPF já tem conta no app. Entre com seu CPF e senha ou use \"Esqueci minha senha\". Se não foi você quem criou, fale com a secretaria da igreja.",
                ENTITY_NAME,
                "userexists"
            );
        }
        if (preCadastro.getEmail() != null && userRepository.findOneByEmailIgnoreCase(preCadastro.getEmail()).isPresent()) {
            throw new BadRequestAlertException(
                "Este e-mail já está em uso por outra conta. Use outro e-mail ou deixe o campo em branco.",
                ENTITY_NAME,
                "emailexists"
            );
        }

        // Se já existe pré-cadastro, decide conforme status (permite reenviar se foi REJEITADO).
        Optional<PreCadastro> existente = Optional.empty();
        if (preCadastro.getLogin() != null) {
            existente = preCadastroRepository.findOneByLogin(preCadastro.getLogin());
        }
        if (existente.isEmpty() && preCadastro.getCpf() != null) {
            existente = preCadastroRepository.findOneByCpf(preCadastro.getCpf());
        }
        if (existente.isEmpty() && preCadastro.getEmail() != null) {
            existente = preCadastroRepository.findOneByEmailIgnoreCase(preCadastro.getEmail());
        }

        if (existente.isPresent()) {
            PreCadastro atual = preCadastroRepository.findByIdWithEndereco(existente.get().getId()).orElse(existente.get());
            if (atual.getStatus() == StatusCadastro.REJEITADO) {
                // Reenvio: atualiza o registro rejeitado e volta para PRIMEIROACESSO.
                atual.setNomeCompleto(NomePessoaUtils.formatarNome(preCadastro.getNomeCompleto()));
                atual.setEmail(preCadastro.getEmail());
                atual.setTelefone(preCadastro.getTelefone());
                atual.setTelefoneSecundario(preCadastro.getTelefoneSecundario());
                atual.setTelefoneEmergencia(preCadastro.getTelefoneEmergencia());
                atual.setNomeContatoEmergencia(NomePessoaUtils.formatarNome(preCadastro.getNomeContatoEmergencia()));
                atual.setCpf(preCadastro.getCpf());
                atual.setSexo(preCadastro.getSexo());
                atual.setDataNascimento(preCadastro.getDataNascimento());
                atual.setLogin(preCadastro.getLogin());
                atual.setSenha(criptografar(preCadastro.getSenha()));
                atual.setObservacoes(preCadastro.getObservacoes());
                atual.setReceberNotificacoes(Boolean.TRUE.equals(preCadastro.getReceberNotificacoes()));
                atual.setPushToken(preCadastro.getPushToken());
                atual.setPushPlataforma(preCadastro.getPushPlataforma());
                atual.setPushNavegador(preCadastro.getPushNavegador());
                atual.setAtualizadoEm(Instant.now());

                // Regra do negócio: todo pré-cadastro entra como MEMBRO; admin define o perfil na aprovação.
                atual.setPerfilSolicitado(PerfilAcesso.MEMBRO);
                atual.setPerfilAprovado(null);
                atual.setStatus(StatusCadastro.PRIMEIROACESSO);

                Endereco novoEnd = preCadastro.getEndereco();
                if (novoEnd != null) {
                    Endereco endAtual = atual.getEndereco();
                    if (endAtual == null) {
                        Endereco saved = enderecoRepository.save(novoEnd);
                        atual.setEndereco(saved);
                    } else {
                        endAtual.setLogradouro(novoEnd.getLogradouro());
                        endAtual.setNumero(novoEnd.getNumero());
                        endAtual.setComplemento(novoEnd.getComplemento());
                        endAtual.setBairro(novoEnd.getBairro());
                        endAtual.setCidade(novoEnd.getCidade());
                        endAtual.setEstado(novoEnd.getEstado());
                        endAtual.setCep(novoEnd.getCep());
                    }
                }

                atual.setIgreja(resolverIgreja(preCadastro));

                PreCadastro salvo = preCadastroRepository.saveAndFlush(atual);
                return ResponseEntity.ok().body(salvo);
            }

            if (atual.getStatus() == StatusCadastro.APROVADO) {
                throw new BadRequestAlertException("Solicitação já aprovada. Faça login.", ENTITY_NAME, "alreadyapproved");
            }
            throw new BadRequestAlertException("Já existe uma solicitação em análise para estes dados.", ENTITY_NAME, "alreadyexists");
        }
        // Regra do negócio: todo pré-cadastro entra como MEMBRO; admin define o perfil na aprovação.
        preCadastro.setPerfilSolicitado(PerfilAcesso.MEMBRO);
        preCadastro.setPerfilAprovado(null);
        preCadastro.setStatus(StatusCadastro.PRIMEIROACESSO);
        if (preCadastro.getReceberNotificacoes() == null) {
            preCadastro.setReceberNotificacoes(false);
        }
        preCadastro.setIgreja(resolverIgreja(preCadastro));
        preCadastro.setSenha(criptografar(preCadastro.getSenha()));
        if (preCadastro.getCriadoEm() == null) {
            preCadastro.setCriadoEm(Instant.now());
        }
        preCadastro = preCadastroRepository.saveAndFlush(preCadastro);
        return ResponseEntity.created(new URI("/api/pre-cadastros/" + preCadastro.getId()))
            .headers(HeaderUtil.createEntityCreationAlert(applicationName, false, ENTITY_NAME, preCadastro.getId().toString()))
            .body(preCadastro);
    }

    /**
     * {@code POST  /pre-cadastros/:id/aprovar} : Aprova um pré-cadastro e cria o usuário.
     */
    @PostMapping("/{id}/aprovar")
    @PreAuthorize("hasAnyAuthority('ROLE_ADMIN', 'ROLE_ADMIN_IGREJA', 'ROLE_PASTOR', 'ROLE_COPASTOR', 'ROLE_SECRETARIA')")
    public ResponseEntity<PreCadastro> aprovarPreCadastro(
        @PathVariable Long id,
        @Valid @RequestBody AprovarPreCadastroVM body
    ) {
        LOG.debug("REST request to approve PreCadastro : {}", id);
        PerfilAcesso perfil = PerfilAcesso.valueOf(body.getPerfilAprovado());
        PreCadastro preCadastro = preCadastroService.aprovar(id, perfil, body.getModules());
        return ResponseEntity.ok().body(preCadastro);
    }

    /**
     * {@code PUT  /pre-cadastros/:id} : Updates an existing preCadastro.
     *
     * @param id the id of the preCadastro to save.
     * @param preCadastro the preCadastro to update.
     * @return the {@link ResponseEntity} with status {@code 200 (OK)} and with body the updated preCadastro,
     * or with status {@code 400 (Bad Request)} if the preCadastro is not valid,
     * or with status {@code 500 (Internal Server Error)} if the preCadastro couldn't be updated.
     * @throws URISyntaxException if the Location URI syntax is incorrect.
     */
    @PutMapping("/{id}")
    @PreAuthorize(GESTAO)
    public ResponseEntity<PreCadastro> updatePreCadastro(
        @PathVariable(value = "id", required = false) final Long id,
        @Valid @RequestBody PreCadastro preCadastro
    ) throws URISyntaxException {
        LOG.debug("REST request to update PreCadastro : {}, {}", id, preCadastro);
        if (preCadastro.getId() == null) {
            throw new BadRequestAlertException("Invalid id", ENTITY_NAME, "idnull");
        }
        if (!Objects.equals(id, preCadastro.getId())) {
            throw new BadRequestAlertException("Invalid ID", ENTITY_NAME, "idinvalid");
        }

        PreCadastro existente = preCadastroRepository
            .findById(id)
            .orElseThrow(() -> new BadRequestAlertException("Entity not found", ENTITY_NAME, "idnotfound"));
        tenantService.validarMesmaIgreja(existente.getIgreja());
        preCadastro.setIgreja(existente.getIgreja());
        preCadastro.setSenha(existente.getSenha());

        normalizarNomesPreCadastro(preCadastro);
        preCadastro = preCadastroRepository.save(preCadastro);
        return ResponseEntity.ok()
            .headers(HeaderUtil.createEntityUpdateAlert(applicationName, false, ENTITY_NAME, preCadastro.getId().toString()))
            .body(preCadastro);
    }

    /**
     * {@code PATCH  /pre-cadastros/:id} : Partial updates given fields of an existing preCadastro, field will ignore if it is null
     *
     * @param id the id of the preCadastro to save.
     * @param preCadastro the preCadastro to update.
     * @return the {@link ResponseEntity} with status {@code 200 (OK)} and with body the updated preCadastro,
     * or with status {@code 400 (Bad Request)} if the preCadastro is not valid,
     * or with status {@code 404 (Not Found)} if the preCadastro is not found,
     * or with status {@code 500 (Internal Server Error)} if the preCadastro couldn't be updated.
     * @throws URISyntaxException if the Location URI syntax is incorrect.
     */
    @PatchMapping(value = "/{id}", consumes = { "application/json", "application/merge-patch+json" })
    @PreAuthorize(GESTAO)
    public ResponseEntity<PreCadastro> partialUpdatePreCadastro(
        @PathVariable(value = "id", required = false) final Long id,
        @NotNull @RequestBody PreCadastro preCadastro
    ) throws URISyntaxException {
        LOG.debug("REST request to partial update PreCadastro partially : {}, {}", id, preCadastro);
        if (preCadastro.getId() == null) {
            throw new BadRequestAlertException("Invalid id", ENTITY_NAME, "idnull");
        }
        if (!Objects.equals(id, preCadastro.getId())) {
            throw new BadRequestAlertException("Invalid ID", ENTITY_NAME, "idinvalid");
        }

        if (!preCadastroRepository.existsById(id)) {
            throw new BadRequestAlertException("Entity not found", ENTITY_NAME, "idnotfound");
        }

        Optional<PreCadastro> result = preCadastroRepository
            .findById(preCadastro.getId())
            .map(existingPreCadastro -> {
                tenantService.validarMesmaIgreja(existingPreCadastro.getIgreja());
                if (preCadastro.getNomeCompleto() != null) {
                    existingPreCadastro.setNomeCompleto(NomePessoaUtils.formatarNome(preCadastro.getNomeCompleto()));
                }
                if (preCadastro.getEmail() != null) {
                    existingPreCadastro.setEmail(preCadastro.getEmail());
                }
                if (preCadastro.getTelefone() != null) {
                    existingPreCadastro.setTelefone(preCadastro.getTelefone());
                }
                if (preCadastro.getTelefoneSecundario() != null) {
                    existingPreCadastro.setTelefoneSecundario(preCadastro.getTelefoneSecundario());
                }
                if (preCadastro.getTelefoneEmergencia() != null) {
                    existingPreCadastro.setTelefoneEmergencia(preCadastro.getTelefoneEmergencia());
                }
                if (preCadastro.getNomeContatoEmergencia() != null) {
                    existingPreCadastro.setNomeContatoEmergencia(NomePessoaUtils.formatarNome(preCadastro.getNomeContatoEmergencia()));
                }
                if (preCadastro.getCpf() != null) {
                    existingPreCadastro.setCpf(preCadastro.getCpf());
                }
                if (preCadastro.getSexo() != null) {
                    existingPreCadastro.setSexo(preCadastro.getSexo());
                }
                if (preCadastro.getDataNascimento() != null) {
                    existingPreCadastro.setDataNascimento(preCadastro.getDataNascimento());
                }
                if (preCadastro.getLogin() != null) {
                    existingPreCadastro.setLogin(preCadastro.getLogin());
                }
                if (preCadastro.getSenha() != null) {
                    existingPreCadastro.setSenha(criptografar(preCadastro.getSenha()));
                }
                if (preCadastro.getPerfilSolicitado() != null) {
                    existingPreCadastro.setPerfilSolicitado(preCadastro.getPerfilSolicitado());
                }
                if (preCadastro.getPerfilAprovado() != null) {
                    existingPreCadastro.setPerfilAprovado(preCadastro.getPerfilAprovado());
                }
                if (preCadastro.getStatus() != null) {
                    existingPreCadastro.setStatus(preCadastro.getStatus());
                }
                if (preCadastro.getObservacoes() != null) {
                    existingPreCadastro.setObservacoes(preCadastro.getObservacoes());
                }
                if (preCadastro.getCriadoEm() != null) {
                    existingPreCadastro.setCriadoEm(preCadastro.getCriadoEm());
                }
                if (preCadastro.getAtualizadoEm() != null) {
                    existingPreCadastro.setAtualizadoEm(preCadastro.getAtualizadoEm());
                }

                return existingPreCadastro;
            })
            .map(preCadastroRepository::save);

        return ResponseUtil.wrapOrNotFound(
            result,
            HeaderUtil.createEntityUpdateAlert(applicationName, false, ENTITY_NAME, preCadastro.getId().toString())
        );
    }

    /**
     * {@code GET  /pre-cadastros/pendentes} : get preCadastros pending approval (PRIMEIROACESSO, PENDENTE).
     */
    @GetMapping("/pendentes")
    @PreAuthorize("hasAnyAuthority('ROLE_ADMIN', 'ROLE_ADMIN_IGREJA', 'ROLE_PASTOR', 'ROLE_COPASTOR', 'ROLE_SECRETARIA')")
    public ResponseEntity<List<PreCadastro>> getPreCadastrosPendentes() {
        LOG.debug("REST request to get pending PreCadastros");
        Long igrejaId = tenantService.getIgrejaIdAtual();
        List<PreCadastro> list = preCadastroRepository.findByIgrejaIdAndStatusIn(
            igrejaId,
            List.of(StatusCadastro.PRIMEIROACESSO, StatusCadastro.PENDENTE)
        );
        return ResponseEntity.ok().body(list);
    }

    /**
     * {@code GET  /pre-cadastros} : get all the preCadastros.
     *
     * @param pageable the pagination information.
     * @return the {@link ResponseEntity} with status {@code 200 (OK)} and the list of preCadastros in body.
     */
    @GetMapping("")
    @PreAuthorize(GESTAO)
    public ResponseEntity<List<PreCadastro>> getAllPreCadastros(@org.springdoc.core.annotations.ParameterObject Pageable pageable) {
        LOG.debug("REST request to get a page of PreCadastros");
        // Cada igreja vê só os próprios pedidos; o super admin vê todos.
        Page<PreCadastro> page = tenantService.isSuperAdmin()
            ? preCadastroRepository.findAll(pageable)
            : preCadastroRepository.findByIgrejaId(tenantService.getIgrejaIdAtual(), pageable);
        HttpHeaders headers = PaginationUtil.generatePaginationHttpHeaders(ServletUriComponentsBuilder.fromCurrentRequest(), page);
        return ResponseEntity.ok().headers(headers).body(page.getContent());
    }

    /**
     * {@code GET  /pre-cadastros/:id} : get the "id" preCadastro.
     *
     * @param id the id of the preCadastro to retrieve.
     * @return the {@link ResponseEntity} with status {@code 200 (OK)} and with body the preCadastro, or with status {@code 404 (Not Found)}.
     */
    @GetMapping("/{id:\\d+}")
    @PreAuthorize(GESTAO)
    public ResponseEntity<PreCadastro> getPreCadastro(@PathVariable("id") Long id) {
        LOG.debug("REST request to get PreCadastro : {}", id);
        Optional<PreCadastro> preCadastro = preCadastroRepository
            .findByIdWithEndereco(id)
            .filter(p -> tenantService.isSuperAdmin() || pertenceAIgrejaAtual(p));
        return ResponseUtil.wrapOrNotFound(preCadastro);
    }

    /**
     * {@code DELETE  /pre-cadastros/:id} : delete the "id" preCadastro.
     *
     * @param id the id of the preCadastro to delete.
     * @return the {@link ResponseEntity} with status {@code 204 (NO_CONTENT)}.
     */
    @DeleteMapping("/{id}")
    @PreAuthorize("hasAnyAuthority('ROLE_ADMIN', 'ROLE_ADMIN_IGREJA', 'ROLE_PASTOR', 'ROLE_COPASTOR', 'ROLE_SECRETARIA')")
    public ResponseEntity<Void> deletePreCadastro(@PathVariable("id") Long id) {
        LOG.debug("REST request to delete PreCadastro : {}", id);
        preCadastroRepository.deleteById(id);
        return ResponseEntity.noContent()
            .headers(HeaderUtil.createEntityDeletionAlert(applicationName, false, ENTITY_NAME, id.toString()))
            .build();
    }

    /**
     * {@code POST /pre-cadastros/status} : situação do pedido de acesso de um CPF ou e-mail (público).
     * Devolve só o status, para a tela de login explicar "em análise" ou "recusado".
     */
    @PostMapping("/status")
    public ResponseEntity<Map<String, String>> statusPorIdentificador(@RequestBody Map<String, String> body) {
        String identificador = body == null ? null : StringUtils.trimToNull(body.get("identificador"));
        if (identificador == null) {
            return ResponseEntity.ok(Map.of());
        }
        Optional<PreCadastro> encontrado = identificador.contains("@")
            ? preCadastroRepository.findOneByEmailIgnoreCase(identificador.toLowerCase())
            : preCadastroRepository.findOneByCpf(identificador.replaceAll("\\D", ""));
        return ResponseEntity.ok(encontrado.map(p -> Map.of("status", p.getStatus().name())).orElse(Map.of()));
    }

    /**
     * {@code GET /pre-cadastros/:id/possiveis-duplicados} : membros da igreja que parecem ser a mesma pessoa
     * (mesmo nascimento e nome parecido, ou mesmo telefone). Ajuda a não criar conta duplicada.
     */
    @GetMapping("/{id}/possiveis-duplicados")
    @PreAuthorize(GESTAO)
    public ResponseEntity<List<Map<String, Object>>> possiveisDuplicados(@PathVariable Long id) {
        PreCadastro pre = preCadastroRepository
            .findById(id)
            .orElseThrow(() -> new BadRequestAlertException("Pré-cadastro não encontrado", ENTITY_NAME, "idnotfound"));
        tenantService.validarMesmaIgreja(pre.getIgreja());
        if (pre.getIgreja() == null) {
            return ResponseEntity.ok(List.of());
        }
        List<Map<String, Object>> parecidos = userRepository
            .findAllByIgrejaIdAndActivatedIsTrue(pre.getIgreja().getId())
            .stream()
            .filter(u ->
                PossivelDuplicadoUtils.provavelDuplicado(
                    pre.getNomeCompleto(),
                    pre.getDataNascimento(),
                    pre.getTelefone(),
                    nomeCompleto(u),
                    u.getBirthDate(),
                    u.getPhone()
                )
            )
            .map(u -> Map.<String, Object>of("id", u.getId(), "nome", nomeCompleto(u), "login", u.getLogin()))
            .toList();
        return ResponseEntity.ok(parecidos);
    }

    private static String nomeCompleto(User u) {
        return ((u.getFirstName() == null ? "" : u.getFirstName()) + " " + (u.getLastName() == null ? "" : u.getLastName())).trim();
    }

    private boolean pertenceAIgrejaAtual(PreCadastro p) {
        try {
            return p.getIgreja() != null && Objects.equals(p.getIgreja().getId(), tenantService.getIgrejaIdAtual());
        } catch (BadRequestAlertException e) {
            return false;
        }
    }

    /** Guarda a senha do pedido já criptografada (BCrypt), nunca em texto. */
    private String criptografar(String senha) {
        if (senha == null || SenhaHashUtils.ehBcrypt(senha)) {
            return senha;
        }
        return passwordEncoder.encode(senha);
    }

    private Igreja resolverIgreja(PreCadastro preCadastro) {
        if (preCadastro.getIgreja() != null && preCadastro.getIgreja().getId() != null) {
            Igreja igreja = igrejaRepository
                .findById(preCadastro.getIgreja().getId())
                .orElseThrow(() -> new BadRequestAlertException("Igreja não encontrada", ENTITY_NAME, "igrejainvalida"));
            if (igreja.getStatus() == StatusIgreja.INATIVA) {
                throw new BadRequestAlertException(
                    "Esta igreja não está aceitando novos cadastros.",
                    ENTITY_NAME,
                    "igrejaInativa"
                );
            }
            return igreja;
        }
        return igrejaRepository
            .findFirstByStatusOrderByIdAsc(StatusIgreja.ATIVA)
            .orElseThrow(() -> new BadRequestAlertException("Igreja padrão não encontrada", ENTITY_NAME, "semigreja"));
    }

    private void normalizarNomesPreCadastro(PreCadastro preCadastro) {
        if (preCadastro.getNomeCompleto() != null) {
            preCadastro.setNomeCompleto(NomePessoaUtils.formatarNome(preCadastro.getNomeCompleto()));
        }
        if (preCadastro.getNomeContatoEmergencia() != null) {
            preCadastro.setNomeContatoEmergencia(NomePessoaUtils.formatarNome(preCadastro.getNomeContatoEmergencia()));
        }
    }
}
