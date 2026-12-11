import axios from 'axios';
import { AUTH_STORAGE_KEYS, apiClient } from '../lib/api';
import type { ApiResponse } from '../types/api';
import type { UserRole } from '../types/auth';
import type {
  CreateIncidentRequest,
  Incident,
  IncidentSeverity,
  IncidentStatus,
  IncidentType,
  UpdateIncidentRequest,
} from '../types/incident';
import { canTransition } from '../utils/orderStateMachine';
import { readDemoOrders, transitionOrderStatus } from './orderService';

const DEMO_INCIDENTS_KEY = 'demo_incidents_v1';

const INITIAL_DEMO_INCIDENTS: Incident[] = [
  {
    id: 'inc-101',
    orderId: 'ord-3005',
    trackingCode: 'LOG-20261209-0038',
    shipperId: 'shp-1002',
    shipperName: 'Lê Minh Nhanh',
    reportedByName: 'Lê Minh Nhanh',
    reportedByRole: 'SHIPPER',
    incidentType: 'WRONG_ADDRESS',
    severity: 'HIGH',
    description: 'Số hẻm 19/4 Huỳnh Tấn Phát không tồn tại, gọi khách 2 lần chưa xác nhận được vị trí mới.',
    status: 'OPEN',
    resolutionNote: null,
    createdAt: '2026-12-09T08:52:00Z',
    resolvedAt: null,
  },
  {
    id: 'inc-102',
    orderId: 'ord-3001',
    trackingCode: 'LOG-20261209-0014',
    shipperId: 'shp-1001',
    shipperName: 'Trần Văn Giao',
    reportedByName: 'Trần Văn Giao',
    reportedByRole: 'SHIPPER',
    incidentType: 'CUSTOMER_UNREACHABLE',
    severity: 'MEDIUM',
    description: 'Khách hẹn giao sau 17:00, đang giữ hàng chờ giao lại trong ca chiều tối.',
    status: 'IN_PROGRESS',
    resolutionNote: 'Điều phối viên đã nhắn SMS xác nhận giao khung 17:30 - 18:30.',
    createdAt: '2026-12-09T08:18:00Z',
    resolvedAt: null,
  },
  {
    id: 'inc-103',
    orderId: 'ord-3004',
    trackingCode: 'LOG-20261209-0011',
    shipperId: 'shp-1002',
    shipperName: 'Lê Minh Nhanh',
    reportedByName: 'Lê Minh Nhanh',
    reportedByRole: 'SHIPPER',
    incidentType: 'WEATHER_TRAFFIC',
    severity: 'LOW',
    description: 'Ngập cục bộ tuyến Nguyễn Thị Thập do mưa lớn, dự kiến trễ hơn 25 phút.',
    status: 'OPEN',
    resolutionNote: null,
    createdAt: '2026-12-09T08:48:00Z',
    resolvedAt: null,
  },
  {
    id: 'inc-104',
    orderId: 'ord-3007',
    trackingCode: 'LOG-20261208-0091',
    shipperId: 'shp-1002',
    shipperName: 'Lê Minh Nhanh',
    reportedByName: 'Lê Minh Nhanh',
    reportedByRole: 'SHIPPER',
    incidentType: 'CUSTOMER_UNREACHABLE',
    severity: 'MEDIUM',
    description: 'Khách báo đi công tác 1 tuần không thể nhận hàng tại Quận 4.',
    status: 'RESOLVED',
    resolutionNote: 'Chủ shop xác nhận hoàn hàng về kho Quận 7.',
    createdAt: '2026-12-07T15:40:00Z',
    resolvedAt: '2026-12-08T17:10:00Z',
  },
  {
    id: 'inc-105',
    orderId: 'ord-3006',
    trackingCode: 'LOG-20261209-0005',
    shipperId: 'shp-1003',
    shipperName: 'Phạm Quốc Bảo',
    reportedByName: 'Phạm Quốc Bảo',
    reportedByRole: 'SHIPPER',
    incidentType: 'DAMAGED_GOODS',
    severity: 'HIGH',
    description: 'Hộp ngoài bị móp góc nhẹ khi xếp xe, đã kiểm tra sản phẩm bên trong còn nguyên vẹn.',
    status: 'RESOLVED',
    resolutionNote: 'Đã chụp ảnh xác nhận cùng khách hàng và bàn giao thành công.',
    createdAt: '2026-12-08T10:30:00Z',
    resolvedAt: '2026-12-08T11:30:00Z',
  },
  {
    id: 'inc-106',
    orderId: 'ord-3002',
    trackingCode: 'LOG-20261209-0018',
    shipperId: 'shp-1001',
    shipperName: 'Trần Văn Giao',
    reportedByName: 'Trần Văn Giao',
    reportedByRole: 'SHIPPER',
    incidentType: 'VEHICLE_ISSUE',
    severity: 'MEDIUM',
    description: 'Xe máy bị thủng lốp trên đường Võ Thị Sáu, cần 20 phút vá xe.',
    status: 'OPEN',
    resolutionNote: null,
    createdAt: '2026-12-09T09:05:00Z',
    resolvedAt: null,
  },
];

