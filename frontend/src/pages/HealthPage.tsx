import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Database, RefreshCw, Server, XCircle } from 'lucide-react';
import { apiClient } from '../lib/api';
import type { ApiResponse, HealthData } from '../types/api';

export function HealthPage() {
  const [health, setHealth] = useState<HealthData | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const fetchHealth = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await apiClient.get<ApiResponse<HealthData>>('/health');
      if (response.data.success && response.data.data) {
        setHealth(response.data.data);
      } else {
        setError(response.data.error?.message || 'Phản hồi không hợp lệ từ Backend.');
      }
    } catch (err) {
      setHealth(null);
      setError(
        err instanceof Error
          ? `Không kết nối được tới Backend API (${err.message}).`
          : 'Không kết nối được tới Backend API.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchHealth();
  }, [fetchHealth]);

  const renderStatusCell = (status: string) => {
    const isUp = status === 'UP';
    return (
      <span
        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md type-sm font-semibold tabular-nums ${
          isUp
            ? 'bg-[var(--status-ok-bg)] text-[var(--status-ok-text)]'
            : 'bg-[var(--status-err-bg)] text-[var(--status-err-text)]'
        }`}
      >
        {isUp ? <CheckCircle2 className="w-3.5 h-3.5" /> : <XCircle className="w-3.5 h-3.5" />}
        {status}
      </span>
    );
  };

  return (
    <div className="p-4 sm:p-7 max-w-5xl mx-auto space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="type-heading font-bold text-[var(--text-primary)]">
            Trạng thái hạ tầng hệ thống
          </h1>
          <p className="type-body text-[var(--text-muted)] mt-1 max-w-[60ch]">
            Kiểm tra kết nối trực tiếp từ React tới Spring Boot API, PostgreSQL 16 và Redis 7.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void fetchHealth()}
          disabled={loading}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white type-sm font-semibold disabled:opacity-50 ui-transition cursor-pointer"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          <span>Kiểm tra lại</span>
        </button>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-[var(--status-err-bg)] border border-red-200 text-[var(--status-err-text)] type-body space-y-2">
          <p className="font-semibold">{error}</p>
          <p className="type-sm">
            Hãy đảm bảo bạn đã chạy{' '}
            <code className="px-1.5 py-0.5 bg-white/70 rounded">docker compose up -d</code>{' '}
            và{' '}
            <code className="px-1.5 py-0.5 bg-white/70 rounded">.\mvnw.cmd spring-boot:run</code>{' '}
            trong thư mục{' '}
            <code className="px-1.5 py-0.5 bg-white/70 rounded">backend/</code>.
          </p>
        </div>
      )}

      {health && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="p-5 bg-[var(--bg-surface)] rounded-xl border border-[var(--border-hairline)] space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-[var(--text-primary)] font-semibold type-body">
                <Server className="w-4 h-4 text-[var(--accent)]" />
                <span>Backend API</span>
              </div>
              {renderStatusCell(health.status)}
            </div>
            <p className="type-sm text-[var(--text-muted)]">{health.service}</p>
          </div>

          <div className="p-5 bg-[var(--bg-surface)] rounded-xl border border-[var(--border-hairline)] space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-[var(--text-primary)] font-semibold type-body">
                <Database className="w-4 h-4 text-[var(--accent)]" />
                <span>PostgreSQL 16</span>
              </div>
              {renderStatusCell(health.postgres.status)}
            </div>
            <p className="type-sm text-[var(--text-muted)] break-words">
              {health.postgres.message}
            </p>
          </div>

          <div className="p-5 bg-[var(--bg-surface)] rounded-xl border border-[var(--border-hairline)] space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-[var(--text-primary)] font-semibold type-body">
                <Database className="w-4 h-4 text-[var(--accent)]" />
                <span>Redis 7</span>
              </div>
              {renderStatusCell(health.redis.status)}
            </div>
            <p className="type-sm text-[var(--text-muted)] break-words">
              {health.redis.message}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
