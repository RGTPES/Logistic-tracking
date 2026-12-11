import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CheckCircle2, Clock, MapPin, Package, Search, ShieldCheck, Truck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { trackOrderPublic, type PublicTrackingResult } from '../services/trackingService';
import {
  ORDER_STATUS_COLORS,
  ORDER_STATUS_LABELS,
  type OrderStatus,
} from '../types/order';

const SAMPLE_CODES = [
  'LOG-20261209-0014',
  'LOG-20261209-0038',
  'LOG-20261209-0005',
];

const STEPPER_STEPS: { status: OrderStatus; label: string }[] = [
  { status: 'PENDING', label: 'Tiếp nhận' },
  { status: 'ASSIGNED', label: 'Đã gán tài xế' },
  { status: 'PICKED_UP', label: 'Đã lấy hàng' },
  { status: 'IN_TRANSIT', label: 'Đang giao' },
  { status: 'DELIVERED', label: 'Giao thành công' },
];

function getStepIndex(status: OrderStatus): number {
  const idx = STEPPER_STEPS.findIndex((s) => s.status === status);
  if (idx !== -1) return idx;
  if (status === 'FAILED' || status === 'RETURNED') return 3;
  return 0;
}

function formatDateTime(iso: string): string {
  try {
    return new Date(iso).toLocaleString('vi-VN', {
      hour: '2-digit',
      minute: '2-digit',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
  } catch {
    return iso;
  }
}

export function PublicTrackingPage() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialCode = searchParams.get('code') || '';
  const [codeInput, setCodeInput] = useState(initialCode);
  const [result, setResult] = useState<PublicTrackingResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const performLookup = useCallback(async (targetCode: string) => {
    const trimmed = targetCode.trim();
    if (!trimmed) return;
    setLoading(true);
    setError(null);
    try {
      const data = await trackOrderPublic(trimmed);
      setResult(data);
    } catch (err) {
      setResult(null);
      setError(err instanceof Error ? err.message : 'Không tra cứu được mã vận đơn.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (initialCode) {
      void performLookup(initialCode);
    }
  }, [initialCode, performLookup]);

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const trimmed = codeInput.trim();
    if (!trimmed) {
      setError('Vui lòng nhập mã vận đơn cần tra cứu.');
      setResult(null);
      return;
    }
    setSearchParams({ code: trimmed });
    void performLookup(trimmed);
  }

  function handleQuickSample(sample: string) {
    setCodeInput(sample);
    setSearchParams({ code: sample });
    void performLookup(sample);
  }

  const activeStepIdx = result ? getStepIndex(result.status) : -1;

  const content = (
    <div className="max-w-4xl mx-auto p-4 sm:p-7 space-y-6">
      {/* Search Stage */}
      <section className="arch-card p-6 sm:p-7 space-y-4">
        <div>
          <h1 className="type-heading font-bold text-[var(--text-primary)]">
            Tra cứu hành trình vận đơn
          </h1>
          <p className="type-body text-[var(--text-muted)] mt-1">
            Nhập mã vận đơn để xem trạng thái giao hàng hiện tại và lịch sử vận chuyển.
          </p>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={codeInput}
              onChange={(e) => setCodeInput(e.target.value)}
              placeholder="Ví dụ: LOG-20261209-0014"
              aria-label="Mã vận đơn"
              className="w-full pl-10 pr-4 py-2.5 rounded-lg border border-[var(--border-hairline)] type-body tabular-nums text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)] ui-transition"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="px-6 py-2.5 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white type-body font-semibold disabled:opacity-60 ui-transition cursor-pointer shrink-0"
          >
            {loading ? 'Đang tra cứu...' : 'Tra cứu'}
          </button>
        </form>

        <div className="flex flex-wrap items-center gap-2 pt-1">
          <span className="type-sm text-[var(--text-muted)]">Mã mẫu nhanh:</span>
          {SAMPLE_CODES.map((sample) => (
            <button
              key={sample}
              type="button"
              onClick={() => handleQuickSample(sample)}
              className="px-2.5 py-1 rounded border border-[var(--border-hairline)] bg-[var(--bg-header)] hover:bg-[var(--accent-soft)] hover:border-[var(--accent)] type-sm font-medium text-[var(--text-secondary)] hover:text-[var(--accent)] tabular-nums ui-transition cursor-pointer"
            >
              {sample}
            </button>
          ))}
        </div>
      </section>

      {error && (
        <div
          role="alert"
          className="p-4 rounded-xl bg-[var(--status-err-bg)] border border-red-200 text-[var(--status-err-text)] type-body"
        >
          {error}
        </div>
      )}

      {result && (
        <>
          {/* Summary & 5-Step Progress Stepper */}
          <section className="arch-card p-6 space-y-6">
            <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-[var(--border-hairline)]">
              <div>
                <p className="type-sm text-[var(--text-muted)]">Mã vận đơn</p>
                <h2 className="text-2xl font-bold text-[var(--text-primary)] tabular-nums mt-0.5">
                  {result.trackingCode}
                </h2>
                <p className="type-sm text-[var(--text-muted)] tabular-nums mt-1">
                  Cập nhật gần nhất: {formatDateTime(result.updatedAt)}
                </p>
              </div>

              <span
                className="inline-flex items-center px-3 py-1.5 rounded-md type-sm font-semibold"
                style={{
                  backgroundColor: ORDER_STATUS_COLORS[result.status].bg,
                  color: ORDER_STATUS_COLORS[result.status].text,
                }}
              >
                {ORDER_STATUS_LABELS[result.status]}
              </span>
            </div>

            {/* 5-step progress stepper */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              {STEPPER_STEPS.map((step, idx) => {
                const reached = idx <= activeStepIdx && result.status !== 'CANCELLED';
                const isFailureStop =
                  idx === 4 && (result.status === 'FAILED' || result.status === 'RETURNED');
                return (
                  <div
                    key={step.status}
                    className={`p-3 rounded-lg border ${
                      isFailureStop
                        ? 'border-red-200 bg-[var(--status-err-bg)]/60'
                        : reached
                          ? 'border-[var(--accent)]/40 bg-[var(--accent-soft)]/45'
                          : 'border-[var(--border-hairline)] bg-[var(--bg-header)]'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <CheckCircle2
                        className={`w-4 h-4 shrink-0 ${
                          isFailureStop
                            ? 'text-[var(--arch-red)]'
                            : reached
                              ? 'text-[var(--accent)]'
                              : 'text-slate-300'
                        }`}
                      />
                      <span
                        className={`type-sm font-semibold ${
                          isFailureStop
                            ? 'text-[var(--status-err-text)]'
                            : reached
                              ? 'text-[var(--text-primary)]'
                              : 'text-[var(--text-muted)]'
                        }`}
                      >
                        {isFailureStop ? ORDER_STATUS_LABELS[result.status] : step.label}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Masked PII Summary (FR-E3) */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-[var(--border-hairline)]">
              <div className="space-y-1">
                <p className="type-sm text-[var(--text-muted)] flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-[var(--arch-green)]" />
                  <span>Người nhận (đã che SĐT)</span>
                </p>
                <p className="type-body font-semibold text-[var(--text-primary)]">
                  {result.receiverName}
                </p>
                <p className="type-sm text-[var(--text-secondary)] tabular-nums">
                  {result.maskedPhone}
                </p>
              </div>

              <div className="space-y-1">
                <p className="type-sm text-[var(--text-muted)] flex items-center gap-1.5">
                  <MapPin className="w-4 h-4 text-[var(--accent)]" />
                  <span>Khu vực giao hàng</span>
                </p>
                <p className="type-body font-medium text-[var(--text-primary)]">
                  {result.maskedArea}
                </p>
              </div>

              <div className="space-y-1">
                <p className="type-sm text-[var(--text-muted)] flex items-center gap-1.5">
                  <Truck className="w-4 h-4 text-[var(--accent)]" />
                  <span>Thông tin kiện hàng</span>
                </p>
                <p className="type-body text-[var(--text-primary)] flex items-center gap-1.5">
                  <Package className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
                  <span>{result.itemDescription || 'Kiện hàng tiêu chuẩn'}</span>
                </p>
                {result.shipperName && (
                  <p className="type-sm text-[var(--text-muted)]">
                    Tài xế: {result.shipperName}
                  </p>
                )}
              </div>
            </div>
          </section>

          {/* Chronological Timeline */}
          <section className="arch-card p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="type-body font-bold text-[var(--text-primary)]">
                Chi tiết hành trình đơn hàng
              </h3>
              <span className="type-sm text-[var(--text-muted)] flex items-center gap-1 tabular-nums">
                <Clock className="w-4 h-4" />
                <span>{result.history.length} mốc</span>
              </span>
            </div>

            <ol className="relative pl-6 space-y-5 before:content-[''] before:absolute before:left-[7px] before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-200">
              {[...result.history].reverse().map((item) => {
                const ringColor = ORDER_STATUS_COLORS[item.toStatus].ring;
                return (
                  <li key={item.id} className="relative">
                    <span
                      aria-hidden="true"
                      className="absolute -left-6 top-1.5 w-4 h-4 rounded-full bg-white border-[3px]"
                      style={{ borderColor: ringColor }}
                    />
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <p className="type-body font-semibold text-[var(--text-primary)]">
                        {ORDER_STATUS_LABELS[item.toStatus]}
                      </p>
                      <span className="type-sm text-[var(--text-muted)] tabular-nums">
                        {formatDateTime(item.createdAt)}
                      </span>
                    </div>
                    {item.note && (
                      <p className="type-sm text-[var(--text-secondary)] mt-0.5">{item.note}</p>
                    )}
                  </li>
                );
              })}
            </ol>
          </section>
        </>
      )}
    </div>
  );

  if (user) {
    return content;
  }

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] flex flex-col">
      <header className="h-[60px] bg-[var(--bg-header)] arch-header-shadow border-b border-[var(--border-hairline)] px-4 sm:px-8 flex items-center justify-between">
        <Link to="/track" className="text-xl font-bold tracking-[-0.03em] text-[var(--text-primary)]">
          Vận Đơn
        </Link>
        <Link
          to="/login"
          className="px-4 py-1.5 rounded-md bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white type-sm font-semibold ui-transition"
        >
          Đăng nhập nội bộ
        </Link>
      </header>
      <main className="flex-1">{content}</main>
    </div>
  );
}
