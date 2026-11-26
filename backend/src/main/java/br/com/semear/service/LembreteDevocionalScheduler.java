package br.com.semear.service;

import br.com.semear.config.PushNotificationProperties;
import br.com.semear.domain.Devocional;
import br.com.semear.domain.Igreja;
import br.com.semear.domain.UsuarioPreferenciaNotificacao;
import br.com.semear.repository.DevocionalRepository;
import br.com.semear.repository.IgrejaRepository;
import br.com.semear.repository.UsuarioPreferenciaNotificacaoRepository;
import br.com.semear.service.dto.DevocionalDTO;
import br.com.semear.service.dto.NotificacaoPayloadDTO;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/**
 * Lembrete do devocional no horário que cada membro escolheu.
 * Roda a cada 15 minutos; a chave de deduplicação garante no máximo um envio por dia.
 */
@Component
public class LembreteDevocionalScheduler {

    private static final Logger LOG = LoggerFactory.getLogger(LembreteDevocionalScheduler.class);

    private final PushNotificationProperties pushProperties;
    private final IgrejaRepository igrejaRepository;
    private final UsuarioPreferenciaNotificacaoRepository preferenciaRepository;
    private final DevocionalRepository devocionalRepository;
    private final DevocionalPlataformaService plataformaService;
    private final JornadaBibliaService jornadaService;
    private final NotificacaoEnvioService notificacaoEnvioService;

    public LembreteDevocionalScheduler(
        PushNotificationProperties pushProperties,
        IgrejaRepository igrejaRepository,
        UsuarioPreferenciaNotificacaoRepository preferenciaRepository,
        DevocionalRepository devocionalRepository,
        DevocionalPlataformaService plataformaService,
        JornadaBibliaService jornadaService,
        NotificacaoEnvioService notificacaoEnvioService
    ) {
        this.pushProperties = pushProperties;
        this.igrejaRepository = igrejaRepository;
        this.preferenciaRepository = preferenciaRepository;
        this.devocionalRepository = devocionalRepository;
        this.plataformaService = plataformaService;
        this.jornadaService = jornadaService;
        this.notificacaoEnvioService = notificacaoEnvioService;
    }

    @Scheduled(cron = "0 */15 * * * ?", zone = "America/Sao_Paulo")
    public void enviar() {
        if (!pushProperties.isEnabled()) {
            return;
        }
        LocalDate hoje = LocalDate.now(JornadaBibliaService.FUSO);
        LocalTime agora = LocalTime.now(JornadaBibliaService.FUSO);
        int enviados = 0;
        for (Igreja igreja : igrejaRepository.findAll()) {
            List<UsuarioPreferenciaNotificacao> agoraNaIgreja = preferenciaRepository
                .findByIgrejaIdAndDevocionalAtivoTrueAndPushAtivoTrue(igreja.getId())
                .stream()
                .filter(p -> p.getUser() != null && LembreteDevocional.ehHora(p.getDevocionalHorario(), agora))
                .toList();
            if (agoraNaIgreja.isEmpty()) {
                continue;
            }
            String titulo = tituloDoDia(igreja.getId(), hoje);
            for (UsuarioPreferenciaNotificacao pref : agoraNaIgreja) {
                try {
                    Long usuarioId = pref.getUser().getId();
                    LembreteDevocional.Mensagem msg = LembreteDevocional.montar(titulo, jornadaService.sequenciaDe(usuarioId));
                    NotificacaoPayloadDTO payload = new NotificacaoPayloadDTO();
                    payload.setIgrejaId(igreja.getId());
                    payload.setTipo("DEVOCIONAL_DIARIO");
                    payload.setEntidadeTipo("DEVOCIONAL");
                    payload.setTitulo(msg.titulo());
                    payload.setMensagem(msg.corpo());
                    payload.setRotaDestino("/devocionais");
                    payload.setRegistrarDeduplicacao(true);
                    payload.setChaveDeduplicacao(
                        NotificacaoEnvioService.montarChaveDeduplicacao("DEVOCIONAL_DIARIO", "DEVOCIONAL", null, usuarioId, hoje)
                    );
                    notificacaoEnvioService.enviarParaUsuario(usuarioId, payload);
                    enviados++;
                } catch (Exception e) {
                    // Um usuário com problema não pode impedir os outros de receberem.
                    LOG.warn("Lembrete do devocional falhou para userId={}: {}", pref.getUser().getId(), e.getMessage());
                }
            }
        }
        if (enviados > 0) {
            LOG.info("Lembrete do devocional: {} envio(s) no bloco {}", enviados, LembreteDevocional.normalizarHorario(agora));
        }
    }

    private String tituloDoDia(Long igrejaId, LocalDate hoje) {
        return devocionalRepository
            .findFirstByIgrejaIdAndDataPublicacaoOrderByIdDesc(igrejaId, hoje)
            .map(Devocional::getTitulo)
            .or(() -> plataformaService.doDia(hoje).map(DevocionalDTO::getTitulo))
            .orElse(null);
    }
}
