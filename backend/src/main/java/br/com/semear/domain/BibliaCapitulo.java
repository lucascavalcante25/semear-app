package br.com.semear.domain;

import jakarta.persistence.*;
import java.io.Serializable;
import java.time.Instant;

/**
 * Capítulo bíblico já convertido para o formato do app, guardado para não depender de API externa.
 */
@Entity
@Table(name = "biblia_capitulo")
public class BibliaCapitulo implements Serializable {

    private static final long serialVersionUID = 1L;

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "versao", nullable = false, length = 20)
    private String versao;

    @Column(name = "livro_id", nullable = false, length = 10)
    private String livroId;

    @Column(name = "capitulo", nullable = false)
    private Integer capitulo;

    @Column(name = "livro_nome", nullable = false, length = 100)
    private String livroNome;

    @Column(name = "versiculos_json", nullable = false, columnDefinition = "text")
    private String versiculosJson;

    @Column(name = "criado_em", nullable = false)
    private Instant criadoEm;

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public String getVersao() {
        return versao;
    }

    public void setVersao(String versao) {
        this.versao = versao;
    }

    public String getLivroId() {
        return livroId;
    }

    public void setLivroId(String livroId) {
        this.livroId = livroId;
    }

    public Integer getCapitulo() {
        return capitulo;
    }

    public void setCapitulo(Integer capitulo) {
        this.capitulo = capitulo;
    }

    public String getLivroNome() {
        return livroNome;
    }

    public void setLivroNome(String livroNome) {
        this.livroNome = livroNome;
    }

    public String getVersiculosJson() {
        return versiculosJson;
    }

    public void setVersiculosJson(String versiculosJson) {
        this.versiculosJson = versiculosJson;
    }

    public Instant getCriadoEm() {
        return criadoEm;
    }

    public void setCriadoEm(Instant criadoEm) {
        this.criadoEm = criadoEm;
    }
}
