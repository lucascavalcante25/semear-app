package br.com.semear.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.time.Duration;
import java.util.Optional;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import org.springframework.web.util.UriComponentsBuilder;

/**
 * Letras pela API oficial do Vagalume (gratuita, exige chave cadastrada em vagalume.com.br).
 * Tem bom acervo de louvores nacionais. Sem chave configurada, fica desligada.
 */
@Service
public class VagalumeLetraService {

    private static final Logger log = LoggerFactory.getLogger(VagalumeLetraService.class);
    private static final String BASE = "https://api.vagalume.com.br/search.php";

    private final ObjectMapper objectMapper;
    private final RestClient client;

    @Value("${semear.letras.vagalume-api-key:}")
    private String apiKey;

    public VagalumeLetraService(ObjectMapper objectMapper) {
        this.objectMapper = objectMapper;
        SimpleClientHttpRequestFactory fabrica = new SimpleClientHttpRequestFactory();
        fabrica.setConnectTimeout(Duration.ofSeconds(4));
        fabrica.setReadTimeout(Duration.ofSeconds(6));
        this.client = RestClient.builder().requestFactory(fabrica).build();
    }

    public boolean ativo() {
        return apiKey != null && !apiKey.isBlank();
    }

    public Optional<String> buscarLetra(String artista, String titulo) {
        if (!ativo()) {
            return Optional.empty();
        }
        try {
            String uri = UriComponentsBuilder.fromUriString(BASE)
                .queryParam("art", artista)
                .queryParam("mus", titulo)
                .queryParam("apikey", apiKey)
                .encode()
                .toUriString();
            String corpo = client.get().uri(uri).retrieve().body(String.class);
            if (corpo == null || corpo.isBlank()) {
                return Optional.empty();
            }
            return extrairLetra(objectMapper.readTree(corpo));
        } catch (Exception e) {
            log.debug("Vagalume sem resultado para {} - {}: {}", artista, titulo, e.getMessage());
            return Optional.empty();
        }
    }

    /** Lê a resposta do search.php. Só aceita resultado "exact" ou "aprox" com texto. */
    static Optional<String> extrairLetra(JsonNode raiz) {
        String tipo = raiz.path("type").asText("");
        if (!"exact".equals(tipo) && !"aprox".equals(tipo)) {
            return Optional.empty();
        }
        JsonNode musicas = raiz.path("mus");
        if (!musicas.isArray() || musicas.isEmpty()) {
            return Optional.empty();
        }
        String texto = musicas.get(0).path("text").asText("").replace("\r\n", "\n").trim();
        return texto.isEmpty() ? Optional.empty() : Optional.of(texto);
    }
}