function isDemoMode(): boolean {
  return localStorage.getItem(AUTH_STORAGE_KEYS.MODE) === 'demo';
}

export function readDemoIncidents(): Incident[] {
  try {
    const raw = localStorage.getItem(DEMO_INCIDENTS_KEY);
    if (!raw) {
      localStorage.setItem(DEMO_INCIDENTS_KEY, JSON.stringify(INITIAL_DEMO_INCIDENTS));
      return [...INITIAL_DEMO_INCIDENTS];
    }
    const parsed = JSON.parse(raw) as Incident[];
    return Array.isArray(parsed) ? parsed : [...INITIAL_DEMO_INCIDENTS];
  } catch {
    localStorage.setItem(DEMO_INCIDENTS_KEY, JSON.stringify(INITIAL_DEMO_INCIDENTS));
    return [...INITIAL_DEMO_INCIDENTS];
  }
}

function writeDemoIncidents(items: Incident[]): void {
  localStorage.setItem(DEMO_INCIDENTS_KEY, JSON.stringify(items));
}

function extractErrorMessage(err: unknown, fallback: string): string {
  if (axios.isAxiosError(err)) {
    const apiMessage = (err.response?.data as ApiResponse<unknown> | undefined)?.error?.message;
    if (apiMessage) return apiMessage;
  }
  return err instanceof Error ? err.message : fallback;
}

export async function listIncidents(params?: {
  status?: IncidentStatus | 'ALL';
  severity?: IncidentSeverity | 'ALL';
  incidentType?: IncidentType | 'ALL';
  search?: string;
}): Promise<Incident[]> {
  const status = params?.status ?? 'ALL';
  const severity = params?.severity ?? 'ALL';
  const incidentType = params?.incidentType ?? 'ALL';
  const search = params?.search?.trim() ?? '';

  if (isDemoMode()) {
    const list = readDemoIncidents();
    return list.filter((inc) => {
      if (status !== 'ALL' && inc.status !== status) return false;
      if (severity !== 'ALL' && inc.severity !== severity) return false;
      if (incidentType !== 'ALL' && inc.incidentType !== incidentType) return false;
      if (!search) return true;
      const q = search.toLowerCase();
      return (
        inc.trackingCode.toLowerCase().includes(q) ||
        (inc.shipperName ?? '').toLowerCase().includes(q) ||
        inc.description.toLowerCase().includes(q)
      );
    });
  }

  try {
    const query: Record<string, string> = {};
    if (status !== 'ALL') query.status = status;
    if (severity !== 'ALL') query.severity = severity;
    if (incidentType !== 'ALL') query.incidentType = incidentType;
    if (search) query.search = search;
    const response = await apiClient.get<ApiResponse<Incident[]>>('/incidents', { params: query });
    if (!response.data.success || !response.data.data) {
      throw new Error(response.data.error?.message || 'Không tải được danh sách sự cố.');
    }
    return response.data.data;
  } catch (err) {
    throw new Error(extractErrorMessage(err, 'Không tải được danh sách sự cố.'));
  }
}

