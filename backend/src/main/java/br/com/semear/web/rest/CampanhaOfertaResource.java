package br.com.semear.web.rest;

import br.com.semear.service.CampanhaOfertaService;
import br.com.semear.service.dto.CampanhaOfertaDTO;
import jakarta.annotation.security.RolesAllowed;
import java.net.URI;
import java.util.List;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

/** Campanhas de oferta: todo membro vê; tesouraria e liderança mantêm. */
@RestController
@RequestMapping("/api/campanhas-oferta")
public class CampanhaOfertaResource {

    private final CampanhaOfertaService service;

    public CampanhaOfertaResource(CampanhaOfertaService service) {
        this.service = service;
    }

    @GetMapping("")
    public ResponseEntity<List<CampanhaOfertaDTO>> listar() {
        return ResponseEntity.ok(service.listar());
    }

    @PostMapping("")
    @RolesAllowed({ "ROLE_ADMIN", "ROLE_ADMIN_IGREJA", "ROLE_PASTOR", "ROLE_TESOURARIA" })
    public ResponseEntity<CampanhaOfertaDTO> criar(@RequestBody CampanhaOfertaDTO.Salvar dados) {
        CampanhaOfertaDTO criada = service.criar(dados);
        return ResponseEntity.created(URI.create("/api/campanhas-oferta/" + criada.id())).body(criada);
    }

    @PutMapping("/{id}")
    @RolesAllowed({ "ROLE_ADMIN", "ROLE_ADMIN_IGREJA", "ROLE_PASTOR", "ROLE_TESOURARIA" })
    public ResponseEntity<CampanhaOfertaDTO> atualizar(@PathVariable("id") Long id, @RequestBody CampanhaOfertaDTO.Salvar dados) {
        return ResponseEntity.ok(service.atualizar(id, dados));
    }

    @DeleteMapping("/{id}")
    @RolesAllowed({ "ROLE_ADMIN", "ROLE_ADMIN_IGREJA", "ROLE_PASTOR", "ROLE_TESOURARIA" })
    public ResponseEntity<Void> encerrar(@PathVariable("id") Long id) {
        service.encerrar(id);
        return ResponseEntity.noContent().build();
    }
}
