package br.com.semear.repository;

import br.com.semear.domain.DiaComDeus;
import java.time.LocalDate;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface DiaComDeusRepository extends JpaRepository<DiaComDeus, Long> {
    List<DiaComDeus> findByUsuarioId(Long usuarioId);

    boolean existsByUsuarioIdAndDataAndOrigem(Long usuarioId, LocalDate data, String origem);

    void deleteByUsuarioIdAndDataAndOrigem(Long usuarioId, LocalDate data, String origem);
}
