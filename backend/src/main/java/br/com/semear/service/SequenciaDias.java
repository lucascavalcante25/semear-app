package br.com.semear.service;

import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.Collection;
import java.util.Set;
import java.util.TreeSet;

/**
 * Cálculo da sequência de dias com Deus.
 *
 * Regra da proteção: a sequência tolera no máximo um dia sem atividade a cada 7 dias.
 * Dois dias seguidos sem atividade, ou duas faltas a menos de 7 dias uma da outra, encerram a sequência.
 * O dia de hoje sem atividade ainda não conta como falta (o dia não terminou).
 */
public final class SequenciaDias {

    static final int JANELA_PROTECAO = 7;

    public record Resultado(int atual, int melhor, boolean ativoHoje, boolean protecaoUsada) {}

    private SequenciaDias() {}

    public static Resultado calcular(Collection<LocalDate> diasAtivos, LocalDate hoje) {
        TreeSet<LocalDate> dias = new TreeSet<>(diasAtivos);
        dias.removeIf(d -> d.isAfter(hoje));
        if (dias.isEmpty()) {
            return new Resultado(0, 0, false, false);
        }
        boolean ativoHoje = dias.contains(hoje);

        int atual = 0;
        LocalDate ultimaFalta = null;
        LocalDate cursor = ativoHoje ? hoje : hoje.minusDays(1);
        LocalDate primeiro = dias.first();
        while (!cursor.isBefore(primeiro)) {
            if (dias.contains(cursor)) {
                atual++;
            } else if (podeUsarProtecao(dias, cursor, ultimaFalta)) {
                ultimaFalta = cursor;
            } else {
                break;
            }
            cursor = cursor.minusDays(1);
        }
        boolean protecaoUsada = ultimaFalta != null && ChronoUnit.DAYS.between(ultimaFalta, hoje) < JANELA_PROTECAO;

        int melhor = Math.max(atual, melhorSequencia(dias));
        return new Resultado(atual, melhor, ativoHoje, protecaoUsada);
    }

    /** Falta perdoada só se o dia anterior teve atividade e não houve outra falta perdoada nos últimos 7 dias. */
    private static boolean podeUsarProtecao(Set<LocalDate> dias, LocalDate falta, LocalDate faltaMaisRecente) {
        if (!dias.contains(falta.minusDays(1))) {
            return false;
        }
        return faltaMaisRecente == null || ChronoUnit.DAYS.between(falta, faltaMaisRecente) >= JANELA_PROTECAO;
    }

    private static int melhorSequencia(TreeSet<LocalDate> dias) {
        int melhor = 0;
        int corrente = 0;
        LocalDate anterior = null;
        LocalDate ultimaFalta = null;
        for (LocalDate d : dias) {
            if (anterior == null) {
                corrente = 1;
            } else {
                long intervalo = ChronoUnit.DAYS.between(anterior, d);
                LocalDate falta = anterior.plusDays(1);
                if (intervalo == 1) {
                    corrente++;
                } else if (intervalo == 2 && (ultimaFalta == null || ChronoUnit.DAYS.between(ultimaFalta, falta) >= JANELA_PROTECAO)) {
                    corrente++;
                    ultimaFalta = falta;
                } else {
                    corrente = 1;
                    ultimaFalta = null;
                }
            }
            melhor = Math.max(melhor, corrente);
            anterior = d;
        }
        return melhor;
    }
}
