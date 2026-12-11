package com.logistic.tracking.ai;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface AiIncidentSummaryRepository extends JpaRepository<AiIncidentSummary, UUID> {

    List<AiIncidentSummary> findTop20ByOrderByCreatedAtDesc();
}
