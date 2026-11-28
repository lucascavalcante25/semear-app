package br.com.semear.service;

import br.com.semear.config.PushNotificationProperties;
import br.com.semear.domain.Igreja;
import br.com.semear.domain.NotificacaoUsuario;
import br.com.semear.domain.UsuarioDispositivoPush;
import br.com.semear.domain.UsuarioPreferenciaNotificacao;
import br.com.semear.domain.User;
import br.com.semear.domain.enumeration.PlataformaPush;
import br.com.semear.repository.NotificacaoUsuarioRepository;
import br.com.semear.repository.UsuarioDispositivoPushRepository;
import br.com.semear.repository.UsuarioPreferenciaNotificacaoRepository;
import br.com.semear.service.dto.PushConfigPublicaDTO;
import br.com.semear.service.dto.PushDiagnosticoDTO;
import br.com.semear.service.dto.PushDispositivoRegistroDTO;
import br.com.semear.service.dto.UsuarioPreferenciaNotificacaoDTO;
import br.com.semear.service.util.VersiculoDoDiaUtils;
import br.com.semear.service.util.VersiculoDoDiaUtils.Versiculo;
import br.com.semear.web.rest.errors.BadRequestAlertException;
import com.google.firebase.FirebaseApp;
import com.google.firebase.messaging.FirebaseMessaging;
import com.google.firebase.messaging.FirebaseMessagingException;
import com.google.firebase.messaging.Message;
import com.google.firebase.messaging.MessagingErrorCode;
import java.time.Instant;
import java.time.LocalTime;
import java.time.ZoneId;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional
public class PushNotificationService {

    private static final Logger LOG = LoggerFactory.getLogger(PushNotificationService.class);
    private static final ZoneId ZONE_BR = ZoneId.of("America/Sao_Paulo");
    private static final LocalTime MADRUGADA_INICIO = LocalTime.of(22, 0);
    private static final LocalTime MADRUGADA_FIM = LocalTime.of(6, 0);

    private final PushNotificationProperties pushProperties;
    private final UsuarioDispositivoPushRepository dispositivoRepository;
    private final UsuarioPreferenciaNotificacaoRepository preferenciaRepository;
    private final NotificacaoUsuarioRepository notificacaoUsuarioRepository;
    private final TenantService tenantService;

    public PushNotificationService(
        PushNotificationProperties pushProperties,
        UsuarioDispositivoPushRepository dispositivoRepository,
        UsuarioPreferenciaNotificacaoRepository preferenciaRepository,
        NotificacaoUsuarioRepository notificacaoUsuarioRepository,
        TenantService tenantService
    ) {
        this.pushProperties = pushProperties;
        this.dispositivoRepository = dispositivoRepository;
        this.preferenciaRepository = preferenciaRepository;
        this.notificacaoUsuarioRepository = notificacaoUsuarioRepository;
        this.tenantService = tenantService;
    }

    @Transactional(readOnly = true)
    public PushConfigPublicaDTO obterConfigPublica() {
        PushConfigPublicaDTO dto = new PushConfigPublicaDTO();
        dto.setDisponivel(pushProperties.isOperational() && firebaseInicializado());
        dto.setVapidPublicKey(pushProperties.getVapidPublicKey());
        dto.setFirebaseProjectId(pushProperties.getFirebaseProjectId());
        return dto;
    }

    public boolean isEnabled() {
        return pushProperties.isOperational();
    }

    /** O Admin SDK só sobe se a service account foi lida; sem ela nenhum push sai. */
    public boolean firebaseInicializado() {
        return !FirebaseApp.getApps().isEmpty();
    }

