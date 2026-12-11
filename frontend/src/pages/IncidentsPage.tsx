import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { AlertTriangle, RefreshCw, Search, Sparkles, X } from 'lucide-react';
import { AiIncidentSummaryPanel } from '../components/incidents/AiIncidentSummaryPanel';
import { listAiSummaries, summarizeIncidents } from '../services/aiService';
import { listIncidents, updateIncident } from '../services/incidentService';
import type { IncidentSummaryResult } from '../types/ai';
import {
  INCIDENT_SEVERITY_COLORS,
  INCIDENT_SEVERITY_LABELS,
  INCIDENT_STATUS_COLORS,
  INCIDENT_STATUS_LABELS,
  INCIDENT_TYPE_LABELS,
  type Incident,
  type IncidentSeverity,
  type IncidentStatus,
  type IncidentType,
} from '../types/incident';

type StatusFilter = IncidentStatus | 'ALL';

const STATUS_TABS: { value: StatusFilter; label: string }[] = [
  { value: 'ALL', label: 'Tất cả' },
  { value: 'OPEN', label: 'Đang mở' },
  { value: 'IN_PROGRESS', label: 'Đang xử lý' },
  { value: 'RESOLVED', label: 'Đã giải quyết' },
];

export function IncidentsPage() {
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [severityFilter, setSeverityFilter] = useState<IncidentSeverity | 'ALL'>('ALL');
  const [typeFilter, setTypeFilter] = useState<IncidentType | 'ALL'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  // Resolve incident modal state
  const [editingIncident, setEditingIncident] = useState<Incident | null>(null);
  const [nextStatus, setNextStatus] = useState<IncidentStatus>('IN_PROGRESS');
  const [resolutionNote, setResolutionNote] = useState('');
  const [savingResolve, setSavingResolve] = useState(false);

  // AI #2 summary state
  const [aiSummary, setAiSummary] = useState<IncidentSummaryResult | null>(null);
  const [aiHistory, setAiHistory] = useState<IncidentSummaryResult[]>([]);
  const [summarizing, setSummarizing] = useState(false);

  const fetchAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [list, summaries] = await Promise.all([
        listIncidents(),
        listAiSummaries().catch(() => [] as IncidentSummaryResult[]),
      ]);
      setIncidents(list);
      setAiHistory(summaries);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không tải được danh sách sự cố.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchAll();
  }, [fetchAll]);

  const counts = useMemo(() => {
    let open = 0;
    let inProgress = 0;
    let high = 0;
    for (const inc of incidents) {
      if (inc.status === 'OPEN') open++;
      else if (inc.status === 'IN_PROGRESS') inProgress++;
      if (inc.severity === 'HIGH') high++;
    }
    return { total: incidents.length, open, inProgress, high };
  }, [incidents]);

  const filteredIncidents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return incidents.filter((inc) => {
      if (statusFilter !== 'ALL' && inc.status !== statusFilter) return false;
      if (severityFilter !== 'ALL' && inc.severity !== severityFilter) return false;
      if (typeFilter !== 'ALL' && inc.incidentType !== typeFilter) return false;
      if (!q) return true;
      return (
        inc.trackingCode.toLowerCase().includes(q) ||
        (inc.shipperName ?? '').toLowerCase().includes(q) ||
        inc.description.toLowerCase().includes(q)
      );
    });
  }, [incidents, statusFilter, severityFilter, typeFilter, searchQuery]);

  function openResolveModal(inc: Incident) {
    setEditingIncident(inc);
    setNextStatus(inc.status === 'OPEN' ? 'IN_PROGRESS' : inc.status);
    setResolutionNote(inc.resolutionNote ?? '');
  }

  async function handleSaveResolve(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!editingIncident) return;
    setSavingResolve(true);
    setError(null);
    try {
      const updated = await updateIncident(editingIncident.id, {
        status: nextStatus,
        resolutionNote,
      });
      setIncidents((prev) => prev.map((i) => (i.id === updated.id ? updated : i)));
      setEditingIncident(null);
      setNotice(`Đã cập nhật xử lý sự cố cho đơn ${updated.trackingCode}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể cập nhật sự cố.');
    } finally {
      setSavingResolve(false);
    }
  }

  async function handleRunAiSummary() {
    setSummarizing(true);
    setError(null);
    try {
      const activeLabel =
        statusFilter === 'ALL'
          ? 'Toàn bộ bộ lọc hiện tại'
          : `Trạng thái ${INCIDENT_STATUS_LABELS[statusFilter]}`;
      const result = await summarizeIncidents({
        incidents: filteredIncidents,
        scopeLabel: activeLabel,
      });
      setAiSummary(result);
      if (result.totalIncidents > 0) {
        setAiHistory((prev) => [result, ...prev.filter((item) => item.id !== result.id)].slice(0, 10));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không tóm tắt được sự cố bằng AI.');
    } finally {
      setSummarizing(false);
    }
  }

  return (
    <div className="min-h-full">
      {/* ArchitectUI Page Title Strip */}
      <div className="bg-white/60 border-b border-[var(--border-hairline)]/80 px-4 sm:px-7 py-5">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <div className="w-13 h-13 rounded-lg bg-white arch-card flex items-center justify-center shrink-0">
              <AlertTriangle className="w-6 h-6 text-[var(--arch-red)]" />
            </div>
            <div className="min-w-0">
              <h1 className="type-heading font-bold text-[var(--text-primary)]">
                Quản lý sự cố giao hàng
              </h1>
              <p className="type-sm text-[var(--text-muted)] mt-0.5">
                Theo dõi sự cố phát sinh từ tài xế, cập nhật hướng xử lý và tổng hợp nhanh bằng Gemini AI.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              aria-label="Làm mới danh sách sự cố"
              disabled={loading}
              onClick={() => void fetchAll()}
              className="w-10 h-10 rounded-md bg-[var(--arch-dark)] hover:bg-slate-800 text-white flex items-center justify-center disabled:opacity-60 ui-transition cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              disabled={summarizing || loading}
              onClick={() => void handleRunAiSummary()}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-md bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white type-sm font-semibold disabled:opacity-60 ui-transition cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              <span>{summarizing ? 'AI đang tóm tắt...' : 'Tóm tắt sự cố bằng AI'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-7xl mx-auto p-4 sm:p-7 space-y-6">
        {/* 4-column summary strip */}
        <div className="arch-card grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[var(--border-hairline)] overflow-hidden">
          <div className="px-5 py-4">
            <p className="type-sm text-[var(--text-muted)]">Tổng sự cố</p>
            <p className="type-heading font-bold text-[var(--text-primary)] tabular-nums mt-1">
              {counts.total}
            </p>
          </div>
          <div className="px-5 py-4">
            <p className="type-sm text-[var(--text-muted)]">Đang mở</p>
            <p className="type-heading font-bold text-[var(--arch-red)] tabular-nums mt-1">
              {counts.open}
            </p>
          </div>
          <div className="px-5 py-4">
            <p className="type-sm text-[var(--text-muted)]">Đang xử lý</p>
            <p className="type-heading font-bold text-[var(--accent)] tabular-nums mt-1">
              {counts.inProgress}
            </p>
          </div>
          <div className="px-5 py-4">
            <p className="type-sm text-[var(--text-muted)]">Mức độ cao</p>
            <p className="type-heading font-bold text-[var(--status-warn-text)] tabular-nums mt-1">
              {counts.high}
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

        {/* AI Summary Output Panel */}
        <AiIncidentSummaryPanel summary={aiSummary} onClose={() => setAiSummary(null)} />

        {/* Recent AI Summaries quick selector if any saved */}
        {!aiSummary && aiHistory.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="type-sm text-[var(--text-muted)]">Báo cáo AI đã lưu:</span>
            {aiHistory.slice(0, 3).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setAiSummary(item)}
                className="px-3 py-1 rounded-md border border-[var(--border-hairline)] bg-white hover:bg-[var(--accent-soft)] type-sm font-medium text-[var(--accent)] ui-transition cursor-pointer"
              >
                {item.scopeLabel} ({item.totalIncidents} ca)
              </button>
            ))}
          </div>
        )}

        {/* Filter & Table */}
        <section className="arch-card overflow-hidden">
          <div className="p-4 border-b border-[var(--border-hairline)] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div
                role="tablist"
                aria-label="Lọc sự cố theo trạng thái"
                className="inline-flex p-1 rounded-lg bg-[var(--bg-subtle)] border border-[var(--border-hairline)] overflow-x-auto max-w-full"
              >
                {STATUS_TABS.map((tab) => {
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
                          ? 'bg-white text-[var(--text-primary)] shadow-xs'
                          : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              <div className="relative w-full sm:w-72">
                <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Tìm mã đơn, tài xế, mô tả..."
                  className="w-full pl-9 pr-3.5 py-2 rounded-md border border-[var(--border-hairline)] type-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)] ui-transition"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <select
                aria-label="Lọc theo mức độ"
                value={severityFilter}
                onChange={(e) => setSeverityFilter(e.target.value as IncidentSeverity | 'ALL')}
                className="px-3 py-1.5 rounded-md border border-[var(--border-hairline)] bg-white type-sm text-[var(--text-primary)]"
              >
                <option value="ALL">Mức độ: Tất cả</option>
                <option value="HIGH">Mức độ: Cao</option>
                <option value="MEDIUM">Mức độ: Trung bình</option>
                <option value="LOW">Mức độ: Thấp</option>
              </select>

              <select
                aria-label="Lọc theo loại sự cố"
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value as IncidentType | 'ALL')}
                className="px-3 py-1.5 rounded-md border border-[var(--border-hairline)] bg-white type-sm text-[var(--text-primary)]"
              >
                <option value="ALL">Loại sự cố: Tất cả</option>
                {(Object.keys(INCIDENT_TYPE_LABELS) as IncidentType[]).map((t) => (
                  <option key={t} value={t}>
                    {INCIDENT_TYPE_LABELS[t]}
                  </option>
                ))}
              </select>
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
                    Mô tả và hướng xử lý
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
                      Đang tải danh sách sự cố...
                    </td>
                  </tr>
                )}

                {!loading && filteredIncidents.length === 0 && (
                  <tr>
                    <td colSpan={7} className="py-10 px-4 text-center type-body text-[var(--text-muted)]">
                      Không có sự cố nào phù hợp với bộ lọc hiện tại.
                    </td>
                  </tr>
                )}

                {!loading &&
                  filteredIncidents.map((inc, idx) => {
                    const sevStyle = INCIDENT_SEVERITY_COLORS[inc.severity];
                    const stStyle = INCIDENT_STATUS_COLORS[inc.status];
                    return (
                      <tr
                        key={inc.id}
                        className={`hover:bg-[var(--accent-soft)]/35 ui-transition ${
                          idx % 2 === 1 ? 'bg-[var(--bg-canvas)]/45' : 'bg-white'
                        }`}
                      >
                        <td className="py-3.5 px-4 align-top whitespace-nowrap">
                          <span className="type-body font-semibold text-[var(--accent)] tabular-nums">
                            {inc.trackingCode}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 align-top whitespace-nowrap type-body text-[var(--text-primary)]">
                          {inc.shipperName || inc.reportedByName}
                        </td>
                        <td className="py-3.5 px-4 align-top whitespace-nowrap type-body text-[var(--text-secondary)]">
                          {INCIDENT_TYPE_LABELS[inc.incidentType]}
                        </td>
                        <td className="py-3.5 px-4 align-top whitespace-nowrap">
                          <span
                            className="inline-flex items-center px-2.5 py-1 rounded-md type-sm font-semibold"
                            style={{ backgroundColor: sevStyle.bg, color: sevStyle.text }}
                          >
                            {INCIDENT_SEVERITY_LABELS[inc.severity]}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 align-top max-w-md">
                          <p className="type-body text-[var(--text-primary)]">{inc.description}</p>
                          {inc.resolutionNote && (
                            <p className="type-sm text-[var(--status-ok-text)] mt-1">
                              Xử lý: {inc.resolutionNote}
                            </p>
                          )}
                        </td>
                        <td className="py-3.5 px-4 align-top whitespace-nowrap">
                          <span
                            className="inline-flex items-center px-2.5 py-1 rounded-md type-sm font-semibold"
                            style={{ backgroundColor: stStyle.bg, color: stStyle.text }}
                          >
                            {INCIDENT_STATUS_LABELS[inc.status]}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 align-top text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => openResolveModal(inc)}
                            className="type-sm font-semibold text-[var(--accent)] hover:text-[var(--accent-hover)] ui-transition cursor-pointer"
                          >
                            Xử lý
                          </button>
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {/* Resolve Incident Modal */}
      {editingIncident && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-slate-950/50"
            onClick={() => {
              if (!savingResolve) setEditingIncident(null);
            }}
          />

          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="resolve-incident-title"
            className="relative z-10 w-full max-w-lg bg-white rounded-xl border border-[var(--border-hairline)] shadow-xl overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-[var(--border-hairline)] flex items-center justify-between">
              <div>
                <h2 id="resolve-incident-title" className="type-heading font-bold text-[var(--text-primary)]">
                  Xử lý sự cố đơn {editingIncident.trackingCode}
                </h2>
                <p className="type-sm text-[var(--text-muted)]">
                  {INCIDENT_TYPE_LABELS[editingIncident.incidentType]}
                </p>
              </div>
              <button
                type="button"
                aria-label="Đóng hộp thoại"
                onClick={() => setEditingIncident(null)}
                className="p-1.5 rounded-md text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={(e) => void handleSaveResolve(e)} className="p-5 space-y-4">
              <p className="type-sm text-[var(--text-secondary)] p-3 rounded-lg bg-[var(--bg-header)] border border-[var(--border-hairline)]">
                {editingIncident.description}
              </p>

              <div className="space-y-1.5">
                <label htmlFor="resolve-status" className="block type-sm font-medium text-[var(--text-primary)]">
                  Cập nhật trạng thái sự cố
                </label>
                <select
                  id="resolve-status"
                  value={nextStatus}
                  onChange={(e) => setNextStatus(e.target.value as IncidentStatus)}
                  className="w-full px-3.5 py-2 rounded-lg border border-[var(--border-hairline)] bg-white type-body focus:outline-none focus:border-[var(--accent)]"
                >
                  <option value="OPEN">Đang mở</option>
                  <option value="IN_PROGRESS">Đang xử lý</option>
                  <option value="RESOLVED">Đã giải quyết</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="resolve-note" className="block type-sm font-medium text-[var(--text-primary)]">
                  Ghi chú hướng xử lý
                </label>
                <textarea
                  id="resolve-note"
                  rows={3}
                  value={resolutionNote}
                  onChange={(e) => setResolutionNote(e.target.value)}
                  placeholder="Ví dụ: Đã gọi xác nhận lại địa chỉ với khách, phân công giao lại ca tối..."
                  className="w-full px-3.5 py-2 rounded-lg border border-[var(--border-hairline)] type-body focus:outline-none focus:border-[var(--accent)]"
                />
              </div>

              <div className="pt-3 border-t border-[var(--border-hairline)] flex justify-end gap-3">
                <button
                  type="button"
                  disabled={savingResolve}
                  onClick={() => setEditingIncident(null)}
                  className="px-4 py-2 rounded-lg type-body font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={savingResolve}
                  className="px-5 py-2 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white type-body font-semibold disabled:opacity-60 cursor-pointer"
                >
                  {savingResolve ? 'Đang lưu...' : 'Lưu xử lý'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
