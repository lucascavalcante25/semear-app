package br.com.semear.domain;

import jakarta.persistence.*;
import java.time.Instant;
import java.time.LocalDate;

/** Como o membro disse que está num dia. Dado sensível: só o próprio membro e a liderança pastoral leem. */
@Entity
@Table(name = "como_estou")
public class ComoEstou {

    public enum Humor {
        GRATO,
        BEM,
        CANSADO,
        TRISTE,
        QUERO_CONVERSAR;

        /** Estados que aparecem para a liderança pastoral. */
        public boolean pedeCuidado() {
            return this == TRISTE || this == QUERO_CONVERSAR;
        }
    }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "usuario_id", nullable = false)
    private Long usuarioId;

    @Column(name = "igreja_id", nullable = false)
    private Long igrejaId;

    @Column(name = "data", nullable = false)
    private LocalDate data;

    @Enumerated(EnumType.STRING)
    @Column(name = "humor", nullable = false, length = 20)
    private Humor humor;

    @Column(name = "comentario", length = 300)
    private String comentario;

    @Column(name = "atendido", nullable = false)
    private Boolean atendido = false;

    @Column(name = "atendido_por_id")
    private Long atendidoPorId;

    @Column(name = "atualizado_em", nullable = false)
    private Instant atualizadoEm;

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public Long getUsuarioId() { return usuarioId; }
    public void setUsuarioId(Long usuarioId) { this.usuarioId = usuarioId; }
    public Long getIgrejaId() { return igrejaId; }
    public void setIgrejaId(Long igrejaId) { this.igrejaId = igrejaId; }
    public LocalDate getData() { return data; }
    public void setData(LocalDate data) { this.data = data; }
    public Humor getHumor() { return humor; }
    public void setHumor(Humor humor) { this.humor = humor; }
    public String getComentario() { return comentario; }
    public void setComentario(String comentario) { this.comentario = comentario; }
    public Boolean getAtendido() { return atendido; }
    public void setAtendido(Boolean atendido) { this.atendido = atendido; }
    public Long getAtendidoPorId() { return atendidoPorId; }
    public void setAtendidoPorId(Long atendidoPorId) { this.atendidoPorId = atendidoPorId; }
    public Instant getAtualizadoEm() { return atualizadoEm; }
    public void setAtualizadoEm(Instant atualizadoEm) { this.atualizadoEm = atualizadoEm; }
}