    /**
     * Envia um push de teste só para o usuário logado (ignora horário silencioso) e
     * devolve o ponto exato da falha, para diagnosticar sem acesso aos logs.
     */
    @Transactional
    public PushDiagnosticoDTO diagnosticarParaUsuarioAtual() {
        User user = tenantService.getUsuarioAtual();
        Igreja igreja = tenantService.getIgrejaAtual();
        boolean habilitado = pushProperties.isOperational();
        boolean firebase = firebaseInicializado();
        UsuarioPreferenciaNotificacao pref = preferenciaRepository.findByUserIdAndIgrejaId(user.getId(), igreja.getId()).orElse(null);
        boolean pushAtivo = pref != null && Boolean.TRUE.equals(pref.getPushAtivo());
        List<UsuarioDispositivoPush> dispositivos = dispositivoRepository.findByUserIdAndIgrejaIdAndAtivoTrue(user.getId(), igreja.getId());

        String erro = null;
        boolean enviado = false;
        if (!habilitado) {
            erro = "Push desligado no servidor (SEMEAR_PUSH_ENABLED / projeto Firebase / service account).";
        } else if (!firebase) {
            erro = "Firebase não inicializou no servidor: o arquivo da service account não foi encontrado ou é inválido.";
        } else if (dispositivos.isEmpty()) {
            erro = "Este usuário não tem celular registrado. Ative \"Notificações no celular\" neste aparelho.";
        } else {
            for (UsuarioDispositivoPush dispositivo : dispositivos) {
                try {
                    enviarFcmDireto(
                        dispositivo.getToken(),
                        "Teste de notificação",
                        "Se você está vendo isto, as notificações estão funcionando.",
                        "/configuracoes",
                        "PUSH_TESTE"
                    );
                    dispositivo.setUltimoUso(Instant.now());
                    enviado = true;
                } catch (FirebaseMessagingException e) {
                    erro = descreverErroFcm(e);
                    if (tokenInvalido(e)) {
                        dispositivo.setAtivo(false);
                        dispositivo.setDesativadoEm(Instant.now());
                    }
                    dispositivo.setAtualizadoEm(Instant.now());
                } catch (RuntimeException e) {
                    erro = e.getMessage();
                }
            }
            dispositivoRepository.saveAll(dispositivos);
            if (enviado) {
                erro = null;
            }
        }
        LOG.info("[PUSH] Diagnóstico userId={} habilitado={} firebase={} dispositivos={} enviado={} erro={}",
            user.getId(), habilitado, firebase, dispositivos.size(), enviado, erro);
        return new PushDiagnosticoDTO(habilitado, firebase, pushAtivo, dispositivos.size(), enviado, erro);
    }

    private String descreverErroFcm(FirebaseMessagingException e) {
        MessagingErrorCode code = e.getMessagingErrorCode();
        if (code == MessagingErrorCode.UNREGISTERED || code == MessagingErrorCode.INVALID_ARGUMENT) {
            return "O registro deste celular expirou. Desligue e ligue \"Notificações no celular\" de novo.";
        }
        if (code == MessagingErrorCode.SENDER_ID_MISMATCH) {
            return "O celular foi registrado em outro projeto Firebase (VITE_FIREBASE_* diferente do servidor).";
        }
        if (code == MessagingErrorCode.THIRD_PARTY_AUTH_ERROR) {
            return "Credencial Web Push recusada (chave VAPID / APNs). Confira o Cloud Messaging no Firebase.";
        }
        return "Firebase recusou o envio: " + (code != null ? code.name() : e.getMessage());
    }

