package br.com.semear.web.rest;

import br.com.semear.domain.enumeration.NivelAcessoModulo;
import br.com.semear.service.DesafioLeituraService;
import br.com.semear.service.ModuleAccessService;
import br.com.semear.service.dto.DesafioLeituraDTO;
import jakarta.annotation.security.RolesAllowed;
import java.net.URI;
import java.util.List;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

/** Desafios de leitura da igreja. Membros participam; a liderança cria e encerra. */
@RestController
@RequestMapping("/api/desafios")
public class DesafioLeituraResource {

    private final DesafioLeituraService desafioService;
    private final ModuleAccessService moduleAccessService;

    public DesafioLeituraResource(DesafioLeituraService desafioService, ModuleAccessService moduleAccessService) {
        this.desafioService = desafioService;
        this.moduleAccessService = moduleAccessService;
    }

    @GetMapping("")
    public ResponseEntity<List<DesafioLeituraDTO>> listar() {
        moduleAccessService.assertModuleAccess("biblia", NivelAcessoModulo.READ);
        return ResponseEntity.ok(desafioService.listar());
    }

    @PostMapping("")
    @RolesAllowed({ "ROLE_ADMIN", "ROLE_ADMIN_IGREJA", "ROLE_PASTOR", "ROLE_COPASTOR", "ROLE_LIDER" })
    public ResponseEntity<DesafioLeituraDTO> criar(@RequestBody DesafioLeituraDTO.Criar pedido) {
        moduleAccessService.assertModuleAccess("biblia", NivelAcessoModulo.READ);
        DesafioLeituraDTO criado = desafioService.criar(pedido);
        return ResponseEntity.created(URI.create("/api/desafios/" + criado.id())).body(criado);
    }

    @PostMapping("/{id}/participar")
    public ResponseEntity<DesafioLeituraDTO> participar(@PathVariable("id") Long id) {
        moduleAccessService.assertModuleAccess("biblia", NivelAcessoModulo.READ);
        return ResponseEntity.ok(desafioService.participar(id));
    }

    @DeleteMapping("/{id}/participar")
    public ResponseEntity<DesafioLeituraDTO> sair(@PathVariable("id") Long id) {
        moduleAccessService.assertModuleAccess("biblia", NivelAcessoModulo.READ);
        return ResponseEntity.ok(desafioService.sair(id));
    }

    @DeleteMapping("/{id}")
    @RolesAllowed({ "ROLE_ADMIN", "ROLE_ADMIN_IGREJA", "ROLE_PASTOR", "ROLE_COPASTOR", "ROLE_LIDER" })
    public ResponseEntity<Void> encerrar(@PathVariable("id") Long id) {
        moduleAccessService.assertModuleAccess("biblia", NivelAcessoModulo.READ);
        desafioService.encerrar(id);
        return ResponseEntity.noContent().build();
    }
}
