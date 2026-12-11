import { useCallback, useEffect, useMemo, useState } from 'react';
import { Package, Plus, RefreshCw, Search } from 'lucide-react';
import { CreateOrderModal } from '../components/orders/CreateOrderModal';
import { OrderDetailDrawer } from '../components/orders/OrderDetailDrawer';
import { useAuth } from '../context/AuthContext';
import {
  assignOrderShipper,
  createOrder,
  listOrders,
  transitionOrderStatus,
} from '../services/orderService';
import { listShippers } from '../services/shipperService';
import {
  ORDER_STATUS_COLORS,
  ORDER_STATUS_LABELS,
  type CreateOrderRequest,
  type Order,
  type OrderStatus,
} from '../types/order';
import type { Shipper } from '../types/shipper';

type OrderFilterTab = OrderStatus | 'ALL';

const FILTER_TABS: { value: OrderFilterTab; label: string }[] = [
  { value: 'ALL', label: 'Tất cả' },
  { value: 'PENDING', label: 'Chờ phân công' },
  { value: 'ASSIGNED', label: 'Đã gán' },
  { value: 'PICKED_UP', label: 'Đã lấy hàng' },
  { value: 'IN_TRANSIT', label: 'Đang giao' },
  { value: 'DELIVERED', label: 'Thành công' },
  { value: 'FAILED', label: 'Thất bại' },
  { value: 'RETURNED', label: 'Hoàn hàng' },
  { value: 'CANCELLED', label: 'Đã hủy' },
];

const PAGE_SIZE = 8;

function formatCurrencyVnd(amount: number): string {
  if (amount <= 0) return '0 đ';
  return `${amount.toLocaleString('vi-VN')} đ`;
}

