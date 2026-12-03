package com.example.demo.analysis;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.util.List;
import java.util.Optional;

public interface AnalysisHistoryRepository extends JpaRepository<AnalysisHistory, Long> {
    List<AnalysisHistory> findByUserIdOrderByIdDesc(Long userId);
    Optional<AnalysisHistory> findByUserIdAndAnalysisId(Long userId, String analysisId);

    /** 보관 개수 정리용. 결과 JSON(LONGTEXT)은 읽지 않는다. */
    @Query("select h.id from AnalysisHistory h where h.user.id = :userId order by h.id desc")
    List<Long> findIdsNewestFirst(@Param("userId") Long userId);
}
