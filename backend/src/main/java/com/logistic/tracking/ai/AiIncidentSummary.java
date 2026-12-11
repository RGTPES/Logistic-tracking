package com.logistic.tracking.ai;

import com.logistic.tracking.ai.dto.IncidentSummaryPayload;
import com.logistic.tracking.user.User;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.Instant;
import java.util.Map;
import java.util.UUID;

@Entity
@Table(name = "ai_incident_summaries")
public class AiIncidentSummary {

    @Id
    @Column(name = "id", nullable = false, updatable = false)
    private UUID id;

    @Enumerated(EnumType.STRING)
    @Column(name = "scope_type", nullable = false, length = 20)
    private AiSummaryScopeType scopeType;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "scope_params", nullable = false, columnDefinition = "jsonb")
    private Map<String, Object> scopeParams;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "result_json", nullable = false, columnDefinition = "jsonb")
    private IncidentSummaryPayload resultJson;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "created_by", nullable = false)
    private User createdBy;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    public AiIncidentSummary() {
    }

    @PrePersist
    void prePersist() {
        if (this.id == null) {
            this.id = UUID.randomUUID();
        }
        if (this.createdAt == null) {
            this.createdAt = Instant.now();
        }
    }

    public UUID getId() {
        return id;
    }

    public void setId(UUID id) {
        this.id = id;
    }

    public AiSummaryScopeType getScopeType() {
        return scopeType;
    }

    public void setScopeType(AiSummaryScopeType scopeType) {
        this.scopeType = scopeType;
    }

    public Map<String, Object> getScopeParams() {
        return scopeParams;
    }

    public void setScopeParams(Map<String, Object> scopeParams) {
        this.scopeParams = scopeParams;
    }

    public IncidentSummaryPayload getResultJson() {
        return resultJson;
    }

    public void setResultJson(IncidentSummaryPayload resultJson) {
        this.resultJson = resultJson;
    }

    public User getCreatedBy() {
        return createdBy;
    }

    public void setCreatedBy(User createdBy) {
        this.createdBy = createdBy;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(Instant createdAt) {
        this.createdAt = createdAt;
    }
}
