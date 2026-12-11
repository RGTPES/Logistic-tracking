import { useEffect, useState, type FormEvent } from 'react';
import { Sparkles, X } from 'lucide-react';
import { extractOrderFromMessage } from '../../services/aiService';
import type { AiConfidence } from '../../types/ai';
import type { CreateOrderRequest } from '../../types/order';

interface CreateOrderModalProps {
  open: boolean;
  onClose: () => void;
  onCreate: (payload: CreateOrderRequest) => Promise<void>;
}

const SAMPLE_AI_MESSAGES = [
  {
    label: 'Tin nhắn đầy đủ (Zalo)',
    text: 'Gửi cho chị Lan 0912345678, 45 Lê Lợi Q1 HCM, 3 hộp bánh trung thu, thu hộ 450k, giao sau 5h chiều',
  },
  {
    label: 'Viết tắt không dấu',
    text: 'gui a nam 0909111222 12 tran hung dao q5 hcm 2 ao so mi cod 350k',
  },
  {
    label: 'Thiếu thông tin (kiểm tra cảnh báo)',
    text: 'Giao chị Hoa 0988123456, 88 Nguyễn Trãi, 1 bộ mỹ phẩm, ko thu ho',
  },
];

const FIELD_LABELS: Record<string, string> = {
  receiverName: 'Tên người nhận',
  receiverPhone: 'Số điện thoại',
  receiverAddress: 'Địa chỉ',
  ward: 'Phường / Xã',
  district: 'Quận / Huyện',
  city: 'Tỉnh / Thành phố',
};

