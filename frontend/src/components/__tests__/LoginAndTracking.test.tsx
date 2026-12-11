import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';
import { AuthProvider } from '../../context/AuthContext';
import { AUTH_STORAGE_KEYS } from '../../lib/api';
import { LoginPage } from '../../pages/LoginPage';
import { PublicTrackingPage } from '../../pages/PublicTrackingPage';

describe('LoginPage and PublicTrackingPage UI', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('renders LoginPage with 3-slide carousel tabs and role preset switcher', () => {
    render(
      <MemoryRouter initialEntries={['/login']}>
        <AuthProvider>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
          </Routes>
        </AuthProvider>
      </MemoryRouter>,
    );

    expect(screen.getByRole('heading', { name: /Đăng nhập hệ thống/i })).toBeInTheDocument();

    // Switch role preset to Shipper updates email input
    const shipperTab = screen.getByRole('tab', { name: /Tài xế \(Shipper\)/i });
    fireEvent.click(shipperTab);
    expect(screen.getByLabelText(/Email đăng nhập/i)).toHaveValue('shipper1@logistic.local');

    // Click 3rd carousel step tab ("Hoàn tất") updates slide caption
    const handoverTab = screen.getByRole('tab', { name: 'Hoàn tất' });
    fireEvent.click(handoverTab);
    expect(screen.getByText('Bàn giao đúng hẹn và minh bạch')).toBeInTheDocument();
  });

  it('looks up tracking code on PublicTrackingPage and displays masked phone and timeline', async () => {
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
    fireEvent.change(input, { target: { value: 'LOG-20261209-0014' } });
    fireEvent.click(screen.getByRole('button', { name: 'Tra cứu' }));

    await waitFor(() => {
      expect(screen.getByText('Nguyễn Thị Lan')).toBeInTheDocument();
    });

    expect(screen.getByText('091****678')).toBeInTheDocument();
    expect(screen.getByText('Quận 1, TP. Hồ Chí Minh')).toBeInTheDocument();
    expect(screen.getByText(/Chi tiết hành trình đơn hàng/i)).toBeInTheDocument();
  });

  it('shows error alert when tracking code does not exist', async () => {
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
    fireEvent.change(input, { target: { value: 'LOG-99999999-0000' } });
    fireEvent.click(screen.getByRole('button', { name: 'Tra cứu' }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(/Không tìm thấy thông tin/i);
    });
  });
});