    /**
     * Envia código de recuperação de senha via push (Firebase — gratuito).
     * Ignora preferências de horário silencioso — fluxo crítico de segurança.
     */
    public void enviarCodigoRecuperacao(User user, String codigo) {
        if (!pushProperties.isOperational()) {
            throw new IllegalStateException("Notificações push não configuradas");
        }
        List<UsuarioDispositivoPush> dispositivos = dispositivoRepository.findByUserIdAndAtivoTrue(user.getId());
        if (dispositivos.isEmpty()) {
            throw new IllegalStateException("Nenhum celular com notificações ativas");
        }

        String titulo = br.com.semear.config.Constants.NOME_PLATAFORMA + " — Recuperação de senha";
        String corpo = "Seu código: " + codigo + ". Válido por 15 minutos.";
        boolean algumEnviado = false;
        String ultimoErro = null;

        for (UsuarioDispositivoPush dispositivo : dispositivos) {
            try {
                enviarFcmDireto(dispositivo.getToken(), titulo, corpo, "/esqueci-senha", "RECUPERACAO_SENHA");
                dispositivo.setUltimoUso(Instant.now());
                dispositivo.setAtualizadoEm(Instant.now());
                algumEnviado = true;
            } catch (FirebaseMessagingException e) {
                ultimoErro = e.getMessage();
                if (tokenInvalido(e)) {
                    dispositivo.setAtivo(false);
                    dispositivo.setDesativadoEm(Instant.now());
                    dispositivo.setAtualizadoEm(Instant.now());
                }
                LOG.warn("[PUSH] Falha ao enviar código de recuperação — userId={}, erro={}", user.getId(), e.getMessage());
            } catch (RuntimeException e) {
                ultimoErro = e.getMessage();
                LOG.warn("[PUSH] Falha ao enviar código de recuperação — userId={}, erro={}", user.getId(), e.getMessage());
            }
        }
        dispositivoRepository.saveAll(dispositivos);

        if (!algumEnviado) {
            throw new IllegalStateException(
                ultimoErro != null ? "Não foi possível entregar a notificação no celular" : "Nenhum dispositivo ativo"
            );
        }
        LOG.info("[PUSH] Código de recuperação enviado para userId={} em {} dispositivo(s)", user.getId(), dispositivos.size());
    }

    public UsuarioDispositivoPush registrarDispositivo(PushDispositivoRegistroDTO dto) {
        if (!pushProperties.isEnabled()) {
            throw new BadRequestAlertException("Push notifications desabilitado", "push", "desabilitado");
        }
        if (dto.getToken() == null || dto.getToken().isBlank()) {
            throw new BadRequestAlertException("Token obrigatório", "push", "tokenobrigatorio");
        }
        User user = tenantService.getUsuarioAtual();
        Igreja igreja = tenantService.getIgrejaAtual();
        tenantService.validarMesmaIgreja(igreja);

        UsuarioDispositivoPush dispositivo = dispositivoRepository
            .findByUserIdAndToken(user.getId(), dto.getToken())
            .orElseGet(UsuarioDispositivoPush::new);

        dispositivo.setIgreja(igreja);
        dispositivo.setUser(user);
        dispositivo.setToken(dto.getToken().trim());
        dispositivo.setPlataforma(resolverPlataforma(dto.getPlataforma()));
        dispositivo.setNavegador(dto.getNavegador());
        dispositivo.setUserAgent(truncar(dto.getUserAgent(), 500));
        dispositivo.setAtivo(true);
        dispositivo.setDesativadoEm(null);
        dispositivo.setAtualizadoEm(Instant.now());
        if (dispositivo.getCriadoEm() == null) {
            dispositivo.setCriadoEm(Instant.now());
        }
        dispositivo.setUltimoUso(Instant.now());

        UsuarioPreferenciaNotificacao pref = obterOuCriarPreferencias(user, igreja);
        pref.setPushAtivo(true);
        pref.setAtualizadoEm(Instant.now());

        UsuarioDispositivoPush salvo = dispositivoRepository.save(dispositivo);
        LOG.info(
            "[PUSH] Ativado — userId={}, login={}, igrejaId={}, dispositivoId={}, plataforma={}, navegador={}",
            user.getId(),
            user.getLogin(),
            igreja.getId(),
            salvo.getId(),
            salvo.getPlataforma(),
            salvo.getNavegador()
        );
        return salvo;
    }

