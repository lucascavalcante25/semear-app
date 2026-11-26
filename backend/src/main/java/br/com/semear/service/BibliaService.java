package br.com.semear.service;

import br.com.semear.domain.BibliaCapitulo;
import br.com.semear.repository.BibliaCapituloRepository;
import br.com.semear.web.rest.errors.BadRequestAlertException;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;

/**
 * Serve o texto bíblico a partir do próprio banco.
 *
 * Na primeira leitura de um capítulo o texto é buscado na API aberta do HelloAO (bible.helloao.org,
 * sem limite de uso), convertido e guardado em {@code biblia_capitulo}. Daí em diante o capítulo sai
 * só do banco: o app não depende mais de serviço externo para ler a Bíblia.
 *
 * Só entram versões com licença que permite uso comercial (domínio público ou Creative Commons).
 */
@Service
public class BibliaService {

    private static final Logger LOG = LoggerFactory.getLogger(BibliaService.class);
    private static final String HELLOAO_BASE = "https://bible.helloao.org/api";

    public record Versao(String identifier, String name, String language, String language_code, String credito, String idFonte) {}

    public record Versiculo(String book_id, String book_name, int chapter, int verse, String text) {}

    public record Capitulo(String reference, String translation_id, String translation_name, String credito, List<Versiculo> verses) {}

    private record Livro(String usfm, String nome) {}

    public static final String VERSAO_PADRAO = "blivre";

    private static final Map<String, Versao> VERSOES = new LinkedHashMap<>();

    static {
        registrar(
            new Versao(
                "blivre",
                "Bíblia Livre",
                "Portuguese",
                "por",
                "Bíblia Livre (BLIVRE), © Diego Santos, Mario Sérgio e Marco Teles. Licença CC BY 4.0.",
                "por_blj"
            )
        );
        registrar(
            new Versao(
                "bpm",
                "Bíblia Portuguesa Mundial",
                "Portuguese",
                "por",
                "Bíblia Portuguesa Mundial (BPM). Domínio público.",
                "por_bsl"
            )
        );
        registrar(
            new Versao(
                "onbv",
                "Nova Bíblia Viva (Biblica® Open)",
                "Portuguese",
                "por",
                "Biblica® Open Nova Bíblia Viva™, © 2007, 2010 Biblica, Inc. Licença CC BY-SA 4.0.",
                "por_onbv"
            )
        );
    }

    private static void registrar(Versao versao) {
        VERSOES.put(versao.identifier(), versao);
    }

    /** Ids de livro usados pelo front (src/data/bible-books.ts) mapeados para o código USFM. */
    private static final Map<String, Livro> LIVROS = new LinkedHashMap<>();

