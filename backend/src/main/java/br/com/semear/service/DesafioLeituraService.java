package br.com.semear.service;

import br.com.semear.domain.DesafioLeitura;
import br.com.semear.domain.DesafioParticipante;
import br.com.semear.domain.User;
import br.com.semear.repository.DesafioLeituraRepository;
import br.com.semear.repository.DesafioParticipanteRepository;
import br.com.semear.repository.LeituraCapituloRepository;
import br.com.semear.repository.UserRepository;
import br.com.semear.service.dto.DesafioLeituraDTO;
import br.com.semear.web.rest.errors.BadRequestAlertException;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.*;
import java.util.stream.Collectors;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Desafios de leitura da igreja do usuário logado. */
@Service
@Transactional
public class DesafioLeituraService {

    static final int DURACAO_MAXIMA_DIAS = 400;
    /** Desafios encerrados continuam visíveis por alguns dias para todos verem o resultado. */
    static final int DIAS_VISIVEL_APOS_FIM = 7;
    private static final int MAX_NOMES_CONCLUIRAM = 12;

    private final DesafioLeituraRepository desafioRepository;
    private final DesafioParticipanteRepository participanteRepository;
    private final LeituraCapituloRepository leituraRepository;
    private final UserRepository userRepository;
    private final TenantService tenantService;
    private final Clock clock;

    @Autowired
    public DesafioLeituraService(
        DesafioLeituraRepository desafioRepository,
        DesafioParticipanteRepository participanteRepository,
        LeituraCapituloRepository leituraRepository,
        UserRepository userRepository,
        TenantService tenantService
    ) {
        this(desafioRepository, participanteRepository, leituraRepository, userRepository, tenantService, Clock.system(JornadaBibliaService.FUSO));
    }

