package br.com.semear.service;

import static org.assertj.core.api.Assertions.assertThat;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;

class VagalumeLetraServiceTest {

    private final ObjectMapper mapper = new ObjectMapper();

    @Test
    void extraiLetraDeResultadoExato() throws Exception {
        var json = mapper.readTree(
            "{\"type\":\"exact\",\"art\":{\"name\":\"Aline Barros\"},\"mus\":[{\"name\":\"Ressuscita-me\",\"text\":\"Mestre, eu preciso de um milagre\\r\\nTransforma minha vida\"}]}"
        );
        assertThat(VagalumeLetraService.extrairLetra(json)).contains("Mestre, eu preciso de um milagre\nTransforma minha vida");
    }

    @Test
    void ignoraMusicaNaoEncontrada() throws Exception {
        assertThat(VagalumeLetraService.extrairLetra(mapper.readTree("{\"type\":\"song_notfound\"}"))).isEmpty();
        assertThat(VagalumeLetraService.extrairLetra(mapper.readTree("{\"type\":\"notfound\"}"))).isEmpty();
    }

    @Test
    void ignoraTextoVazio() throws Exception {
        assertThat(VagalumeLetraService.extrairLetra(mapper.readTree("{\"type\":\"aprox\",\"mus\":[{\"text\":\"  \"}]}"))).isEmpty();
    }

    @Test
    void semChaveFicaDesligado() {
        assertThat(new VagalumeLetraService(mapper).buscarLetra("Aline Barros", "Ressuscita-me")).isEmpty();
    }
}
