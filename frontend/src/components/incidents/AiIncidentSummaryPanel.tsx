import { AlertTriangle, CheckCircle2, Sparkles } from 'lucide-react';
import type { IncidentSummaryResult } from '../../types/ai';

interface AiIncidentSummaryPanelProps {
  summary: IncidentSummaryResult | null;
  onClose?: () => void;
}

function formatDateTime(iso: string): string {
  try {
    return new Date(iso).toLocaleString('vi-VN', {
      hour: '2-digit',
      minute: '2-digit',
      day: '2-digit',
      month: '2-digit',
    });
  } catch {
    return iso;
  }
}

export function AiIncidentSummaryPanel({ summary, onClose }: AiIncidentSummaryPanelProps) {
  if (!summary) return null;

  return (
    <section
      aria-label="Báo cáo tóm tắt sự cố bằng Gemini AI"
      className="arch-card border-l-[4px] border-l-[var(--accent)] p-5 sm:p-6 space-y-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-[var(--border-hairline)]">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-lg bg-[var(--accent-soft)] text-[var(--accent)] flex items-center justify-center shrink-0">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <h3 className="type-body font-bold text-[var(--text-primary)]">
              Tóm tắt sự cố từ Gemini AI ({summary.scopeLabel})
            </h3>
            <p className="type-sm text-[var(--text-muted)] tabular-nums">
              Phân tích {summary.totalIncidents} sự cố lúc {formatDateTime(summary.createdAt)}
            </p>
          </div>
        </div>

        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="type-sm font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            Ẩn báo cáo
          </button>
        )}
      </div>

      {/* Block 1: Overview */}
      <div className="p-4 rounded-lg bg-[var(--bg-header)] border border-[var(--border-hairline)]">
        <p className="type-body text-[var(--text-primary)]">{summary.overview}</p>
      </div>

      {summary.totalIncidents > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Block 2: Top Causes */}
          <div className="space-y-2.5">
            <h4 className="type-sm font-bold text-[var(--text-secondary)]">
              Nhóm nguyên nhân chính
            </h4>
            <ul className="space-y-2">
              {summary.topCauses.map((cause) => (
                <li
                  key={cause.category}
                  className="p-3 rounded-lg border border-[var(--border-hairline)] bg-white space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="type-sm font-semibold text-[var(--text-primary)]">
                      {cause.category}
                    </span>
                    <span className="type-sm font-bold text-[var(--accent)] tabular-nums">
                      {cause.count} ca
                    </span>
                  </div>
                  <p className="type-sm text-[var(--text-muted)]">{cause.summary}</p>
                </li>
              ))}
            </ul>
          </div>

          {/* Block 3: Critical Cases */}
          <div className="space-y-2.5">
            <h4 className="type-sm font-bold text-[var(--text-secondary)]">
              Ca cần ưu tiên xử lý
            </h4>
            {summary.criticalCases.length === 0 ? (
              <p className="type-sm text-[var(--text-muted)]">
                Không có ca mức độ cao nào đang chờ.
              </p>
            ) : (
              <ul className="space-y-2">
                {summary.criticalCases.map((item, idx) => (
                  <li
                    key={`${item.trackingCode}-${idx}`}
                    className="p-3 rounded-lg border border-red-200 bg-[#FDE8EC]/45 space-y-1"
                  >
                    <p className="type-sm font-bold text-[var(--arch-red)] tabular-nums flex items-center gap-1.5">
                      <AlertTriangle className="w-4 h-4 shrink-0" />
                      <span>{item.trackingCode}</span>
                    </p>
                    <p className="type-sm text-[var(--text-primary)]">{item.reason}</p>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Block 4: Recommended Actions */}
          <div className="space-y-2.5">
            <h4 className="type-sm font-bold text-[var(--text-secondary)]">
              Hành động đề xuất
            </h4>
            <ul className="space-y-2">
              {summary.recommendedActions.map((action, idx) => (
                <li
                  key={idx}
                  className="p-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--status-ok-bg)]/45 flex items-start gap-2"
                >
                  <CheckCircle2 className="w-4 h-4 text-[var(--status-ok-text)] mt-0.5 shrink-0" />
                  <span className="type-sm text-[var(--text-primary)]">{action}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </section>
  );
}
