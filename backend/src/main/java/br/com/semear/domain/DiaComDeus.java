package br.com.semear.domain;

import jakarta.persistence.*;
import java.time.LocalDate;

/** Um dia em que o usuário teve atividade espiritual (leu capítulo, concluiu devocional). Base da sequência. */
@Entity
@Table(name = "dia_com_deus")
public class DiaComDeus {

    public static final String ORIGEM_BIBLIA = "BIBLIA";
    public static final String ORIGEM_DEVOCIONAL = "DEVOCIONAL";

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "usuario_id", nullable = false)
    private Long usuarioId;

    @Column(name = "data", nullable = false)
    private LocalDate data;

    @Column(name = "origem", nullable = false, length = 20)
    private String origem;

    public DiaComDeus() {}

    public DiaComDeus(Long usuarioId, LocalDate data, String origem) {
        this.usuarioId = usuarioId;
        this.data = data;
        this.origem = origem;
    }

    public Long getId() { return id; }
    public Long getUsuarioId() { return usuarioId; }
    public LocalDate getData() { return data; }
    public String getOrigem() { return origem; }
}
