import { useEffect, useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import type { Order } from '../../types/order';

interface ShipperFailReasonModalProps {
  order: Order | null;
  onClose: () => void;
  onConfirmFail: (orderId: string, reasonNote: string) => Promise<void>;
}

const FAIL_PRESETS = [
  'Khách không nghe máy',
  'Sai địa chỉ giao hàng',
  'Khách hẹn giao lại sau',
  'Lý do khác',
];

export function ShipperFailReasonModal({
  order,
  onClose,
  onConfirmFail,
}: ShipperFailReasonModalProps) {
  const [selectedPreset, setSelectedPreset] = useState(FAIL_PRESETS[0]);
  const [detailNote, setDetailNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!order) return;
    setSelectedPreset(FAIL_PRESETS[0]);
    setDetailNote('');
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

    const trimmedDetail = detailNote.trim();
    if (selectedPreset === 'Lý do khác' && !trimmedDetail) {
      setError('Vui lòng nhập ghi chú cụ thể khi chọn Lý do khác.');
      return;
    }

    const combinedNote = trimmedDetail
      ? `${selectedPreset}: ${trimmedDetail}`
      : selectedPreset;

    setSubmitting(true);
    try {
      await onConfirmFail(order.id, combinedNote);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể cập nhật trạng thái thất bại.');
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
        aria-labelledby="fail-modal-title"
        className="relative z-10 w-full sm:max-w-md bg-[var(--bg-surface)] rounded-t-2xl sm:rounded-xl border border-[var(--border-hairline)] shadow-xl overflow-hidden"
      >
        <div className="px-5 py-4 border-b border-[var(--border-hairline)] flex items-center justify-between gap-4">
          <div className="min-w-0">
            <h2 id="fail-modal-title" className="type-heading font-bold text-[var(--text-primary)]">
              Xác nhận giao thất bại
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

          <div className="space-y-2">
            <span className="block type-sm font-medium text-[var(--text-primary)]">
              Chọn nguyên nhân chính
            </span>
            <div className="grid grid-cols-1 gap-2">
              {FAIL_PRESETS.map((preset) => {
                const checked = selectedPreset === preset;
                return (
                  <label
                    key={preset}
                    className={`flex items-center gap-3 px-3.5 py-2.5 rounded-lg border type-body cursor-pointer ui-transition ${
                      checked
                        ? 'border-[var(--arch-red)] bg-[#FDE8EC]/50 text-[var(--text-primary)] font-semibold'
                        : 'border-[var(--border-hairline)] bg-white text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]/50'
                    }`}
                  >
                    <input
                      type="radio"
                      name="fail-preset"
                      value={preset}
                      checked={checked}
                      onChange={() => setSelectedPreset(preset)}
                      className="accent-[var(--arch-red)]"
                    />
                    <span>{preset}</span>
                  </label>
                );
              })}
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="fail-detail-note" className="block type-sm font-medium text-[var(--text-primary)]">
              Ghi chú thêm cho điều phối viên
            </label>
            <textarea
              id="fail-detail-note"
              rows={2}
              value={detailNote}
              onChange={(e) => setDetailNote(e.target.value)}
              placeholder="Ví dụ: Đã gọi 3 lần lúc 16:30 không nghe máy..."
              className="w-full px-3.5 py-2 rounded-lg border border-[var(--border-hairline)] type-body focus:outline-none focus:border-[var(--arch-red)] ui-transition"
            />
          </div>

          <div className="pt-3 border-t border-[var(--border-hairline)] flex items-center justify-end gap-3">
            <button
              type="button"
              disabled={submitting}
              onClick={onClose}
              className="px-4 py-2.5 rounded-lg type-body font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] ui-transition cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 rounded-lg bg-[var(--arch-red)] hover:bg-[#B81D43] text-white type-body font-semibold disabled:opacity-60 ui-transition cursor-pointer"
            >
              {submitting ? 'Đang cập nhật...' : 'Xác nhận giao thất bại'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
