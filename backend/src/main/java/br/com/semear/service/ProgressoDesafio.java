package br.com.semear.service;

import br.com.semear.domain.LeituraCapitulo;
import java.time.Instant;
import java.util.Collection;
import java.util.HashMap;
import java.util.HashSet;
import java.util.Map;
import java.util.Set;

/**
 * Progresso de um desafio: conta só capítulos dos livros do desafio lidos dentro do período,
 * por participante, sem repetir capítulo.
 */
public final class ProgressoDesafio {

    public record Resultado(Map<Long, Integer> capitulosPorUsuario, int concluidos, int capitulosLidos, double percentualColetivo) {
        public int capitulosDe(Long usuarioId) {
            return capitulosPorUsuario.getOrDefault(usuarioId, 0);
        }
    }

    private ProgressoDesafio() {}

    public static Resultado calcular(
        Collection<Long> participantes,
        Set<String> livros,
        int totalCapitulos,
        Collection<LeituraCapitulo> leituras,
        Instant inicio,
        Instant fimExclusivo
    ) {
        Set<Long> quem = new HashSet<>(participantes);
        Map<Long, Set<String>> lidos = new HashMap<>();
        for (LeituraCapitulo l : leituras) {
            boolean noPeriodo = !l.getLidoEm().isBefore(inicio) && l.getLidoEm().isBefore(fimExclusivo);
            if (quem.contains(l.getUsuarioId()) && livros.contains(l.getLivroId()) && noPeriodo) {
                lidos.computeIfAbsent(l.getUsuarioId(), k -> new HashSet<>()).add(l.getLivroId() + ":" + l.getCapitulo());
            }
        }
        Map<Long, Integer> porUsuario = new HashMap<>();
        int soma = 0;
        int concluidos = 0;
        for (Long u : quem) {
            int n = Math.min(totalCapitulos, lidos.getOrDefault(u, Set.of()).size());
            porUsuario.put(u, n);
            soma += n;
            if (totalCapitulos > 0 && n >= totalCapitulos) {
                concluidos++;
            }
        }
        double percentual = quem.isEmpty() || totalCapitulos == 0
            ? 0
            : Math.round(soma * 1000.0 / ((double) totalCapitulos * quem.size())) / 10.0;
        return new Resultado(porUsuario, concluidos, soma, percentual);
    }
}
