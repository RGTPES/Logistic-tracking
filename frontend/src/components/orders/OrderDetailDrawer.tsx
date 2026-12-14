import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { AlertTriangle, Clock, MapPin, Package, Phone, Sparkles, Truck, User, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { summarizeIncidents } from '../../services/aiService';
import { createIncident, listIncidentsByOrder } from '../../services/incidentService';
import { getOrderById } from '../../services/orderService';
import { listShippers } from '../../services/shipperService';
import type { IncidentSummaryResult } from '../../types/ai';
import {
  INCIDENT_STATUS_COLORS,
  INCIDENT_STATUS_LABELS,
  INCIDENT_TYPE_LABELS,
  type CreateIncidentRequest,
  type Incident,
} from '../../types/incident';
import {
  ORDER_STATUS_COLORS,
  ORDER_STATUS_LABELS,
  type Order,
  type OrderStatus,
} from '../../types/order';
import { SHIPPER_STATUS_LABELS, type Shipper } from '../../types/shipper';
import { getAreaMatchLevel, sortShippersByAreaMatch } from '../../utils/shipperAreaMatch';
import {
  MAX_FAILED_ATTEMPTS_BEFORE_RETURN,
  canAssignShipper,
  canReturnOrder,
  getAllowedNextStatuses,
} from '../../utils/orderStateMachine';
import { AiIncidentSummaryPanel } from '../incidents/AiIncidentSummaryPanel';
import { ReportIncidentModal } from '../incidents/ReportIncidentModal';

interface OrderDetailDrawerProps {
  order: Order | null;
  onClose: () => void;
  onAssignShipper: (
    orderId: string,
    shipper: { id: string; fullName: string; phone: string },
    note: string,
  ) => Promise<void>;
  onTransitionStatus: (
    orderId: string,
    toStatus: OrderStatus,
    note: string,
    options?: { explicitReject?: boolean },
  ) => Promise<void>;
  onOrderUpdated?: (updated: Order) => void;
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

function formatFullAddress(order: Order): string {
  return [order.receiverAddress, order.ward, order.district, order.city]
    .filter((part) => part && part.trim().length > 0)
    .join(', ');
}

function formatCurrencyVnd(amount: number): string {
  if (amount <= 0) return '0 đ (Không thu hộ)';
  return `${amount.toLocaleString('vi-VN')} đ`;
}

export function OrderDetailDrawer({
  order,
  onClose,
  onAssignShipper,
  onTransitionStatus,
  onOrderUpdated,
}: OrderDetailDrawerProps) {
  const { user } = useAuth();
  const [shippers, setShippers] = useState<Shipper[]>([]);
  const [selectedShipperId, setSelectedShipperId] = useState('');
  const [assignNote, setAssignNote] = useState('');
  const [assigning, setAssigning] = useState(false);

  const [nextStatus, setNextStatus] = useState<OrderStatus | ''>('');
  const [statusNote, setStatusNote] = useState('');
  const [explicitReject, setExplicitReject] = useState(false);
  const [transitioning, setTransitioning] = useState(false);

  const [actionError, setActionError] = useState<string | null>(null);

  const [orderIncidents, setOrderIncidents] = useState<Incident[]>([]);
  const [reportOpen, setReportOpen] = useState(false);
  const [orderAiSummary, setOrderAiSummary] = useState<IncidentSummaryResult | null>(null);
  const [summarizingOrder, setSummarizingOrder] = useState(false);

  const allowAssign = order ? canAssignShipper(order.status) : false;

  const nonAssignNextStatuses = useMemo(() => {
    if (!order) return [];
    return getAllowedNextStatuses(order.status, 'ADMIN').filter((st) => st !== 'ASSIGNED');
  }, [order]);

  useEffect(() => {
    if (!order) return;
    setActionError(null);
    setAssignNote('');
    setStatusNote('');
    setExplicitReject(false);
    setSelectedShipperId(order.shipperId || '');
    setNextStatus(nonAssignNextStatuses[0] ?? '');
    setOrderAiSummary(null);

    let active = true;
    listIncidentsByOrder(order.id)
      .then((list) => {
        if (active) setOrderIncidents(list);
      })
      .catch(() => {
        if (active) setOrderIncidents([]);
      });
    return () => {
      active = false;
    };
  }, [order, nonAssignNextStatuses]);

  useEffect(() => {
    if (!order || !allowAssign) return;
    let active = true;
    listShippers()
      .then((list) => {
        if (!active) return;
        const activeShippers = sortShippersByAreaMatch(
          list.filter((s) => s.isActive),
          { district: order.district, city: order.city },
        );
        setShippers(activeShippers);
        if (!order.shipperId && activeShippers.length > 0) {
          setSelectedShipperId(activeShippers[0].id);
        }
      })
      .catch(() => {
        // Keep current shipper list if load fails
      });
    return () => {
      active = false;
    };
  }, [order, allowAssign]);

  useEffect(() => {
    if (!order) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !assigning && !transitioning) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [order, assigning, transitioning, onClose]);

  if (!order) return null;

  const statusStyle = ORDER_STATUS_COLORS[order.status];
  const selectedShipper = shippers.find((s) => s.id === selectedShipperId) ?? null;
  const selectedAreaMatch = selectedShipper
    ? getAreaMatchLevel({ district: order.district, city: order.city }, selectedShipper.currentArea)
    : 'UNKNOWN';
  const orderAreaLabel =
    [order.district, order.city].filter((part) => part && part.trim().length > 0).join(', ') ||
    order.receiverAddress;
  const isReassignFromAssigned = order.status === 'ASSIGNED';
  const isSameShipperOnReassign = isReassignFromAssigned && selectedShipperId === order.shipperId;

  async function handleAssignSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!order) return;
    setActionError(null);

    const picked = shippers.find((s) => s.id === selectedShipperId);
    if (!picked) {
      setActionError('Vui lòng chọn tài xế để phân công.');
      return;
    }
    if (order.status === 'ASSIGNED' && order.shipperId === picked.id) {
      setActionError('Vui lòng chọn một tài xế khác để đổi phân công.');
      return;
    }

    setAssigning(true);
    try {
      await onAssignShipper(
        order.id,
        { id: picked.id, fullName: picked.fullName, phone: picked.phone },
        assignNote,
      );
      setAssignNote('');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Không thể phân công tài xế.');
    } finally {
      setAssigning(false);
    }
  }

  async function handleTransitionSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!order || !nextStatus) return;
    setActionError(null);

    const isReturnBlocked =
      nextStatus === 'RETURNED' &&
      !canReturnOrder(order.deliveryAttempts ?? 0, explicitReject);
    if (isReturnBlocked) {
      setActionError(
        `Chưa đủ ${MAX_FAILED_ATTEMPTS_BEFORE_RETURN} lần giao thất bại (${order.deliveryAttempts ?? 0}/3). Vui lòng phân công giao lại hoặc xác nhận khách từ chối dứt khoát.`,
      );
      return;
    }

    setTransitioning(true);
    try {
      await onTransitionStatus(order.id, nextStatus, statusNote, {
        explicitReject: nextStatus === 'RETURNED' ? explicitReject : false,
      });
      setStatusNote('');
      setExplicitReject(false);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Không thể cập nhật trạng thái.');
    } finally {
      setTransitioning(false);
    }
  }

  async function handleReportIncident(payload: CreateIncidentRequest) {
    if (!order || !user) return;
    const created = await createIncident(payload, {
      fullName: user.fullName,
      role: user.role,
    });
    setOrderIncidents((prev) => [created, ...prev]);
    if (payload.markOrderFailed && onOrderUpdated) {
      const refreshed = await getOrderById(order.id);
      onOrderUpdated(refreshed);
    }
  }

  async function handleSummarizeOrderIncidents() {
    if (!order || orderIncidents.length === 0) return;
    setSummarizingOrder(true);
    setActionError(null);
    try {
      const summary = await summarizeIncidents({
        orderId: order.id,
        trackingCode: order.trackingCode,
        incidents: orderIncidents,
        scopeLabel: `Đơn ${order.trackingCode}`,
      });
      setOrderAiSummary(summary);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Không tóm tắt được sự cố đơn hàng.');
    } finally {
      setSummarizingOrder(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-slate-950/45"
        onClick={() => {
          if (!assigning && !transitioning) onClose();
        }}
      />

      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby="order-drawer-title"
        className="relative z-10 w-full max-w-2xl bg-[var(--bg-surface)] h-full border-l border-[var(--border-hairline)] flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-[var(--border-hairline)] flex items-center justify-between gap-4 bg-[var(--bg-header)]">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <h2
                id="order-drawer-title"
                className="type-heading font-bold text-[var(--text-primary)] tabular-nums"
              >
                {order.trackingCode}
              </h2>
              <span
                className="inline-flex items-center px-2.5 py-0.5 rounded-md type-sm font-semibold"
                style={{ backgroundColor: statusStyle.bg, color: statusStyle.text }}
              >
                {ORDER_STATUS_LABELS[order.status]}
              </span>
              {(order.deliveryAttempts > 0 || order.status === 'FAILED') && (
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-md type-sm font-semibold bg-[#FEF3C7] text-[#92400E] tabular-nums">
                  Thất bại: {order.deliveryAttempts}/{MAX_FAILED_ATTEMPTS_BEFORE_RETURN} lần
                </span>
              )}
            </div>
            <p className="type-sm text-[var(--text-muted)] mt-0.5 tabular-nums">
              Tạo lúc {formatDateTime(order.createdAt)} bởi {order.createdByName}
            </p>
          </div>

          <button
            type="button"
            aria-label="Đóng chi tiết đơn hàng"
            disabled={assigning || transitioning}
            onClick={onClose}
            className="p-1.5 rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] ui-transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {actionError && (
            <div
              role="alert"
              className="p-3.5 rounded-lg bg-[var(--status-err-bg)] text-[var(--status-err-text)] type-sm"
            >
              {actionError}
            </div>
          )}

          {/* Receiver & Package Information */}
          <section className="space-y-3 pb-5 border-b border-[var(--border-hairline)]">
            <h3 className="type-body font-bold text-[var(--text-primary)]">
              Thông tin đơn hàng và người nhận
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
              <div className="flex items-start gap-2.5">
                <User className="w-4 h-4 text-[var(--accent)] mt-1 shrink-0" />
                <div>
                  <p className="type-sm text-[var(--text-muted)]">Người nhận</p>
                  <p className="type-body font-semibold text-[var(--text-primary)]">
                    {order.receiverName}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <Phone className="w-4 h-4 text-[var(--accent)] mt-1 shrink-0" />
                <div>
                  <p className="type-sm text-[var(--text-muted)]">Số điện thoại</p>
                  <p className="type-body font-semibold text-[var(--text-primary)] tabular-nums">
                    {order.receiverPhone}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-2.5 sm:col-span-2">
                <MapPin className="w-4 h-4 text-[var(--accent)] mt-1 shrink-0" />
                <div>
                  <p className="type-sm text-[var(--text-muted)]">Địa chỉ giao</p>
                  <p className="type-body text-[var(--text-primary)]">
                    {formatFullAddress(order)}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <Package className="w-4 h-4 text-[var(--accent)] mt-1 shrink-0" />
                <div>
                  <p className="type-sm text-[var(--text-muted)]">Hàng hóa và thu hộ COD</p>
                  <p className="type-body text-[var(--text-primary)]">
                    {order.itemDescription || 'Chưa có mô tả hàng hóa'}
                  </p>
                  <p className="type-sm font-semibold text-[var(--accent)] tabular-nums mt-0.5">
                    COD: {formatCurrencyVnd(order.codAmount)}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <Truck className="w-4 h-4 text-[var(--accent)] mt-1 shrink-0" />
                <div>
                  <p className="type-sm text-[var(--text-muted)]">Tài xế phụ trách</p>
                  {order.shipperName ? (
                    <>
                      <p className="type-body font-semibold text-[var(--text-primary)]">
                        {order.shipperName}
                      </p>
                      <p className="type-sm text-[var(--text-muted)] tabular-nums">
                        {order.shipperPhone}
                      </p>
                    </>
                  ) : (
                    <p className="type-body text-[var(--text-muted)]">Chưa phân công</p>
                  )}
                </div>
              </div>

              {order.deliveryNote && (
                <div className="sm:col-span-2 p-3 rounded-lg bg-[var(--bg-subtle)]/70">
                  <p className="type-sm font-medium text-[var(--text-secondary)]">
                    Ghi chú giao hàng: {order.deliveryNote}
                  </p>
                </div>
              )}
            </div>
          </section>

          {/* Assign Shipper Panel (FR-C4) */}
          {allowAssign && (
            <section className="p-4 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)] space-y-3">
              <h3 className="type-body font-bold text-[var(--text-primary)]">
                {order.status === 'FAILED'
                  ? 'Phân công tài xế giao lại'
                  : isReassignFromAssigned
                    ? 'Đổi tài xế phụ trách (trước khi lấy hàng)'
                    : 'Phân công tài xế'}
              </h3>

              <form onSubmit={(e) => void handleAssignSubmit(e)} className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label
                      htmlFor="assign-shipper-select"
                      className="block type-sm font-medium text-[var(--text-secondary)]"
                    >
                      Chọn tài xế đang hoạt động
                    </label>
                    <select
                      id="assign-shipper-select"
                      value={selectedShipperId}
                      onChange={(e) => setSelectedShipperId(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-white type-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
                    >
                      {shippers.length === 0 ? (
                        <option value="">Không có tài xế khả dụng</option>
                      ) : (
                        shippers.map((s) => {
                          const match = getAreaMatchLevel(
                            { district: order.district, city: order.city },
                            s.currentArea,
                          );
                          return (
                            <option key={s.id} value={s.id}>
                              {s.fullName} ({SHIPPER_STATUS_LABELS[s.status]}, {s.currentArea})
                              {match === 'DISTRICT_MATCH' ? ' • [Đúng khu vực]' : ''}
                            </option>
                          );
                        })
                      )}
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label
                      htmlFor="assign-note-input"
                      className="block type-sm font-medium text-[var(--text-secondary)]"
                    >
                      Ghi chú phân công
                    </label>
                    <input
                      id="assign-note-input"
                      type="text"
                      value={assignNote}
                      onChange={(e) => setAssignNote(e.target.value)}
                      placeholder="Ví dụ: Giao trong buổi chiều"
                      className="w-full px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-white type-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
                    />
                  </div>
                </div>

                {selectedShipper && selectedAreaMatch === 'MISMATCH' && (
                  <div
                    role="status"
                    className="p-3 rounded-lg bg-[#FEF3C7]/75 border border-[#F7B924]/60 text-[#92400E] type-sm flex items-start gap-2"
                  >
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>
                      <strong>Cảnh báo lệch khu vực:</strong> Đơn giao tại {orderAreaLabel}, nhưng
                      tài xế {selectedShipper.fullName} đang phụ trách {selectedShipper.currentArea}.
                      Vẫn có thể xác nhận nếu bạn muốn điều tăng cường.
                    </span>
                  </div>
                )}

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={assigning || shippers.length === 0 || isSameShipperOnReassign}
                    className="px-4 py-2 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white type-sm font-semibold disabled:opacity-60 ui-transition cursor-pointer"
                  >
                    {assigning
                      ? 'Đang phân công...'
                      : order.status === 'FAILED'
                        ? 'Xác nhận giao lại'
                        : isReassignFromAssigned
                          ? 'Xác nhận đổi tài xế'
                          : 'Xác nhận phân công'}
                  </button>
                </div>
              </form>
            </section>
          )}

          {/* State Machine Transition Panel (FR-C5) */}
          <section className="p-4 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)] space-y-3">
            <h3 className="type-body font-bold text-[var(--text-primary)]">
              Cập nhật trạng thái đơn hàng
            </h3>

            {nonAssignNextStatuses.length === 0 ? (
              <p className="type-sm text-[var(--text-muted)]">
                {allowAssign
                  ? 'Đơn hàng này đang ở trạng thái Chờ phân công. Hãy chọn tài xế ở mục trên hoặc chuyển sang Đã hủy.'
                  : 'Đơn hàng đã ở trạng thái kết thúc, không thể chuyển tiếp.'}
              </p>
            ) : (
              <form onSubmit={(e) => void handleTransitionSubmit(e)} className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label
                      htmlFor="next-status-select"
                      className="block type-sm font-medium text-[var(--text-secondary)]"
                    >
                      Trạng thái tiếp theo hợp lệ
                    </label>
                    <select
                      id="next-status-select"
                      value={nextStatus}
                      onChange={(e) => {
                        setNextStatus(e.target.value as OrderStatus);
                        setExplicitReject(false);
                      }}
                      className="w-full px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-white type-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
                    >
                      {nonAssignNextStatuses.map((st) => (
                        <option key={st} value={st}>
                          {ORDER_STATUS_LABELS[st]}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label
                      htmlFor="status-note-input"
                      className="block type-sm font-medium text-[var(--text-secondary)]"
                    >
                      Ghi chú cập nhật
                    </label>
                    <input
                      id="status-note-input"
                      type="text"
                      value={statusNote}
                      onChange={(e) => setStatusNote(e.target.value)}
                      placeholder="Lý do hoặc ghi chú bàn giao..."
                      className="w-full px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-white type-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
                    />
                  </div>
                </div>

                {order.status === 'FAILED' &&
                  nextStatus === 'RETURNED' &&
                  (order.deliveryAttempts ?? 0) < MAX_FAILED_ATTEMPTS_BEFORE_RETURN && (
                    <div className="p-3 rounded-lg bg-[#FEF3C7]/60 border border-[#F7B924]/50 space-y-2">
                      <p className="type-sm text-[#92400E] font-medium">
                        Quy tắc 3-Strike: Đơn mới giao thất bại {order.deliveryAttempts ?? 0}/
                        {MAX_FAILED_ATTEMPTS_BEFORE_RETURN} lần, hệ thống mặc định yêu cầu phân công giao lại.
                      </p>
                      <label className="flex items-start gap-2 type-sm text-[var(--text-primary)] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={explicitReject}
                          onChange={(e) => setExplicitReject(e.target.checked)}
                          className="mt-1 rounded border-[var(--border-hairline)] text-[var(--accent)]"
                        />
                        <span>Khách hàng từ chối nhận dứt khoát / Shop yêu cầu hoàn gấp</span>
                      </label>
                    </div>
                  )}

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={
                      transitioning ||
                      !nextStatus ||
                      (nextStatus === 'RETURNED' &&
                        !canReturnOrder(order.deliveryAttempts ?? 0, explicitReject))
                    }
                    className="px-4 py-2 rounded-lg bg-[var(--arch-dark)] hover:bg-slate-800 text-white type-sm font-semibold disabled:opacity-60 ui-transition cursor-pointer"
                  >
                    {transitioning ? 'Đang cập nhật...' : 'Cập nhật trạng thái'}
                  </button>
                </div>
              </form>
            )}
          </section>

          {/* Related Incidents + AI #2 Summary */}
          <section className="space-y-3 pt-2 border-t border-[var(--border-hairline)]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="type-body font-bold text-[var(--text-primary)] flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-[var(--arch-red)]" />
                <span>Sự cố liên quan ({orderIncidents.length})</span>
              </h3>

              <div className="flex items-center gap-2">
                {orderIncidents.length > 0 && (
                  <button
                    type="button"
                    disabled={summarizingOrder}
                    onClick={() => void handleSummarizeOrderIncidents()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[var(--accent-soft)] text-[var(--accent)] hover:bg-[#CCE8FF] type-sm font-semibold ui-transition cursor-pointer"
                  >
                    <Sparkles className="w-4 h-4" />
                    <span>{summarizingOrder ? 'Đang tóm tắt...' : 'Tóm tắt sự cố AI'}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setReportOpen(true)}
                  className="px-3 py-1.5 rounded-md border border-[var(--arch-red)] text-[var(--arch-red)] hover:bg-[#FDE8EC]/60 type-sm font-semibold ui-transition cursor-pointer"
                >
                  Báo cáo sự cố
                </button>
              </div>
            </div>

            {orderIncidents.length === 0 ? (
              <p className="type-sm text-[var(--text-muted)]">
                Đơn hàng này chưa ghi nhận sự cố nào.
              </p>
            ) : (
              <ul className="space-y-2">
                {orderIncidents.map((inc) => {
                  const stStyle = INCIDENT_STATUS_COLORS[inc.status];
                  return (
                    <li
                      key={inc.id}
                      className="p-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-header)] space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="type-sm font-semibold text-[var(--text-primary)]">
                          {INCIDENT_TYPE_LABELS[inc.incidentType]}
                        </span>
                        <span
                          className="px-2 py-0.5 rounded type-sm font-semibold"
                          style={{ backgroundColor: stStyle.bg, color: stStyle.text }}
                        >
                          {INCIDENT_STATUS_LABELS[inc.status]}
                        </span>
                      </div>
                      <p className="type-sm text-[var(--text-secondary)]">{inc.description}</p>
                      {inc.resolutionNote && (
                        <p className="type-sm text-[var(--status-ok-text)]">
                          Xử lý: {inc.resolutionNote}
                        </p>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}

            <AiIncidentSummaryPanel
              summary={orderAiSummary}
              onClose={() => setOrderAiSummary(null)}
            />
          </section>

          {/* Status History Timeline (FR-C6) */}
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="type-body font-bold text-[var(--text-primary)]">
                Lịch sử trạng thái vận chuyển
              </h3>
              <span className="type-sm text-[var(--text-muted)] flex items-center gap-1 tabular-nums">
                <Clock className="w-4 h-4" />
                <span>{order.history.length} mốc</span>
              </span>
            </div>

            <ol className="relative pl-6 space-y-5 before:content-[''] before:absolute before:left-[7px] before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-200">
              {order.history.map((item) => {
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
                        {item.fromStatus
                          ? `${ORDER_STATUS_LABELS[item.fromStatus]} → ${ORDER_STATUS_LABELS[item.toStatus]}`
                          : ORDER_STATUS_LABELS[item.toStatus]}
                      </p>
                      <span className="type-sm text-[var(--text-muted)] tabular-nums">
                        {formatDateTime(item.createdAt)}
                      </span>
                    </div>
                    {item.note && (
                      <p className="type-sm text-[var(--text-secondary)] mt-0.5">{item.note}</p>
                    )}
                    <p className="type-sm text-[var(--text-muted)] mt-0.5">
                      Thực hiện: {item.changedByName} ({item.changedByRole === 'ADMIN' ? 'Điều phối viên' : 'Tài xế'})
                    </p>
                  </li>
                );
              })}
            </ol>
          </section>
        </div>
      </aside>

      <ReportIncidentModal
        order={reportOpen ? order : null}
        actorRole={user?.role || 'ADMIN'}
        onClose={() => setReportOpen(false)}
        onSubmit={handleReportIncident}
      />
    </div>
  );
}
