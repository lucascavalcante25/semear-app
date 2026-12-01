package br.com.semear.web.rest;

import br.com.semear.domain.User;
import br.com.semear.repository.UserRepository;
import br.com.semear.security.SecurityUtils;
import br.com.semear.service.AssinaturaIgrejaService;
import br.com.semear.service.IgrejaCargoService;
import br.com.semear.service.MailService;
import br.com.semear.service.TenantService;
import br.com.semear.service.UserService;
import br.com.semear.service.dto.AssinaturaAcessoDTO;
import br.com.semear.service.dto.AccountUpdateDTO;
import br.com.semear.service.dto.AdminUserDTO;
import br.com.semear.service.dto.PasswordChangeDTO;
import br.com.semear.web.rest.errors.*;
import br.com.semear.web.rest.vm.KeyAndPasswordVM;
import br.com.semear.web.rest.vm.ManagedUserVM;
import jakarta.validation.Valid;
import java.util.*;
import org.apache.commons.lang3.StringUtils;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

/**
 * REST controller for managing the current user's account.
 */
@RestController
@RequestMapping("/api")
public class AccountResource {

    private static class AccountResourceException extends RuntimeException {

        private AccountResourceException(String message) {
            super(message);
        }
    }

    private static final Logger LOG = LoggerFactory.getLogger(AccountResource.class);

    private final UserRepository userRepository;

    private final UserService userService;

    private final MailService mailService;
    private final TenantService tenantService;
    private final AssinaturaIgrejaService assinaturaIgrejaService;
    private final IgrejaCargoService igrejaCargoService;

    public AccountResource(
        UserRepository userRepository,
        UserService userService,
        MailService mailService,
        TenantService tenantService,
        AssinaturaIgrejaService assinaturaIgrejaService,
        IgrejaCargoService igrejaCargoService
    ) {
        this.userRepository = userRepository;
        this.userService = userService;
        this.mailService = mailService;
        this.tenantService = tenantService;
        this.assinaturaIgrejaService = assinaturaIgrejaService;
        this.igrejaCargoService = igrejaCargoService;
    }

    /**
     * {@code POST  /register} : register the user.
     *
     * @param managedUserVM the managed user View Model.
     * @throws InvalidPasswordException {@code 400 (Bad Request)} if the password is incorrect.
     * @throws EmailAlreadyUsedException {@code 400 (Bad Request)} if the email is already used.
     * @throws LoginAlreadyUsedException {@code 400 (Bad Request)} if the login is already used.
     */
    @PostMapping("/register")
    @ResponseStatus(HttpStatus.CREATED)
    public void registerAccount(@Valid @RequestBody ManagedUserVM managedUserVM) {
        if (isPasswordLengthInvalid(managedUserVM.getPassword())) {
            throw new InvalidPasswordException();
        }
        User user = userService.registerUser(managedUserVM, managedUserVM.getPassword());
        mailService.sendActivationEmail(user);
    }

    /**
     * {@code GET  /activate} : activate the registered user.
     *
     * @param key the activation key.
     * @throws RuntimeException {@code 500 (Internal Server Error)} if the user couldn't be activated.
     */
    @GetMapping("/activate")
    public void activateAccount(@RequestParam(value = "key") String key) {
        Optional<User> user = userService.activateRegistration(key);
        if (!user.isPresent()) {
            throw new AccountResourceException("No user was found for this activation key");
        }
    }

    /**
     * {@code GET  /account} : get the current user.
     *
     * @return the current user.
     * @throws RuntimeException {@code 500 (Internal Server Error)} if the user couldn't be returned.
     */
    @GetMapping("/account")
    public AdminUserDTO getAccount() {
        return userService
            .getUserWithAuthorities()
            .map(user -> {
                AdminUserDTO dto = new AdminUserDTO(user);
                igrejaCargoService.enriquecerAdminUserDtoComMigracao(user, dto);
                return dto;
            })
            .orElseThrow(() -> new AccountResourceException("User could not be found"));
    }

    @GetMapping("/account/assinatura-acesso")
    public AssinaturaAcessoDTO getAssinaturaAcesso() {
        Long igrejaId = tenantService.getIgrejaIdAtual();
        return assinaturaIgrejaService.verificarAcesso(igrejaId);
    }

