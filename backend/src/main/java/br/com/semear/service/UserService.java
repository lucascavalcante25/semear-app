package br.com.semear.service;

import br.com.semear.domain.enumeration.Sexo;

import br.com.semear.service.util.SenhaHashUtils;

import br.com.semear.config.Constants;
import br.com.semear.domain.Authority;
import br.com.semear.domain.User;
import br.com.semear.repository.AuthorityRepository;
import br.com.semear.repository.UserRepository;
import br.com.semear.security.AuthoritiesConstants;
import br.com.semear.security.SecurityUtils;
import br.com.semear.service.dto.AdminUserDTO;
import br.com.semear.service.dto.DependenteCreateDTO;
import br.com.semear.web.rest.errors.BadRequestAlertException;
import br.com.semear.web.rest.errors.EmailAlreadyUsedException;
import br.com.semear.web.rest.errors.LoginAlreadyUsedException;
import br.com.semear.service.dto.UserDTO;
import br.com.semear.service.util.NomePessoaUtils;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.time.Instant;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.*;
import java.util.stream.Collectors;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.cache.CacheManager;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;
import tech.jhipster.security.RandomUtil;

/**
 * Service class for managing users.
 */
@Service
@Transactional
public class UserService {

    private static final Logger LOG = LoggerFactory.getLogger(UserService.class);

    private final UserRepository userRepository;

    private final PasswordEncoder passwordEncoder;

    private final AuthorityRepository authorityRepository;

    private final TenantService tenantService;

    private final IgrejaCargoService igrejaCargoService;

    private final CacheManager cacheManager;

    @Value("${semear.upload-dir:${user.home}/semear-app/uploads}")
    private String uploadDir;

    private static final String[] ALLOWED_AVATAR_TYPES = {
        "image/jpeg", "image/png", "image/gif", "image/webp"
    };