    DesafioLeituraService(
        DesafioLeituraRepository desafioRepository,
        DesafioParticipanteRepository participanteRepository,
        LeituraCapituloRepository leituraRepository,
        UserRepository userRepository,
        TenantService tenantService,
        Clock clock
    ) {
        this.desafioRepository = desafioRepository;
        this.participanteRepository = participanteRepository;
        this.leituraRepository = leituraRepository;
        this.userRepository = userRepository;
        this.tenantService = tenantService;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public List<DesafioLeituraDTO> listar() {
        Long igrejaId = tenantService.getIgrejaIdAtual();
        Long usuarioId = tenantService.getUsuarioAtual().getId();
        List<DesafioLeitura> desafios = desafioRepository.findByIgrejaIdAndAtivoIsTrueAndDataFimGreaterThanEqualOrderByDataInicioAsc(
            igrejaId,
            hoje().minusDays(DIAS_VISIVEL_APOS_FIM)
        );
        if (desafios.isEmpty()) {
            return List.of();
        }
        Map<Long, List<Long>> participantes = participanteRepository
            .findByDesafioIdIn(desafios.stream().map(DesafioLeitura::getId).toList())
            .stream()
            .collect(Collectors.groupingBy(DesafioParticipante::getDesafioId, Collectors.mapping(DesafioParticipante::getUsuarioId, Collectors.toList())));
        return desafios.stream().map(d -> montar(d, participantes.getOrDefault(d.getId(), List.of()), usuarioId)).toList();
    }

    public DesafioLeituraDTO criar(DesafioLeituraDTO.Criar pedido) {
        String titulo = pedido.titulo() == null ? "" : pedido.titulo().trim();
        if (titulo.isEmpty() || titulo.length() > 120) {
            throw new BadRequestAlertException("Informe um título de até 120 caracteres", "desafio", "titulo");
        }
        String descricao = pedido.descricao() == null ? null : pedido.descricao().trim();
        if (descricao != null && descricao.length() > 500) {
            throw new BadRequestAlertException("A descrição pode ter até 500 caracteres", "desafio", "descricao");
        }
        List<String> livros = normalizarLivros(pedido.livros());
        if (livros.isEmpty()) {
            throw new BadRequestAlertException("Escolha ao menos um livro", "desafio", "livros");
        }
        if (pedido.dataInicio() == null || pedido.dataFim() == null || pedido.dataFim().isBefore(pedido.dataInicio())) {
            throw new BadRequestAlertException("Período inválido", "desafio", "periodo");
        }
        if (ChronoUnit.DAYS.between(pedido.dataInicio(), pedido.dataFim()) >= DURACAO_MAXIMA_DIAS) {
            throw new BadRequestAlertException("O desafio pode durar no máximo " + DURACAO_MAXIMA_DIAS + " dias", "desafio", "periodo");
        }

        User criador = tenantService.getUsuarioAtual();
        DesafioLeitura d = new DesafioLeitura();
        d.setIgrejaId(tenantService.getIgrejaIdAtual());
        d.setTitulo(titulo);
        d.setDescricao(descricao == null || descricao.isEmpty() ? null : descricao);
        d.setLivros(String.join(",", livros));
        d.setDataInicio(pedido.dataInicio());
        d.setDataFim(pedido.dataFim());
        d.setAtivo(true);
        d.setCriadoPorId(criador.getId());
        d.setCriadoEm(clock.instant());
        d = desafioRepository.save(d);
        // Quem cria já entra: a liderança puxa a fila.
        participanteRepository.save(new DesafioParticipante(d.getId(), criador.getId(), clock.instant()));
        return montar(d, List.of(criador.getId()), criador.getId());
    }

    public DesafioLeituraDTO participar(Long desafioId) {
        DesafioLeitura d = carregarDaIgreja(desafioId);
        if (hoje().isAfter(d.getDataFim())) {
            throw new BadRequestAlertException("Este desafio já terminou", "desafio", "encerrado");
        }
        Long usuarioId = tenantService.getUsuarioAtual().getId();
        if (!participanteRepository.existsByDesafioIdAndUsuarioId(desafioId, usuarioId)) {
            try {
                participanteRepository.save(new DesafioParticipante(desafioId, usuarioId, clock.instant()));
            } catch (DataIntegrityViolationException e) {
                // Dois toques rápidos: já está participando.
            }
        }
        return recarregar(d, usuarioId);
    }

    public DesafioLeituraDTO sair(Long desafioId) {
        DesafioLeitura d = carregarDaIgreja(desafioId);
        Long usuarioId = tenantService.getUsuarioAtual().getId();
        participanteRepository.deleteByDesafioIdAndUsuarioId(desafioId, usuarioId);
        participanteRepository.flush();
        return recarregar(d, usuarioId);
    }

    /** A liderança encerra o desafio; ele some da lista (os dados continuam no banco). */
    public void encerrar(Long desafioId) {
        DesafioLeitura d = carregarDaIgreja(desafioId);
        d.setAtivo(false);
        desafioRepository.save(d);
    }

    private DesafioLeituraDTO recarregar(DesafioLeitura d, Long usuarioId) {
        List<Long> participantes = participanteRepository
            .findByDesafioIdIn(List.of(d.getId()))
            .stream()
            .map(DesafioParticipante::getUsuarioId)
            .toList();
        return montar(d, participantes, usuarioId);
    }

    private DesafioLeitura carregarDaIgreja(Long id) {
        DesafioLeitura d = desafioRepository
            .findById(id)
            .orElseThrow(() -> new BadRequestAlertException("Desafio não encontrado", "desafio", "naoencontrado"));
        // Desafio de outra igreja responde igual a inexistente, para não revelar ids.
        if (!d.getIgrejaId().equals(tenantService.getIgrejaIdAtual()) || !Boolean.TRUE.equals(d.getAtivo())) {
            throw new BadRequestAlertException("Desafio não encontrado", "desafio", "naoencontrado");
        }
        return d;
    }

    DesafioLeituraDTO montar(DesafioLeitura d, List<Long> participantes, Long usuarioId) {
        List<CanonBiblico.Livro> livros = d.listaLivros().stream().map(CanonBiblico::livro).flatMap(Optional::stream).toList();
        int total = livros.stream().mapToInt(CanonBiblico.Livro::capitulos).sum();
        Instant inicio = d.getDataInicio().atStartOfDay(JornadaBibliaService.FUSO).toInstant();
        Instant fim = d.getDataFim().plusDays(1).atStartOfDay(JornadaBibliaService.FUSO).toInstant();

        ProgressoDesafio.Resultado r = participantes.isEmpty()
            ? ProgressoDesafio.calcular(List.of(), Set.of(), total, List.of(), inicio, fim)
            : ProgressoDesafio.calcular(
                participantes,
                livros.stream().map(CanonBiblico.Livro::id).collect(Collectors.toSet()),
                total,
                leituraRepository.buscarParaDesafio(participantes, livros.stream().map(CanonBiblico.Livro::id).toList(), inicio),
                inicio,
                fim
            );

        LocalDate hoje = hoje();
        long duracao = ChronoUnit.DAYS.between(d.getDataInicio(), d.getDataFim()) + 1;
        long restantes = hoje.isAfter(d.getDataFim()) ? 0 : ChronoUnit.DAYS.between(hoje.isBefore(d.getDataInicio()) ? d.getDataInicio() : hoje, d.getDataFim()) + 1;
        String situacao = hoje.isBefore(d.getDataInicio()) ? "EM_BREVE" : hoje.isAfter(d.getDataFim()) ? "ENCERRADO" : "EM_ANDAMENTO";
        int meus = r.capitulosDe(usuarioId);
        double meuPercentual = total == 0 ? 0 : Math.round(meus * 1000.0 / total) / 10.0;

        List<Long> idsConcluiram = participantes.stream().filter(u -> total > 0 && r.capitulosDe(u) >= total).limit(MAX_NOMES_CONCLUIRAM).toList();
        List<String> nomes = idsConcluiram.isEmpty()
            ? List.of()
            : userRepository.findAllById(idsConcluiram).stream().map(DesafioLeituraService::primeiroNome).filter(Objects::nonNull).toList();

        return new DesafioLeituraDTO(
            d.getId(),
            d.getTitulo(),
            d.getDescricao(),
            livros.stream().map(l -> new DesafioLeituraDTO.LivroResumo(l.id(), l.nome(), l.capitulos())).toList(),
            d.getDataInicio(),
            d.getDataFim(),
            total,
            (int) Math.ceil(total / (double) Math.max(1, duracao)),
            restantes,
            situacao,
            participantes.contains(usuarioId),
            meus,
            meuPercentual,
            participantes.size(),
            r.concluidos(),
            r.capitulosLidos(),
            r.percentualColetivo(),
            nomes
        );
    }

    /** Remove inválidos e repetidos e coloca na ordem da Bíblia. */
    static List<String> normalizarLivros(List<String> ids) {
        if (ids == null) {
            return List.of();
        }
        Set<String> pedidos = new HashSet<>(ids);
        return CanonBiblico.livros().stream().map(CanonBiblico.Livro::id).filter(pedidos::contains).toList();
    }

    private static String primeiroNome(User u) {
        String nome = u.getFirstName();
        if (nome == null || nome.isBlank()) {
            return null;
        }
        return nome.trim().split("\\s+")[0];
    }

    private LocalDate hoje() {
        return LocalDate.now(clock.withZone(JornadaBibliaService.FUSO));
    }
}
