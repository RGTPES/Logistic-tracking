import { useState, type FormEvent } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  Bell,
  ClipboardList,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  Search,
  Truck,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import type { UserRole } from '../types/auth';

interface NavItem {
  to: string;
  label: string;
  icon: typeof LayoutDashboard;
  roles: UserRole[];
}

interface NavSection {
  title: string;
  items: NavItem[];
}

const ADMIN_SECTIONS: NavSection[] = [
  {
    title: 'Điều phối',
    items: [
      { to: '/', label: 'Tổng quan', icon: LayoutDashboard, roles: ['ADMIN'] },
      { to: '/orders', label: 'Đơn hàng', icon: Package, roles: ['ADMIN'] },
      { to: '/shippers', label: 'Tài xế (Shipper)', icon: Truck, roles: ['ADMIN'] },
      { to: '/incidents', label: 'Sự cố giao hàng', icon: AlertTriangle, roles: ['ADMIN'] },
    ],
  },
  {
    title: 'Tra cứu và hệ thống',
    items: [
      { to: '/track', label: 'Tra cứu vận đơn', icon: Search, roles: ['ADMIN'] },
      { to: '/health', label: 'Hạ tầng hệ thống', icon: Activity, roles: ['ADMIN'] },
    ],
  },
];

const SHIPPER_SECTIONS: NavSection[] = [
  {
    title: 'Giao nhận',
    items: [
      { to: '/my-orders', label: 'Đơn của tôi', icon: ClipboardList, roles: ['SHIPPER'] },
      { to: '/track', label: 'Tra cứu vận đơn', icon: Search, roles: ['SHIPPER'] },
      { to: '/health', label: 'Hạ tầng hệ thống', icon: Activity, roles: ['SHIPPER'] },
    ],
  },
];

