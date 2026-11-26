package br.com.semear.domain;

import jakarta.persistence.*;
import java.time.Instant;

/** Capítulo da Bíblia marcado como lido por um usuário. */
@Entity
@Table(name = "leitura_capitulo")
public class LeituraCapitulo {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "usuario_id", nullable = false)
    private Long usuarioId;

    @Column(name = "igreja_id", nullable = false)
    private Long igrejaId;

    @Column(name = "livro_id", nullable = false, length = 10)
    private String livroId;

    @Column(name = "capitulo", nullable = false)
    private Integer capitulo;

    @Column(name = "lido_em", nullable = false)
    private Instant lidoEm;

    public LeituraCapitulo() {}

    public LeituraCapitulo(Long usuarioId, Long igrejaId, String livroId, Integer capitulo, Instant lidoEm) {
        this.usuarioId = usuarioId;
        this.igrejaId = igrejaId;
        this.livroId = livroId;
        this.capitulo = capitulo;
        this.lidoEm = lidoEm;
    }

    public Long getId() { return id; }
    public Long getUsuarioId() { return usuarioId; }
    public Long getIgrejaId() { return igrejaId; }
    public String getLivroId() { return livroId; }
    public Integer getCapitulo() { return capitulo; }
    public Instant getLidoEm() { return lidoEm; }
}