    static {
        String[][] livros = {
            { "gn", "GEN", "Gênesis" },
            { "ex", "EXO", "Êxodo" },
            { "lv", "LEV", "Levítico" },
            { "nm", "NUM", "Números" },
            { "dt", "DEU", "Deuteronômio" },
            { "js", "JOS", "Josué" },
            { "jz", "JDG", "Juízes" },
            { "rt", "RUT", "Rute" },
            { "1sm", "1SA", "1 Samuel" },
            { "2sm", "2SA", "2 Samuel" },
            { "1rs", "1KI", "1 Reis" },
            { "2rs", "2KI", "2 Reis" },
            { "1cr", "1CH", "1 Crônicas" },
            { "2cr", "2CH", "2 Crônicas" },
            { "ed", "EZR", "Esdras" },
            { "ne", "NEH", "Neemias" },
            { "et", "EST", "Ester" },
            { "jo", "JOB", "Jó" },
            { "sl", "PSA", "Salmos" },
            { "pv", "PRO", "Provérbios" },
            { "ec", "ECC", "Eclesiastes" },
            { "ct", "SNG", "Cânticos" },
            { "is", "ISA", "Isaías" },
            { "jr", "JER", "Jeremias" },
            { "lm", "LAM", "Lamentações" },
            { "ez", "EZK", "Ezequiel" },
            { "dn", "DAN", "Daniel" },
            { "os", "HOS", "Oseias" },
            { "jl", "JOL", "Joel" },
            { "am", "AMO", "Amós" },
            { "ob", "OBA", "Obadias" },
            { "jn", "JON", "Jonas" },
            { "mq", "MIC", "Miqueias" },
            { "na", "NAM", "Naum" },
            { "hc", "HAB", "Habacuque" },
            { "sf", "ZEP", "Sofonias" },
            { "ag", "HAG", "Ageu" },
            { "zc", "ZEC", "Zacarias" },
            { "ml", "MAL", "Malaquias" },
            { "mt", "MAT", "Mateus" },
            { "mc", "MRK", "Marcos" },
            { "lc", "LUK", "Lucas" },
            { "jo2", "JHN", "João" },
            { "at", "ACT", "Atos" },
            { "rm", "ROM", "Romanos" },
            { "1co", "1CO", "1 Coríntios" },
            { "2co", "2CO", "2 Coríntios" },
            { "gl", "GAL", "Gálatas" },
            { "ef", "EPH", "Efésios" },
            { "fp", "PHP", "Filipenses" },
            { "cl", "COL", "Colossenses" },
            { "1ts", "1TH", "1 Tessalonicenses" },
            { "2ts", "2TH", "2 Tessalonicenses" },
            { "1tm", "1TI", "1 Timóteo" },
            { "2tm", "2TI", "2 Timóteo" },
            { "tt", "TIT", "Tito" },
            { "fm", "PHM", "Filemom" },
            { "hb", "HEB", "Hebreus" },
            { "tg", "JAS", "Tiago" },
            { "1pe", "1PE", "1 Pedro" },
            { "2pe", "2PE", "2 Pedro" },
            { "1jo", "1JN", "1 João" },
            { "2jo", "2JN", "2 João" },
            { "3jo", "3JN", "3 João" },
            { "jd", "JUD", "Judas" },
            { "ap", "REV", "Apocalipse" },
        };
        for (String[] l : livros) {
            LIVROS.put(l[0], new Livro(l[1], l[2]));
        }
    }

    private final BibliaCapituloRepository repository;
    private final ObjectMapper objectMapper;
    private final RestClient cliente;

    public BibliaService(BibliaCapituloRepository repository, ObjectMapper objectMapper) {
        this.repository = repository;
        this.objectMapper = objectMapper;
        this.cliente = RestClient.builder()
            .baseUrl(HELLOAO_BASE)
            .defaultHeader("User-Agent", "SemearApp/1.0 (https://github.com/lucascavalcante25/semear-app)")
            .build();
    }

    /** Nome em português do livro (ex.: "sl" -> "Salmos"), se o id for válido. */
    public Optional<String> nomeLivro(String livroId) {
        return Optional.ofNullable(LIVROS.get(livroId)).map(Livro::nome);
    }

    public List<Versao> listarVersoes() {
        return new ArrayList<>(VERSOES.values());
    }

    public Capitulo obterCapitulo(String versaoId, String livroId, int capitulo) {
        Versao versao = Optional.ofNullable(VERSOES.get(versaoId)).orElseThrow(() ->
            new BadRequestAlertException("Versão da Bíblia não disponível: " + versaoId, "biblia", "versaoinvalida")
        );
        Livro livro = Optional.ofNullable(LIVROS.get(livroId)).orElseThrow(() ->
            new BadRequestAlertException("Livro inválido: " + livroId, "biblia", "livroinvalido")
        );
        if (capitulo < 1 || capitulo > 150) {
            throw new BadRequestAlertException("Capítulo inválido", "biblia", "capituloinvalido");
        }

        Optional<BibliaCapitulo> salvo = repository.findFirstByVersaoAndLivroIdAndCapitulo(versaoId, livroId, capitulo);
        List<Versiculo> versiculos = salvo.isPresent()
            ? lerVersiculos(salvo.orElseThrow().getVersiculosJson())
            : buscarESalvar(versao, livroId, livro, capitulo);

        if (versiculos.isEmpty()) {
            throw new BadRequestAlertException("Capítulo não encontrado nesta versão", "biblia", "capitulonaoencontrado");
        }
        return new Capitulo(livro.nome() + " " + capitulo, versao.identifier(), versao.name(), versao.credito(), versiculos);
    }

