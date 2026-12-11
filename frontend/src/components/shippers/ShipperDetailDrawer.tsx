import { useEffect, useState } from 'react';
import { Package, Phone, Truck, X } from 'lucide-react';
import { getShipperOrders } from '../../services/shipperService';
import {
  SHIPPER_STATUS_LABELS,
  type Shipper,
  type ShipperAssignedOrder,
  type ShipperStatus,
} from '../../types/shipper';

interface ShipperDetailDrawerProps {
  shipper: Shipper | null;
  onClose: () => void;
  onQuickStatusChange: (shipper: Shipper, nextStatus: ShipperStatus) => Promise<void>;
}

const ORDER_STATUS_LABELS: Record<string, string> = {
  PENDING: 'Chờ phân công',
  ASSIGNED: 'Đã gán tài xế',
  PICKED_UP: 'Đã lấy hàng',
  IN_TRANSIT: 'Đang giao',
  DELIVERED: 'Đã giao',
  FAILED: 'Giao thất bại',
  RETURNED: 'Đã hoàn hàng',
  CANCELLED: 'Đã hủy',
};

function formatCurrencyVnd(amount: number): string {
  if (amount <= 0) return '0 đ';
  return `${amount.toLocaleString('vi-VN')} đ`;
}

export function ShipperDetailDrawer({
  shipper,
  onClose,
  onQuickStatusChange,
}: ShipperDetailDrawerProps) {
  const [orders, setOrders] = useState<ShipperAssignedOrder[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(false);
  const [ordersError, setOrdersError] = useState<string | null>(null);
  const [updatingStatus, setUpdatingStatus] = useState(false);

  useEffect(() => {
    if (!shipper) return;
    let active = true;
    setLoadingOrders(true);
    setOrdersError(null);

    getShipperOrders(shipper.id)
      .then((list) => {
        if (active) setOrders(list);
      })
      .catch((err) => {
        if (active) {
          setOrdersError(err instanceof Error ? err.message : 'Không tải được đơn hàng.');
        }
      })
      .finally(() => {
        if (active) setLoadingOrders(false);
      });

    return () => {
      active = false;
    };
  }, [shipper]);

  useEffect(() => {
    if (!shipper) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [shipper, onClose]);

  if (!shipper) return null;

  async function handleStatusSelect(nextStatus: ShipperStatus) {
    if (!shipper || nextStatus === shipper.status) return;
    setUpdatingStatus(true);
    try {
      await onQuickStatusChange(shipper, nextStatus);
    } finally {
      setUpdatingStatus(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="fixed inset-0 bg-slate-950/45" onClick={onClose} />

      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby="shipper-drawer-title"
        className="relative z-10 w-full max-w-md bg-[var(--bg-surface)] h-full border-l border-[var(--border-hairline)] flex flex-col overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-[var(--border-hairline)] flex items-center justify-between gap-4">
          <div className="min-w-0">
            <h2
              id="shipper-drawer-title"
              className="type-heading font-bold text-[var(--text-primary)] truncate"
            >
              {shipper.fullName}
            </h2>
            <p className="type-sm text-[var(--text-muted)] truncate">{shipper.email}</p>
          </div>
          <button
            type="button"
            aria-label="Đóng chi tiết tài xế"
            onClick={onClose}
            className="p-1.5 rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] ui-transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Profile metadata */}
          <div className="space-y-3 pb-5 border-b border-[var(--border-hairline)]">
            <div className="flex items-center justify-between gap-3">
              <span className="type-sm text-[var(--text-muted)] flex items-center gap-2">
                <Phone className="w-4 h-4" />
                Số điện thoại
              </span>
              <span className="type-body font-medium text-[var(--text-primary)] tabular-nums">
                {shipper.phone}
              </span>
            </div>

            <div className="flex items-center justify-between gap-3">
              <span className="type-sm text-[var(--text-muted)] flex items-center gap-2">
                <Truck className="w-4 h-4" />
                Phương tiện
              </span>
              <span className="type-body font-medium text-[var(--text-primary)] tabular-nums">
                {shipper.vehicleType}, {shipper.licensePlate}
              </span>
            </div>

            <div className="flex items-center justify-between gap-3">
              <span className="type-sm text-[var(--text-muted)]">Khu vực phụ trách</span>
              <span className="type-body font-medium text-[var(--text-primary)] text-right">
                {shipper.currentArea}
              </span>
            </div>

            <div className="flex items-center justify-between gap-3 pt-1">
              <label htmlFor="drawer-shipper-status" className="type-sm text-[var(--text-muted)]">
                Trạng thái hoạt động
              </label>
              <select
                id="drawer-shipper-status"
                disabled={!shipper.isActive || updatingStatus}
                value={shipper.status}
                onChange={(e) => void handleStatusSelect(e.target.value as ShipperStatus)}
                className="px-3 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] type-sm font-medium text-[var(--text-primary)] disabled:opacity-60 focus:outline-none focus:border-[var(--accent)]"
              >
                {(['AVAILABLE', 'BUSY', 'OFFLINE'] as ShipperStatus[]).map((st) => (
                  <option key={st} value={st}>
                    {SHIPPER_STATUS_LABELS[st]}
                  </option>
                ))}
              </select>
            </div>

            {!shipper.isActive && (
              <p className="type-sm text-[var(--status-err-text)] bg-[var(--status-err-bg)] px-3 py-2 rounded-lg">
                Tài khoản này đang bị khóa. Mở khóa ở bảng danh sách để tài xế nhận đơn lại.
              </p>
            )}
          </div>

          {/* Assigned orders list (FR-B4) */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="type-body font-bold text-[var(--text-primary)] flex items-center gap-2">
                <Package className="w-4 h-4 text-[var(--accent)]" />
                <span>Đơn hàng đang được gán</span>
              </h3>
              <span className="type-sm font-semibold text-[var(--text-secondary)] tabular-nums">
                {orders.length} đơn
              </span>
            </div>

            {loadingOrders && (
              <p className="type-sm text-[var(--text-muted)] py-4">
                Đang tải danh sách đơn hàng...
              </p>
            )}

            {ordersError && (
              <p className="type-sm text-[var(--status-err-text)] bg-[var(--status-err-bg)] p-3 rounded-lg">
                {ordersError}
              </p>
            )}

            {!loadingOrders && !ordersError && orders.length === 0 && (
              <p className="type-body text-[var(--text-muted)] py-6 border-t border-[var(--border-hairline)]">
                Hiện tại tài xế này chưa được gán đơn hàng nào.
              </p>
            )}

            {!loadingOrders && !ordersError && orders.length > 0 && (
              <ul className="divide-y divide-[var(--border-hairline)] border-t border-[var(--border-hairline)]">
                {orders.map((order) => (
                  <li key={order.id} className="py-3.5 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="type-body font-semibold text-[var(--text-primary)] tabular-nums">
                        {order.trackingCode}
                      </span>
                      <span className="type-sm font-medium text-[var(--accent)]">
                        {ORDER_STATUS_LABELS[order.status] || order.status}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 type-sm text-[var(--text-secondary)]">
                      <span>
                        {order.receiverName}, {order.district}
                      </span>
                      <span className="tabular-nums font-medium">
                        COD: {formatCurrencyVnd(order.codAmount)}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </aside>
    </div>
  );
}
