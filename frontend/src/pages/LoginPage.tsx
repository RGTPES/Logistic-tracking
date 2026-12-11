import { useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, Eye, EyeOff } from 'lucide-react';
import { LoginShowcaseCarousel } from '../components/auth/LoginShowcaseCarousel';
import { useAuth } from '../context/AuthContext';
import type { UserRole } from '../types/auth';

export function LoginPage() {
  const { user, login, loginAsDemo } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState('admin@logistic.local');
  const [password, setPassword] = useState('Admin@123');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [previewRole, setPreviewRole] = useState<UserRole>('ADMIN');

  if (user) {
    const defaultTarget = user.role === 'SHIPPER' ? '/my-orders' : '/';
    return <Navigate to={defaultTarget} replace />;
  }

  const fromState = location.state as { from?: { pathname?: string } } | null;
  const redirectAfterLogin = (role: UserRole) => {
    const requested = fromState?.from?.pathname;
    if (requested && requested !== '/login') {
      return requested;
    }
    return role === 'SHIPPER' ? '/my-orders' : '/';
  };

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    if (!email.trim() || !password) {
      setError('Vui lòng nhập đầy đủ email và mật khẩu.');
      return;
    }

    setSubmitting(true);
    try {
      const loggedInUser = await login(email, password);
      navigate(redirectAfterLogin(loggedInUser.role), { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Đăng nhập thất bại.');
    } finally {
      setSubmitting(false);
    }
  }

  function handleRolePresetChange(role: UserRole) {
    setPreviewRole(role);
    setError(null);
    if (role === 'ADMIN') {
      setEmail('admin@logistic.local');
      setPassword('Admin@123');
    } else {
      setEmail('shipper1@logistic.local');
      setPassword('Shipper@123');
    }
  }

  function handleEnterPreview() {
    const demoUser = loginAsDemo(previewRole);
    navigate(redirectAfterLogin(demoUser.role), { replace: true });
  }

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-[1.08fr_1fr] bg-[var(--bg-surface)]">
      {/* Left architectural brand stage */}
      <section className="bg-[var(--bg-rail)] text-white px-6 py-8 lg:px-12 lg:py-10 flex flex-col justify-between">
        <header className="flex items-center justify-between">
          <span className="text-2xl font-bold tracking-[-0.03em] text-white">
            Vận Đơn
          </span>
          <Link
            to="/track"
            className="type-sm font-medium text-slate-300 hover:text-white ui-transition"
          >
            Tra cứu vận đơn
          </Link>
        </header>

        <div className="my-7 lg:my-6 max-w-xl">
          <h1 className="text-3xl sm:text-4xl lg:text-[2.5rem] font-bold leading-[1.12] tracking-[-0.03em] text-white">
            Điều phối giao hàng chính xác từ kho đến tay người nhận
          </h1>
          <p className="type-body text-slate-300 mt-3 max-w-[46ch]">
            Theo dõi trạng thái đơn hàng theo thời gian thực, xử lý sự cố kịp thời và trích xuất thông tin nhận hàng tự động.
          </p>

          <LoginShowcaseCarousel />
        </div>

        <footer className="hidden lg:block type-sm text-slate-400">
          Cổng vận hành nội bộ dành cho Điều phối viên và Tài xế giao hàng.
        </footer>
      </section>

      {/* Right clean sign-in workspace */}
      <main className="flex items-center justify-center px-6 py-10 lg:px-14 bg-[var(--bg-surface)]">
        <div className="w-full max-w-md space-y-6">
          <div>
            <h2 className="text-2xl font-bold tracking-[-0.02em] text-[var(--text-primary)]">
              Đăng nhập hệ thống
            </h2>
            <p className="type-body text-[var(--text-muted)] mt-1.5">
              Sử dụng tài khoản nội bộ để truy cập không gian làm việc theo vai trò.
            </p>
          </div>

          {error && (
            <div
              role="alert"
              className="p-3.5 rounded-lg border border-red-200 bg-[var(--status-err-bg)] text-[var(--status-err-text)] type-sm"
            >
              {error}
            </div>
          )}

          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
            <div className="space-y-1.5">
              <label
                htmlFor="email"
                className="block type-sm font-medium text-[var(--text-primary)]"
              >
                Email đăng nhập
              </label>
              <input
                id="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@logistic.local"
                className="w-full px-3.5 py-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)] type-body focus:outline-none focus:border-[var(--accent)] ui-transition"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="password"
                className="block type-sm font-medium text-[var(--text-primary)]"
              >
                Mật khẩu
              </label>
              <div className="relative">
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Nhập mật khẩu"
                  className="w-full pl-3.5 pr-11 py-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)] type-body focus:outline-none focus:border-[var(--accent)] ui-transition"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-[var(--text-muted)] hover:text-[var(--text-primary)] ui-transition cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 px-4 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white font-semibold type-body disabled:opacity-60 ui-transition cursor-pointer"
            >
              {submitting ? 'Đang đăng nhập...' : 'Đăng nhập'}
            </button>
          </form>

          {/* Role preview segmented control separated by 1px hairline */}
          <div className="pt-5 border-t border-[var(--border-hairline)] space-y-3">
            <p className="type-sm font-medium text-[var(--text-secondary)]">
              Chọn nhanh tài khoản mẫu hoặc xem trước giao diện
            </p>

            <div
              role="tablist"
              aria-label="Chọn vai trò xem trước"
              className="grid grid-cols-2 p-1 rounded-lg bg-[var(--bg-subtle)] border border-[var(--border-hairline)]"
            >
              <button
                type="button"
                role="tab"
                aria-selected={previewRole === 'ADMIN'}
                onClick={() => handleRolePresetChange('ADMIN')}
                className={`py-2 px-3 rounded-md type-sm font-medium ui-transition cursor-pointer ${
                  previewRole === 'ADMIN'
                    ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                Điều phối viên
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={previewRole === 'SHIPPER'}
                onClick={() => handleRolePresetChange('SHIPPER')}
                className={`py-2 px-3 rounded-md type-sm font-medium ui-transition cursor-pointer ${
                  previewRole === 'SHIPPER'
                    ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                Tài xế (Shipper)
              </button>
            </div>

            <div className="flex items-center justify-between gap-3 pt-1">
              <span className="type-sm text-[var(--text-muted)] truncate">
                {previewRole === 'ADMIN'
                  ? 'admin@logistic.local'
                  : 'shipper1@logistic.local'}
              </span>
              <button
                type="button"
                onClick={handleEnterPreview}
                className="inline-flex items-center gap-1.5 type-sm font-semibold text-[var(--accent)] hover:text-[var(--accent-hover)] ui-transition shrink-0 cursor-pointer"
              >
                <span>Vào chế độ xem trước</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="pt-2 border-t border-[var(--border-hairline)]">
            <Link
              to="/track"
              className="type-sm font-medium text-[var(--text-secondary)] hover:text-[var(--accent)] ui-transition"
            >
              Tra cứu mã vận đơn không cần đăng nhập
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
