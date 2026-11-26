package br.com.semear.service;

import br.com.semear.domain.DiaComDeus;
import br.com.semear.domain.LeituraCapitulo;
import br.com.semear.domain.User;
import br.com.semear.repository.DiaComDeusRepository;
import br.com.semear.repository.LeituraCapituloRepository;
import br.com.semear.service.dto.JornadaBibliaDTO;
import br.com.semear.web.rest.errors.BadRequestAlertException;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;
import java.util.stream.IntStream;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Jornada da Bíblia do usuário logado: capítulos lidos, progresso por livro e sequência de dias com Deus. */
@Service
@Transactional
public class JornadaBibliaService {

    public static final ZoneId FUSO = ZoneId.of("America/Sao_Paulo");
    static final int LIMITE_IMPORTACAO = CanonBiblico.TOTAL_CAPITULOS;

    private final LeituraCapituloRepository leituraRepository;
    private final DiaComDeusRepository diaRepository;
    private final TenantService tenantService;
    private final Clock clock;

    @Autowired
    public JornadaBibliaService(
        LeituraCapituloRepository leituraRepository,
        DiaComDeusRepository diaRepository,
        TenantService tenantService
    ) {
        this(leituraRepository, diaRepository, tenantService, Clock.system(FUSO));
    }

    JornadaBibliaService(
        LeituraCapituloRepository leituraRepository,
        DiaComDeusRepository diaRepository,
        TenantService tenantService,
        Clock clock
    ) {
        this.leituraRepository = leituraRepository;
        this.diaRepository = diaRepository;
        this.tenantService = tenantService;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public JornadaBibliaDTO obter() {
        return montar(tenantService.getUsuarioAtual().getId());
    }

    public JornadaBibliaDTO marcarCapitulo(JornadaBibliaDTO.MarcarCapitulo pedido) {
        validar(pedido.livro(), pedido.capitulo());
        User usuario = tenantService.getUsuarioAtual();
        Long usuarioId = usuario.getId();
        var existente = leituraRepository.findByUsuarioIdAndLivroIdAndCapitulo(usuarioId, pedido.livro(), pedido.capitulo());

        if (pedido.lido() && existente.isEmpty()) {
            salvarLeitura(new LeituraCapitulo(usuarioId, tenantService.getIgrejaIdAtual(), pedido.livro(), pedido.capitulo(), agora()));
            registrarDia(usuarioId, hoje(), DiaComDeus.ORIGEM_BIBLIA);
        } else if (!pedido.lido() && existente.isPresent()) {
            LeituraCapitulo leitura = existente.orElseThrow();
            leituraRepository.delete(leitura);
            leituraRepository.flush();
            removerDiaSeVazio(usuarioId, leitura.getLidoEm().atZone(FUSO).toLocalDate());
        }
        return montar(usuarioId);
    }

    /** Sequência de um usuário qualquer (uso interno, ex.: lembretes). */
    @Transactional(readOnly = true)
    public SequenciaDias.Resultado sequenciaDe(Long usuarioId) {
        Set<LocalDate> dias = diaRepository.findByUsuarioId(usuarioId).stream().map(DiaComDeus::getData).collect(Collectors.toSet());
        return SequenciaDias.calcular(dias, hoje());
    }

    /** Conta o dia de hoje na sequência quando o usuário conclui o devocional. */
    public JornadaBibliaDTO registrarDevocional() {
        Long usuarioId = tenantService.getUsuarioAtual().getId();
        registrarDia(usuarioId, hoje(), DiaComDeus.ORIGEM_DEVOCIONAL);
        return montar(usuarioId);
    }

    /** Traz para o servidor as leituras marcadas antes, que estavam só no aparelho. Ignora repetidas e inválidas. */
    public JornadaBibliaDTO importar(List<JornadaBibliaDTO.LeituraImportada> leituras) {
        Long usuarioId = tenantService.getUsuarioAtual().getId();
        Long igrejaId = tenantService.getIgrejaIdAtual();
        Set<String> jaLidos = leituraRepository
            .findByUsuarioId(usuarioId)
            .stream()
            .map(l -> chave(l.getLivroId(), l.getCapitulo()))
            .collect(Collectors.toCollection(HashSet::new));
        Instant agora = agora();
        leituras
            .stream()
            .limit(LIMITE_IMPORTACAO)
            .filter(l -> CanonBiblico.capituloValido(l.livro(), l.capitulo()))
            .filter(l -> jaLidos.add(chave(l.livro(), l.capitulo())))
            .forEach(l -> {
                Instant lidoEm = l.lidoEm() == null || l.lidoEm().isAfter(agora) ? agora : l.lidoEm();
                salvarLeitura(new LeituraCapitulo(usuarioId, igrejaId, l.livro(), l.capitulo(), lidoEm));
                registrarDia(usuarioId, lidoEm.atZone(FUSO).toLocalDate(), DiaComDeus.ORIGEM_BIBLIA);
            });
        return montar(usuarioId);
    }

    JornadaBibliaDTO montar(Long usuarioId) {
        List<LeituraCapitulo> leituras = leituraRepository.findByUsuarioId(usuarioId);
        Map<String, List<Integer>> porLivro = leituras
            .stream()
            .collect(
                Collectors.groupingBy(
                    LeituraCapitulo::getLivroId,
                    Collectors.mapping(LeituraCapitulo::getCapitulo, Collectors.toList())
                )
            );

        List<JornadaBibliaDTO.Livro> livros = new ArrayList<>();
        int lidosTotal = 0;
        int concluidos = 0;
        for (CanonBiblico.Livro livro : CanonBiblico.livros()) {
            List<Integer> caps = porLivro
                .getOrDefault(livro.id(), List.of())
                .stream()
                .filter(c -> c >= 1 && c <= livro.capitulos())
                .distinct()
                .sorted()
                .toList();
            boolean concluido = caps.size() == livro.capitulos();
            lidosTotal += caps.size();
            if (concluido) {
                concluidos++;
            }
            livros.add(
                new JornadaBibliaDTO.Livro(
                    livro.id(),
                    livro.nome(),
                    livro.testamento().name(),
                    livro.capitulos(),
                    caps.size(),
                    concluido,
                    caps
                )
            );
        }

        LocalDate hoje = hoje();
        Set<LocalDate> dias = diaRepository.findByUsuarioId(usuarioId).stream().map(DiaComDeus::getData).collect(Collectors.toSet());
        SequenciaDias.Resultado seq = SequenciaDias.calcular(dias, hoje);
        List<JornadaBibliaDTO.Dia> semana = IntStream
            .rangeClosed(0, 6)
            .mapToObj(i -> hoje.minusDays(6L - i))
            .map(d -> new JornadaBibliaDTO.Dia(d, dias.contains(d)))
            .toList();

        double percentual = Math.round(lidosTotal * 1000.0 / CanonBiblico.TOTAL_CAPITULOS) / 10.0;
        return new JornadaBibliaDTO(
            lidosTotal,
            CanonBiblico.TOTAL_CAPITULOS,
            percentual,
            concluidos,
            new JornadaBibliaDTO.Sequencia(seq.atual(), seq.melhor(), seq.ativoHoje(), seq.protecaoUsada(), semana),
            livros
        );
    }

    private void validar(String livro, int capitulo) {
        if (!CanonBiblico.capituloValido(livro, capitulo)) {
            throw new BadRequestAlertException("Livro ou capítulo inválido", "jornada", "capituloinvalido");
        }
    }

    private void salvarLeitura(LeituraCapitulo leitura) {
        try {
            leituraRepository.save(leitura);
        } catch (DataIntegrityViolationException e) {
            // Dois toques rápidos no mesmo capítulo: o primeiro já gravou.
        }
    }

    private void registrarDia(Long usuarioId, LocalDate data, String origem) {
        if (!diaRepository.existsByUsuarioIdAndDataAndOrigem(usuarioId, data, origem)) {
            diaRepository.save(new DiaComDeus(usuarioId, data, origem));
        }
    }

    /** Se o usuário desmarcou o único capítulo lido naquele dia, o dia deixa de contar na sequência. */
    private void removerDiaSeVazio(Long usuarioId, LocalDate data) {
        Instant inicio = data.atStartOfDay(FUSO).toInstant();
        Instant fim = data.plusDays(1).atStartOfDay(FUSO).toInstant().minusNanos(1);
        if (leituraRepository.countByUsuarioIdAndLidoEmBetween(usuarioId, inicio, fim) == 0) {
            diaRepository.deleteByUsuarioIdAndDataAndOrigem(usuarioId, data, DiaComDeus.ORIGEM_BIBLIA);
        }
    }

    private static String chave(String livro, int capitulo) {
        return livro + ":" + capitulo;
    }

    LocalDate hoje() {
        return LocalDate.now(clock.withZone(FUSO));
    }

    private Instant agora() {
        return clock.instant();
    }
}
