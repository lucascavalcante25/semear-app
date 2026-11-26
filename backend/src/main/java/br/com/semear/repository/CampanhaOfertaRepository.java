package br.com.semear.repository;

import br.com.semear.domain.CampanhaOferta;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface CampanhaOfertaRepository extends JpaRepository<CampanhaOferta, Long> {
    List<CampanhaOferta> findByIgrejaIdAndAtivoIsTrueOrderByCriadoEmDesc(Long igrejaId);
}