    /**
     * Ativa preferências e (se houver) o token FCM coletado no pré-cadastro — sem usuário autenticado.
     */
    public void ativarPushAPartirDoPreCadastro(
        User user,
        Igreja igreja,
        String token,
        String plataforma,
        String navegador
    ) {
        if (user == null || user.getId() == null || igreja == null || igreja.getId() == null) {
            return;
        }
        UsuarioPreferenciaNotificacao pref = obterOuCriarPreferencias(user, igreja);
        pref.setPushAtivo(true);
        pref.setCultosAtivo(true);
        pref.setAvisosGeraisAtivo(true);
        pref.setAtualizadoEm(Instant.now());
        preferenciaRepository.save(pref);

        if (token == null || token.isBlank() || !pushProperties.isEnabled()) {
            return;
        }
        UsuarioDispositivoPush dispositivo = dispositivoRepository
            .findByUserIdAndToken(user.getId(), token.trim())
            .orElseGet(UsuarioDispositivoPush::new);
        dispositivo.setIgreja(igreja);
        dispositivo.setUser(user);
        dispositivo.setToken(token.trim());
        dispositivo.setPlataforma(resolverPlataforma(plataforma));
        dispositivo.setNavegador(navegador);
        dispositivo.setAtivo(true);
        dispositivo.setDesativadoEm(null);
        dispositivo.setAtualizadoEm(Instant.now());
        if (dispositivo.getCriadoEm() == null) {
            dispositivo.setCriadoEm(Instant.now());
        }
        dispositivo.setUltimoUso(Instant.now());
        dispositivoRepository.save(dispositivo);
        LOG.info(
            "[PUSH] Ativado via pré-cadastro — userId={}, igrejaId={}, temToken=true",
            user.getId(),
            igreja.getId()
        );
    }

    public void desativarDispositivo(String token) {
        User user = tenantService.getUsuarioAtual();
        Long igrejaId = tenantService.getIgrejaIdAtual();
        int desativados = 0;
        if (token != null && !token.isBlank()) {
            var opt = dispositivoRepository.findByUserIdAndToken(user.getId(), token);
            if (opt.isPresent()) {
                UsuarioDispositivoPush d = opt.get();
                d.setAtivo(false);
                d.setDesativadoEm(Instant.now());
                d.setAtualizadoEm(Instant.now());
                dispositivoRepository.save(d);
                desativados = 1;
            }
        } else {
            List<UsuarioDispositivoPush> dispositivos = dispositivoRepository.findByUserIdAndIgrejaIdAndAtivoTrue(user.getId(), igrejaId);
            for (UsuarioDispositivoPush d : dispositivos) {
                d.setAtivo(false);
                d.setDesativadoEm(Instant.now());
                d.setAtualizadoEm(Instant.now());
            }
            dispositivoRepository.saveAll(dispositivos);
            desativados = dispositivos.size();
        }
        preferenciaRepository.findByUserIdAndIgrejaId(user.getId(), igrejaId).ifPresent(pref -> {
            pref.setPushAtivo(false);
            pref.setAtualizadoEm(Instant.now());
        });
        LOG.info(
            "[PUSH] Desativado — userId={}, login={}, igrejaId={}, dispositivosDesativados={}",
            user.getId(),
            user.getLogin(),
            igrejaId,
            desativados
        );
    }

    @Transactional(readOnly = true)
    public UsuarioPreferenciaNotificacaoDTO obterPreferencias() {
        User user = tenantService.getUsuarioAtual();
        Igreja igreja = tenantService.getIgrejaAtual();
        boolean dispositivoRegistrado = dispositivoRepository.existsByUserIdAndIgrejaIdAndAtivoTrue(user.getId(), igreja.getId());
        return preferenciaRepository
            .findByUserIdAndIgrejaId(user.getId(), igreja.getId())
            .map(pref -> toDto(pref, dispositivoRegistrado))
            .orElseGet(() -> dtoPreferenciasPadrao(dispositivoRegistrado));
    }

