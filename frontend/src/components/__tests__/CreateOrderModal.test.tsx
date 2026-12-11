import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CreateOrderModal } from '../orders/CreateOrderModal';
import * as aiService from '../../services/aiService';

describe('CreateOrderModal AI re-extraction reset', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('clears stale fields from a previous extraction when extracting a new message', async () => {
    const extractSpy = vi
      .spyOn(aiService, 'extractOrderFromMessage')
      .mockResolvedValueOnce({
        receiverName: 'Chị Lan',
        receiverPhone: '0912345678',
        receiverAddress: '45 Lê Lợi',
        ward: 'Phường Bến Nghé',
        district: 'Quận 1',
        city: 'TP. Hồ Chí Minh',
        itemDescription: '3 hộp bánh trung thu',
        codAmount: 450000,
        deliveryNote: 'Giao sau 5h',
        missingFields: [],
        confidence: 'HIGH',
      })
      .mockResolvedValueOnce({
        receiverName: 'Anh Nam',
        receiverPhone: '0909111222',
        receiverAddress: '12 Trần Hưng Đạo',
        ward: null,
        district: 'Quận 5',
        city: 'TP. Hồ Chí Minh',
        itemDescription: '2 áo sơ mi',
        codAmount: 350000,
        deliveryNote: null,
        missingFields: ['ward'],
        confidence: 'HIGH',
      });

    render(<CreateOrderModal open onClose={vi.fn()} onCreate={vi.fn()} />);

    const messageBox = screen.getByPlaceholderText(/Ví dụ: Gửi cho chị Lan/i);
    fireEvent.change(messageBox, {
      target: { value: 'Gui chi Lan 0912345678 45 Le Loi Q1 giao sau 5h 450k' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Trích xuất thông tin/i }));

    await waitFor(() => {
      expect(screen.getByLabelText(/Ghi chú giao hàng/i)).toHaveValue('Giao sau 5h');
    });
    expect(screen.getByLabelText(/Phường \/ Xã/i)).toHaveValue('Phường Bến Nghé');

    // Re-extract second message without deliveryNote or ward
    fireEvent.change(messageBox, {
      target: { value: 'gui a nam 0909111222 12 tran hung dao q5 hcm 2 ao so mi cod 350k' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Trích xuất thông tin/i }));

    await waitFor(() => {
      expect(screen.getByLabelText(/Tên người nhận/i)).toHaveValue('Anh Nam');
    });

    expect(screen.getByLabelText(/Mô tả hàng hóa/i)).toHaveValue('2 áo sơ mi');
    expect(screen.getByLabelText(/Phường \/ Xã/i)).toHaveValue('');
    expect(screen.getByLabelText(/Ghi chú giao hàng/i)).toHaveValue('');
    expect(extractSpy).toHaveBeenCalledTimes(2);
  });
});
