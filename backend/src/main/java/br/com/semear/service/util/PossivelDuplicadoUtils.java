package br.com.semear.service.util;

import java.text.Normalizer;
import java.time.LocalDate;
import java.util.Arrays;
import java.util.Locale;
import java.util.Objects;
import java.util.Set;
import java.util.stream.Collectors;

/**
 * Detecta pedido de acesso que provavelmente é de alguém já cadastrado
 * (ex.: a mesma pessoa cadastrada duas vezes com CPFs diferentes).
 */
public final class PossivelDuplicadoUtils {

    private static final Set<String> PARTICULAS = Set.of("de", "da", "do", "das", "dos", "e");

    private PossivelDuplicadoUtils() {}

    /** Nome normalizado em palavras: sem acento, minúsculo, sem "de/da/do". */
    static Set<String> palavras(String nome) {
        if (nome == null) return Set.of();
        String semAcento = Normalizer.normalize(nome, Normalizer.Form.NFD).replaceAll("\\p{M}", "");
        return Arrays.stream(semAcento.toLowerCase(Locale.ROOT).split("[^a-z0-9]+"))
            .filter(p -> p.length() > 1 && !PARTICULAS.contains(p))
            .collect(Collectors.toSet());
    }

    /** Mesmo primeiro nome e ao menos mais uma palavra em comum. */
    public static boolean nomesParecidos(String a, String b) {
        String primeiroA = primeiraPalavra(a);
        String primeiroB = primeiraPalavra(b);
        if (primeiroA == null || !primeiroA.equals(primeiroB)) return false;
        Set<String> comuns = palavras(a);
        comuns.retainAll(palavras(b));
        return comuns.size() >= 2;
    }

    public static boolean mesmoTelefone(String a, String b) {
        String da = a == null ? "" : a.replaceAll("\\D", "");
        String db = b == null ? "" : b.replaceAll("\\D", "");
        if (da.length() < 8 || db.length() < 8) return false;
        // Compara os 8 últimos dígitos: ignora DDI/DDD e o 9 extra.
        return da.substring(da.length() - 8).equals(db.substring(db.length() - 8));
    }

    /** Mesma data de nascimento com nome parecido, ou mesmo telefone. */
    public static boolean provavelDuplicado(
        String nomeA,
        LocalDate nascimentoA,
        String telefoneA,
        String nomeB,
        LocalDate nascimentoB,
        String telefoneB
    ) {
        boolean mesmoNascimento = nascimentoA != null && Objects.equals(nascimentoA, nascimentoB);
        return (mesmoNascimento && nomesParecidos(nomeA, nomeB)) || mesmoTelefone(telefoneA, telefoneB);
    }

    private static String primeiraPalavra(String nome) {
        if (nome == null) return null;
        String semAcento = Normalizer.normalize(nome.trim(), Normalizer.Form.NFD).replaceAll("\\p{M}", "");
        String[] partes = semAcento.toLowerCase(Locale.ROOT).split("[^a-z0-9]+");
        return partes.length == 0 || partes[0].isEmpty() ? null : partes[0];
    }
}