    public UsuarioPreferenciaNotificacaoDTO atualizarPreferencias(UsuarioPreferenciaNotificacaoDTO dto) {
        User user = tenantService.getUsuarioAtual();
        Igreja igreja = tenantService.getIgrejaAtual();
        UsuarioPreferenciaNotificacao pref = obterOuCriarPreferencias(user, igreja);

        if (dto.getPushAtivo() != null) {
            pref.setPushAtivo(dto.getPushAtivo());
            if (Boolean.FALSE.equals(dto.getPushAtivo())) {
                desativarDispositivo(null);
            }
        }
        if (dto.getEventosAtivo() != null) pref.setEventosAtivo(dto.getEventosAtivo());
        if (dto.getEscalasAtivo() != null) pref.setEscalasAtivo(dto.getEscalasAtivo());
        if (dto.getDevocionalAtivo() != null) pref.setDevocionalAtivo(dto.getDevocionalAtivo());
        if (dto.getDevocionalHorario() != null) pref.setDevocionalHorario(LembreteDevocional.normalizarHorario(dto.getDevocionalHorario()));
        if (dto.getAvisosGeraisAtivo() != null) pref.setAvisosGeraisAtivo(dto.getAvisosGeraisAtivo());
        if (dto.getDepartamentosAtivo() != null) pref.setDepartamentosAtivo(dto.getDepartamentosAtivo());
        if (dto.getCultosAtivo() != null) pref.setCultosAtivo(dto.getCultosAtivo());
        if (dto.getHorarioSilenciosoInicio() != null) pref.setHorarioSilenciosoInicio(dto.getHorarioSilenciosoInicio());
        if (dto.getHorarioSilenciosoFim() != null) pref.setHorarioSilenciosoFim(dto.getHorarioSilenciosoFim());
        pref.setAtualizadoEm(Instant.now());
        preferenciaRepository.save(pref);
        boolean dispositivoRegistrado = dispositivoRepository.existsByUserIdAndIgrejaIdAndAtivoTrue(user.getId(), igreja.getId());
        LOG.info(
            "[PUSH] Preferências — userId={}, login={}, igrejaId={}, pushAtivo={}, dispositivoRegistrado={}, devocional={}, avisos={}",
            user.getId(),
            user.getLogin(),
            igreja.getId(),
            pref.getPushAtivo(),
            dispositivoRegistrado,
            pref.getDevocionalAtivo(),
            pref.getAvisosGeraisAtivo()
        );
        return toDto(pref, dispositivoRegistrado);
    }

    /**
     * Tenta enviar push para um usuário com base em notificação interna já persistida.
     * Retorna {@code true} se pelo menos um dispositivo recebeu. Falhas não propagam.
     */
    public boolean tentarEnviarPush(NotificacaoUsuario notificacao, User user) {
        return tentarEnviarPush(notificacao, user, true);
    }

