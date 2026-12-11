import { useEffect, useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import type {
  CreateShipperRequest,
  Shipper,
  ShipperStatus,
  UpdateShipperRequest,
} from '../../types/shipper';

interface ShipperFormModalProps {
  open: boolean;
  shipper: Shipper | null;
  onClose: () => void;
  onCreate: (payload: CreateShipperRequest) => Promise<void>;
  onUpdate: (id: string, payload: UpdateShipperRequest) => Promise<void>;
}

const VEHICLE_OPTIONS = ['Xe máy', 'Xe tải nhỏ', 'Xe van'];

export function ShipperFormModal({
  open,
  shipper,
  onClose,
  onCreate,
  onUpdate,
}: ShipperFormModalProps) {
  const isEdit = shipper !== null;

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [vehicleType, setVehicleType] = useState('Xe máy');
  const [licensePlate, setLicensePlate] = useState('');
  const [currentArea, setCurrentArea] = useState('');
  const [status, setStatus] = useState<ShipperStatus>('AVAILABLE');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (shipper) {
      setFullName(shipper.fullName);
      setEmail(shipper.email);
      setPassword('');
      setPhone(shipper.phone);
      setVehicleType(shipper.vehicleType || 'Xe máy');
      setLicensePlate(shipper.licensePlate);
      setCurrentArea(shipper.currentArea);
      setStatus(shipper.status);
    } else {
      setFullName('');
      setEmail('');
      setPassword('');
      setPhone('');
      setVehicleType('Xe máy');
      setLicensePlate('');
      setCurrentArea('');
      setStatus('AVAILABLE');
    }
  }, [open, shipper]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !submitting) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, submitting, onClose]);

  if (!open) return null;

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    if (!fullName.trim() || !phone.trim() || !licensePlate.trim() || !currentArea.trim()) {
      setError('Vui lòng điền đầy đủ họ tên, số điện thoại, biển số xe và khu vực phụ trách.');
      return;
    }

    if (!isEdit) {
      if (!email.trim()) {
        setError('Vui lòng nhập email đăng nhập cho tài xế.');
        return;
      }
      if (password.length < 6) {
        setError('Mật khẩu tạm phải có ít nhất 6 ký tự.');
        return;
      }
    }

    setSubmitting(true);
    try {
      if (isEdit && shipper) {
        await onUpdate(shipper.id, {
          fullName,
          phone,
          vehicleType,
          licensePlate,
          currentArea,
          status,
        });
      } else {
        await onCreate({
          fullName,
          email,
          password,
          phone,
          vehicleType,
          licensePlate,
          currentArea,
        });
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể lưu thông tin tài xế.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-slate-950/50"
        onClick={() => {
          if (!submitting) onClose();
        }}
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="shipper-modal-title"
        className="relative z-10 w-full max-w-lg bg-[var(--bg-surface)] rounded-xl border border-[var(--border-hairline)] shadow-xl overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-[var(--border-hairline)] flex items-center justify-between gap-4">
          <h2 id="shipper-modal-title" className="type-heading font-bold text-[var(--text-primary)]">
            {isEdit ? 'Cập nhật thông tin tài xế' : 'Thêm tài xế giao hàng'}
          </h2>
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

        <form onSubmit={(e) => void handleSubmit(e)} className="p-6 space-y-4">
          {error && (
            <div
              role="alert"
              className="p-3 rounded-lg bg-[var(--status-err-bg)] text-[var(--status-err-text)] type-sm"
            >
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5 sm:col-span-2">
              <label htmlFor="shp-fullname" className="block type-sm font-medium text-[var(--text-primary)]">
                Họ và tên
              </label>
              <input
                id="shp-fullname"
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Ví dụ: Nguyễn Văn An"
                className="w-full px-3.5 py-2 rounded-lg border border-[var(--border-hairline)] type-body focus:outline-none focus:border-[var(--accent)] ui-transition"
              />
            </div>

            {!isEdit ? (
              <>
                <div className="space-y-1.5">
                  <label htmlFor="shp-email" className="block type-sm font-medium text-[var(--text-primary)]">
                    Email đăng nhập
                  </label>
                  <input
                    id="shp-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="shipper@logistic.local"
                    className="w-full px-3.5 py-2 rounded-lg border border-[var(--border-hairline)] type-body focus:outline-none focus:border-[var(--accent)] ui-transition"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="shp-password" className="block type-sm font-medium text-[var(--text-primary)]">
                    Mật khẩu tạm
                  </label>
                  <input
                    id="shp-password"
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Tối thiểu 6 ký tự"
                    className="w-full px-3.5 py-2 rounded-lg border border-[var(--border-hairline)] type-body focus:outline-none focus:border-[var(--accent)] ui-transition"
                  />
                </div>
              </>
            ) : (
              <div className="space-y-1.5 sm:col-span-2">
                <label className="block type-sm font-medium text-[var(--text-muted)]">
                  Email đăng nhập
                </label>
                <p className="px-3.5 py-2 rounded-lg bg-[var(--bg-subtle)] text-[var(--text-secondary)] type-body">
                  {email}
                </p>
              </div>
            )}

            <div className="space-y-1.5">
              <label htmlFor="shp-phone" className="block type-sm font-medium text-[var(--text-primary)]">
                Số điện thoại
              </label>
              <input
                id="shp-phone"
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="0901234567"
                className="w-full px-3.5 py-2 rounded-lg border border-[var(--border-hairline)] type-body tabular-nums focus:outline-none focus:border-[var(--accent)] ui-transition"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="shp-vehicle" className="block type-sm font-medium text-[var(--text-primary)]">
                Loại phương tiện
              </label>
              <select
                id="shp-vehicle"
                value={vehicleType}
                onChange={(e) => setVehicleType(e.target.value)}
                className="w-full px-3.5 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] type-body focus:outline-none focus:border-[var(--accent)] ui-transition"
              >
                {VEHICLE_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="shp-plate" className="block type-sm font-medium text-[var(--text-primary)]">
                Biển số xe
              </label>
              <input
                id="shp-plate"
                type="text"
                required
                value={licensePlate}
                onChange={(e) => setLicensePlate(e.target.value)}
                placeholder="59X1-123.45"
                className="w-full px-3.5 py-2 rounded-lg border border-[var(--border-hairline)] type-body tabular-nums focus:outline-none focus:border-[var(--accent)] ui-transition"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="shp-area" className="block type-sm font-medium text-[var(--text-primary)]">
                Khu vực phụ trách
              </label>
              <input
                id="shp-area"
                type="text"
                required
                value={currentArea}
                onChange={(e) => setCurrentArea(e.target.value)}
                placeholder="Quận 1, TP.HCM"
                className="w-full px-3.5 py-2 rounded-lg border border-[var(--border-hairline)] type-body focus:outline-none focus:border-[var(--accent)] ui-transition"
              />
            </div>

            {isEdit && (
              <div className="space-y-1.5 sm:col-span-2">
                <label htmlFor="shp-status" className="block type-sm font-medium text-[var(--text-primary)]">
                  Trạng thái sẵn sàng
                </label>
                <select
                  id="shp-status"
                  value={status}
                  onChange={(e) => setStatus(e.target.value as ShipperStatus)}
                  className="w-full px-3.5 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] type-body focus:outline-none focus:border-[var(--accent)] ui-transition"
                >
                  <option value="AVAILABLE">Sẵn sàng</option>
                  <option value="BUSY">Đang giao</option>
                  <option value="OFFLINE">Ngoại tuyến</option>
                </select>
              </div>
            )}
          </div>

          <div className="pt-4 border-t border-[var(--border-hairline)] flex items-center justify-end gap-3">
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
              className="px-5 py-2 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white type-body font-semibold disabled:opacity-60 ui-transition cursor-pointer"
            >
              {submitting ? 'Đang lưu...' : isEdit ? 'Lưu thay đổi' : 'Tạo tài xế'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
