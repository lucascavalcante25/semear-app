package br.com.semear.web.rest;

import br.com.semear.service.BibliaService;
import java.util.List;
import java.util.concurrent.TimeUnit;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Texto bíblico servido pelo próprio back-end (ver {@link BibliaService}).
 */
@RestController
@RequestMapping("/api/biblia")
public class BibliaResource {

    private final BibliaService bibliaService;

    public BibliaResource(BibliaService bibliaService) {
        this.bibliaService = bibliaService;
    }

    @GetMapping("/versoes")
    public List<BibliaService.Versao> listarVersoes() {
        return bibliaService.listarVersoes();
    }

    @GetMapping("/{versao}/{livro}/{capitulo}")
    public ResponseEntity<BibliaService.Capitulo> obterCapitulo(
        @PathVariable("versao") String versao,
        @PathVariable("livro") String livro,
        @PathVariable("capitulo") int capitulo
    ) {
        // O texto bíblico não muda: o navegador pode guardar por 30 dias.
        return ResponseEntity.ok()
            .cacheControl(CacheControl.maxAge(30, TimeUnit.DAYS).cachePrivate())
            .body(bibliaService.obterCapitulo(versao, livro, capitulo));
    }
}
