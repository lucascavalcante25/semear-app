package br.com.semear.service;

import br.com.semear.domain.ComoEstou;
import br.com.semear.domain.User;
import br.com.semear.repository.ComoEstouRepository;
import br.com.semear.repository.UserRepository;
import br.com.semear.service.dto.ComoEstouDTO;
import br.com.semear.web.rest.errors.BadRequestAlertException;
import java.time.Clock;
import java.time.LocalDate;
import java.util.EnumSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** "Como você está hoje?" do membro e a lista de cuidado da liderança pastoral. */
@Service
@Transactional
public class ComoEstouService {

    static final int DIAS_LISTA_CUIDADO = 7;
    static final int MAX_COMENTARIO = 300;

    private final ComoEstouRepository repository;
    private final UserRepository userRepository;
    private final TenantService tenantService;
    private final Clock clock;

    @Autowired
    public ComoEstouService(ComoEstouRepository repository, UserRepository userRepository, TenantService tenantService) {
        this(repository, userRepository, tenantService, Clock.system(JornadaBibliaService.FUSO));
    }

    ComoEstouService(ComoEstouRepository repository, UserRepository userRepository, TenantService tenantService, Clock clock) {
        this.repository = repository;
        this.userRepository = userRepository;
        this.tenantService = tenantService;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public Optional<ComoEstouDTO> hoje() {
        return repository.findByUsuarioIdAndData(tenantService.getUsuarioAtual().getId(), dataDeHoje()).map(ComoEstouService::toDto);
    }

    /** Um registro por dia: responder de novo atualiza o do dia. */
    public ComoEstouDTO registrar(ComoEstouDTO.Registrar pedido) {
        ComoEstou.Humor humor = lerHumor(pedido.humor());
        String comentario = pedido.comentario() == null ? null : pedido.comentario().trim();
        if (comentario != null && comentario.length() > MAX_COMENTARIO) {
            throw new BadRequestAlertException("Escreva até " + MAX_COMENTARIO + " caracteres", "comoestou", "comentario");
        }
        Long usuarioId = tenantService.getUsuarioAtual().getId();
        LocalDate hoje = dataDeHoje();
        ComoEstou registro = repository.findByUsuarioIdAndData(usuarioId, hoje).orElseGet(ComoEstou::new);
        if (registro.getId() == null) {
            registro.setUsuarioId(usuarioId);
            registro.setIgrejaId(tenantService.getIgrejaIdAtual());
            registro.setData(hoje);
        }
        boolean mudouParaCuidado = humor.pedeCuidado() && (registro.getHumor() == null || !registro.getHumor().pedeCuidado());
        registro.setHumor(humor);
        registro.setComentario(comentario == null || comentario.isEmpty() ? null : comentario);
        if (mudouParaCuidado) {
            // Um novo pedido de cuidado volta para a lista mesmo se o dia já tinha sido atendido.
            registro.setAtendido(false);
            registro.setAtendidoPorId(null);
        }
        registro.setAtualizadoEm(clock.instant());
        return toDto(repository.save(registro));
    }

    /** Membros da igreja que, nos últimos 7 dias, disseram estar tristes ou quiseram conversar e ainda não foram atendidos. */
    @Transactional(readOnly = true)
    public List<ComoEstouDTO.Cuidado> listaDeCuidado() {
        List<ComoEstou> registros = repository.findByIgrejaIdAndDataGreaterThanEqualAndHumorInAndAtendidoIsFalseOrderByDataDesc(
            tenantService.getIgrejaIdAtual(),
            dataDeHoje().minusDays(DIAS_LISTA_CUIDADO - 1L),
            EnumSet.of(ComoEstou.Humor.TRISTE, ComoEstou.Humor.QUERO_CONVERSAR)
        );
        if (registros.isEmpty()) {
            return List.of();
        }
        Map<Long, User> usuarios = userRepository
            .findAllById(registros.stream().map(ComoEstou::getUsuarioId).distinct().toList())
            .stream()
            .collect(Collectors.toMap(User::getId, Function.identity()));
        return registros
            .stream()
            .map(r -> {
                User u = usuarios.get(r.getUsuarioId());
                String nome = u == null ? "Membro" : String.join(" ", List.of(nulo(u.getFirstName()), nulo(u.getLastName()))).trim();
                return new ComoEstouDTO.Cuidado(
                    r.getId(),
                    r.getUsuarioId(),
                    nome,
                    u == null ? null : u.getPhone(),
                    r.getData(),
                    r.getHumor().name(),
                    r.getComentario()
                );
            })
            .toList();
    }

    public void marcarAtendido(Long id) {
        ComoEstou r = repository.findById(id).orElseThrow(() -> new BadRequestAlertException("Registro não encontrado", "comoestou", "naoencontrado"));
        if (!r.getIgrejaId().equals(tenantService.getIgrejaIdAtual())) {
            throw new BadRequestAlertException("Registro não encontrado", "comoestou", "naoencontrado");
        }
        r.setAtendido(true);
        r.setAtendidoPorId(tenantService.getUsuarioAtual().getId());
        r.setAtualizadoEm(clock.instant());
        repository.save(r);
    }

    private static ComoEstou.Humor lerHumor(String valor) {
        try {
            return ComoEstou.Humor.valueOf(valor);
        } catch (IllegalArgumentException | NullPointerException e) {
            throw new BadRequestAlertException("Opção inválida", "comoestou", "humor");
        }
    }

    private static String nulo(String s) {
        return s == null ? "" : s;
    }

    private static ComoEstouDTO toDto(ComoEstou r) {
        return new ComoEstouDTO(r.getData(), r.getHumor().name(), r.getComentario());
    }

    private LocalDate dataDeHoje() {
        return LocalDate.now(clock.withZone(JornadaBibliaService.FUSO));
    }
}
