import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Package,
  RefreshCw,
  Search,
  Truck,
} from 'lucide-react';
import { SparklineSvg } from '../components/dashboard/SparklineSvg';
import { getDashboardSummary } from '../services/dashboardService';
import type { DashboardPeriod, DashboardSummary } from '../types/dashboard';

const PERIOD_OPTIONS: { value: DashboardPeriod; label: string }[] = [
  { value: 'TODAY', label: 'Hôm nay' },
  { value: 'WEEK', label: '7 ngày qua' },
  { value: 'MONTH', label: 'Tháng này' },
];

const SEVERITY_LABELS: Record<string, string> = {
  HIGH: 'Cao',
  MEDIUM: 'Trung bình',
  LOW: 'Thấp',
};

const INCIDENT_STATUS_LABELS: Record<string, string> = {
  OPEN: 'Đang mở',
  IN_PROGRESS: 'Đang xử lý',
  RESOLVED: 'Đã giải quyết',
};

export function AdminDashboardPage() {
  const [period, setPeriod] = useState<DashboardPeriod>('TODAY');
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [trendIndex, setTrendIndex] = useState(0);
  const [incidentSearch, setIncidentSearch] = useState('');

  const loadDashboard = useCallback(async (selectedPeriod: DashboardPeriod) => {
    setLoading(true);
    setError(null);
    try {
      const data = await getDashboardSummary(selectedPeriod);
      setSummary(data);
      setTrendIndex(0);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không tải được dữ liệu tổng quan.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDashboard(period);
  }, [period, loadDashboard]);

  const filteredIncidents = useMemo(() => {
    if (!summary) return [];
    const q = incidentSearch.trim().toLowerCase();
    if (!q) return summary.recentIncidents;
    return summary.recentIncidents.filter(
      (inc) =>
        inc.trackingCode.toLowerCase().includes(q) ||
        inc.shipperName.toLowerCase().includes(q) ||
        inc.incidentType.toLowerCase().includes(q),
    );
  }, [summary, incidentSearch]);

  const currentTrend = summary?.trendSlides[trendIndex] ?? summary?.trendSlides[0];

  function renderSeverityCell(severity: string) {
    if (severity === 'HIGH') {
      return (
        <span className="inline-flex items-center px-2.5 py-1 rounded-md type-sm font-semibold bg-[var(--status-err-bg)] text-[var(--status-err-text)]">
          {SEVERITY_LABELS[severity]}
        </span>
      );
    }
    if (severity === 'MEDIUM') {
      return (
        <span className="inline-flex items-center px-2.5 py-1 rounded-md type-sm font-semibold bg-[var(--status-warn-bg)] text-[var(--status-warn-text)]">
          {SEVERITY_LABELS[severity]}
        </span>
      );
    }
    return (
      <span className="inline-flex items-center px-2.5 py-1 rounded-md type-sm font-semibold bg-[var(--bg-subtle)] text-[var(--text-secondary)]">
        {SEVERITY_LABELS[severity] || severity}
      </span>
    );
  }

  function renderIncidentStatusCell(status: string) {
    if (status === 'OPEN') {
      return (
        <span className="inline-flex items-center px-2.5 py-1 rounded-md type-sm font-semibold bg-[var(--status-err-bg)] text-[var(--status-err-text)]">
          {INCIDENT_STATUS_LABELS[status]}
        </span>
      );
    }
    if (status === 'IN_PROGRESS') {
      return (
        <span className="inline-flex items-center px-2.5 py-1 rounded-md type-sm font-semibold bg-[var(--accent-soft)] text-[var(--accent)]">
          {INCIDENT_STATUS_LABELS[status]}
        </span>
      );
    }
    return (
      <span className="inline-flex items-center px-2.5 py-1 rounded-md type-sm font-semibold bg-[var(--status-ok-bg)] text-[var(--status-ok-text)]">
        {INCIDENT_STATUS_LABELS[status] || status}
      </span>
    );
  }

  return (
    <div className="min-h-full">
      {/* ArchitectUI-style Page Title Header Strip */}
      <div className="bg-white/60 border-b border-[var(--border-hairline)]/80 px-4 sm:px-7 py-5">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <div className="w-13 h-13 rounded-lg bg-white arch-card flex items-center justify-center shrink-0">
              <Package className="w-6 h-6 text-[var(--accent)]" />
            </div>
            <div className="min-w-0">
              <h1 className="type-heading font-bold text-[var(--text-primary)]">
                Tổng quan vận hành giao hàng
              </h1>
              <p className="type-sm text-[var(--text-muted)] mt-0.5">
                Theo dõi hiệu suất đội ngũ tài xế, tiến độ vận đơn và xử lý sự cố theo thời gian thực.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              aria-label="Làm mới dữ liệu tổng quan"
              disabled={loading}
              onClick={() => void loadDashboard(period)}
              className="w-10 h-10 rounded-md bg-[var(--arch-dark)] hover:bg-slate-800 text-white flex items-center justify-center disabled:opacity-60 ui-transition cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <Link
              to="/orders"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-md bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white type-sm font-semibold ui-transition"
            >
              <span>Quản lý đơn hàng</span>
            </Link>
          </div>
        </div>
      </div>

      {/* Dashboard Main Body */}
      <div className="max-w-7xl mx-auto p-4 sm:p-7 space-y-6">
        {/* Period switcher matching ArchitectUI's Variation pill switch */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div
            role="tablist"
            aria-label="Chọn khoảng thời gian thống kê"
            className="inline-flex items-center gap-1.5"
          >
            {PERIOD_OPTIONS.map((opt) => {
              const active = period === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setPeriod(opt.value)}
                  className={`px-4 py-1.5 rounded-md type-sm font-semibold ui-transition cursor-pointer ${
                    active
                      ? 'bg-[var(--accent)] text-white shadow-xs'
                      : 'text-[var(--text-secondary)] hover:bg-white hover:text-[var(--text-primary)]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="p-4 rounded-lg bg-[var(--status-err-bg)] border border-red-200 text-[var(--status-err-text)] type-body"
          >
            {error}
          </div>
        )}

        {summary && (
          <>
            {/* Row 1: Portfolio Performance style 3-Column KPI Card */}
            <section className="arch-card overflow-hidden">
              <div className="px-5 py-4 border-b border-[var(--border-hairline)] flex items-center justify-between gap-4">
                <h2 className="type-body font-semibold text-[var(--text-secondary)]">
                  Hiệu suất giao hàng
                </h2>
                <Link
                  to="/orders"
                  className="px-3 py-1 rounded border border-[var(--arch-dark)] text-[var(--arch-dark)] hover:bg-[var(--arch-dark)] hover:text-white type-sm font-medium ui-transition"
                >
                  Xem tất cả
                </Link>
              </div>

              <div className="px-6 py-7 grid grid-cols-1 md:grid-cols-3 gap-8">
                {/* KPI 1: In Transit */}
                <div className="flex items-center gap-4">
                  <div className="w-14 h-14 rounded-full bg-[var(--arch-amber)] text-white flex items-center justify-center shrink-0">
                    <Truck className="w-6 h-6" />
                  </div>
                  <div className="min-w-0">
                    <p className="type-sm text-[var(--text-muted)]">Đơn đang giao</p>
                    <p className="text-3xl font-bold text-[var(--text-primary)] tabular-nums leading-tight mt-0.5">
                      {summary.inTransitOrders}
                    </p>
                    <p className="type-sm text-[var(--text-secondary)] flex items-center gap-1 mt-1">
                      <ArrowUpRight className="w-4 h-4 text-[var(--arch-cyan)] shrink-0" />
                      <span>{summary.inTransitDelta}</span>
                    </p>
                  </div>
                </div>

                {/* KPI 2: Open Incidents */}
                <div className="flex items-center gap-4">
                  <div className="w-14 h-14 rounded-full bg-[var(--arch-red)] text-white flex items-center justify-center shrink-0">
                    <AlertTriangle className="w-6 h-6" />
                  </div>
                  <div className="min-w-0">
                    <p className="type-sm text-[var(--text-muted)]">Sự cố đang mở</p>
                    <p className="text-3xl font-bold text-[var(--text-primary)] tabular-nums leading-tight mt-0.5">
                      {summary.openIncidents}
                    </p>
                    <p className="type-sm text-[var(--text-secondary)] flex items-center gap-1 mt-1">
                      <ArrowDownRight className="w-4 h-4 text-[var(--arch-red)] shrink-0" />
                      <span className="tabular-nums">
                        {summary.highSeverityIncidents} ca mức độ cao
                      </span>
                    </p>
                  </div>
                </div>

                {/* KPI 3: Delivery Success Rate */}
                <div className="flex items-center gap-4">
                  <div className="w-14 h-14 rounded-full bg-[var(--arch-green)] text-white flex items-center justify-center shrink-0">
                    <CheckCircle2 className="w-6 h-6" />
                  </div>
                  <div className="min-w-0">
                    <p className="type-sm text-[var(--text-muted)]">Tỷ lệ giao thành công</p>
                    <p className="text-3xl font-bold text-[var(--arch-green)] tabular-nums leading-tight mt-0.5">
                      {summary.successRate.toFixed(1).replace('.', ',')}%
                    </p>
                    <p className="type-sm text-[var(--text-secondary)] flex items-center gap-1 mt-1">
                      <ArrowUpRight className="w-4 h-4 text-[var(--arch-amber)] shrink-0" />
                      <span>{summary.successRateDelta}</span>
                    </p>
                  </div>
                </div>
              </div>

              <div className="px-6 py-4 border-t border-[var(--border-hairline)] flex justify-center">
                <Link
                  to="/orders"
                  className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white type-sm font-semibold ui-transition"
                >
                  <span>Xem báo cáo đơn hàng</span>
                </Link>
              </div>
            </section>

            {/* Row 2: 2-Column Highlight Chart Carousel + Order Timeline */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Left Card: Technical Support style Interactive 3-slide Metric Carousel */}
              <section className="arch-card flex flex-col justify-between overflow-hidden">
                <div className="px-5 py-4 border-b border-[var(--border-hairline)] flex items-center justify-between">
                  <h2 className="type-body font-semibold text-[var(--text-secondary)]">
                    Chỉ số vận hành nổi bật
                  </h2>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      aria-label="Chỉ số trước"
                      onClick={() =>
                        setTrendIndex((prev) =>
                          (prev - 1 + summary.trendSlides.length) % summary.trendSlides.length,
                        )
                      }
                      className="w-7 h-7 rounded-full border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] flex items-center justify-center ui-transition cursor-pointer"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      aria-label="Chỉ số tiếp theo"
                      onClick={() =>
                        setTrendIndex((prev) => (prev + 1) % summary.trendSlides.length)
                      }
                      className="w-7 h-7 rounded-full border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] flex items-center justify-center ui-transition cursor-pointer"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {currentTrend && (
                  <div className="p-5 space-y-4">
                    <div>
                      <p className="type-sm font-medium text-[var(--text-muted)]">
                        {currentTrend.label}
                      </p>
                      <div className="flex items-baseline gap-2.5 mt-1">
                        <span className="text-3xl font-bold text-[var(--text-primary)] tabular-nums">
                          {currentTrend.valueText}
                        </span>
                        <span
                          className="type-sm font-semibold tabular-nums"
                          style={{ color: currentTrend.color }}
                        >
                          {currentTrend.deltaText}
                        </span>
                      </div>
                    </div>

                    <SparklineSvg
                      points={currentTrend.points}
                      color={currentTrend.color}
                      variant="area"
                      height={112}
                    />

                    {/* 3 slide dot indicators */}
                    <div className="flex items-center justify-center gap-2 pt-1">
                      {summary.trendSlides.map((slide, idx) => {
                        const active = idx === trendIndex;
                        return (
                          <button
                            key={slide.id}
                            type="button"
                            aria-label={`Xem ${slide.label}`}
                            onClick={() => setTrendIndex(idx)}
                            className={`h-2.5 rounded-full ui-transition cursor-pointer ${
                              active ? 'w-6 bg-[var(--accent)]' : 'w-2.5 bg-slate-300 hover:bg-slate-400'
                            }`}
                          />
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Lower progress summary */}
                <div className="px-5 py-4 border-t border-[var(--border-hairline)] bg-[var(--bg-header)] space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="type-body font-semibold text-[var(--text-primary)]">
                        Tiến độ hoàn tất đơn
                      </p>
                      <p className="type-sm text-[var(--text-muted)]">
                        Tổng đơn đã xử lý trong kỳ
                      </p>
                    </div>
                    <span className="type-heading font-bold text-[var(--arch-green)] tabular-nums">
                      {summary.deliveredOrders} / {summary.totalOrders}
                    </span>
                  </div>
                  <div className="w-full h-2.5 rounded-full bg-slate-200 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[var(--accent)] ui-transition"
                      style={{ width: `${Math.min(100, summary.completionProgress)}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between type-sm text-[var(--text-muted)]">
                    <span>Tỷ lệ hoàn tất</span>
                    <span className="font-semibold text-[var(--text-primary)] tabular-nums">
                      {summary.completionProgress}%
                    </span>
                  </div>
                </div>
              </section>

              {/* Right Card: ArchitectUI-style Vertical Timeline */}
              <section className="arch-card flex flex-col justify-between overflow-hidden">
                <div className="px-5 py-4 border-b border-[var(--border-hairline)] flex items-center justify-between">
                  <h2 className="type-body font-semibold text-[var(--text-secondary)]">
                    Dòng thời gian vận đơn
                  </h2>
                  <span className="type-sm text-[var(--text-muted)] flex items-center gap-1">
                    <Clock className="w-4 h-4" />
                    <span>Cập nhật gần nhất</span>
                  </span>
                </div>

                <div className="p-5 flex-1">
                  <ol className="relative pl-6 space-y-4 before:content-[''] before:absolute before:left-[7px] before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-200">
                    {summary.recentEvents.map((ev) => (
                      <li key={ev.id} className="relative">
                        <span
                          aria-hidden="true"
                          className="absolute -left-6 top-1.5 w-4 h-4 rounded-full bg-white border-[3px]"
                          style={{ borderColor: ev.ringColor }}
                        />
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="type-body font-medium text-[var(--text-primary)]">
                              {ev.title}
                            </p>
                            <p className="type-sm text-[var(--text-muted)] mt-0.5">
                              {ev.detail}
                            </p>
                          </div>
                          <span className="type-sm text-[var(--text-muted)] tabular-nums shrink-0">
                            {ev.timeText}
                          </span>
                        </div>
                      </li>
                    ))}
                  </ol>
                </div>

                <div className="px-5 py-4 border-t border-[var(--border-hairline)] flex justify-center">
                  <Link
                    to="/incidents"
                    className="inline-flex items-center gap-2 px-6 py-2 rounded-full bg-[var(--arch-dark)] hover:bg-slate-800 text-white type-sm font-semibold ui-transition"
                  >
                    <span>Xem tất cả sự cố</span>
                  </Link>
                </div>
              </section>
            </div>

            {/* Row 3: 4-Column Sparkline Metric Cards with Colored Bottom Borders */}
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
              {summary.sparklines.map((item) => (
                <section
                  key={item.id}
                  className="arch-card p-5 border-b-[4px] flex flex-col justify-between gap-3"
                  style={{ borderBottomColor: item.color }}
                >
                  <div>
                    <p className="text-2xl font-bold text-[var(--text-primary)] tabular-nums">
                      {item.valueText}
                    </p>
                    <p className="type-sm text-[var(--text-muted)] mt-0.5">{item.label}</p>
                  </div>
                  <SparklineSvg
                    points={item.points}
                    color={item.color}
                    variant="line"
                    height={48}
                  />
                </section>
              ))}
            </div>

            {/* Row 4: Open Incidents Table (SRS FR-H2 + ArchitectUI DataTable layout) */}
            <section className="arch-card overflow-hidden">
              <div className="px-5 py-4 border-b border-[var(--border-hairline)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <h2 className="type-body font-semibold text-[var(--text-secondary)]">
                  Sự cố mới nhất cần xử lý
                </h2>

                <div className="relative w-full sm:w-72">
                  <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={incidentSearch}
                    onChange={(e) => setIncidentSearch(e.target.value)}
                    placeholder="Tìm mã vận đơn, tài xế..."
                    className="w-full pl-9 pr-3.5 py-1.5 rounded-md border border-[var(--border-hairline)] type-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)] ui-transition"
                  />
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
                        Tài xế
                      </th>
                      <th className="py-3 px-4 type-sm font-semibold text-[var(--text-secondary)]">
                        Loại sự cố
                      </th>
                      <th className="py-3 px-4 type-sm font-semibold text-[var(--text-secondary)]">
                        Mức độ
                      </th>
                      <th className="py-3 px-4 type-sm font-semibold text-[var(--text-secondary)]">
                        Trạng thái
                      </th>
                      <th className="py-3 px-4 type-sm font-semibold text-[var(--text-secondary)]">
                        Thời gian
                      </th>
                      <th className="py-3 px-4 type-sm font-semibold text-[var(--text-secondary)] text-right">
                        Thao tác
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-hairline)]">
                    {filteredIncidents.length === 0 ? (
                      <tr>
                        <td
                          colSpan={7}
                          className="py-8 px-4 text-center type-body text-[var(--text-muted)]"
                        >
                          Không có sự cố nào khớp với từ khóa tìm kiếm.
                        </td>
                      </tr>
                    ) : (
                      filteredIncidents.map((inc, idx) => (
                        <tr
                          key={inc.id}
                          className={`hover:bg-[var(--accent-soft)]/35 ui-transition ${
                            idx % 2 === 1 ? 'bg-[var(--bg-canvas)]/45' : 'bg-white'
                          }`}
                        >
                          <td className="py-3 px-4 type-body font-semibold text-[var(--text-primary)] tabular-nums whitespace-nowrap">
                            {inc.trackingCode}
                          </td>
                          <td className="py-3 px-4 type-body text-[var(--text-primary)] whitespace-nowrap">
                            {inc.shipperName}
                          </td>
                          <td className="py-3 px-4 type-body text-[var(--text-secondary)]">
                            {inc.incidentType}
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            {renderSeverityCell(inc.severity)}
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            {renderIncidentStatusCell(inc.status)}
                          </td>
                          <td className="py-3 px-4 type-sm text-[var(--text-muted)] tabular-nums whitespace-nowrap">
                            {inc.createdAtText}
                          </td>
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            <Link
                              to="/incidents"
                              className="type-sm font-semibold text-[var(--accent)] hover:text-[var(--accent-hover)] ui-transition"
                            >
                              Xem chi tiết
                            </Link>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        )}
      </div>
    </div>
  );
}
