package br.com.semear.repository;

import br.com.semear.domain.DesafioLeitura;
import java.time.LocalDate;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface DesafioLeituraRepository extends JpaRepository<DesafioLeitura, Long> {
    /** Desafios ativos que ainda não terminaram há mais de alguns dias (para mostrar o resultado). */
    List<DesafioLeitura> findByIgrejaIdAndAtivoIsTrueAndDataFimGreaterThanEqualOrderByDataInicioAsc(Long igrejaId, LocalDate fimApos);
}