    public UserService(
        UserRepository userRepository,
        PasswordEncoder passwordEncoder,
        AuthorityRepository authorityRepository,
        CacheManager cacheManager,
        TenantService tenantService,
        IgrejaCargoService igrejaCargoService
    ) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.authorityRepository = authorityRepository;
        this.cacheManager = cacheManager;
        this.tenantService = tenantService;
        this.igrejaCargoService = igrejaCargoService;
    }

    public Optional<User> activateRegistration(String key) {
        LOG.debug("Activating user for activation key {}", key);
        return userRepository
            .findOneByActivationKey(key)
            .map(user -> {
                // activate given user for the registration key.
                user.setActivated(true);
                user.setActivationKey(null);
                this.clearUserCaches(user);
                LOG.debug("Activated user: {}", user);
                return user;
            });
    }

    public Optional<User> completePasswordReset(String newPassword, String key) {
        LOG.debug("Reset user password for reset key {}", key);
        return userRepository
            .findOneByResetKey(key)
            .filter(user -> user.getResetDate().isAfter(Instant.now().minus(1, ChronoUnit.DAYS)))
            .map(user -> {
                user.setPassword(passwordEncoder.encode(newPassword));
                user.setResetKey(null);
                user.setResetDate(null);
                this.clearUserCaches(user);
                return user;
            });
    }

    public Optional<User> requestPasswordReset(String mail) {
        return userRepository
            .findOneByEmailIgnoreCase(mail)
            .filter(User::isActivated)
            .map(user -> {
                user.setResetKey(RandomUtil.generateResetKey());
                user.setResetDate(Instant.now());
                this.clearUserCaches(user);
                return user;
            });
    }

    public User registerUser(AdminUserDTO userDTO, String password) {
        userRepository
            .findOneByLogin(userDTO.getLogin().toLowerCase())
            .ifPresent(existingUser -> {
                boolean removed = removeNonActivatedUser(existingUser);
                if (!removed) {
                    throw new UsernameAlreadyUsedException();
                }
            });
        userRepository
            .findOneByEmailIgnoreCase(userDTO.getEmail())
            .ifPresent(existingUser -> {
                boolean removed = removeNonActivatedUser(existingUser);
                if (!removed) {
                    throw new EmailAlreadyUsedException();
                }
            });
        User newUser = new User();
        String encryptedPassword = passwordEncoder.encode(password);
        newUser.setLogin(userDTO.getLogin().toLowerCase());
        // new user gets initially a generated password
        newUser.setPassword(encryptedPassword);
        newUser.setFirstName(normalizarNome(userDTO.getFirstName()));
        newUser.setLastName(normalizarNome(userDTO.getLastName()));
        if (userDTO.getEmail() != null) {
            newUser.setEmail(userDTO.getEmail().toLowerCase());
        }
        newUser.setImageUrl(userDTO.getImageUrl());
        newUser.setLangKey(userDTO.getLangKey());
        // new user is not active
        newUser.setActivated(false);
        // new user gets registration key
        newUser.setActivationKey(RandomUtil.generateActivationKey());
        Set<Authority> authorities = new HashSet<>();
        authorityRepository.findById(AuthoritiesConstants.USER).ifPresent(authorities::add);
        newUser.setAuthorities(authorities);
        userRepository.save(newUser);
        this.clearUserCaches(newUser);
        LOG.debug("Created Information for User: {}", newUser);
        return newUser;
    }

    private boolean removeNonActivatedUser(User existingUser) {
        if (existingUser.isActivated()) {
            return false;
        }
        userRepository.delete(existingUser);
        userRepository.flush();
        this.clearUserCaches(existingUser);
        return true;
    }

    public User createUser(AdminUserDTO userDTO) {
        User user = new User();
        user.setIgreja(tenantService.resolverIgrejaParaCriacao());
        user.setLogin(userDTO.getLogin().toLowerCase());
        user.setFirstName(normalizarNome(userDTO.getFirstName()));
        user.setLastName(normalizarNome(userDTO.getLastName()));
        if (userDTO.getEmail() != null) {
            user.setEmail(userDTO.getEmail().toLowerCase());
        }
        user.setImageUrl(userDTO.getImageUrl());
        if (userDTO.getLangKey() == null) {
            user.setLangKey(Constants.DEFAULT_LANGUAGE); // default language
        } else {
            user.setLangKey(userDTO.getLangKey());
        }
        String encryptedPassword = passwordEncoder.encode(RandomUtil.generatePassword());
        user.setPassword(encryptedPassword);
        user.setResetKey(RandomUtil.generateResetKey());
        user.setResetDate(Instant.now());
        user.setActivated(true);
        if (userDTO.getModules() != null && !userDTO.getModules().isEmpty()) {
            user.setModules(String.join(",", userDTO.getModules()));
        }
        if (userDTO.getAuthorities() != null && !userDTO.getAuthorities().isEmpty()) {
            validarAlteracaoDePapeis(Set.of(), userDTO.getAuthorities());
            Set<Authority> authorities = userDTO
                .getAuthorities()
                .stream()
                .map(authorityRepository::findById)
                .filter(Optional::isPresent)
                .map(Optional::get)
                .collect(Collectors.toSet());
            user.setAuthorities(authorities);
        } else {
            authorityRepository.findById(AuthoritiesConstants.USER).ifPresent(a -> user.setAuthorities(Set.of(a)));
        }
        userRepository.save(user);
        this.clearUserCaches(user);
        LOG.debug("Created Information for User: {}", user);
        return user;
    }

    /**
     * Cria dependente (criança/jovem sem login).
     * Dependentes não podem fazer login e não aparecem como opção de login.
     */
    public User createDependente(DependenteCreateDTO dto) {
        String nome = dto.getNome() != null ? dto.getNome().trim() : "";
        if (nome.isBlank()) {
            throw new IllegalArgumentException("Nome é obrigatório");
        }
        if (dto.getBirthDate() == null) {
            throw new IllegalArgumentException("Data de nascimento é obrigatória");
        }

        String login;
        int tentativas = 0;
        do {
            login = "dep-" + UUID.randomUUID().toString().substring(0, 8).toLowerCase();
            if (userRepository.findOneByLogin(login).isEmpty()) {
                break;
            }
            tentativas++;
            if (tentativas > 10) {
                throw new RuntimeException("Não foi possível gerar login único para dependente");
            }
        } while (true);

        String nomeFormatado = NomePessoaUtils.formatarNome(dto.getNome());
        String[] partes = NomePessoaUtils.dividirNomeCompleto(nomeFormatado);

        User user = new User();
        user.setIgreja(tenantService.resolverIgrejaParaCriacao());
        user.setLogin(login);
        user.setFirstName(partes[0]);
        user.setLastName(partes[1]);
        user.setBirthDate(dto.getBirthDate());
        user.setPassword(passwordEncoder.encode(RandomUtil.generatePassword()));
        user.setActivated(false);
        user.setDependente(true);
        user.setLangKey(Constants.DEFAULT_LANGUAGE);

        if (dto.getPaiId() != null) {
            User pai = userRepository.findById(dto.getPaiId())
                .orElseThrow(() -> new IllegalArgumentException("Pai não encontrado"));
            if (pai.isDependente()) {
                throw new IllegalArgumentException("O pai selecionado não pode ser dependente");
            }
            user.setPai(pai);
        }
        if (dto.getMaeId() != null) {
            User mae = userRepository.findById(dto.getMaeId())
                .orElseThrow(() -> new IllegalArgumentException("Mãe não encontrada"));
            if (mae.isDependente()) {
                throw new IllegalArgumentException("A mãe selecionada não pode ser dependente");
            }
            user.setMae(mae);
        }

        userRepository.save(user);
        this.clearUserCaches(user);
        LOG.debug("Created dependente: {}", user.getLogin());
        return user;
    }

    /**
     * Cria usuário a partir de pré-cadastro aprovado, usando a senha informada no cadastro.
     */
    public User createUserFromPreCadastro(AdminUserDTO userDTO, String plainPassword) {
        if (userRepository.findOneByLogin(userDTO.getLogin().toLowerCase()).isPresent()) {
            throw new UsernameAlreadyUsedException();
        }
        if (userDTO.getEmail() != null && userRepository.findOneByEmailIgnoreCase(userDTO.getEmail()).isPresent()) {
            throw new EmailAlreadyUsedException();
        }
        User user = new User();
        user.setLogin(userDTO.getLogin().toLowerCase());
        user.setFirstName(normalizarNome(userDTO.getFirstName()));
        user.setLastName(normalizarNome(userDTO.getLastName()));
        user.setEmail(userDTO.getEmail() != null ? userDTO.getEmail().toLowerCase() : null);
        // O pedido de acesso já guarda a senha criptografada; pedidos antigos ainda estão em texto.
        user.setPassword(SenhaHashUtils.ehBcrypt(plainPassword) ? plainPassword : passwordEncoder.encode(plainPassword));
        user.setLangKey(Constants.DEFAULT_LANGUAGE);
        user.setActivated(true);
        user.setPhone(userDTO.getPhone());
        user.setPhoneSecondary(userDTO.getPhoneSecondary());
        user.setPhoneEmergency(userDTO.getPhoneEmergency());
        user.setNomeContatoEmergencia(normalizarNome(userDTO.getNomeContatoEmergencia()));
        user.setLogradouro(userDTO.getLogradouro());
        user.setNumero(userDTO.getNumero());
        user.setComplemento(userDTO.getComplemento());
        user.setBairro(userDTO.getBairro());
        user.setCidade(userDTO.getCidade());
        user.setEstado(userDTO.getEstado());
        user.setCep(userDTO.getCep());
        user.setBirthDate(userDTO.getBirthDate());
        user.setSexo(userDTO.getSexo());
        if (userDTO.getModules() != null && !userDTO.getModules().isEmpty()) {
            user.setModules(String.join(",", userDTO.getModules()));
        }
        if (userDTO.getAuthorities() != null && !userDTO.getAuthorities().isEmpty()) {
            Set<Authority> authorities = userDTO
                .getAuthorities()
                .stream()
                .map(authorityRepository::findById)
                .filter(Optional::isPresent)
                .map(Optional::get)
                .collect(Collectors.toSet());
            user.setAuthorities(authorities);
        } else {
            authorityRepository.findById(AuthoritiesConstants.USER).ifPresent(a -> user.setAuthorities(Set.of(a)));
        }
        userRepository.save(user);
        this.clearUserCaches(user);
        LOG.debug("Created User from PreCadastro: {}", user.getLogin());
        return user;
    }

    /**
     * Update all information for a specific user, and return the modified user.
     *
     * @param userDTO user to update.
     * @return updated user.
     */
    public Optional<AdminUserDTO> getManagedUser(String login) {
        return userRepository
            .findOneWithAuthoritiesByLogin(login)
            .map(user -> {
                tenantService.validarMesmaIgreja(user.getIgreja());
                AdminUserDTO dto = new AdminUserDTO(user);
                igrejaCargoService.enriquecerAdminUserDto(user, dto);
                return dto;
            });
    }

    public Optional<AdminUserDTO> updateManagedUser(AdminUserDTO userDTO) {
        User existing = userRepository
            .findById(userDTO.getId())
            .orElseThrow(() -> new BadRequestAlertException("Usuário não encontrado", "userManagement", "idnotfound"));
        tenantService.validarMesmaIgreja(existing.getIgreja());

        if (userDTO.getEmail() != null) {
            Optional<User> byEmail = userRepository.findOneByEmailIgnoreCase(userDTO.getEmail());
            if (byEmail.isPresent() && !byEmail.orElseThrow().getId().equals(userDTO.getId())) {
                throw new EmailAlreadyUsedException();
            }
        }
        Optional<User> byLogin = userRepository.findOneByLogin(userDTO.getLogin().toLowerCase());
        if (byLogin.isPresent() && !byLogin.orElseThrow().getId().equals(userDTO.getId())) {
            throw new LoginAlreadyUsedException();
        }

        return updateUser(userDTO);
    }

    public void deleteManagedUser(String login) {
        userRepository
            .findOneByLogin(login)
            .ifPresent(user -> {
                tenantService.validarMesmaIgreja(user.getIgreja());
                userRepository.delete(user);
                this.clearUserCaches(user);
                LOG.debug("Deleted managed User: {}", user);
            });
    }

    public Optional<AdminUserDTO> updateUser(AdminUserDTO userDTO) {
        return Optional.of(userRepository.findById(userDTO.getId()))
            .filter(Optional::isPresent)
            .map(Optional::get)
            .map(user -> {
                this.clearUserCaches(user);
                user.setLogin(userDTO.getLogin().toLowerCase());
                user.setFirstName(normalizarNome(userDTO.getFirstName()));
                user.setLastName(normalizarNome(userDTO.getLastName()));
                if (userDTO.getEmail() != null) {
                    user.setEmail(userDTO.getEmail().toLowerCase());
                }
                user.setImageUrl(userDTO.getImageUrl());
                user.setActivated(userDTO.isActivated());
                user.setLangKey(userDTO.getLangKey());
                user.setBirthDate(userDTO.getBirthDate());
                user.setDataBatismo(userDTO.getDataBatismo());
                user.setDataCasamento(userDTO.getDataCasamento());
                user.setDataMembroSince(userDTO.getDataMembroSince());
                user.setSexo(userDTO.getSexo());
                if (userDTO.getPaiId() != null) {
                    userRepository.findById(userDTO.getPaiId()).ifPresent(pai -> tenantService.validarMesmaIgreja(pai.getIgreja()));
                    user.setPai(userRepository.findById(userDTO.getPaiId()).orElse(null));
                } else {
                    user.setPai(null);
                }
                if (userDTO.getMaeId() != null) {
                    userRepository.findById(userDTO.getMaeId()).ifPresent(mae -> tenantService.validarMesmaIgreja(mae.getIgreja()));
                    user.setMae(userRepository.findById(userDTO.getMaeId()).orElse(null));
                } else {
                    user.setMae(null);
                }
                if (userDTO.getModules() != null) {
                    user.setModules(userDTO.getModules().isEmpty() ? null : String.join(",", userDTO.getModules()));
                }
                validarAlteracaoDePapeis(user, userDTO);
                Set<Authority> managedAuthorities = user.getAuthorities();
                managedAuthorities.clear();
                if (userDTO.getCargoIds() != null && !userDTO.getCargoIds().isEmpty()) {
                    igrejaCargoService.atribuirCargosUsuario(user.getId(), userDTO.getCargoIds().stream().toList());
                    Set<String> authoritiesFromCargos = igrejaCargoService.derivarAuthoritiesDosCargos(
                        userDTO.getCargoIds().stream().toList()
                    );
                    if (!authoritiesFromCargos.isEmpty()) {
                        authoritiesFromCargos
                            .stream()
                            .map(authorityRepository::findById)
                            .filter(Optional::isPresent)
                            .map(Optional::get)
                            .forEach(managedAuthorities::add);
                    } else if (userDTO.getAuthorities() != null) {
                        userDTO
                            .getAuthorities()
                            .stream()
                            .map(authorityRepository::findById)
                            .filter(Optional::isPresent)
                            .map(Optional::get)
                            .forEach(managedAuthorities::add);
                    }
                    user.setModules(null);
                } else if (userDTO.getAuthorities() != null && !userDTO.getAuthorities().isEmpty()) {
                    userDTO
                        .getAuthorities()
                        .stream()
                        .map(authorityRepository::findById)
                        .filter(Optional::isPresent)
                        .map(Optional::get)
                        .forEach(managedAuthorities::add);
                }
                userRepository.save(user);
                this.clearUserCaches(user);
                LOG.debug("Changed Information for User: {}", user);
                return user;
            })
            .map(user -> {
                AdminUserDTO dto = new AdminUserDTO(user);
                igrejaCargoService.enriquecerAdminUserDto(user, dto);
                return dto;
            });
    }

    /**
     * Impede escalada de privilégio: papéis de plataforma (SUPER_ADMIN, ADMIN) só podem ser
     * concedidos ou retirados por SUPER_ADMIN, e ADMIN_IGREJA só por quem já administra.
     * Papéis que o usuário já tinha e continuam iguais não são checados, para não travar edições comuns.
     */
    private void validarAlteracaoDePapeis(User user, AdminUserDTO userDTO) {
        Set<String> atuais = user.getAuthorities().stream().map(Authority::getName).collect(Collectors.toSet());
        Set<String> novos;
        if (userDTO.getCargoIds() != null && !userDTO.getCargoIds().isEmpty()) {
            novos = igrejaCargoService.derivarAuthoritiesDosCargos(userDTO.getCargoIds().stream().toList());
            if (novos.isEmpty() && userDTO.getAuthorities() != null) {
                novos = userDTO.getAuthorities();
            }
        } else if (userDTO.getAuthorities() != null && !userDTO.getAuthorities().isEmpty()) {
            novos = userDTO.getAuthorities();
        } else {
            novos = Set.of();
        }
        validarAlteracaoDePapeis(atuais, novos);
    }

    private void validarAlteracaoDePapeis(Set<String> atuais, Set<String> novos) {
        Set<String> alterados = new HashSet<>(novos);
        alterados.addAll(atuais);
        Set<String> mantidos = new HashSet<>(novos);
        mantidos.retainAll(atuais);
        alterados.removeAll(mantidos);
        for (String papel : alterados) {
            if (!papelAtribuivelPeloUsuarioAtual(papel)) {
                throw new BadRequestAlertException(
                    "Você não tem permissão para conceder ou retirar o papel " + papel,
                    "userManagement",
                    "papelnaopermitido"
                );
            }
        }
    }

    private boolean papelAtribuivelPeloUsuarioAtual(String papel) {
        if (AuthoritiesConstants.SUPER_ADMIN.equals(papel) || AuthoritiesConstants.ADMIN.equals(papel)) {
            return SecurityUtils.hasCurrentUserAnyOfAuthorities(AuthoritiesConstants.SUPER_ADMIN);
        }
        if (AuthoritiesConstants.ADMIN_IGREJA.equals(papel)) {
            return SecurityUtils.hasCurrentUserAnyOfAuthorities(
                AuthoritiesConstants.SUPER_ADMIN,
                AuthoritiesConstants.ADMIN,
                AuthoritiesConstants.ADMIN_IGREJA
            );
        }
        return true;
    }

    public void deleteUser(String login) {
        userRepository
            .findOneByLogin(login)
            .ifPresent(user -> {
                userRepository.delete(user);
                this.clearUserCaches(user);
                LOG.debug("Deleted User: {}", user);
            });
    }

    /**
     * Update basic information (first name, last name, email, language) for the current user.
     *
     * @param firstName first name of user.
     * @param lastName  last name of user.
     * @param email     email id of user.
     * @param langKey   language key.
     * @param imageUrl  image URL of user.
     */
    public void updateUser(
        String firstName,
        String lastName,
        String email,
        String langKey,
        String imageUrl,
        String phone,
        String phoneSecondary,
        String phoneEmergency,
        String nomeContatoEmergencia,
        String logradouro,
        String numero,
        String complemento,
        String bairro,
        String cidade,
        String estado,
        String cep,
        LocalDate birthDate,
        Sexo sexo
    ) {
        SecurityUtils.getCurrentUserLogin()
            .flatMap(userRepository::findOneByLogin)
            .ifPresent(user -> {
                user.setFirstName(normalizarNome(firstName));
                user.setLastName(normalizarNome(lastName));
                if (email != null) {
                    user.setEmail(email.toLowerCase());
                }
                user.setLangKey(langKey);
                user.setImageUrl(imageUrl);
                user.setPhone(phone);
                user.setPhoneSecondary(phoneSecondary);
                user.setPhoneEmergency(phoneEmergency);
                user.setNomeContatoEmergencia(normalizarNome(nomeContatoEmergencia));
                user.setLogradouro(logradouro);
                user.setNumero(numero);
                user.setComplemento(complemento);
                user.setBairro(bairro);
                user.setCidade(cidade);
                user.setEstado(estado);
                user.setCep(cep);
                user.setBirthDate(birthDate);
                if (sexo != null) {
                    user.setSexo(sexo);
                }
                userRepository.save(user);
                this.clearUserCaches(user);
                LOG.debug("Changed Information for User: {}", user);
            });
    }

    public Optional<AdminUserDTO> updateAvatar(MultipartFile file) {
        if (file == null || file.isEmpty()) {
            return Optional.empty();
        }
        String contentType = file.getContentType();
        if (contentType == null || !isAllowedAvatarType(contentType)) {
            throw new IllegalArgumentException("Tipo de arquivo não permitido. Use JPEG, PNG, GIF ou WebP.");
        }
        return SecurityUtils.getCurrentUserLogin()
            .flatMap(userRepository::findOneByLogin)
            .map(user -> {
                try {
                    String oldImageUrl = user.getImageUrl();
                    byte[] bytes = file.getBytes();
                    user.setImageData(bytes);
                    user.setImageContentType(contentType);
                    user.setImageUrl("db"); // Marca que avatar está no banco
                    // Remove arquivo antigo do disco se existir (migração de avatares antigos)
                    if (oldImageUrl != null && !oldImageUrl.isBlank() && !"db".equals(oldImageUrl)) {
                        try {
                            Path oldPath = Paths.get(uploadDir, oldImageUrl).toAbsolutePath().normalize();
                            if (Files.exists(oldPath)) {
                                Files.delete(oldPath);
                            }
                        } catch (IOException ignored) {
                            // Ignora se não conseguir remover arquivo antigo
                        }
                    }
                    userRepository.save(user);
                    this.clearUserCaches(user);
                    LOG.debug("User avatar updated (stored in DB): {}", user.getLogin());
                    return new AdminUserDTO(user);
                } catch (IOException e) {
                    LOG.error("Erro ao salvar avatar", e);
                    throw new RuntimeException("Erro ao salvar avatar: " + e.getMessage());
                }
            });
    }

    public Optional<AdminUserDTO> removeAvatar() {
        return SecurityUtils.getCurrentUserLogin()
            .flatMap(userRepository::findOneByLogin)
            .map(user -> {
                try {
                    String oldImageUrl = user.getImageUrl();
                    user.setImageData(null);
                    user.setImageContentType(null);
                    user.setImageUrl(null);
                    if (oldImageUrl != null && !oldImageUrl.isBlank() && !"db".equals(oldImageUrl)) {
                        Path oldPath = Paths.get(uploadDir, oldImageUrl).toAbsolutePath().normalize();
                        if (Files.exists(oldPath)) {
                            Files.delete(oldPath);
                        }
                    }
                    userRepository.save(user);
                    this.clearUserCaches(user);
                    LOG.debug("User avatar removed: {}", user.getLogin());
                    return new AdminUserDTO(user);
                } catch (IOException e) {
                    LOG.error("Erro ao remover avatar", e);
                    throw new RuntimeException("Erro ao remover avatar: " + e.getMessage());
                }
            });
    }

    public Optional<byte[]> getAvatarBytes() {
        return SecurityUtils.getCurrentUserLogin()
            .flatMap(userRepository::findOneByLogin)
            .flatMap(this::readAvatarBytes);
    }

    public Optional<AvatarResult> getAvatarForCurrentUser() {
        return SecurityUtils.getCurrentUserLogin()
            .flatMap(userRepository::findOneByLogin)
            .flatMap(this::readAvatar);
    }

    public Optional<byte[]> getAvatarBytesByUserId(Long userId) {
        return userRepository.findById(userId)
            .flatMap(this::readAvatarBytes);
    }

    public record AvatarResult(byte[] bytes, String contentType) {}

    public Optional<AvatarResult> getAvatarByUserId(Long userId) {
        return userRepository
            .findById(userId)
            .map(user -> {
                tenantService.validarMesmaIgreja(user.getIgreja());
                return user;
            })
            .flatMap(this::readAvatar);
    }

    private Optional<byte[]> readAvatarBytes(User user) {
        return readAvatar(user).map(AvatarResult::bytes);
    }

    private Optional<AvatarResult> readAvatar(User user) {
        if (user.getImageData() != null && user.getImageData().length > 0) {
            String contentType = user.getImageContentType();
            if (contentType == null || contentType.isBlank()) {
                contentType = "image/jpeg";
            }
            return Optional.of(new AvatarResult(user.getImageData(), contentType));
        }
        if (user.getImageUrl() != null && !user.getImageUrl().isBlank() && !"db".equals(user.getImageUrl())) {
            try {
                Path targetPath = Paths.get(uploadDir, user.getImageUrl()).toAbsolutePath().normalize();
                if (Files.exists(targetPath)) {
                    byte[] bytes = Files.readAllBytes(targetPath);
                    return Optional.of(new AvatarResult(bytes, "image/jpeg"));
                }
            } catch (IOException e) {
                LOG.error("Erro ao ler avatar do disco", e);
            }
        }
        return Optional.empty();
    }

    private static boolean isAllowedAvatarType(String contentType) {
        for (String allowed : ALLOWED_AVATAR_TYPES) {
            if (contentType.startsWith(allowed) || contentType.equals(allowed)) {
                return true;
            }
        }
        return false;
    }

    private static String getImageExtension(String contentType) {
        if (contentType == null) return ".jpg";
        if (contentType.contains("png")) return ".png";
        if (contentType.contains("gif")) return ".gif";
        if (contentType.contains("webp")) return ".webp";
        return ".jpg";
    }

    @Transactional
    public void definirSenhaPorLogin(String login, String novaSenha) {
        userRepository
            .findOneByLogin(login)
            .ifPresent(user -> {
                user.setPassword(passwordEncoder.encode(novaSenha));
                userRepository.save(user);
                this.clearUserCaches(user);
                LOG.debug("Password reset for User: {}", user.getLogin());
            });
    }

    public void changePassword(String currentClearTextPassword, String newPassword) {
        SecurityUtils.getCurrentUserLogin()
            .flatMap(userRepository::findOneByLogin)
            .ifPresent(user -> {
                String currentEncryptedPassword = user.getPassword();
                if (!passwordEncoder.matches(currentClearTextPassword, currentEncryptedPassword)) {
                    throw new InvalidPasswordException();
                }
                String encryptedPassword = passwordEncoder.encode(newPassword);
                user.setPassword(encryptedPassword);
                this.clearUserCaches(user);
                LOG.debug("Changed password for User: {}", user);
            });
    }

    @Transactional(readOnly = true)
    public Page<AdminUserDTO> getAllManagedUsers(Pageable pageable) {
        Long igrejaId = tenantService.getIgrejaIdAtual();
        // Uma vez por listagem — não a cada usuário (era N× queries pesadas).
        igrejaCargoService.garantirCargosPadrao(igrejaId);
        Page<User> page = userRepository.findAllByIgrejaId(igrejaId, pageable);
        List<User> users = page.getContent();
        Map<Long, AdminUserDTO> dtosPorId = new LinkedHashMap<>();
        for (User user : users) {
            if (user.getId() == null) continue;
            dtosPorId.put(user.getId(), new AdminUserDTO(user));
        }
        igrejaCargoService.enriquecerAdminUserDtosEmLote(users, dtosPorId);
        List<AdminUserDTO> content = users
            .stream()
            .map(u -> dtosPorId.get(u.getId()))
            .filter(Objects::nonNull)
            .toList();
        return new org.springframework.data.domain.PageImpl<>(content, pageable, page.getTotalElements());
    }

    @Transactional(readOnly = true)
    public Page<UserDTO> getAllPublicUsers(Pageable pageable) {
        return userRepository.findAllByIgrejaIdAndActivatedIsTrue(tenantService.getIgrejaIdAtual(), pageable).map(UserDTO::new);
    }

    @Transactional(readOnly = true)
    public Optional<User> getUserWithAuthoritiesByLogin(String login) {
        return userRepository.findOneWithAuthoritiesByLogin(login);
    }

    @Transactional(readOnly = true)
    public Optional<User> getUserWithAuthorities() {
        return SecurityUtils.getCurrentUserLogin().flatMap(userRepository::findOneWithAuthoritiesByLogin);
    }

    /**
     * Not activated users should be automatically deleted after 3 days.
     * <p>
     * This is scheduled to get fired every day, at 01:00 (am).
     */
    @Scheduled(cron = "0 0 1 * * ?")
    public void removeNotActivatedUsers() {
        userRepository
            .findAllByActivatedIsFalseAndActivationKeyIsNotNullAndCreatedDateBefore(Instant.now().minus(3, ChronoUnit.DAYS))
            .forEach(user -> {
                LOG.debug("Deleting not activated user {}", user.getLogin());
                userRepository.delete(user);
                this.clearUserCaches(user);
            });
    }

    /**
     * Gets a list of all the authorities.
     * @return a list of all the authorities.
     */
    @Transactional(readOnly = true)
    public List<String> getAuthorities() {
        return authorityRepository.findAll().stream().map(Authority::getName).toList();
    }

    private void clearUserCaches(User user) {
        Objects.requireNonNull(cacheManager.getCache(UserRepository.USERS_BY_LOGIN_CACHE)).evictIfPresent(user.getLogin());
        if (user.getEmail() != null) {
            Objects.requireNonNull(cacheManager.getCache(UserRepository.USERS_BY_EMAIL_CACHE)).evictIfPresent(user.getEmail());
        }
    }

    private String normalizarNome(String nome) {
        return NomePessoaUtils.formatarNome(nome);
    }
}