export function OrdersPage() {
  const { user } = useAuth();

  const [orders, setOrders] = useState<Order[]>([]);
  const [shippers, setShippers] = useState<Shipper[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [statusFilter, setStatusFilter] = useState<OrderFilterTab>('ALL');
  const [shipperFilter, setShipperFilter] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);

  const [createOpen, setCreateOpen] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [orderData, shipperData] = await Promise.all([
        listOrders(),
        listShippers().catch(() => [] as Shipper[]),
      ]);
      setOrders(orderData);
      setShippers(shipperData);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không tải được danh sách đơn hàng.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchData();
  }, [fetchData]);

  const counts = useMemo(() => {
    let pending = 0;
    let inFlight = 0;
    let delivered = 0;
    let failedOrReturned = 0;

    for (const o of orders) {
      if (o.status === 'PENDING') pending++;
      else if (o.status === 'ASSIGNED' || o.status === 'PICKED_UP' || o.status === 'IN_TRANSIT') {
        inFlight++;
      } else if (o.status === 'DELIVERED') {
        delivered++;
      } else if (o.status === 'FAILED' || o.status === 'RETURNED') {
        failedOrReturned++;
      }
    }

    return {
      total: orders.length,
      pending,
      inFlight,
      delivered,
      failedOrReturned,
    };
  }, [orders]);

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return orders.filter((order) => {
      if (statusFilter !== 'ALL' && order.status !== statusFilter) return false;
      if (shipperFilter && order.shipperId !== shipperFilter) return false;
      if (!q) return true;
      return (
        order.trackingCode.toLowerCase().includes(q) ||
        order.receiverName.toLowerCase().includes(q) ||
        order.receiverPhone.toLowerCase().includes(q) ||
        order.receiverAddress.toLowerCase().includes(q) ||
        (order.district ?? '').toLowerCase().includes(q)
      );
    });
  }, [orders, statusFilter, shipperFilter, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredOrders.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const pagedOrders = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredOrders.slice(start, start + PAGE_SIZE);
  }, [filteredOrders, safePage]);

  useEffect(() => {
    setCurrentPage(1);
  }, [statusFilter, shipperFilter, searchQuery]);

  async function handleCreateOrder(payload: CreateOrderRequest) {
    const created = await createOrder(payload, user?.fullName || 'Điều phối viên');
    setOrders((prev) => [created, ...prev]);
    setSelectedOrder(created);
    setNotice(`Đã tạo đơn hàng ${created.trackingCode}.`);
  }

  async function handleAssignShipper(
    orderId: string,
    shipper: { id: string; fullName: string; phone: string },
    note: string,
  ) {
    const updated = await assignOrderShipper(
      orderId,
      shipper,
      note,
      user?.fullName || 'Điều phối viên',
    );
    setOrders((prev) => prev.map((o) => (o.id === orderId ? updated : o)));
    setSelectedOrder(updated);
    setNotice(`Đã phân công tài xế ${shipper.fullName} cho đơn ${updated.trackingCode}.`);
  }

  async function handleTransitionStatus(
    orderId: string,
    toStatus: OrderStatus,
    note: string,
    options?: { explicitReject?: boolean },
  ) {
    const updated = await transitionOrderStatus(
      orderId,
      toStatus,
      note,
      {
        fullName: user?.fullName || 'Điều phối viên',
        role: user?.role || 'ADMIN',
      },
      options,
    );
    setOrders((prev) => prev.map((o) => (o.id === orderId ? updated : o)));
    setSelectedOrder(updated);
    setNotice(
      `Đã cập nhật đơn ${updated.trackingCode} sang ${ORDER_STATUS_LABELS[updated.status]}.`,
    );
  }

  return (
    <div className="min-h-full">
      {/* ArchitectUI Page Title Strip */}
      <div className="bg-white/60 border-b border-[var(--border-hairline)]/80 px-4 sm:px-7 py-5">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <div className="w-13 h-13 rounded-lg bg-white arch-card flex items-center justify-center shrink-0">
              <Package className="w-6 h-6 text-[var(--accent)]" />
            </div>
            <div className="min-w-0">
              <h1 className="type-heading font-bold text-[var(--text-primary)]">
                Quản lý đơn hàng và trạng thái
              </h1>
              <p className="type-sm text-[var(--text-muted)] mt-0.5">
                Tiếp nhận đơn mới, phân công tài xế và kiểm soát luồng chuyển trạng thái kèm lịch sử.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              aria-label="Làm mới danh sách đơn hàng"
              disabled={loading}
              onClick={() => void fetchData()}
              className="w-10 h-10 rounded-md bg-[var(--arch-dark)] hover:bg-slate-800 text-white flex items-center justify-center disabled:opacity-60 ui-transition cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-md bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white type-sm font-semibold ui-transition cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Tạo đơn mới</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-7xl mx-auto p-4 sm:p-7 space-y-6">
        {/* 5-column KPI Summary Strip */}
        <div className="arch-card grid grid-cols-2 sm:grid-cols-5 divide-y sm:divide-y-0 sm:divide-x divide-[var(--border-hairline)] overflow-hidden">
          <div className="px-5 py-4">
            <p className="type-sm text-[var(--text-muted)]">Tổng đơn hàng</p>
            <p className="type-heading font-bold text-[var(--text-primary)] tabular-nums mt-1">
              {counts.total}
            </p>
          </div>
          <div className="px-5 py-4">
            <p className="type-sm text-[var(--text-muted)]">Chờ phân công</p>
            <p className="type-heading font-bold text-[var(--status-warn-text)] tabular-nums mt-1">
              {counts.pending}
            </p>
          </div>
          <div className="px-5 py-4">
            <p className="type-sm text-[var(--text-muted)]">Đang vận chuyển</p>
            <p className="type-heading font-bold text-[var(--accent)] tabular-nums mt-1">
              {counts.inFlight}
            </p>
          </div>
          <div className="px-5 py-4">
            <p className="type-sm text-[var(--text-muted)]">Giao thành công</p>
            <p className="type-heading font-bold text-[var(--arch-green)] tabular-nums mt-1">
              {counts.delivered}
            </p>
          </div>
          <div className="px-5 py-4 col-span-2 sm:col-span-1">
            <p className="type-sm text-[var(--text-muted)]">Thất bại / Hoàn</p>
            <p className="type-heading font-bold text-[var(--arch-red)] tabular-nums mt-1">
              {counts.failedOrReturned}
            </p>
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

        {/* Filter Toolbar + Orders Data Table */}
        <section className="arch-card overflow-hidden">
          <div className="p-4 border-b border-[var(--border-hairline)] space-y-3">
            {/* Status segmented tabs */}
            <div
              role="tablist"
              aria-label="Lọc đơn hàng theo trạng thái"
              className="flex items-center gap-1.5 overflow-x-auto pb-1"
            >
              {FILTER_TABS.map((tab) => {
                const active = statusFilter === tab.value;
                return (
                  <button
                    key={tab.value}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setStatusFilter(tab.value)}
                    className={`px-3 py-1.5 rounded-md type-sm font-medium whitespace-nowrap ui-transition cursor-pointer ${
                      active
                        ? 'bg-[var(--accent)] text-white shadow-xs'
                        : 'bg-[var(--bg-subtle)]/70 text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {/* Search + Shipper dropdown */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="relative w-full sm:w-80">
                <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Tìm mã vận đơn, người nhận, SĐT..."
                  className="w-full pl-9 pr-3.5 py-2 rounded-md border border-[var(--border-hairline)] type-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)] ui-transition"
                />
              </div>

              <div className="flex items-center gap-2">
                <label htmlFor="filter-shipper" className="type-sm text-[var(--text-muted)] shrink-0">
                  Tài xế:
                </label>
                <select
                  id="filter-shipper"
                  value={shipperFilter}
                  onChange={(e) => setShipperFilter(e.target.value)}
                  className="px-3 py-2 rounded-md border border-[var(--border-hairline)] bg-white type-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
                >
                  <option value="">Tất cả tài xế</option>
                  {shippers.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.fullName}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[var(--border-hairline)] bg-[var(--bg-header)]">
                  <th className="py-3 px-4 type-sm font-semibold text-[var(--text-secondary)]">
                    Mã vận đơn
                  </th>
                  <th className="py-3 px-4 type-sm font-semibold text-[var(--text-secondary)]">
                    Người nhận
                  </th>
                  <th className="py-3 px-4 type-sm font-semibold text-[var(--text-secondary)]">
                    Địa chỉ giao
                  </th>
                  <th className="py-3 px-4 type-sm font-semibold text-[var(--text-secondary)]">
                    Tài xế
                  </th>
                  <th className="py-3 px-4 type-sm font-semibold text-[var(--text-secondary)]">
                    Thu hộ COD
                  </th>
                  <th className="py-3 px-4 type-sm font-semibold text-[var(--text-secondary)]">
                    Trạng thái
                  </th>
                  <th className="py-3 px-4 type-sm font-semibold text-[var(--text-secondary)] text-right">
                    Thao tác
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-hairline)]">
                {loading && (
                  <tr>
                    <td colSpan={7} className="py-10 px-4 text-center type-body text-[var(--text-muted)]">
                      Đang tải danh sách đơn hàng...
                    </td>
                  </tr>
                )}

                {!loading && pagedOrders.length === 0 && (
                  <tr>
                    <td colSpan={7} className="py-10 px-4 text-center type-body text-[var(--text-muted)]">
                      Không có đơn hàng nào khớp với bộ lọc hiện tại.
                    </td>
                  </tr>
                )}

                {!loading &&
                  pagedOrders.map((order, idx) => {
                    const style = ORDER_STATUS_COLORS[order.status];
                    return (
                      <tr
                        key={order.id}
                        onClick={() => setSelectedOrder(order)}
                        className={`hover:bg-[var(--accent-soft)]/35 ui-transition cursor-pointer ${
                          idx % 2 === 1 ? 'bg-[var(--bg-canvas)]/45' : 'bg-white'
                        }`}
                      >
                        <td className="py-3.5 px-4 align-top whitespace-nowrap">
                          <span className="type-body font-semibold text-[var(--accent)] tabular-nums">
                            {order.trackingCode}
                          </span>
                        </td>

                        <td className="py-3.5 px-4 align-top">
                          <p className="type-body font-semibold text-[var(--text-primary)]">
                            {order.receiverName}
                          </p>
                          <p className="type-sm text-[var(--text-muted)] tabular-nums">
                            {order.receiverPhone}
                          </p>
                        </td>

                        <td className="py-3.5 px-4 align-top max-w-xs">
                          <p className="type-body text-[var(--text-primary)] truncate">
                            {order.receiverAddress}
                          </p>
                          <p className="type-sm text-[var(--text-muted)] truncate">
                            {[order.ward, order.district, order.city].filter(Boolean).join(', ')}
                          </p>
                        </td>

                        <td className="py-3.5 px-4 align-top whitespace-nowrap">
                          {order.shipperName ? (
                            <span className="type-body text-[var(--text-primary)]">
                              {order.shipperName}
                            </span>
                          ) : (
                            <span className="type-sm text-[var(--text-muted)]">Chưa gán</span>
                          )}
                        </td>

                        <td className="py-3.5 px-4 align-top whitespace-nowrap type-body font-medium text-[var(--text-primary)] tabular-nums">
                          {formatCurrencyVnd(order.codAmount)}
                        </td>

                        <td className="py-3.5 px-4 align-top whitespace-nowrap">
                          <span
                            className="inline-flex items-center px-2.5 py-1 rounded-md type-sm font-semibold"
                            style={{ backgroundColor: style.bg, color: style.text }}
                          >
                            {ORDER_STATUS_LABELS[order.status]}
                          </span>
                          {order.deliveryAttempts > 0 && (
                            <p className="mt-1 type-sm text-[#92400E] tabular-nums">
                              Thất bại {order.deliveryAttempts}/3
                            </p>
                          )}
                        </td>

                        <td className="py-3.5 px-4 align-top text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedOrder(order);
                            }}
                            className="type-sm font-semibold text-[var(--accent)] hover:text-[var(--accent-hover)] ui-transition cursor-pointer"
                          >
                            Chi tiết
                          </button>
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>

          {/* Pagination footer */}
          {!loading && filteredOrders.length > 0 && (
            <div className="px-4 py-3 border-t border-[var(--border-hairline)] bg-[var(--bg-header)] flex flex-wrap items-center justify-between gap-3">
              <p className="type-sm text-[var(--text-muted)] tabular-nums">
                Hiển thị {(safePage - 1) * PAGE_SIZE + 1} đến{' '}
                {Math.min(safePage * PAGE_SIZE, filteredOrders.length)} trên tổng{' '}
                {filteredOrders.length} đơn
              </p>

              <div className="inline-flex items-center gap-1">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  className="px-3 py-1.5 rounded border border-[var(--border-hairline)] bg-white type-sm text-[var(--text-secondary)] disabled:opacity-50 hover:bg-[var(--bg-subtle)] ui-transition cursor-pointer"
                >
                  Trước
                </button>
                {Array.from({ length: totalPages }, (_, idx) => idx + 1).map((page) => (
                  <button
                    key={page}
                    type="button"
                    onClick={() => setCurrentPage(page)}
                    className={`w-8 h-8 rounded type-sm font-semibold tabular-nums ui-transition cursor-pointer ${
                      page === safePage
                        ? 'bg-[var(--accent)] text-white'
                        : 'bg-white border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]'
                    }`}
                  >
                    {page}
                  </button>
                ))}
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  className="px-3 py-1.5 rounded border border-[var(--border-hairline)] bg-white type-sm text-[var(--text-secondary)] disabled:opacity-50 hover:bg-[var(--bg-subtle)] ui-transition cursor-pointer"
                >
                  Sau
                </button>
              </div>
            </div>
          )}
        </section>
      </div>

      <CreateOrderModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreate={handleCreateOrder}
      />

      <OrderDetailDrawer
        order={selectedOrder}
        onClose={() => setSelectedOrder(null)}
        onAssignShipper={handleAssignShipper}
        onTransitionStatus={handleTransitionStatus}
        onOrderUpdated={(updated) => {
          setOrders((prev) => prev.map((o) => (o.id === updated.id ? updated : o)));
          setSelectedOrder(updated);
        }}
      />
    </div>
  );
}
