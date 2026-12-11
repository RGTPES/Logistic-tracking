import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  MapPin,
  Package,
  Phone,
  RefreshCw,
  Search,
  Truck,
} from 'lucide-react';
import { ReportIncidentModal } from '../components/incidents/ReportIncidentModal';
import { ShipperFailReasonModal } from '../components/orders/ShipperFailReasonModal';
import { useAuth } from '../context/AuthContext';
import { createIncident } from '../services/incidentService';
import { listMyOrders, transitionOrderStatus } from '../services/orderService';
import type { CreateIncidentRequest } from '../types/incident';
import {
  ORDER_STATUS_COLORS,
  ORDER_STATUS_LABELS,
  type Order,
  type OrderStatus,
} from '../types/order';
import { MAX_FAILED_ATTEMPTS_BEFORE_RETURN, getAllowedNextStatuses } from '../utils/orderStateMachine';

type ShipperFilter = 'ACTIVE' | 'DELIVERED' | 'FAILED' | 'ALL';

const FILTER_OPTIONS: { value: ShipperFilter; label: string }[] = [
  { value: 'ACTIVE', label: 'Cần giao' },
  { value: 'DELIVERED', label: 'Đã giao' },
  { value: 'FAILED', label: 'Thất bại' },
  { value: 'ALL', label: 'Tất cả' },
];

