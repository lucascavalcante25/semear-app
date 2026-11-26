package br.com.semear.web.rest;

import br.com.semear.domain.enumeration.NivelAcessoModulo;
import br.com.semear.service.JornadaBibliaService;
import br.com.semear.service.ModuleAccessService;
import br.com.semear.service.dto.JornadaBibliaDTO;
import java.util.List;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

/** Jornada da Bíblia do usuário logado. Sempre opera sobre o próprio usuário, nunca sobre outro. */
@RestController
@RequestMapping("/api/jornada")
public class JornadaBibliaResource {

    private final JornadaBibliaService jornadaService;
    private final ModuleAccessService moduleAccessService;

    public JornadaBibliaResource(JornadaBibliaService jornadaService, ModuleAccessService moduleAccessService) {
        this.jornadaService = jornadaService;
        this.moduleAccessService = moduleAccessService;
    }

    @GetMapping("")
    public ResponseEntity<JornadaBibliaDTO> obter() {
        moduleAccessService.assertModuleAccess("biblia", NivelAcessoModulo.READ);
        return ResponseEntity.ok(jornadaService.obter());
    }

    @PostMapping("/capitulos")
    public ResponseEntity<JornadaBibliaDTO> marcarCapitulo(@RequestBody JornadaBibliaDTO.MarcarCapitulo pedido) {
        moduleAccessService.assertModuleAccess("biblia", NivelAcessoModulo.READ);
        return ResponseEntity.ok(jornadaService.marcarCapitulo(pedido));
    }

    @PostMapping("/devocional")
    public ResponseEntity<JornadaBibliaDTO> registrarDevocional() {
        moduleAccessService.assertModuleAccess("devocionais", NivelAcessoModulo.READ);
        return ResponseEntity.ok(jornadaService.registrarDevocional());
    }

    @PostMapping("/importar")
    public ResponseEntity<JornadaBibliaDTO> importar(@RequestBody List<JornadaBibliaDTO.LeituraImportada> leituras) {
        moduleAccessService.assertModuleAccess("biblia", NivelAcessoModulo.READ);
        return ResponseEntity.ok(jornadaService.importar(leituras));
    }
}