export async function listIncidentsByOrder(orderId: string): Promise<Incident[]> {
  if (isDemoMode()) {
    return readDemoIncidents().filter((inc) => inc.orderId === orderId);
  }

  try {
    const response = await apiClient.get<ApiResponse<Incident[]>>('/incidents', {
      params: { orderId },
    });
    if (!response.data.success || !response.data.data) {
      throw new Error(response.data.error?.message || 'Không tải được sự cố của đơn hàng.');
    }
    return response.data.data;
  } catch (err) {
    throw new Error(extractErrorMessage(err, 'Không tải được sự cố của đơn hàng.'));
  }
}

export async function createIncident(
  payload: CreateIncidentRequest,
  actor: { fullName: string; role: UserRole },
): Promise<Incident> {
  if (isDemoMode()) {
    const orders = readDemoOrders();
    const order = orders.find((o) => o.id === payload.orderId);
    if (!order) {
      throw new Error('Không tìm thấy đơn hàng để báo cáo sự cố.');
    }

    const trimmedDesc = payload.description.trim();
    if (!trimmedDesc) {
      throw new Error('Vui lòng nhập mô tả chi tiết sự cố.');
    }

    if (payload.markOrderFailed && canTransition(order.status, 'FAILED', actor.role)) {
      await transitionOrderStatus(
        order.id,
        'FAILED',
        `Báo cáo sự cố: ${trimmedDesc}`,
        actor,
      );
    }

    const now = new Date().toISOString();
    const created: Incident = {
      id: `inc-${Date.now()}`,
      orderId: order.id,
      trackingCode: order.trackingCode,
      shipperId: order.shipperId,
      shipperName: order.shipperName,
      reportedByName: actor.fullName,
      reportedByRole: actor.role,
      incidentType: payload.incidentType,
      severity: payload.severity,
      description: trimmedDesc,
      status: 'OPEN',
      resolutionNote: null,
      createdAt: now,
      resolvedAt: null,
    };

    const currentIncidents = readDemoIncidents();
    writeDemoIncidents([created, ...currentIncidents]);
    return created;
  }

  try {
    const response = await apiClient.post<ApiResponse<Incident>>(
      `/orders/${payload.orderId}/incidents`,
      {
        incidentType: payload.incidentType,
        severity: payload.severity,
        description: payload.description.trim(),
        markOrderFailed: payload.markOrderFailed,
      },
    );
    if (!response.data.success || !response.data.data) {
      throw new Error(response.data.error?.message || 'Không thể gửi báo cáo sự cố.');
    }
    return response.data.data;
  } catch (err) {
    throw new Error(extractErrorMessage(err, 'Không thể gửi báo cáo sự cố.'));
  }
}

export async function updateIncident(
  id: string,
  payload: UpdateIncidentRequest,
): Promise<Incident> {
  if (isDemoMode()) {
    const list = readDemoIncidents();
    const idx = list.findIndex((item) => item.id === id);
    if (idx === -1) {
      throw new Error('Không tìm thấy sự cố cần xử lý.');
    }
    const existing = list[idx];
    const now = new Date().toISOString();
    const updated: Incident = {
      ...existing,
      status: payload.status,
      resolutionNote: payload.resolutionNote.trim() || existing.resolutionNote,
      resolvedAt: payload.status === 'RESOLVED' ? existing.resolvedAt || now : null,
    };
    list[idx] = updated;
    writeDemoIncidents(list);
    return updated;
  }

  try {
    const response = await apiClient.patch<ApiResponse<Incident>>(`/incidents/${id}`, {
      status: payload.status,
      resolutionNote: payload.resolutionNote.trim(),
    });
    if (!response.data.success || !response.data.data) {
      throw new Error(response.data.error?.message || 'Không thể cập nhật xử lý sự cố.');
    }
    return response.data.data;
  } catch (err) {
    throw new Error(extractErrorMessage(err, 'Không thể cập nhật xử lý sự cố.'));
  }
}
