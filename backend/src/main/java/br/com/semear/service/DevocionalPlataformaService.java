package br.com.semear.service;

import br.com.semear.service.dto.DevocionalDTO;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.InputStream;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;
import java.util.stream.Collectors;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.core.io.Resource;
import org.springframework.core.io.support.PathMatchingResourcePatternResolver;
import org.springframework.stereotype.Service;

/**
 * Biblioteca anual de devocionais da plataforma (um por dia do ano).
 *
 * Os textos ficam versionados em {@code classpath:devocionais/plataforma-*.json}, com o
 * campo {@code dia} de 1 a 366 no calendário de um ano bissexto (25/12 = 360).
 * Se algum dia não tiver texto, a biblioteca é percorrida em ciclo, então
 * sempre existe um devocional, mesmo com a biblioteca incompleta.
 * O texto do versículo vem da Bíblia Livre pelo {@link BibliaService} (com cache em banco).
 */
@Service
public class DevocionalPlataformaService {

    private static final Logger LOG = LoggerFactory.getLogger(DevocionalPlataformaService.class);
    private static final String PADRAO_ARQUIVOS = "classpath*:devocionais/plataforma-*.json";
    public static final String ORIGEM = "PLATAFORMA";

    public record Entrada(int dia, String titulo, String livro, int capitulo, int versoInicio, int versoFim, String conteudo) {}

    private final BibliaService bibliaService;
    private final List<Entrada> entradas;
    private final Map<Integer, Entrada> porDia;
    private final Map<Integer, String> cacheVersiculo = new ConcurrentHashMap<>();

    public DevocionalPlataformaService(BibliaService bibliaService, ObjectMapper objectMapper) {
        this.bibliaService = bibliaService;
        this.entradas = carregar(objectMapper);
        this.porDia = entradas.stream().collect(Collectors.toMap(Entrada::dia, e -> e, (a, b) -> a));
        LOG.info("Biblioteca de devocionais da plataforma: {} textos", entradas.size());
    }

    private static List<Entrada> carregar(ObjectMapper objectMapper) {
        List<Entrada> lista = new ArrayList<>();
        try {
            Resource[] arquivos = new PathMatchingResourcePatternResolver().getResources(PADRAO_ARQUIVOS);
            for (Resource arquivo : arquivos) {
                try (InputStream in = arquivo.getInputStream()) {
                    lista.addAll(objectMapper.readValue(in, new TypeReference<List<Entrada>>() {}));
                }
            }
        } catch (Exception e) {
            LOG.error("Não foi possível carregar a biblioteca de devocionais: {}", e.getMessage());
        }
        lista.sort(Comparator.comparingInt(Entrada::dia));
        return List.copyOf(lista);
    }

    public int total() {
        return entradas.size();
    }

    /** Entrada do dia do ano; se faltar, usa a biblioteca em ciclo. */
    Optional<Entrada> entradaDoDia(LocalDate data) {
        if (entradas.isEmpty()) {
            return Optional.empty();
        }
        int dia = diaNoCalendarioFixo(data);
        Entrada exata = porDia.get(dia);
        return Optional.of(exata != null ? exata : entradas.get((dia - 1) % entradas.size()));
    }

    /**
     * Posição da data num calendário fixo de 366 dias (o de um ano bissexto),
     * para que 25/12 seja sempre o mesmo texto, com ou sem 29/02 no ano.
     */
    static int diaNoCalendarioFixo(LocalDate data) {
        return LocalDate.of(2024, data.getMonth(), data.getDayOfMonth()).getDayOfYear();
    }

    public Optional<DevocionalDTO> doDia(LocalDate data) {
        return entradaDoDia(data).map(e -> paraDto(e, data));
    }

    private DevocionalDTO paraDto(Entrada e, LocalDate data) {
        DevocionalDTO dto = new DevocionalDTO();
        dto.setTitulo(e.titulo());
        dto.setVersiculoBase(referencia(e));
        dto.setTextoVersiculo(versiculoComCache(e));
        dto.setConteudo(DevocionalTexto.normalizar(e.conteudo()));
        dto.setDataPublicacao(data);
        dto.setOrigem(ORIGEM);
        return dto;
    }

    String referencia(Entrada e) {
        String livro = bibliaService.nomeLivro(e.livro()).orElse(e.livro());
        String versos = e.versoInicio() == e.versoFim() ? String.valueOf(e.versoInicio()) : e.versoInicio() + "-" + e.versoFim();
        return livro + " " + e.capitulo() + ":" + versos;
    }

    private String versiculoComCache(Entrada e) {
        String emCache = cacheVersiculo.get(e.dia());
        if (emCache != null) {
            return emCache;
        }
        String texto = textoVersiculo(e);
        if (!texto.isEmpty()) {
            cacheVersiculo.put(e.dia(), texto);
        }
        return texto;
    }

    private String textoVersiculo(Entrada e) {
        try {
            return bibliaService
                .obterCapitulo(BibliaService.VERSAO_PADRAO, e.livro(), e.capitulo())
                .verses()
                .stream()
                .filter(v -> v.verse() >= e.versoInicio() && v.verse() <= e.versoFim())
                .map(BibliaService.Versiculo::text)
                .collect(Collectors.joining(" "))
                .trim();
        } catch (Exception ex) {
            LOG.warn("Versículo do devocional {} indisponível agora: {}", e.dia(), ex.getMessage());
            // Fica fora do cache: na próxima chamada tenta de novo.
            return "";
        }
    }
}
