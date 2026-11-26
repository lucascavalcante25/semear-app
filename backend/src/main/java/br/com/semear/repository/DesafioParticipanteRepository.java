package br.com.semear.repository;

import br.com.semear.domain.DesafioParticipante;
import java.util.Collection;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface DesafioParticipanteRepository extends JpaRepository<DesafioParticipante, Long> {
    List<DesafioParticipante> findByDesafioIdIn(Collection<Long> desafioIds);

    boolean existsByDesafioIdAndUsuarioId(Long desafioId, Long usuarioId);

    void deleteByDesafioIdAndUsuarioId(Long desafioId, Long usuarioId);
}
