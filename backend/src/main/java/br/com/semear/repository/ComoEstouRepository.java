package br.com.semear.repository;

import br.com.semear.domain.ComoEstou;
import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface ComoEstouRepository extends JpaRepository<ComoEstou, Long> {
    Optional<ComoEstou> findByUsuarioIdAndData(Long usuarioId, LocalDate data);

    List<ComoEstou> findByIgrejaIdAndDataGreaterThanEqualAndHumorInAndAtendidoIsFalseOrderByDataDesc(
        Long igrejaId,
        LocalDate desde,
        Collection<ComoEstou.Humor> humores
    );
}
