import { useEffect, useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import type { UserRole } from '../../types/auth';
import {
  INCIDENT_SEVERITY_LABELS,
  INCIDENT_TYPE_LABELS,
  type CreateIncidentRequest,
  type IncidentSeverity,
  type IncidentType,
} from '../../types/incident';
import type { Order } from '../../types/order';
import { canTransition } from '../../utils/orderStateMachine';

interface ReportIncidentModalProps {
  order: Order | null;
  actorRole: UserRole;
  onClose: () => void;
  onSubmit: (payload: CreateIncidentRequest) => Promise<void>;
}

const INCIDENT_TYPES: IncidentType[] = [
  'CUSTOMER_UNREACHABLE',
  'WRONG_ADDRESS',
  'DAMAGED_GOODS',
  'VEHICLE_ISSUE',
  'WEATHER_TRAFFIC',
  'OTHER',
];

const SEVERITIES: IncidentSeverity[] = ['LOW', 'MEDIUM', 'HIGH'];

export function ReportIncidentModal({
  order,
  actorRole,
  onClose,
  onSubmit,
}: ReportIncidentModalProps) {
  const [incidentType, setIncidentType] = useState<IncidentType>('CUSTOMER_UNREACHABLE');
  const [severity, setSeverity] = useState<IncidentSeverity>('MEDIUM');
  const [description, setDescription] = useState('');
  const [markOrderFailed, setMarkOrderFailed] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const canMarkFailed = order ? canTransition(order.status, 'FAILED', actorRole) : false;

  useEffect(() => {
    if (!order) return;
    setIncidentType('CUSTOMER_UNREACHABLE');
    setSeverity('MEDIUM');
    setDescription('');
    setMarkOrderFailed(false);
    setError(null);
  }, [order]);

  useEffect(() => {
    if (!order) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !submitting) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [order, submitting, onClose]);

  if (!order) return null;

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!order) return;
    setError(null);

    if (!description.trim()) {
      setError('Vui lòng mô tả chi tiết sự cố đang gặp phải.');
      return;
    }

    setSubmitting(true);
    try {
      await onSubmit({
        orderId: order.id,
        incidentType,
        severity,
        description: description.trim(),
        markOrderFailed: canMarkFailed && markOrderFailed,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể gửi báo cáo sự cố.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div
        className="fixed inset-0 bg-slate-950/50"
        onClick={() => {
          if (!submitting) onClose();
        }}
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="report-incident-title"
        className="relative z-10 w-full sm:max-w-lg bg-[var(--bg-surface)] rounded-t-2xl sm:rounded-xl border border-[var(--border-hairline)] shadow-xl overflow-hidden"
      >
        <div className="px-5 py-4 border-b border-[var(--border-hairline)] flex items-center justify-between gap-4">
          <div className="min-w-0">
            <h2 id="report-incident-title" className="type-heading font-bold text-[var(--text-primary)]">
              Báo cáo sự cố giao hàng
            </h2>
            <p className="type-sm text-[var(--text-muted)] tabular-nums mt-0.5">
              Mã vận đơn: {order.trackingCode}
            </p>
          </div>
          <button
            type="button"
            aria-label="Đóng hộp thoại"
            disabled={submitting}
            onClick={onClose}
            className="p-1.5 rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] ui-transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="p-5 space-y-4">
          {error && (
            <div
              role="alert"
              className="p-3 rounded-lg bg-[var(--status-err-bg)] text-[var(--status-err-text)] type-sm"
            >
              {error}
            </div>
          )}

          <div className="space-y-1.5">
            <label htmlFor="inc-type" className="block type-sm font-medium text-[var(--text-primary)]">
              Loại sự cố
            </label>
            <select
              id="inc-type"
              value={incidentType}
              onChange={(e) => setIncidentType(e.target.value as IncidentType)}
              className="w-full px-3.5 py-2 rounded-lg border border-[var(--border-hairline)] bg-white type-body focus:outline-none focus:border-[var(--accent)]"
            >
              {INCIDENT_TYPES.map((t) => (
                <option key={t} value={t}>
                  {INCIDENT_TYPE_LABELS[t]}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <span className="block type-sm font-medium text-[var(--text-primary)]">
              Mức độ nghiêm trọng
            </span>
            <div
              role="radiogroup"
              aria-label="Mức độ nghiêm trọng"
              className="grid grid-cols-3 p-1 rounded-lg bg-[var(--bg-subtle)] border border-[var(--border-hairline)]"
            >
              {SEVERITIES.map((sev) => {
                const active = severity === sev;
                return (
                  <button
                    key={sev}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => setSeverity(sev)}
                    className={`py-2 px-3 rounded-md type-sm font-semibold ui-transition cursor-pointer ${
                      active
                        ? 'bg-white text-[var(--text-primary)] shadow-xs'
                        : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {INCIDENT_SEVERITY_LABELS[sev]}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="inc-desc" className="block type-sm font-medium text-[var(--text-primary)]">
              Mô tả chi tiết *
            </label>
            <textarea
              id="inc-desc"
              rows={3}
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Ghi rõ tình huống thực tế (VD: sai số nhà, hàng móp góc, khách hẹn giờ khác)..."
              className="w-full px-3.5 py-2 rounded-lg border border-[var(--border-hairline)] type-body focus:outline-none focus:border-[var(--accent)] ui-transition"
            />
          </div>

          {canMarkFailed && (
            <label className="flex items-start gap-2.5 p-3 rounded-lg bg-[#FDE8EC]/50 border border-red-200 cursor-pointer">
              <input
                type="checkbox"
                checked={markOrderFailed}
                onChange={(e) => setMarkOrderFailed(e.target.checked)}
                className="mt-1 accent-[var(--arch-red)]"
              />
              <span className="type-sm text-[var(--text-primary)]">
                Đồng thời chuyển trạng thái đơn hàng sang Giao thất bại (FAILED) để điều phối viên xử lý giao lại.
              </span>
            </label>
          )}

          <div className="pt-3 border-t border-[var(--border-hairline)] flex items-center justify-end gap-3">
            <button
              type="button"
              disabled={submitting}
              onClick={onClose}
              className="px-4 py-2 rounded-lg type-body font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] ui-transition cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2 rounded-lg bg-[var(--arch-red)] hover:bg-[#B81D43] text-white type-body font-semibold disabled:opacity-60 ui-transition cursor-pointer"
            >
              {submitting ? 'Đang gửi...' : 'Gửi báo cáo sự cố'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
