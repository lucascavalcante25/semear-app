package br.com.semear.domain;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "desafio_participante")
public class DesafioParticipante {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "desafio_id", nullable = false)
    private Long desafioId;

    @Column(name = "usuario_id", nullable = false)
    private Long usuarioId;

    @Column(name = "entrou_em", nullable = false)
    private Instant entrouEm;

    public DesafioParticipante() {}

    public DesafioParticipante(Long desafioId, Long usuarioId, Instant entrouEm) {
        this.desafioId = desafioId;
        this.usuarioId = usuarioId;
        this.entrouEm = entrouEm;
    }

    public Long getId() { return id; }
    public Long getDesafioId() { return desafioId; }
    public Long getUsuarioId() { return usuarioId; }
    public Instant getEntrouEm() { return entrouEm; }
}