    public boolean tentarEnviarPush(NotificacaoUsuario notificacao, User user, boolean respeitarHorarioSilencioso) {
        if (!pushProperties.isOperational() || notificacao == null || user == null) {
            return false;
        }
        if (Boolean.TRUE.equals(notificacao.getEnviadaPush())) {
            return false;
        }
        UsuarioPreferenciaNotificacao pref = preferenciaRepository
            .findByUserIdAndIgrejaId(user.getId(), notificacao.getIgreja().getId())
            .orElse(null);
        if (!podeEnviarPush(pref, notificacao.getTipo(), respeitarHorarioSilencioso)) {
            LOG.debug(
                "Push não enviado para usuário {} (tipo={}): preferência ou horário silencioso",
                user.getId(),
                notificacao.getTipo()
            );
            return false;
        }
        List<UsuarioDispositivoPush> dispositivos = dispositivoRepository.findByUserIdAndIgrejaIdAndAtivoTrue(
            user.getId(),
            notificacao.getIgreja().getId()
        );
        if (dispositivos.isEmpty()) {
            LOG.debug("Push não enviado para usuário {} (tipo={}): sem dispositivo registrado", user.getId(), notificacao.getTipo());
            return false;
        }
        boolean algumEnviado = false;
        String ultimoErro = null;
        for (UsuarioDispositivoPush dispositivo : dispositivos) {
            try {
                enviarFcm(dispositivo.getToken(), notificacao);
                dispositivo.setUltimoUso(Instant.now());
                dispositivo.setAtualizadoEm(Instant.now());
                algumEnviado = true;
            } catch (FirebaseMessagingException e) {
                ultimoErro = e.getMessage();
                if (tokenInvalido(e)) {
                    dispositivo.setAtivo(false);
                    dispositivo.setDesativadoEm(Instant.now());
                    dispositivo.setAtualizadoEm(Instant.now());
                    LOG.info("Token push inválido desativado para usuário {}", user.getId());
                }
                LOG.warn("[PUSH] FCM falhou — userId={}, dispositivoId={}, erro={}", user.getId(), dispositivo.getId(), e.getMessage());
            } catch (RuntimeException e) {
                ultimoErro = e.getMessage();
                LOG.warn("[PUSH] Envio falhou — userId={}, dispositivoId={}, erro={}", user.getId(), dispositivo.getId(), e.getMessage());
            }
        }
        dispositivoRepository.saveAll(dispositivos);
        if (algumEnviado) {
            notificacao.setEnviadaPush(true);
            notificacao.setDataEnvioPush(Instant.now());
            notificacao.setErroPush(null);
            LOG.info(
                "[PUSH] FCM enviado — userId={}, tipo={}, titulo=\"{}\"",
                user.getId(),
                notificacao.getTipo(),
                notificacao.getTitulo()
            );
        } else if (ultimoErro != null) {
            notificacao.setErroPush(truncar(ultimoErro, 300));
            LOG.warn("[PUSH] FCM não entregue — userId={}, tipo={}, erro={}", user.getId(), notificacao.getTipo(), ultimoErro);
        } else {
            LOG.warn("[PUSH] FCM não entregue — userId={}, tipo={}, motivo=sem dispositivo ou preferência", user.getId(), notificacao.getTipo());
        }
        notificacaoUsuarioRepository.save(notificacao);
        return algumEnviado;
    }

    public void enviarTesteParaUsuarioAtual() {
        if (!pushProperties.isTesteEndpointEnabled()) {
            throw new BadRequestAlertException("Endpoint de teste desabilitado", "push", "testedesabilitado");
        }
        User user = tenantService.getUsuarioAtual();
        Igreja igreja = tenantService.getIgrejaAtual();
        NotificacaoUsuario notificacao = new NotificacaoUsuario();
        notificacao.setIgreja(igreja);
        notificacao.setUser(user);
        notificacao.setTipo("PUSH_TESTE");
        notificacao.setTitulo("Teste de lembrete");
        notificacao.setMensagem("Se você está vendo isto, as notificações no celular estão funcionando.");
        notificacao.setLink("/configuracoes");
        notificacao.setLida(false);
        notificacao.setCriadoEm(Instant.now());
        notificacaoUsuarioRepository.save(notificacao);
        tentarEnviarPush(notificacao, user);
    }

    /** Dispara o versículo do dia apenas para o usuário logado (dev/teste). */
    public void enviarVersiculoDoDiaParaUsuarioAtual() {
        if (!pushProperties.isTesteEndpointEnabled()) {
            throw new BadRequestAlertException("Endpoint de teste desabilitado", "push", "testedesabilitado");
        }
        User user = tenantService.getUsuarioAtual();
        Igreja igreja = tenantService.getIgrejaAtual();
        Versiculo versiculo = VersiculoDoDiaUtils.obterVersiculoDoDia();
        NotificacaoUsuario notificacao = new NotificacaoUsuario();
        notificacao.setIgreja(igreja);
        notificacao.setUser(user);
        notificacao.setTipo("VERSICULO_DIA");
        notificacao.setTitulo("Versículo do dia — " + versiculo.referencia());
        notificacao.setMensagem(VersiculoDoDiaUtils.truncarTexto(versiculo.texto(), 200));
        notificacao.setLink("/");
        notificacao.setLida(false);
        notificacao.setCriadoEm(Instant.now());
        notificacaoUsuarioRepository.save(notificacao);
        tentarEnviarPush(notificacao, user);
    }

