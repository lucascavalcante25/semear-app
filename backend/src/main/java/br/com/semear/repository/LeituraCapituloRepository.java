package br.com.semear.repository;

import br.com.semear.domain.LeituraCapitulo;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

@Repository
public interface LeituraCapituloRepository extends JpaRepository<LeituraCapitulo, Long> {
    List<LeituraCapitulo> findByUsuarioId(Long usuarioId);

    Optional<LeituraCapitulo> findByUsuarioIdAndLivroIdAndCapitulo(Long usuarioId, String livroId, Integer capitulo);

    long countByUsuarioIdAndLidoEmBetween(Long usuarioId, Instant inicio, Instant fim);

    /** Leituras dos participantes de um desafio, a partir de uma data, só nos livros do desafio. */
    @Query(
        "select l from LeituraCapitulo l where l.usuarioId in :usuarios and l.livroId in :livros and l.lidoEm >= :desde"
    )
    List<LeituraCapitulo> buscarParaDesafio(
        @Param("usuarios") List<Long> usuarios,
        @Param("livros") List<String> livros,
        @Param("desde") Instant desde
    );
}
