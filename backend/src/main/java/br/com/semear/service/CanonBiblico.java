package br.com.semear.service;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

/**
 * Os 66 livros do cânon protestante, na ordem da Bíblia, com o total de capítulos.
 * Os ids são os mesmos usados no front e no {@link BibliaService} (ex.: "jo" = Jó, "jo2" = João).
 */
public final class CanonBiblico {

    public enum Testamento {
        ANTIGO,
        NOVO,
    }

    public record Livro(String id, String nome, Testamento testamento, int capitulos) {}

    private static final Map<String, Livro> LIVROS = new LinkedHashMap<>();

    static {
        Object[][] at = {
            { "gn", "Gênesis", 50 }, { "ex", "Êxodo", 40 }, { "lv", "Levítico", 27 }, { "nm", "Números", 36 },
            { "dt", "Deuteronômio", 34 }, { "js", "Josué", 24 }, { "jz", "Juízes", 21 }, { "rt", "Rute", 4 },
            { "1sm", "1 Samuel", 31 }, { "2sm", "2 Samuel", 24 }, { "1rs", "1 Reis", 22 }, { "2rs", "2 Reis", 25 },
            { "1cr", "1 Crônicas", 29 }, { "2cr", "2 Crônicas", 36 }, { "ed", "Esdras", 10 }, { "ne", "Neemias", 13 },
            { "et", "Ester", 10 }, { "jo", "Jó", 42 }, { "sl", "Salmos", 150 }, { "pv", "Provérbios", 31 },
            { "ec", "Eclesiastes", 12 }, { "ct", "Cânticos", 8 }, { "is", "Isaías", 66 }, { "jr", "Jeremias", 52 },
            { "lm", "Lamentações", 5 }, { "ez", "Ezequiel", 48 }, { "dn", "Daniel", 12 }, { "os", "Oseias", 14 },
            { "jl", "Joel", 3 }, { "am", "Amós", 9 }, { "ob", "Obadias", 1 }, { "jn", "Jonas", 4 },
            { "mq", "Miqueias", 7 }, { "na", "Naum", 3 }, { "hc", "Habacuque", 3 }, { "sf", "Sofonias", 3 },
            { "ag", "Ageu", 2 }, { "zc", "Zacarias", 14 }, { "ml", "Malaquias", 4 },
        };
        Object[][] nt = {
            { "mt", "Mateus", 28 }, { "mc", "Marcos", 16 }, { "lc", "Lucas", 24 }, { "jo2", "João", 21 },
            { "at", "Atos", 28 }, { "rm", "Romanos", 16 }, { "1co", "1 Coríntios", 16 }, { "2co", "2 Coríntios", 13 },
            { "gl", "Gálatas", 6 }, { "ef", "Efésios", 6 }, { "fp", "Filipenses", 4 }, { "cl", "Colossenses", 4 },
            { "1ts", "1 Tessalonicenses", 5 }, { "2ts", "2 Tessalonicenses", 3 }, { "1tm", "1 Timóteo", 6 },
            { "2tm", "2 Timóteo", 4 }, { "tt", "Tito", 3 }, { "fm", "Filemom", 1 }, { "hb", "Hebreus", 13 },
            { "tg", "Tiago", 5 }, { "1pe", "1 Pedro", 5 }, { "2pe", "2 Pedro", 3 }, { "1jo", "1 João", 5 },
            { "2jo", "2 João", 1 }, { "3jo", "3 João", 1 }, { "jd", "Judas", 1 }, { "ap", "Apocalipse", 22 },
        };
        for (Object[] l : at) {
            LIVROS.put((String) l[0], new Livro((String) l[0], (String) l[1], Testamento.ANTIGO, (Integer) l[2]));
        }
        for (Object[] l : nt) {
            LIVROS.put((String) l[0], new Livro((String) l[0], (String) l[1], Testamento.NOVO, (Integer) l[2]));
        }
    }

    public static final int TOTAL_CAPITULOS = LIVROS.values().stream().mapToInt(Livro::capitulos).sum();

    private CanonBiblico() {}

    public static List<Livro> livros() {
        return List.copyOf(LIVROS.values());
    }

    public static Optional<Livro> livro(String id) {
        return Optional.ofNullable(id == null ? null : LIVROS.get(id));
    }

    public static boolean capituloValido(String livroId, int capitulo) {
        return livro(livroId).map(l -> capitulo >= 1 && capitulo <= l.capitulos()).orElse(false);
    }
}
