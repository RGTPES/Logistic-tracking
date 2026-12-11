import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';
import { AuthProvider } from '../../context/AuthContext';
import { AUTH_STORAGE_KEYS } from '../../lib/api';
import { OrdersPage } from '../OrdersPage';
import { PublicTrackingPage } from '../PublicTrackingPage';
import { ShipperOrdersPage } from '../ShipperOrdersPage';

function seedDemoSession(role: 'ADMIN' | 'SHIPPER') {
  localStorage.setItem(AUTH_STORAGE_KEYS.MODE, 'demo');
  localStorage.setItem(AUTH_STORAGE_KEYS.TOKEN, `demo-${role.toLowerCase()}-token`);
  localStorage.setItem(
    AUTH_STORAGE_KEYS.USER,
    JSON.stringify(
      role === 'ADMIN'
        ? {
            id: 'demo-admin-001',
            email: 'admin@logistic.local',
            fullName: 'Nguyễn Quản Trị',
            phone: '0901000001',
            role: 'ADMIN',
          }
        : {
            id: 'demo-shipper-001',
            email: 'shipper1@logistic.local',
            fullName: 'Trần Văn Giao',
            phone: '0902000001',
            role: 'SHIPPER',
          },
    ),
  );
}

describe('QA End-to-End User Journeys', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('QA-E2E-01: Admin extracts customer message with AI, reviews warning, creates order, and sees it in OrdersPage table', async () => {
    seedDemoSession('ADMIN');

    render(
      <MemoryRouter initialEntries={['/orders']}>
        <AuthProvider>
          <Routes>
            <Route path="/orders" element={<OrdersPage />} />
          </Routes>
        </AuthProvider>
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText('LOG-20261209-0014')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Tạo đơn mới/i }));

    const msgInput = screen.getByPlaceholderText(/Ví dụ: Gửi cho chị Lan/i);
    fireEvent.change(msgInput, {
      target: {
        value: 'Giao cho chị Mai 0918777666, 99 Hai Bà Trưng, Q1, HCM, 2 hộp quà, thu hộ 300k',
      },
    });
    fireEvent.click(screen.getByRole('button', { name: /Trích xuất thông tin/i }));

    await waitFor(() => {
      expect(screen.getByLabelText(/Số điện thoại người nhận/i)).toHaveValue('0918777666');
    });

    expect(screen.getByText(/Cần bổ sung hoặc kiểm tra lại/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Tạo đơn hàng/i }));

    await waitFor(() => {
      expect(screen.getAllByText('0918777666').length).toBeGreaterThanOrEqual(1);
    });
    expect(screen.getByText(/Đã tạo đơn hàng LOG-/i)).toBeInTheDocument();
  });

  it('QA-E2E-02: Admin enforces 3-Strike Rule on FAILED (1/3) order before allowing explicit-reject RETURNED', async () => {
    seedDemoSession('ADMIN');

    render(
      <MemoryRouter initialEntries={['/orders']}>
        <AuthProvider>
          <Routes>
            <Route path="/orders" element={<OrdersPage />} />
          </Routes>
        </AuthProvider>
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText('LOG-20261209-0038')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByText('LOG-20261209-0038'));

    const drawer = await screen.findByRole('dialog');
    expect(within(drawer).getByText(/Thất bại: 1\/3 lần/i)).toBeInTheDocument();

    const statusSelect = within(drawer).getByLabelText(/Trạng thái tiếp theo hợp lệ/i);
    fireEvent.change(statusSelect, { target: { value: 'RETURNED' } });

    expect(within(drawer).getByText(/Quy tắc 3-Strike/i)).toBeInTheDocument();
    const submitBtn = within(drawer).getByRole('button', { name: 'Cập nhật trạng thái' });
    expect(submitBtn).toBeDisabled();

    fireEvent.click(
      within(drawer).getByLabelText(/Khách hàng từ chối nhận dứt khoát/i),
    );
    expect(submitBtn).toBeEnabled();

    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(
        screen.getByText(/Đã cập nhật đơn LOG-20261209-0038 sang Đã hoàn hàng/i),
      ).toBeInTheDocument();
    });
  });

  it('QA-E2E-03: Shipper sees strictly own assigned orders on ShipperOrdersPage and completes delivery in 1 click', async () => {
    seedDemoSession('SHIPPER');

    render(
      <MemoryRouter initialEntries={['/shipper/orders']}>
        <AuthProvider>
          <Routes>
            <Route path="/shipper/orders" element={<ShipperOrdersPage />} />
          </Routes>
        </AuthProvider>
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText('LOG-20261209-0014')).toBeInTheDocument();
    });

    // Must not see orders belonging to another shipper (Lê Minh Nhanh)
    expect(screen.queryByText('LOG-20261209-0011')).not.toBeInTheDocument();

    const orderCard = screen.getByText('LOG-20261209-0014').closest('article');
    expect(orderCard).not.toBeNull();
    fireEvent.click(within(orderCard!).getByRole('button', { name: 'Giao thành công' }));

    await waitFor(() => {
      expect(
        screen.getByText(/Đơn LOG-20261209-0014 đã chuyển sang Giao thành công/i),
      ).toBeInTheDocument();
    });
  });

  it('QA-E2E-04: Public guest gets clear 404 message on unknown code and masked PII on valid tracking lookup', async () => {
    localStorage.setItem(AUTH_STORAGE_KEYS.MODE, 'demo');

    render(
      <MemoryRouter initialEntries={['/track']}>
        <AuthProvider>
          <Routes>
            <Route path="/track" element={<PublicTrackingPage />} />
          </Routes>
        </AuthProvider>
      </MemoryRouter>,
    );

    const input = screen.getByLabelText(/Mã vận đơn/i);
    fireEvent.change(input, { target: { value: 'LOG-NONEXISTENT-999' } });
    fireEvent.click(screen.getByRole('button', { name: 'Tra cứu' }));

    await waitFor(() => {
      expect(
        screen.getByText(/Không tìm thấy thông tin cho mã vận đơn LOG-NONEXISTENT-999/i),
      ).toBeInTheDocument();
    });

    fireEvent.change(input, { target: { value: 'LOG-20261209-0014' } });
    fireEvent.click(screen.getByRole('button', { name: 'Tra cứu' }));

    await waitFor(() => {
      expect(screen.getByText('Nguyễn Thị Lan')).toBeInTheDocument();
    });
    expect(screen.getByText('091****678')).toBeInTheDocument();
    expect(screen.getByText('Quận 1, TP. Hồ Chí Minh')).toBeInTheDocument();
    expect(screen.queryByText(/45 Lê Lợi/)).not.toBeInTheDocument();
  });
});