    private List<Versiculo> buscarESalvar(Versao versao, String livroId, Livro livro, int capitulo) {
        List<Versiculo> versiculos = buscarNaFonte(versao, livroId, livro, capitulo);
        if (versiculos.isEmpty()) {
            return versiculos;
        }
        try {
            BibliaCapitulo entidade = new BibliaCapitulo();
            entidade.setVersao(versao.identifier());
            entidade.setLivroId(livroId);
            entidade.setCapitulo(capitulo);
            entidade.setLivroNome(livro.nome());
            entidade.setVersiculosJson(objectMapper.writeValueAsString(versiculos));
            entidade.setCriadoEm(Instant.now());
            repository.save(entidade);
        } catch (DataIntegrityViolationException e) {
            // Outra requisição salvou o mesmo capítulo ao mesmo tempo: tudo certo, o texto é o mesmo.
            LOG.debug("Capítulo {} {} {} já salvo por outra requisição", versao.identifier(), livroId, capitulo);
        } catch (Exception e) {
            LOG.warn("Não foi possível guardar o capítulo {} {} {}: {}", versao.identifier(), livroId, capitulo, e.getMessage());
        }
        return versiculos;
    }

    private List<Versiculo> buscarNaFonte(Versao versao, String livroId, Livro livro, int capitulo) {
        try {
            String corpo = cliente
                .get()
                .uri("/{versao}/{livro}/{capitulo}.json", versao.idFonte(), livro.usfm(), capitulo)
                .retrieve()
                .body(String.class);
            return converterHelloAo(corpo, livroId, livro.nome(), capitulo);
        } catch (Exception e) {
            LOG.warn("Falha ao buscar {} {} {} na fonte: {}", versao.identifier(), livroId, capitulo, e.getMessage());
            throw new BadRequestAlertException(
                "Não foi possível carregar este capítulo agora. Tente de novo em instantes.",
                "biblia",
                "fonteindisponivel"
            );
        }
    }

    /** Converte o JSON do HelloAO (chapter.content[] com itens "verse") em versículos de texto simples. */
    List<Versiculo> converterHelloAo(String json, String livroId, String livroNome, int capitulo) throws Exception {
        JsonNode conteudo = objectMapper.readTree(json).path("chapter").path("content");
        List<Versiculo> versiculos = new ArrayList<>();
        for (JsonNode item : conteudo) {
            if (!"verse".equals(item.path("type").asText())) {
                continue;
            }
            StringBuilder texto = new StringBuilder();
            for (JsonNode parte : item.path("content")) {
                String trecho = parte.isTextual() ? parte.asText() : parte.path("text").asText("");
                if (!trecho.isBlank()) {
                    if (texto.length() > 0) {
                        texto.append(' ');
                    }
                    texto.append(trecho.trim());
                }
            }
            String limpo = texto.toString().replaceAll("\\s+", " ").trim();
            if (!limpo.isEmpty()) {
                versiculos.add(new Versiculo(livroId, livroNome, capitulo, item.path("number").asInt(), limpo));
            }
        }
        return versiculos;
    }

    private List<Versiculo> lerVersiculos(String json) {
        try {
            return objectMapper.readValue(json, new TypeReference<List<Versiculo>>() {});
        } catch (Exception e) {
            LOG.warn("Capítulo salvo com JSON inválido, será ignorado: {}", e.getMessage());
            return List.of();
        }
    }
}