    /**
     * {@code POST  /account} : update the current user information.
     *
     * @param userDTO the current user information.
     * @throws EmailAlreadyUsedException {@code 400 (Bad Request)} if the email is already used.
     * @throws RuntimeException {@code 500 (Internal Server Error)} if the user login wasn't found.
     */
    /**
     * {@code POST  /account/avatar} : upload avatar for the current user.
     *
     * @param file the avatar image file (JPEG, PNG, GIF, WebP).
     * @return the updated user.
     */
    @PostMapping(value = "/account/avatar", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<AdminUserDTO> uploadAvatar(@RequestParam("file") MultipartFile file) {
        return userService
            .updateAvatar(file)
            .map(ResponseEntity::ok)
            .orElse(ResponseEntity.badRequest().build());
    }

    /**
     * {@code GET  /account/avatar} : get the current user's avatar image.
     *
     * @return the avatar image bytes or 404 if not found.
     */
    @GetMapping("/account/avatar")
    public ResponseEntity<byte[]> getAvatar() {
        return userService
            .getAvatarForCurrentUser()
            .map(avatar -> ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(avatar.contentType()))
                .header(HttpHeaders.CACHE_CONTROL, "max-age=3600")
                .body(avatar.bytes()))
            .orElse(ResponseEntity.noContent().build());
    }

    @PostMapping("/account")
    public void saveAccount(@Valid @RequestBody AccountUpdateDTO userDTO) {
        String userLogin = SecurityUtils.getCurrentUserLogin()
            .orElseThrow(() -> new AccountResourceException("Current user login not found"));
        if (userDTO.getEmail() != null) {
            Optional<User> existingUser = userRepository.findOneByEmailIgnoreCase(userDTO.getEmail());
            if (existingUser.isPresent() && (!existingUser.orElseThrow().getLogin().equalsIgnoreCase(userLogin))) {
                throw new EmailAlreadyUsedException();
            }
        }
        Optional<User> user = userRepository.findOneByLogin(userLogin);
        if (!user.isPresent()) {
            throw new AccountResourceException("User could not be found");
        }
        userService.updateUser(
            userDTO.getFirstName(),
            userDTO.getLastName(),
            userDTO.getEmail(),
            userDTO.getLangKey(),
            userDTO.getImageUrl(),
            userDTO.getPhone(),
            userDTO.getPhoneSecondary(),
            userDTO.getPhoneEmergency(),
            userDTO.getNomeContatoEmergencia(),
            userDTO.getLogradouro(),
            userDTO.getNumero(),
            userDTO.getComplemento(),
            userDTO.getBairro(),
            userDTO.getCidade(),
            userDTO.getEstado(),
            userDTO.getCep(),
            userDTO.getBirthDate(),
            userDTO.getSexo()
        );
    }

    /**
     * {@code POST  /account/change-password} : changes the current user's password.
     *
     * @param passwordChangeDto current and new password.
     * @throws InvalidPasswordException {@code 400 (Bad Request)} if the new password is incorrect.
     */
    @PostMapping(path = "/account/change-password")
    public void changePassword(@RequestBody PasswordChangeDTO passwordChangeDto) {
        if (isPasswordLengthInvalid(passwordChangeDto.getNewPassword())) {
            throw new InvalidPasswordException();
        }
        userService.changePassword(passwordChangeDto.getCurrentPassword(), passwordChangeDto.getNewPassword());
    }

    /**
     * {@code POST   /account/reset-password/init} : Send an email to reset the password of the user.
     *
     * @param mail the mail of the user.
     */
    @PostMapping(path = "/account/reset-password/init")
    public void requestPasswordReset(@RequestBody String mail) {
        Optional<User> user = userService.requestPasswordReset(mail);
        if (user.isPresent()) {
            mailService.sendPasswordResetMail(user.orElseThrow());
        } else {
            // Pretend the request has been successful to prevent checking which emails really exist
            // but log that an invalid attempt has been made
            LOG.warn("Password reset requested for non existing mail");
        }
    }

    /**
     * {@code POST   /account/reset-password/finish} : Finish to reset the password of the user.
     *
     * @param keyAndPassword the generated key and the new password.
     * @throws InvalidPasswordException {@code 400 (Bad Request)} if the password is incorrect.
     * @throws RuntimeException {@code 500 (Internal Server Error)} if the password could not be reset.
     */
    @PostMapping(path = "/account/reset-password/finish")
    public void finishPasswordReset(@RequestBody KeyAndPasswordVM keyAndPassword) {
        if (isPasswordLengthInvalid(keyAndPassword.getNewPassword())) {
            throw new InvalidPasswordException();
        }
        Optional<User> user = userService.completePasswordReset(keyAndPassword.getNewPassword(), keyAndPassword.getKey());

        if (!user.isPresent()) {
            throw new AccountResourceException("No user was found for this reset key");
        }
    }

    private static boolean isPasswordLengthInvalid(String password) {
        return (
            StringUtils.isEmpty(password) ||
            password.length() < ManagedUserVM.PASSWORD_MIN_LENGTH ||
            password.length() > ManagedUserVM.PASSWORD_MAX_LENGTH
        );
    }
}