    public boolean podeEnviarPush(UsuarioPreferenciaNotificacao pref, String tipo, boolean respeitarHorarioSilencioso) {
        if (!pushProperties.isOperational()) {
            return false;
        }
        if (pref == null || !Boolean.TRUE.equals(pref.getPushAtivo())) {
            return false;
        }
        if (respeitarHorarioSilencioso && emHorarioSilencioso(pref)) {
            return false;
        }
        return tipoPermitido(pref, tipo);
    }

    private boolean emHorarioSilencioso(UsuarioPreferenciaNotificacao pref) {
        LocalTime agora = LocalTime.now(ZONE_BR);
        LocalTime inicio = pref.getHorarioSilenciosoInicio() != null ? pref.getHorarioSilenciosoInicio() : MADRUGADA_INICIO;
        LocalTime fim = pref.getHorarioSilenciosoFim() != null ? pref.getHorarioSilenciosoFim() : MADRUGADA_FIM;
        if (inicio.isBefore(fim)) {
            return !agora.isBefore(inicio) && agora.isBefore(fim);
        }
        return !agora.isBefore(inicio) || agora.isBefore(fim);
    }

    private boolean tipoPermitido(UsuarioPreferenciaNotificacao pref, String tipo) {
        if (tipo == null) return true;
        if (tipo.startsWith("DEVOCIONAL")) {
            return Boolean.TRUE.equals(pref.getDevocionalAtivo());
        }
        if (tipo.startsWith("VERSICULO") || tipo.startsWith("LEITURA_COLETIVA")) {
            return Boolean.TRUE.equals(pref.getDevocionalAtivo()) || Boolean.TRUE.equals(pref.getAvisosGeraisAtivo());
        }
        if ("PUSH_TESTE".equals(tipo) || tipo.startsWith("ANIVERSARIO") || tipo.startsWith("CADASTRO")) {
            return true;
        }
        // Eventos, escalas, cultos, departamentos e comunicados → "Avisos gerais"
        if (
            tipo.startsWith("EVENTO") ||
            tipo.startsWith("ESCALA") ||
            tipo.startsWith("CULTO") ||
            tipo.startsWith("DEPARTAMENTO") ||
            tipo.startsWith("COMUNICADO") ||
            tipo.startsWith("AVISO")
        ) {
            return Boolean.TRUE.equals(pref.getAvisosGeraisAtivo());
        }
        return Boolean.TRUE.equals(pref.getAvisosGeraisAtivo());
    }

    private void enviarFcm(String token, NotificacaoUsuario notificacao) throws FirebaseMessagingException {
        if (FirebaseApp.getApps().isEmpty()) {
            throw new IllegalStateException("Firebase não inicializado");
        }
        Map<String, String> data = new HashMap<>();
        data.put("title", notificacao.getTitulo());
        data.put("body", notificacao.getMensagem() != null ? notificacao.getMensagem() : "");
        data.put("url", notificacao.getLink() != null ? notificacao.getLink() : "/");
        data.put("notificationId", notificacao.getId() != null ? notificacao.getId().toString() : "");
        data.put("tipo", notificacao.getTipo());

        Message message = Message.builder().setToken(token).putAllData(data).build();
        FirebaseMessaging.getInstance().send(message);
    }

