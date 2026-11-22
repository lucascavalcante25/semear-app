package br.com.semear.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import br.com.semear.web.rest.errors.BadRequestAlertException;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.List;
import org.junit.jupiter.api.Test;

class BibliaServiceTest {

    private final BibliaService service = new BibliaService(null, new ObjectMapper());

    @Test
    void converteVersiculosDoHelloAoIgnorandoNotasEQuebras() throws Exception {
        String json = """
            {"chapter":{"number":15,"content":[
              {"type":"heading","content":["Título"]},
              {"type":"line_break"},
              {"type":"verse","number":1,"content":["A resposta suave", {"noteId":3}, {"text":"desvia o furor."}]},
              {"type":"verse","number":2,"content":["  A língua dos sábios  "]}
            ]}}
            """;

        List<BibliaService.Versiculo> versiculos = service.converterHelloAo(json, "pv", "Provérbios", 15);

        assertThat(versiculos).hasSize(2);
        assertThat(versiculos.get(0).verse()).isEqualTo(1);
        assertThat(versiculos.get(0).text()).isEqualTo("A resposta suave desvia o furor.");
        assertThat(versiculos.get(1).text()).isEqualTo("A língua dos sábios");
        assertThat(versiculos.get(1).book_name()).isEqualTo("Provérbios");
    }

    @Test
    void recusaVersaoForaDaLista() {
        assertThatThrownBy(() -> service.obterCapitulo("almeida", "pv", 15)).isInstanceOf(BadRequestAlertException.class);
    }

    @Test
    void recusaLivroInvalido() {
        assertThatThrownBy(() -> service.obterCapitulo("blivre", "xx", 1)).isInstanceOf(BadRequestAlertException.class);
    }

    @Test
    void listaSoVersoesComLicencaAberta() {
        assertThat(service.listarVersoes()).extracting(BibliaService.Versao::identifier).containsExactly("blivre", "bpm", "onbv");
    }
}