function formatCurrencyVnd(amount: number): string {
  if (amount <= 0) return '0 đ';
  return `${amount.toLocaleString('vi-VN')} đ`;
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

function formatAddress(order: Order): string {
  return [order.receiverAddress, order.ward, order.district, order.city]
    .filter((p) => p && p.trim().length > 0)
    .join(', ');
}

export function ShipperOrdersPage() {
  const { user } = useAuth();

  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [filter, setFilter] = useState<ShipperFilter>('ACTIVE');
  const [searchQuery, setSearchQuery] = useState('');
  const [busyOrderId, setBusyOrderId] = useState<string | null>(null);
  const [expandedHistoryIds, setExpandedHistoryIds] = useState<Record<string, boolean>>({});
  const [failModalOrder, setFailModalOrder] = useState<Order | null>(null);
  const [incidentModalOrder, setIncidentModalOrder] = useState<Order | null>(null);

  const fetchMyOrders = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError(null);
    try {
      const data = await listMyOrders({ fullName: user.fullName, phone: user.phone });
      setOrders(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không tải được đơn hàng của bạn.');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void fetchMyOrders();
  }, [fetchMyOrders]);

  const stats = useMemo(() => {
    let activeCount = 0;
    let deliveredCount = 0;
    let activeCodTotal = 0;

    for (const o of orders) {
      if (o.status === 'ASSIGNED' || o.status === 'PICKED_UP' || o.status === 'IN_TRANSIT') {
        activeCount++;
        activeCodTotal += o.codAmount;
      } else if (o.status === 'DELIVERED') {
        deliveredCount++;
      }
    }

    return { activeCount, deliveredCount, activeCodTotal };
  }, [orders]);

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return orders.filter((order) => {
      if (filter === 'ACTIVE') {
        if (
          order.status !== 'ASSIGNED' &&
          order.status !== 'PICKED_UP' &&
          order.status !== 'IN_TRANSIT'
        ) {
          return false;
        }
      } else if (filter === 'DELIVERED' && order.status !== 'DELIVERED') {
        return false;
      } else if (filter === 'FAILED' && order.status !== 'FAILED') {
        return false;
      }

      if (!q) return true;
      return (
        order.trackingCode.toLowerCase().includes(q) ||
        order.receiverName.toLowerCase().includes(q) ||
        order.receiverPhone.toLowerCase().includes(q) ||
        order.receiverAddress.toLowerCase().includes(q)
      );
    });
  }, [orders, filter, searchQuery]);

  async function handleOneTapTransition(
    order: Order,
    toStatus: OrderStatus,
    note: string,
  ) {
    if (!user) return;
    setBusyOrderId(order.id);
    setError(null);
    try {
      const updated = await transitionOrderStatus(order.id, toStatus, note, {
        fullName: user.fullName,
        role: 'SHIPPER',
      });
      setOrders((prev) => prev.map((o) => (o.id === order.id ? updated : o)));
      setNotice(
        `Đơn ${updated.trackingCode} đã chuyển sang ${ORDER_STATUS_LABELS[updated.status]}.`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể cập nhật trạng thái đơn.');
    } finally {
      setBusyOrderId(null);
    }
  }

  async function handleConfirmFail(orderId: string, reasonNote: string) {
    const target = orders.find((o) => o.id === orderId);
    if (!target) return;
    await handleOneTapTransition(target, 'FAILED', reasonNote);
  }

  async function handleSubmitIncident(payload: CreateIncidentRequest) {
    if (!user) return;
    const created = await createIncident(payload, {
      fullName: user.fullName,
      role: 'SHIPPER',
    });
    await fetchMyOrders();
    setNotice(`Đã gửi báo cáo sự cố cho đơn ${created.trackingCode}.`);
  }

  function toggleHistory(orderId: string) {
    setExpandedHistoryIds((prev) => ({ ...prev, [orderId]: !prev[orderId] }));
  }

  return (
    <div className="min-h-full">
      {/* Page Title Strip */}
      <div className="bg-white/60 border-b border-[var(--border-hairline)]/80 px-4 sm:px-7 py-5">
        <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-12 h-12 rounded-lg bg-white arch-card flex items-center justify-center shrink-0">
              <Truck className="w-6 h-6 text-[var(--accent)]" />
            </div>
            <div className="min-w-0">
              <h1 className="type-heading font-bold text-[var(--text-primary)]">
                Đơn giao của tôi
              </h1>
              <p className="type-sm text-[var(--text-muted)] mt-0.5 truncate">
                Tài xế phụ trách: {user?.fullName}
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={loading}
            onClick={() => void fetchMyOrders()}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-md bg-[var(--arch-dark)] hover:bg-slate-800 text-white type-sm font-semibold disabled:opacity-60 ui-transition cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            <span>Làm mới</span>
          </button>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-5xl mx-auto p-4 sm:p-7 space-y-5">
        {/* 3-stat compact summary strip */}
        <div className="arch-card grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-[var(--border-hairline)] overflow-hidden">
          <div className="px-5 py-4 flex sm:block items-center justify-between">
            <p className="type-sm text-[var(--text-muted)]">Đơn cần giao</p>
            <p className="type-heading font-bold text-[var(--accent)] tabular-nums sm:mt-1">
              {stats.activeCount}
            </p>
          </div>
          <div className="px-5 py-4 flex sm:block items-center justify-between">
            <p className="type-sm text-[var(--text-muted)]">Đã giao thành công</p>
            <p className="type-heading font-bold text-[var(--arch-green)] tabular-nums sm:mt-1">
              {stats.deliveredCount}
            </p>
          </div>
          <div className="px-5 py-4 flex sm:block items-center justify-between">
            <p className="type-sm text-[var(--text-muted)]">Tổng COD cần thu</p>
            <p className="type-heading font-bold text-[var(--text-primary)] tabular-nums sm:mt-1">
              {formatCurrencyVnd(stats.activeCodTotal)}
            </p>
          </div>
        </div>

        {/* Filter & Search Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div
            role="tablist"
            aria-label="Lọc đơn hàng của tài xế"
            className="grid grid-cols-4 sm:inline-flex p-1 rounded-lg bg-white border border-[var(--border-hairline)]"
          >
            {FILTER_OPTIONS.map((opt) => {
              const active = filter === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setFilter(opt.value)}
                  className={`px-3 py-2 rounded-md type-sm font-medium text-center ui-transition cursor-pointer ${
                    active
                      ? 'bg-[var(--accent)] text-white'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm mã đơn, tên, SĐT..."
              className="w-full pl-9 pr-3.5 py-2.5 rounded-lg border border-[var(--border-hairline)] bg-white type-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)] ui-transition"
            />
          </div>
        </div>

        {notice && (
          <div className="px-4 py-3 rounded-lg bg-[var(--status-ok-bg)] text-[var(--status-ok-text)] type-sm font-medium flex items-center justify-between gap-4">
            <span>{notice}</span>
            <button
              type="button"
              onClick={() => setNotice(null)}
              className="type-sm font-semibold underline cursor-pointer"
            >
              Đóng
            </button>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="px-4 py-3 rounded-lg bg-[var(--status-err-bg)] text-[var(--status-err-text)] type-sm font-medium"
          >
            {error}
          </div>
        )}

        {/* Order Cards Grid (1 col mobile, 2 cols desktop) */}
        {loading ? (
          <div className="arch-card p-8 text-center type-body text-[var(--text-muted)]">
            Đang tải danh sách đơn hàng...
          </div>
        ) : filteredOrders.length === 0 ? (
          <div className="arch-card p-8 text-center type-body text-[var(--text-muted)]">
            Không có đơn hàng nào trong mục này.
          </div>
        ) : (
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
            {filteredOrders.map((order) => {
              const statusStyle = ORDER_STATUS_COLORS[order.status];
              const allowedNext = getAllowedNextStatuses(order.status, 'SHIPPER');
              const isBusy = busyOrderId === order.id;
              const historyExpanded = Boolean(expandedHistoryIds[order.id]);

              return (
                <article
                  key={order.id}
                  className="arch-card border-t-[3px] flex flex-col justify-between overflow-hidden"
                  style={{ borderTopColor: statusStyle.ring }}
                >
                  <div className="p-4 sm:p-5 space-y-3.5">
                    {/* Card top row: Tracking code + Status badge */}
                    <div className="flex items-center justify-between gap-3">
                      <span className="type-body font-bold text-[var(--accent)] tabular-nums">
                        {order.trackingCode}
                      </span>
                      <div className="flex flex-wrap items-center justify-end gap-1.5">
                        {(order.deliveryAttempts > 0 || order.status === 'FAILED') && (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-md type-sm font-semibold bg-[#FEF3C7] text-[#92400E] tabular-nums">
                            Thất bại {order.deliveryAttempts}/{MAX_FAILED_ATTEMPTS_BEFORE_RETURN}
                          </span>
                        )}
                        <span
                          className="inline-flex items-center px-2.5 py-1 rounded-md type-sm font-semibold shrink-0"
                          style={{ backgroundColor: statusStyle.bg, color: statusStyle.text }}
                        >
                          {ORDER_STATUS_LABELS[order.status]}
                        </span>
                      </div>
                    </div>

                    {/* Receiver & Call CTA */}
                    <div className="flex items-center justify-between gap-3 pt-1">
                      <div className="min-w-0">
                        <p className="type-body font-semibold text-[var(--text-primary)] truncate">
                          {order.receiverName}
                        </p>
                        <p className="type-sm text-[var(--text-muted)] tabular-nums">
                          {order.receiverPhone}
                        </p>
                      </div>

                      <a
                        href={`tel:${order.receiverPhone}`}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[var(--accent-soft)] text-[var(--accent)] hover:bg-[#CCE8FF] type-sm font-semibold shrink-0 ui-transition"
                      >
                        <Phone className="w-4 h-4" />
                        <span>Gọi khách</span>
                      </a>
                    </div>

                    {/* Address & Item + COD */}
                    <div className="space-y-2 pt-2 border-t border-[var(--border-hairline)]">
                      <div className="flex items-start gap-2">
                        <MapPin className="w-4 h-4 text-[var(--text-muted)] mt-1 shrink-0" />
                        <p className="type-body text-[var(--text-primary)]">
                          {formatAddress(order)}
                        </p>
                      </div>

                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-2 min-w-0">
                          <Package className="w-4 h-4 text-[var(--text-muted)] mt-1 shrink-0" />
                          <p className="type-sm text-[var(--text-secondary)]">
                            {order.itemDescription || 'Kiện hàng tiêu chuẩn'}
                          </p>
                        </div>
                        <span className="type-body font-bold text-[var(--text-primary)] tabular-nums shrink-0">
                          {formatCurrencyVnd(order.codAmount)}
                        </span>
                      </div>

                      {order.deliveryNote && (
                        <p className="type-sm text-[var(--text-secondary)] bg-[var(--bg-subtle)]/70 px-3 py-2 rounded-lg">
                          Ghi chú: {order.deliveryNote}
                        </p>
                      )}
                    </div>

                    {/* One-tap State Machine Action Buttons */}
                    {allowedNext.length > 0 ? (
                      <div className="pt-2 flex flex-col sm:flex-row gap-2.5">
                        {allowedNext.includes('PICKED_UP') && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              void handleOneTapTransition(
                                order,
                                'PICKED_UP',
                                'Tài xế đã nhận hàng tại kho',
                              )
                            }
                            className="flex-1 min-h-[44px] px-4 py-2.5 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white type-body font-semibold disabled:opacity-60 ui-transition cursor-pointer"
                          >
                            {isBusy ? 'Đang cập nhật...' : 'Đã lấy hàng'}
                          </button>
                        )}

                        {allowedNext.includes('IN_TRANSIT') && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              void handleOneTapTransition(
                                order,
                                'IN_TRANSIT',
                                'Tài xế đang trên đường giao hàng',
                              )
                            }
                            className="flex-1 min-h-[44px] px-4 py-2.5 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white type-body font-semibold disabled:opacity-60 ui-transition cursor-pointer"
                          >
                            {isBusy ? 'Đang cập nhật...' : 'Bắt đầu giao'}
                          </button>
                        )}

                        {allowedNext.includes('DELIVERED') && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              void handleOneTapTransition(
                                order,
                                'DELIVERED',
                                order.codAmount > 0
                                  ? `Giao thành công và đã thu đủ COD ${formatCurrencyVnd(order.codAmount)}`
                                  : 'Đã bàn giao tận tay người nhận',
                              )
                            }
                            className="flex-1 min-h-[44px] px-4 py-2.5 rounded-lg bg-[var(--arch-green)] hover:bg-[#2FA868] text-white type-body font-semibold disabled:opacity-60 ui-transition cursor-pointer"
                          >
                            {isBusy ? 'Đang cập nhật...' : 'Giao thành công'}
                          </button>
                        )}

                        {allowedNext.includes('FAILED') && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => setFailModalOrder(order)}
                            className="sm:w-auto min-h-[44px] px-4 py-2.5 rounded-lg border border-[var(--arch-red)] text-[var(--arch-red)] hover:bg-[#FDE8EC]/60 type-body font-semibold disabled:opacity-60 ui-transition cursor-pointer"
                          >
                            Giao thất bại
                          </button>
                        )}

                        {(order.status === 'ASSIGNED' ||
                          order.status === 'PICKED_UP' ||
                          order.status === 'IN_TRANSIT') && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => setIncidentModalOrder(order)}
                            className="sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-lg border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] type-sm font-semibold disabled:opacity-60 ui-transition cursor-pointer"
                          >
                            <AlertTriangle className="w-4 h-4 text-[var(--arch-amber)]" />
                            <span>Báo sự cố</span>
                          </button>
                        )}
                      </div>
                    ) : (
                      <p className="type-sm text-[var(--text-muted)] pt-1">
                        {order.status === 'FAILED'
                          ? `Thất bại ${order.deliveryAttempts}/${MAX_FAILED_ATTEMPTS_BEFORE_RETURN} lần — đang chờ điều phối viên xử lý hoặc phân công giao lại.`
                          : 'Đơn hàng đã kết thúc quy trình giao nhận.'}
                      </p>
                    )}
                  </div>

                  {/* Collapsible inline timeline */}
                  <div className="border-t border-[var(--border-hairline)] bg-[var(--bg-header)] px-4 sm:px-5 py-2.5">
                    <button
                      type="button"
                      onClick={() => toggleHistory(order.id)}
                      className="w-full flex items-center justify-between type-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] ui-transition cursor-pointer"
                    >
                      <span className="tabular-nums">
                        Lịch sử trạng thái ({order.history.length} mốc)
                      </span>
                      {historyExpanded ? (
                        <ChevronUp className="w-4 h-4" />
                      ) : (
                        <ChevronDown className="w-4 h-4" />
                      )}
                    </button>

                    {historyExpanded && (
                      <ol className="mt-3 mb-1 relative pl-5 space-y-3 before:content-[''] before:absolute before:left-[6px] before:top-1.5 before:bottom-1.5 before:w-0.5 before:bg-slate-200">
                        {order.history.map((item) => (
                          <li key={item.id} className="relative">
                            <span
                              aria-hidden="true"
                              className="absolute -left-5 top-1.5 w-3.5 h-3.5 rounded-full bg-white border-[3px]"
                              style={{ borderColor: ORDER_STATUS_COLORS[item.toStatus].ring }}
                            />
                            <div className="flex items-baseline justify-between gap-2">
                              <span className="type-sm font-semibold text-[var(--text-primary)]">
                                {ORDER_STATUS_LABELS[item.toStatus]}
                              </span>
                              <span className="type-sm text-[var(--text-muted)] tabular-nums shrink-0">
                                {formatDateTime(item.createdAt)}
                              </span>
                            </div>
                            {item.note && (
                              <p className="type-sm text-[var(--text-secondary)]">{item.note}</p>
                            )}
                          </li>
                        ))}
                      </ol>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      <ShipperFailReasonModal
        order={failModalOrder}
        onClose={() => setFailModalOrder(null)}
        onConfirmFail={handleConfirmFail}
      />

      <ReportIncidentModal
        order={incidentModalOrder}
        actorRole="SHIPPER"
        onClose={() => setIncidentModalOrder(null)}
        onSubmit={handleSubmitIncident}
      />
    </div>
  );
}
