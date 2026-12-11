import { useCallback, useEffect, useMemo, useState } from 'react';
import { Lock, Pencil, Plus, Search, Unlock } from 'lucide-react';
import { ShipperDetailDrawer } from '../components/shippers/ShipperDetailDrawer';
import { ShipperFormModal } from '../components/shippers/ShipperFormModal';
import {
  createShipper,
  listShippers,
  toggleShipperActive,
  updateShipper,
} from '../services/shipperService';
import {
  SHIPPER_STATUS_LABELS,
  type CreateShipperRequest,
  type Shipper,
  type ShipperStatus,
  type UpdateShipperRequest,
} from '../types/shipper';

type StatusFilter = ShipperStatus | 'ALL';

const FILTER_TABS: { value: StatusFilter; label: string }[] = [
  { value: 'ALL', label: 'Tất cả' },
  { value: 'AVAILABLE', label: 'Sẵn sàng' },
  { value: 'BUSY', label: 'Đang giao' },
  { value: 'OFFLINE', label: 'Ngoại tuyến' },
];

export function ShippersPage() {
  const [shippers, setShippers] = useState<Shipper[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingShipper, setEditingShipper] = useState<Shipper | null>(null);
  const [selectedShipper, setSelectedShipper] = useState<Shipper | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const fetchShippers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await listShippers();
      setShippers(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không tải được danh sách tài xế.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchShippers();
  }, [fetchShippers]);

  const counts = useMemo(() => {
    let available = 0;
    let busy = 0;
    let offline = 0;
    for (const s of shippers) {
      if (s.status === 'AVAILABLE') available++;
      else if (s.status === 'BUSY') busy++;
      else offline++;
    }
    return {
      total: shippers.length,
      available,
      busy,
      offline,
    };
  }, [shippers]);

  const filteredShippers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return shippers.filter((item) => {
      const matchesStatus = statusFilter === 'ALL' || item.status === statusFilter;
      if (!matchesStatus) return false;
      if (!q) return true;
      return (
        item.fullName.toLowerCase().includes(q) ||
        item.phone.toLowerCase().includes(q) ||
        item.licensePlate.toLowerCase().includes(q) ||
        item.currentArea.toLowerCase().includes(q) ||
        item.email.toLowerCase().includes(q)
      );
    });
  }, [shippers, searchQuery, statusFilter]);

  async function handleCreateShipper(payload: CreateShipperRequest) {
    const created = await createShipper(payload);
    setShippers((prev) => [created, ...prev]);
    setNotice(`Đã thêm tài xế ${created.fullName}.`);
  }

  async function handleUpdateShipper(id: string, payload: UpdateShipperRequest) {
    const updated = await updateShipper(id, payload);
    setShippers((prev) => prev.map((item) => (item.id === id ? updated : item)));
    setSelectedShipper((prev) => (prev && prev.id === id ? updated : prev));
    setNotice(`Đã cập nhật thông tin tài xế ${updated.fullName}.`);
  }

  async function handleToggleActive(shipper: Shipper) {
    setTogglingId(shipper.id);
    setError(null);
    try {
      const updated = await toggleShipperActive(shipper.id);
      setShippers((prev) => prev.map((item) => (item.id === shipper.id ? updated : item)));
      setSelectedShipper((prev) => (prev && prev.id === shipper.id ? updated : prev));
      setNotice(
        updated.isActive
          ? `Đã mở khóa tài khoản ${updated.fullName}.`
          : `Đã khóa tài khoản ${updated.fullName}.`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể đổi trạng thái tài khoản.');
    } finally {
      setTogglingId(null);
    }
  }

  async function handleQuickStatusChange(shipper: Shipper, nextStatus: ShipperStatus) {
    await handleUpdateShipper(shipper.id, {
      fullName: shipper.fullName,
      phone: shipper.phone,
      vehicleType: shipper.vehicleType,
      licensePlate: shipper.licensePlate,
      currentArea: shipper.currentArea,
      status: nextStatus,
    });
  }

  function renderStatusCell(status: ShipperStatus) {
    if (status === 'AVAILABLE') {
      return (
        <span className="inline-flex items-center px-2.5 py-1 rounded-md type-sm font-semibold bg-[var(--status-ok-bg)] text-[var(--status-ok-text)]">
          {SHIPPER_STATUS_LABELS[status]}
        </span>
      );
    }
    if (status === 'BUSY') {
      return (
        <span className="inline-flex items-center px-2.5 py-1 rounded-md type-sm font-semibold bg-[var(--status-warn-bg)] text-[var(--status-warn-text)]">
          {SHIPPER_STATUS_LABELS[status]}
        </span>
      );
    }
    return (
      <span className="inline-flex items-center px-2.5 py-1 rounded-md type-sm font-semibold bg-[var(--bg-subtle)] text-[var(--text-muted)]">
        {SHIPPER_STATUS_LABELS[status]}
      </span>
    );
  }

  return (
    <div className="p-4 sm:p-7 max-w-7xl mx-auto space-y-6">
      {/* Page header with 1 primary CTA */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="type-heading font-bold text-[var(--text-primary)]">
            Quản lý tài xế giao hàng
          </h1>
          <p className="type-body text-[var(--text-muted)] mt-1">
            Tạo tài khoản tài xế, theo dõi tình trạng sẵn sàng và danh sách đơn đang phụ trách.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setEditingShipper(null);
            setModalOpen(true);
          }}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white type-body font-semibold ui-transition cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Thêm tài xế</span>
        </button>
      </div>

      {/* Compact operational summary row separated by hairlines */}
      <div className="grid grid-cols-2 sm:grid-cols-4 bg-[var(--bg-surface)] rounded-xl border border-[var(--border-hairline)] divide-y sm:divide-y-0 sm:divide-x divide-[var(--border-hairline)]">
        <div className="px-5 py-4">
          <p className="type-sm text-[var(--text-muted)]">Tổng tài xế</p>
          <p className="type-heading font-bold text-[var(--text-primary)] tabular-nums mt-1">
            {counts.total}
          </p>
        </div>
        <div className="px-5 py-4">
          <p className="type-sm text-[var(--text-muted)]">Sẵn sàng nhận đơn</p>
          <p className="type-heading font-bold text-[var(--status-ok-text)] tabular-nums mt-1">
            {counts.available}
          </p>
        </div>
        <div className="px-5 py-4">
          <p className="type-sm text-[var(--text-muted)]">Đang giao hàng</p>
          <p className="type-heading font-bold text-[var(--status-warn-text)] tabular-nums mt-1">
            {counts.busy}
          </p>
        </div>
        <div className="px-5 py-4">
          <p className="type-sm text-[var(--text-muted)]">Ngoại tuyến</p>
          <p className="type-heading font-bold text-[var(--text-secondary)] tabular-nums mt-1">
            {counts.offline}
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
        <div role="alert" className="px-4 py-3 rounded-lg bg-[var(--status-err-bg)] text-[var(--status-err-text)] type-sm font-medium">
          {error}
        </div>
      )}

      {/* Filter & search controls */}
      <div className="bg-[var(--bg-surface)] rounded-xl border border-[var(--border-hairline)] overflow-hidden">
        <div className="p-4 border-b border-[var(--border-hairline)] flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div
            role="tablist"
            aria-label="Lọc tài xế theo trạng thái"
            className="inline-flex p-1 rounded-lg bg-[var(--bg-subtle)] border border-[var(--border-hairline)] self-start overflow-x-auto max-w-full"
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
                      ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="relative w-full md:w-80">
            <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm tên, SĐT, biển số, khu vực..."
              className="w-full pl-9 pr-3.5 py-2 rounded-lg border border-[var(--border-hairline)] type-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)] ui-transition"
            />
          </div>
        </div>

        {/* Responsive table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)]/60">
                <th className="py-3 px-4 type-sm font-semibold text-[var(--text-secondary)]">Tài xế</th>
                <th className="py-3 px-4 type-sm font-semibold text-[var(--text-secondary)]">Liên hệ</th>
                <th className="py-3 px-4 type-sm font-semibold text-[var(--text-secondary)]">Phương tiện</th>
                <th className="py-3 px-4 type-sm font-semibold text-[var(--text-secondary)]">Khu vực</th>
                <th className="py-3 px-4 type-sm font-semibold text-[var(--text-secondary)]">Trạng thái</th>
                <th className="py-3 px-4 type-sm font-semibold text-[var(--text-secondary)]">Đơn đang giao</th>
                <th className="py-3 px-4 type-sm font-semibold text-[var(--text-secondary)] text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-hairline)]">
              {loading && (
                <tr>
                  <td colSpan={7} className="py-10 px-4 text-center type-body text-[var(--text-muted)]">
                    Đang tải danh sách tài xế...
                  </td>
                </tr>
              )}

              {!loading && filteredShippers.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-10 px-4 text-center type-body text-[var(--text-muted)]">
                    Không tìm thấy tài xế phù hợp với bộ lọc hiện tại.
                  </td>
                </tr>
              )}

              {!loading &&
                filteredShippers.map((shipper) => (
                  <tr
                    key={shipper.id}
                    className={`hover:bg-[var(--bg-subtle)]/40 ui-transition ${
                      !shipper.isActive ? 'opacity-65' : ''
                    }`}
                  >
                    <td className="py-3.5 px-4 align-top">
                      <p className="type-body font-semibold text-[var(--text-primary)]">
                        {shipper.fullName}
                      </p>
                      <p className="type-sm text-[var(--text-muted)]">{shipper.email}</p>
                      {!shipper.isActive && (
                        <p className="type-sm text-[var(--status-err-text)] mt-0.5">
                          Tài khoản đã khóa
                        </p>
                      )}
                    </td>

                    <td className="py-3.5 px-4 align-top type-body text-[var(--text-primary)] tabular-nums whitespace-nowrap">
                      {shipper.phone}
                    </td>

                    <td className="py-3.5 px-4 align-top">
                      <p className="type-body text-[var(--text-primary)]">{shipper.vehicleType}</p>
                      <p className="type-sm text-[var(--text-muted)] tabular-nums">
                        {shipper.licensePlate}
                      </p>
                    </td>

                    <td className="py-3.5 px-4 align-top type-body text-[var(--text-secondary)]">
                      {shipper.currentArea}
                    </td>

                    <td className="py-3.5 px-4 align-top whitespace-nowrap">
                      {renderStatusCell(shipper.status)}
                    </td>

                    <td className="py-3.5 px-4 align-top">
                      <button
                        type="button"
                        onClick={() => setSelectedShipper(shipper)}
                        className="type-sm font-semibold text-[var(--accent)] hover:text-[var(--accent-hover)] tabular-nums cursor-pointer"
                      >
                        {shipper.activeOrderCount} đơn
                      </button>
                    </td>

                    <td className="py-3.5 px-4 align-top text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => setSelectedShipper(shipper)}
                          className="type-sm font-medium text-[var(--text-secondary)] hover:text-[var(--accent)] ui-transition cursor-pointer"
                        >
                          Xem đơn
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingShipper(shipper);
                            setModalOpen(true);
                          }}
                          className="inline-flex items-center gap-1 type-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] ui-transition cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          <span>Sửa</span>
                        </button>
                        <button
                          type="button"
                          disabled={togglingId === shipper.id}
                          onClick={() => void handleToggleActive(shipper)}
                          className="inline-flex items-center gap-1 type-sm font-medium text-[var(--text-secondary)] hover:text-[var(--status-err-text)] disabled:opacity-50 ui-transition cursor-pointer"
                        >
                          {shipper.isActive ? (
                            <>
                              <Lock className="w-3.5 h-3.5" />
                              <span>Khóa</span>
                            </>
                          ) : (
                            <>
                              <Unlock className="w-3.5 h-3.5" />
                              <span>Mở khóa</span>
                            </>
                          )}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </div>

      <ShipperFormModal
        open={modalOpen}
        shipper={editingShipper}
        onClose={() => setModalOpen(false)}
        onCreate={handleCreateShipper}
        onUpdate={handleUpdateShipper}
      />

      <ShipperDetailDrawer
        shipper={selectedShipper}
        onClose={() => setSelectedShipper(null)}
        onQuickStatusChange={handleQuickStatusChange}
      />
    </div>
  );
}