export function CreateOrderModal({ open, onClose, onCreate }: CreateOrderModalProps) {
  const [rawMessage, setRawMessage] = useState('');
  const [extracting, setExtracting] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiConfidence, setAiConfidence] = useState<AiConfidence | null>(null);
  const [missingFields, setMissingFields] = useState<string[]>([]);

  const [receiverName, setReceiverName] = useState('');
  const [receiverPhone, setReceiverPhone] = useState('');
  const [receiverAddress, setReceiverAddress] = useState('');
  const [ward, setWard] = useState('');
  const [district, setDistrict] = useState('');
  const [city, setCity] = useState('TP. Hồ Chí Minh');
  const [itemDescription, setItemDescription] = useState('');
  const [codAmount, setCodAmount] = useState('0');
  const [deliveryNote, setDeliveryNote] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setRawMessage('');
    setExtracting(false);
    setAiError(null);
    setAiConfidence(null);
    setMissingFields([]);
    setError(null);
    setReceiverName('');
    setReceiverPhone('');
    setReceiverAddress('');
    setWard('');
    setDistrict('');
    setCity('TP. Hồ Chí Minh');
    setItemDescription('');
    setCodAmount('0');
    setDeliveryNote('');
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !submitting && !extracting) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, submitting, extracting, onClose]);

  if (!open) return null;

  function isFieldWarned(fieldKey: string): boolean {
    return missingFields.includes(fieldKey);
  }

  function inputBorderClass(fieldKey: string): string {
    if (isFieldWarned(fieldKey)) {
      return 'border-[var(--arch-amber)] bg-[#FEF3C7]/35 focus:border-[var(--arch-amber)]';
    }
    return 'border-[var(--border-hairline)] focus:border-[var(--accent)]';
  }

  async function handleExtractAi() {
    setAiError(null);
    if (!rawMessage.trim()) {
      setAiError('Vui lòng dán tin nhắn tự do của khách trước khi trích xuất.');
      return;
    }

    setExtracting(true);
    try {
      const extracted = await extractOrderFromMessage(rawMessage);
      setReceiverName(extracted.receiverName ?? '');
      setReceiverPhone(extracted.receiverPhone ?? '');
      setReceiverAddress(extracted.receiverAddress ?? '');
      setWard(extracted.ward ?? '');
      setDistrict(extracted.district ?? '');
      setCity(extracted.city ?? '');
      setItemDescription(extracted.itemDescription ?? '');
      setCodAmount(extracted.codAmount !== null ? String(extracted.codAmount) : '0');
      setDeliveryNote(extracted.deliveryNote ?? '');

      setMissingFields(extracted.missingFields ?? []);
      setAiConfidence(extracted.confidence);
    } catch (err) {
      setAiError(
        err instanceof Error
          ? `${err.message} Bạn vẫn có thể nhập thông tin thủ công bên dưới.`
          : 'Không thể trích xuất bằng AI. Bạn vẫn có thể nhập thủ công.',
      );
    } finally {
      setExtracting(false);
    }
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    if (!receiverName.trim() || !receiverPhone.trim() || !receiverAddress.trim()) {
      setError('Vui lòng nhập đầy đủ tên người nhận, số điện thoại và địa chỉ giao.');
      return;
    }

    const parsedCod = Number(codAmount);
    if (Number.isNaN(parsedCod) || parsedCod < 0) {
      setError('Tiền thu hộ COD phải là số lớn hơn hoặc bằng 0.');
      return;
    }

    setSubmitting(true);
    try {
      await onCreate({
        receiverName,
        receiverPhone,
        receiverAddress,
        ward: ward || undefined,
        district: district || undefined,
        city: city || undefined,
        itemDescription: itemDescription || undefined,
        codAmount: parsedCod,
        deliveryNote: deliveryNote || undefined,
        rawMessage: rawMessage.trim() || undefined,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tạo đơn hàng mới.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-slate-950/50"
        onClick={() => {
          if (!submitting && !extracting) onClose();
        }}
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="create-order-title"
        className="relative z-10 w-full max-w-2xl max-h-[92vh] flex flex-col bg-[var(--bg-surface)] rounded-xl border border-[var(--border-hairline)] shadow-xl overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-[var(--border-hairline)] flex items-center justify-between gap-4">
          <div>
            <h2 id="create-order-title" className="type-heading font-bold text-[var(--text-primary)]">
              Tạo đơn giao hàng mới
            </h2>
            <p className="type-sm text-[var(--text-muted)] mt-0.5">
              Dán tin nhắn tự do để Gemini AI điền sẵn hoặc nhập trực tiếp các thông tin bên dưới.
            </p>
          </div>
          <button
            type="button"
            aria-label="Đóng hộp thoại"
            disabled={submitting || extracting}
            onClick={onClose}
            className="p-1.5 rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] ui-transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="flex-1 overflow-y-auto p-6 space-y-5">
          {/* AI #1 Quick Extraction Block */}
          <section className="p-4 rounded-xl bg-[var(--accent-soft)]/45 border border-[var(--accent)]/25 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[var(--accent)]" />
                <h3 className="type-sm font-bold text-[var(--text-primary)]">
                  Nhập nhanh bằng Gemini AI
                </h3>
              </div>

              <select
                aria-label="Chọn tin nhắn mẫu"
                defaultValue=""
                onChange={(e) => {
                  if (e.target.value) setRawMessage(e.target.value);
                }}
                className="px-2.5 py-1 rounded border border-[var(--border-hairline)] bg-white type-sm text-[var(--text-secondary)]"
              >
                <option value="">Chọn tin nhắn mẫu...</option>
                {SAMPLE_AI_MESSAGES.map((s) => (
                  <option key={s.label} value={s.text}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>

            <textarea
              rows={2}
              value={rawMessage}
              onChange={(e) => setRawMessage(e.target.value)}
              placeholder="Ví dụ: Gửi cho chị Lan 0912345678, 45 Lê Lợi Q1 HCM, 3 hộp bánh trung thu, thu hộ 450k..."
              className="w-full px-3.5 py-2 rounded-lg border border-[var(--border-hairline)] bg-white type-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
            />

            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="type-sm text-[var(--text-muted)]">
                Hệ thống luôn để bạn kiểm tra lại trước khi lưu đơn.
              </span>
              <button
                type="button"
                disabled={extracting}
                onClick={() => void handleExtractAi()}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white type-sm font-semibold disabled:opacity-60 ui-transition cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
                <span>{extracting ? 'Đang trích xuất...' : 'Trích xuất thông tin'}</span>
              </button>
            </div>

            {aiError && (
              <p role="alert" className="type-sm text-[var(--status-err-text)] bg-[var(--status-err-bg)] px-3 py-2 rounded-lg">
                {aiError}
              </p>
            )}

            {aiConfidence && (
              <div
                className={`p-3 rounded-lg type-sm ${
                  aiConfidence === 'LOW' || missingFields.length > 0
                    ? 'bg-[var(--status-warn-bg)] text-[var(--status-warn-text)]'
                    : 'bg-[var(--status-ok-bg)] text-[var(--status-ok-text)]'
                }`}
              >
                <p className="font-semibold">
                  Độ tin cậy trích xuất: {aiConfidence === 'HIGH' ? 'Cao' : aiConfidence === 'MEDIUM' ? 'Trung bình' : 'Thấp'}
                </p>
                {missingFields.length > 0 && (
                  <p className="mt-0.5">
                    Cần bổ sung hoặc kiểm tra lại: {missingFields.map((f) => FIELD_LABELS[f] || f).join(', ')}.
                  </p>
                )}
              </div>
            )}
          </section>

          {error && (
            <div
              role="alert"
              className="p-3 rounded-lg bg-[var(--status-err-bg)] text-[var(--status-err-text)] type-sm"
            >
              {error}
            </div>
          )}

          {/* Manual / Reviewable Order Form */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="ord-name" className="block type-sm font-medium text-[var(--text-primary)]">
                Tên người nhận *
              </label>
              <input
                id="ord-name"
                type="text"
                required
                value={receiverName}
                onChange={(e) => setReceiverName(e.target.value)}
                placeholder="Ví dụ: Chị Lan"
                className={`w-full px-3.5 py-2 rounded-lg border type-body focus:outline-none ui-transition ${inputBorderClass('receiverName')}`}
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="ord-phone" className="block type-sm font-medium text-[var(--text-primary)]">
                Số điện thoại người nhận *
              </label>
              <input
                id="ord-phone"
                type="tel"
                required
                value={receiverPhone}
                onChange={(e) => setReceiverPhone(e.target.value)}
                placeholder="0912345678"
                className={`w-full px-3.5 py-2 rounded-lg border type-body tabular-nums focus:outline-none ui-transition ${inputBorderClass('receiverPhone')}`}
              />
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <label htmlFor="ord-address" className="block type-sm font-medium text-[var(--text-primary)]">
                Địa chỉ số nhà, tên đường *
              </label>
              <input
                id="ord-address"
                type="text"
                required
                value={receiverAddress}
                onChange={(e) => setReceiverAddress(e.target.value)}
                placeholder="45 Lê Lợi"
                className={`w-full px-3.5 py-2 rounded-lg border type-body focus:outline-none ui-transition ${inputBorderClass('receiverAddress')}`}
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="ord-ward" className="block type-sm font-medium text-[var(--text-primary)]">
                Phường / Xã
              </label>
              <input
                id="ord-ward"
                type="text"
                value={ward}
                onChange={(e) => setWard(e.target.value)}
                placeholder="Phường Bến Nghé"
                className={`w-full px-3.5 py-2 rounded-lg border type-body focus:outline-none ui-transition ${inputBorderClass('ward')}`}
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="ord-district" className="block type-sm font-medium text-[var(--text-primary)]">
                Quận / Huyện
              </label>
              <input
                id="ord-district"
                type="text"
                value={district}
                onChange={(e) => setDistrict(e.target.value)}
                placeholder="Quận 1"
                className={`w-full px-3.5 py-2 rounded-lg border type-body focus:outline-none ui-transition ${inputBorderClass('district')}`}
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="ord-city" className="block type-sm font-medium text-[var(--text-primary)]">
                Tỉnh / Thành phố
              </label>
              <input
                id="ord-city"
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="TP. Hồ Chí Minh"
                className={`w-full px-3.5 py-2 rounded-lg border type-body focus:outline-none ui-transition ${inputBorderClass('city')}`}
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="ord-cod" className="block type-sm font-medium text-[var(--text-primary)]">
                Tiền thu hộ COD (đ)
              </label>
              <input
                id="ord-cod"
                type="number"
                min={0}
                step={1000}
                value={codAmount}
                onChange={(e) => setCodAmount(e.target.value)}
                className="w-full px-3.5 py-2 rounded-lg border border-[var(--border-hairline)] type-body tabular-nums focus:outline-none focus:border-[var(--accent)] ui-transition"
              />
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <label htmlFor="ord-items" className="block type-sm font-medium text-[var(--text-primary)]">
                Mô tả hàng hóa
              </label>
              <input
                id="ord-items"
                type="text"
                value={itemDescription}
                onChange={(e) => setItemDescription(e.target.value)}
                placeholder="3 hộp bánh trung thu, hàng dễ vỡ"
                className="w-full px-3.5 py-2 rounded-lg border border-[var(--border-hairline)] type-body focus:outline-none focus:border-[var(--accent)] ui-transition"
              />
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <label htmlFor="ord-note" className="block type-sm font-medium text-[var(--text-primary)]">
                Ghi chú giao hàng
              </label>
              <textarea
                id="ord-note"
                rows={2}
                value={deliveryNote}
                onChange={(e) => setDeliveryNote(e.target.value)}
                placeholder="Giao sau 17:00, gọi trước khi đến..."
                className="w-full px-3.5 py-2 rounded-lg border border-[var(--border-hairline)] type-body focus:outline-none focus:border-[var(--accent)] ui-transition"
              />
            </div>
          </div>

          <div className="pt-4 border-t border-[var(--border-hairline)] flex items-center justify-end gap-3">
            <button
              type="button"
              disabled={submitting || extracting}
              onClick={onClose}
              className="px-4 py-2 rounded-lg type-body font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] ui-transition cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={submitting || extracting}
              className="px-5 py-2 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white type-body font-semibold disabled:opacity-60 ui-transition cursor-pointer"
            >
              {submitting ? 'Đang tạo đơn...' : 'Tạo đơn hàng'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
