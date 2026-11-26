package br.com.semear.web.rest;

import br.com.semear.service.ComoEstouService;
import br.com.semear.service.dto.ComoEstouDTO;
import jakarta.annotation.security.RolesAllowed;
import java.util.List;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

/** "Como você está hoje?": cada membro responde por si; só a liderança pastoral vê a lista de cuidado. */
@RestController
@RequestMapping("/api/como-estou")
public class ComoEstouResource {

    private final ComoEstouService service;

    public ComoEstouResource(ComoEstouService service) {
        this.service = service;
    }

    @GetMapping("/hoje")
    public ResponseEntity<ComoEstouDTO> hoje() {
        return service.hoje().map(ResponseEntity::ok).orElse(ResponseEntity.noContent().build());
    }

    @PutMapping("/hoje")
    public ResponseEntity<ComoEstouDTO> registrar(@RequestBody ComoEstouDTO.Registrar pedido) {
        return ResponseEntity.ok(service.registrar(pedido));
    }

    @GetMapping("/cuidado")
    @RolesAllowed({ "ROLE_ADMIN", "ROLE_ADMIN_IGREJA", "ROLE_PASTOR", "ROLE_COPASTOR" })
    public ResponseEntity<List<ComoEstouDTO.Cuidado>> listaDeCuidado() {
        return ResponseEntity.ok(service.listaDeCuidado());
    }

    @PostMapping("/cuidado/{id}/atendido")
    @RolesAllowed({ "ROLE_ADMIN", "ROLE_ADMIN_IGREJA", "ROLE_PASTOR", "ROLE_COPASTOR" })
    public ResponseEntity<Void> marcarAtendido(@PathVariable("id") Long id) {
        service.marcarAtendido(id);
        return ResponseEntity.noContent().build();
    }
}