function getInitials(fullName?: string): string {
  if (!fullName) return 'NV';
  const parts = fullName.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function Layout() {
  const { user, isDemoMode, logout } = useAuth();
  const navigate = useNavigate();

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [headerSearch, setHeaderSearch] = useState('');

  const sections = user?.role === 'SHIPPER' ? SHIPPER_SECTIONS : ADMIN_SECTIONS;
  const roleLabel = user?.role === 'ADMIN' ? 'Điều phối viên' : 'Tài xế giao hàng';

  async function handleLogout() {
    await logout();
    navigate('/login', { replace: true });
  }

  function handleHeaderSearchSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const q = headerSearch.trim();
    if (!q) return;
    if (user?.role === 'SHIPPER') {
      navigate('/my-orders');
    } else if (/^0\d+/.test(q) && q.length >= 8) {
      navigate('/shippers');
    } else {
      navigate('/orders');
    }
    setHeaderSearch('');
  }

  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Fixed 60px ArchitectUI-inspired Top Header Bar */}
      <header className="h-[60px] bg-[var(--bg-header)] arch-header-shadow border-b border-[var(--border-hairline)] sticky top-0 z-30 flex items-center justify-between pr-4 sm:pr-6">
        <div className="flex items-center h-full min-w-0">
          {/* Left brand zone matching sidebar width on desktop */}
          <div
            className={`h-full flex items-center justify-between px-4 sm:px-5 border-r border-[var(--border-hairline)]/80 bg-white shrink-0 ui-transition ${
              sidebarCollapsed ? 'lg:w-[72px] lg:justify-center' : 'lg:w-64'
            }`}
          >
            <Link
              to={user?.role === 'SHIPPER' ? '/my-orders' : '/'}
              className={`text-xl font-bold tracking-[-0.03em] text-[var(--text-primary)] truncate ${
                sidebarCollapsed ? 'lg:hidden' : ''
              }`}
            >
              Vận Đơn
            </Link>

            {/* Desktop collapse toggle */}
            <button
              type="button"
              aria-label={sidebarCollapsed ? 'Mở rộng thanh điều hướng' : 'Thu gọn thanh điều hướng'}
              onClick={() => setSidebarCollapsed((prev) => !prev)}
              className="hidden lg:inline-flex items-center justify-center w-8 h-8 rounded-md text-[var(--accent)] hover:bg-[var(--accent-soft)] ui-transition cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>

            {/* Mobile drawer toggle */}
            <button
              type="button"
              aria-label="Mở menu điều hướng"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden inline-flex items-center justify-center w-8 h-8 ml-2 rounded-md text-[var(--accent)] hover:bg-[var(--accent-soft)] ui-transition cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
          </div>

          {/* Left-center quick search */}
          <form
            onSubmit={handleHeaderSearchSubmit}
            className="hidden md:flex items-center ml-5 relative"
          >
            <Search className="w-4 h-4 text-[var(--accent)] absolute left-3.5 pointer-events-none" />
            <input
              type="search"
              value={headerSearch}
              onChange={(e) => setHeaderSearch(e.target.value)}
              placeholder="Tìm mã vận đơn, tài xế..."
              className="w-64 lg:w-72 pl-10 pr-4 py-1.5 rounded-full bg-white border border-[var(--border-hairline)] type-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)] ui-transition"
            />
          </form>
        </div>

        {/* Right cluster: notification bell, user identity, logout */}
        <div className="flex items-center gap-3 sm:gap-4 shrink-0">
          {user?.role === 'ADMIN' && (
            <Link
              to="/incidents"
              aria-label="Xem sự cố giao hàng đang mở"
              className="relative w-9 h-9 rounded-full bg-[#FDE8EC] text-[var(--arch-red)] hover:bg-[#FAD2DB] flex items-center justify-center ui-transition"
            >
              <Bell className="w-4 h-4" />
              <span
                aria-hidden="true"
                className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[var(--arch-red)] ring-2 ring-white"
              />
            </Link>
          )}

          <div className="hidden sm:block h-7 w-px bg-[var(--border-hairline)]" />

          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-full bg-[var(--accent)] text-white flex items-center justify-center type-sm font-bold shrink-0">
              {getInitials(user?.fullName)}
            </div>
            <div className="hidden sm:block leading-tight min-w-0">
              <p className="type-sm font-semibold text-[var(--text-primary)] truncate max-w-[160px]">
                {user?.fullName}
              </p>
              <p className="type-sm text-[var(--text-muted)] truncate">
                {roleLabel}{isDemoMode ? ', xem trước' : ''}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void handleLogout()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[var(--border-hairline)] bg-white hover:bg-[var(--bg-subtle)] text-[var(--text-primary)] type-sm font-medium ui-transition cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span className="hidden sm:inline">Đăng xuất</span>
          </button>
        </div>
      </header>

      {/* Body shell: light collapsible sidebar + workspace */}
      <div className="flex-1 flex min-w-0">
        {/* Desktop Light Sidebar */}
        <aside
          className={`hidden lg:flex flex-col bg-white arch-header-shadow border-r border-[var(--border-hairline)]/80 shrink-0 ui-transition ${
            sidebarCollapsed ? 'w-[72px]' : 'w-64'
          }`}
        >
          <nav aria-label="Điều hướng chính" className="flex-1 py-4 px-3 space-y-5 overflow-y-auto">
            {sections.map((section) => (
              <div key={section.title} className="space-y-1">
                {!sidebarCollapsed && (
                  <p className="px-3 pb-1 type-sm font-bold text-[var(--accent)]">
                    {section.title}
                  </p>
                )}
                {section.items.map(({ to, label, icon: Icon }) => (
                  <NavLink
                    key={to}
                    to={to}
                    end={to === '/'}
                    title={sidebarCollapsed ? label : undefined}
                    className={({ isActive }) =>
                      `flex items-center gap-3 rounded-md py-2.5 type-body ui-transition ${
                        sidebarCollapsed ? 'justify-center px-2' : 'px-3.5'
                      } ${
                        isActive
                          ? 'bg-[var(--accent-soft)] text-[var(--accent)] font-semibold'
                          : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] font-medium'
                      }`
                    }
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    {!sidebarCollapsed && <span className="truncate">{label}</span>}
                  </NavLink>
                ))}
              </div>
            ))}
          </nav>

          {!sidebarCollapsed && (
            <div className="p-4 border-t border-[var(--border-hairline)]">
              <p className="type-sm font-medium text-[var(--text-secondary)]">
                Hệ thống Theo dõi Giao hàng
              </p>
              <p className="type-sm text-[var(--text-muted)] mt-0.5">
                Đề tài 15, Gemini AI
              </p>
            </div>
          )}
        </aside>

        {/* Mobile slide-over drawer */}
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <div
              className="fixed inset-0 bg-slate-950/45"
              onClick={() => setMobileMenuOpen(false)}
            />
            <aside className="relative z-10 w-72 max-w-[82vw] bg-white h-full flex flex-col border-r border-[var(--border-hairline)]">
              <div className="h-[60px] px-5 border-b border-[var(--border-hairline)] flex items-center justify-between">
                <span className="text-xl font-bold tracking-[-0.03em] text-[var(--text-primary)]">
                  Vận Đơn
                </span>
                <button
                  type="button"
                  aria-label="Đóng menu"
                  onClick={() => setMobileMenuOpen(false)}
                  className="p-1.5 rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] ui-transition cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <nav className="flex-1 py-4 px-3 space-y-5 overflow-y-auto">
                {sections.map((section) => (
                  <div key={section.title} className="space-y-1">
                    <p className="px-3 pb-1 type-sm font-bold text-[var(--accent)]">
                      {section.title}
                    </p>
                    {section.items.map(({ to, label, icon: Icon }) => (
                      <NavLink
                        key={to}
                        to={to}
                        end={to === '/'}
                        onClick={() => setMobileMenuOpen(false)}
                        className={({ isActive }) =>
                          `flex items-center gap-3 px-3.5 py-2.5 rounded-md type-body ui-transition ${
                            isActive
                              ? 'bg-[var(--accent-soft)] text-[var(--accent)] font-semibold'
                              : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] font-medium'
                          }`
                        }
                      >
                        <Icon className="w-4 h-4 shrink-0" />
                        <span>{label}</span>
                      </NavLink>
                    ))}
                  </div>
                ))}
              </nav>

              <div className="p-4 border-t border-[var(--border-hairline)]">
                <button
                  type="button"
                  onClick={() => void handleLogout()}
                  className="w-full flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-md border border-[var(--border-hairline)] type-body font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] ui-transition cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Đăng xuất</span>
                </button>
              </div>
            </aside>
          </div>
        )}

        {/* Main Workspace */}
        <main className="flex-1 min-w-0">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
