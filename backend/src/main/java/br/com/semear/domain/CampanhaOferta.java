package br.com.semear.domain;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;

/** Campanha de oferta da igreja, com meta opcional. */
@Entity
@Table(name = "campanha_oferta")
public class CampanhaOferta {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "igreja_id", nullable = false)
    private Long igrejaId;

    @Column(name = "titulo", nullable = false, length = 120)
    private String titulo;

    @Column(name = "descricao", length = 500)
    private String descricao;

    @Column(name = "meta", precision = 12, scale = 2)
    private BigDecimal meta;

    @Column(name = "arrecadado", nullable = false, precision = 12, scale = 2)
    private BigDecimal arrecadado = BigDecimal.ZERO;

    @Column(name = "data_fim")
    private LocalDate dataFim;

    /** Identificador (txid) enviado no Pix; aparece no extrato da igreja. */
    @Column(name = "codigo", length = 25)
    private String codigo;

    @Column(name = "ativo", nullable = false)
    private Boolean ativo = true;

    @Column(name = "criado_em", nullable = false)
    private Instant criadoEm;

    @Column(name = "atualizado_em")
    private Instant atualizadoEm;

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public Long getIgrejaId() { return igrejaId; }
    public void setIgrejaId(Long igrejaId) { this.igrejaId = igrejaId; }
    public String getTitulo() { return titulo; }
    public void setTitulo(String titulo) { this.titulo = titulo; }
    public String getDescricao() { return descricao; }
    public void setDescricao(String descricao) { this.descricao = descricao; }
    public BigDecimal getMeta() { return meta; }
    public void setMeta(BigDecimal meta) { this.meta = meta; }
    public BigDecimal getArrecadado() { return arrecadado; }
    public void setArrecadado(BigDecimal arrecadado) { this.arrecadado = arrecadado; }
    public LocalDate getDataFim() { return dataFim; }
    public void setDataFim(LocalDate dataFim) { this.dataFim = dataFim; }
    public String getCodigo() { return codigo; }
    public void setCodigo(String codigo) { this.codigo = codigo; }
    public Boolean getAtivo() { return ativo; }
    public void setAtivo(Boolean ativo) { this.ativo = ativo; }
    public Instant getCriadoEm() { return criadoEm; }
    public void setCriadoEm(Instant criadoEm) { this.criadoEm = criadoEm; }
    public Instant getAtualizadoEm() { return atualizadoEm; }
    public void setAtualizadoEm(Instant atualizadoEm) { this.atualizadoEm = atualizadoEm; }
}