    private void enviarFcmDireto(String token, String titulo, String corpo, String url, String tipo)
        throws FirebaseMessagingException {
        if (FirebaseApp.getApps().isEmpty()) {
            throw new IllegalStateException("Firebase não inicializado");
        }
        Map<String, String> data = new HashMap<>();
        data.put("title", titulo);
        data.put("body", corpo);
        data.put("url", url != null ? url : "/");
        data.put("tipo", tipo != null ? tipo : "");

        Message message = Message.builder().setToken(token).putAllData(data).build();
        FirebaseMessaging.getInstance().send(message);
    }

    private boolean tokenInvalido(FirebaseMessagingException e) {
        MessagingErrorCode code = e.getMessagingErrorCode();
        return code == MessagingErrorCode.UNREGISTERED || code == MessagingErrorCode.INVALID_ARGUMENT;
    }

    private UsuarioPreferenciaNotificacaoDTO dtoPreferenciasPadrao(boolean dispositivoRegistrado) {
        UsuarioPreferenciaNotificacaoDTO dto = new UsuarioPreferenciaNotificacaoDTO();
        dto.setPushAtivo(false);
        dto.setEventosAtivo(true);
        dto.setEscalasAtivo(true);
        dto.setDevocionalAtivo(false);
        dto.setAvisosGeraisAtivo(true);
        dto.setDepartamentosAtivo(true);
        dto.setCultosAtivo(true);
        dto.setDispositivoRegistrado(dispositivoRegistrado);
        return dto;
    }

    private UsuarioPreferenciaNotificacao obterOuCriarPreferencias(User user, Igreja igreja) {
        return preferenciaRepository.findByUserIdAndIgrejaId(user.getId(), igreja.getId()).orElseGet(() -> {
            UsuarioPreferenciaNotificacao pref = new UsuarioPreferenciaNotificacao();
            pref.setUser(user);
            pref.setIgreja(igreja);
            pref.setPushAtivo(false);
            pref.setEventosAtivo(true);
            pref.setEscalasAtivo(true);
            pref.setDevocionalAtivo(false);
            pref.setAvisosGeraisAtivo(true);
            pref.setDepartamentosAtivo(true);
            pref.setCultosAtivo(true);
            pref.setCriadoEm(Instant.now());
            pref.setAtualizadoEm(Instant.now());
            return preferenciaRepository.save(pref);
        });
    }

    private PlataformaPush resolverPlataforma(String valor) {
        if (valor == null || valor.isBlank()) {
            return PlataformaPush.DESCONHECIDO;
        }
        try {
            return PlataformaPush.valueOf(valor.toUpperCase());
        } catch (IllegalArgumentException e) {
            return PlataformaPush.DESCONHECIDO;
        }
    }

    private UsuarioPreferenciaNotificacaoDTO toDto(UsuarioPreferenciaNotificacao pref, boolean dispositivoRegistrado) {
        UsuarioPreferenciaNotificacaoDTO dto = new UsuarioPreferenciaNotificacaoDTO();
        dto.setPushAtivo(pref.getPushAtivo());
        dto.setEventosAtivo(pref.getEventosAtivo());
        dto.setEscalasAtivo(pref.getEscalasAtivo());
        dto.setDevocionalAtivo(pref.getDevocionalAtivo());
        dto.setDevocionalHorario(LembreteDevocional.horarioOuPadrao(pref.getDevocionalHorario()));
        dto.setAvisosGeraisAtivo(pref.getAvisosGeraisAtivo());
        dto.setDepartamentosAtivo(pref.getDepartamentosAtivo());
        dto.setCultosAtivo(pref.getCultosAtivo());
        dto.setHorarioSilenciosoInicio(pref.getHorarioSilenciosoInicio());
        dto.setHorarioSilenciosoFim(pref.getHorarioSilenciosoFim());
        dto.setDispositivoRegistrado(dispositivoRegistrado);
        return dto;
    }

    private String truncar(String valor, int max) {
        if (valor == null) return null;
        return valor.length() <= max ? valor : valor.substring(0, max);
    }
}
