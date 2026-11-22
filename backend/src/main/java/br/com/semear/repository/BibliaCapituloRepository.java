package br.com.semear.repository;

import br.com.semear.domain.BibliaCapitulo;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface BibliaCapituloRepository extends JpaRepository<BibliaCapitulo, Long> {
    Optional<BibliaCapitulo> findFirstByVersaoAndLivroIdAndCapitulo(String versao, String livroId, Integer capitulo);
}
