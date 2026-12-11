import axios from 'axios';
import { AUTH_STORAGE_KEYS, apiClient } from '../lib/api';
import type { ApiResponse } from '../types/api';
import type {
  CreateShipperRequest,
  Shipper,
  ShipperAssignedOrder,
  ShipperStatus,
  UpdateShipperRequest,
} from '../types/shipper';

const DEMO_SHIPPERS_KEY = 'demo_shippers_v1';

const INITIAL_DEMO_SHIPPERS: Shipper[] = [
  {
    id: 'shp-1001',
    userId: 'usr-2001',
    fullName: 'Trần Văn Giao',
    email: 'shipper1@logistic.local',
    phone: '0902000001',
    vehicleType: 'Xe máy',
    licensePlate: '59X1-123.45',
    currentArea: 'Quận 1, TP.HCM',
    status: 'AVAILABLE',
    isActive: true,
    activeOrderCount: 2,
    createdAt: '2026-12-01T08:00:00Z',
  },
  {
    id: 'shp-1002',
    userId: 'usr-2002',
    fullName: 'Lê Minh Nhanh',
    email: 'shipper2@logistic.local',
    phone: '0902000002',
    vehicleType: 'Xe tải nhỏ',
    licensePlate: '51D-678.90',
    currentArea: 'Quận 7, TP.HCM',
    status: 'BUSY',
    isActive: true,
    activeOrderCount: 3,
    createdAt: '2026-12-02T09:30:00Z',
  },
  {
    id: 'shp-1003',
    userId: 'usr-2003',
    fullName: 'Phạm Quốc Bảo',
    email: 'shipper3@logistic.local',
    phone: '0903456789',
    vehicleType: 'Xe máy',
    licensePlate: '59T2-456.12',
    currentArea: 'Quận Bình Thạnh, TP.HCM',
    status: 'AVAILABLE',
    isActive: true,
    activeOrderCount: 1,
    createdAt: '2026-12-04T10:15:00Z',
  },
  {
    id: 'shp-1004',
    userId: 'usr-2004',
    fullName: 'Võ Hoàng Nam',
    email: 'shipper4@logistic.local',
    phone: '0908112233',
    vehicleType: 'Xe van',
    licensePlate: '51B-221.08',
    currentArea: 'TP. Thủ Đức, TP.HCM',
    status: 'OFFLINE',
    isActive: false,
    activeOrderCount: 0,
    createdAt: '2026-12-05T14:20:00Z',
  },
];

const DEMO_ORDERS_BY_SHIPPER: Record<string, ShipperAssignedOrder[]> = {
  'shp-1001': [
    {
      id: 'ord-3001',
      trackingCode: 'LOG-20261209-0014',
      receiverName: 'Nguyễn Thị Lan',
      district: 'Quận 1',
      status: 'IN_TRANSIT',
      codAmount: 450000,
      updatedAt: '2026-12-09T08:40:00Z',
    },
    {
      id: 'ord-3002',
      trackingCode: 'LOG-20261209-0018',
      receiverName: 'Trần Hữu Phước',
      district: 'Quận 3',
      status: 'ASSIGNED',
      codAmount: 0,
      updatedAt: '2026-12-09T08:55:00Z',
    },
  ],
  'shp-1002': [
    {
      id: 'ord-3003',
      trackingCode: 'LOG-20261209-0009',
      receiverName: 'Phạm Thanh Hà',
      district: 'Quận 7',
      status: 'IN_TRANSIT',
      codAmount: 1280000,
      updatedAt: '2026-12-09T08:15:00Z',
    },
    {
      id: 'ord-3004',
      trackingCode: 'LOG-20261209-0011',
      receiverName: 'Lê Anh Tuấn',
      district: 'Quận 7',
      status: 'PICKED_UP',
      codAmount: 320000,
      updatedAt: '2026-12-09T08:30:00Z',
    },
    {
      id: 'ord-3005',
      trackingCode: 'LOG-20261209-0019',
      receiverName: 'Đặng Mỹ Linh',
      district: 'Quận 4',
      status: 'ASSIGNED',
      codAmount: 650000,
      updatedAt: '2026-12-09T09:05:00Z',
    },
  ],
  'shp-1003': [
    {
      id: 'ord-3006',
      trackingCode: 'LOG-20261209-0021',
      receiverName: 'Hoàng Minh Đức',
      district: 'Quận Bình Thạnh',
      status: 'PICKED_UP',
      codAmount: 540000,
      updatedAt: '2026-12-09T09:10:00Z',
    },
  ],
};

function isDemoMode(): boolean {
  return localStorage.getItem(AUTH_STORAGE_KEYS.MODE) === 'demo';
}

function readDemoShippers(): Shipper[] {
  try {
    const raw = localStorage.getItem(DEMO_SHIPPERS_KEY);
    if (!raw) {
      localStorage.setItem(DEMO_SHIPPERS_KEY, JSON.stringify(INITIAL_DEMO_SHIPPERS));
      return [...INITIAL_DEMO_SHIPPERS];
    }
    const parsed = JSON.parse(raw) as Shipper[];
    return Array.isArray(parsed) ? parsed : [...INITIAL_DEMO_SHIPPERS];
  } catch {
    localStorage.setItem(DEMO_SHIPPERS_KEY, JSON.stringify(INITIAL_DEMO_SHIPPERS));
    return [...INITIAL_DEMO_SHIPPERS];
  }
}

function writeDemoShippers(items: Shipper[]): void {
  localStorage.setItem(DEMO_SHIPPERS_KEY, JSON.stringify(items));
}

function extractErrorMessage(err: unknown, fallback: string): string {
  if (axios.isAxiosError(err)) {
    const apiMessage = (err.response?.data as ApiResponse<unknown> | undefined)?.error?.message;
    if (apiMessage) return apiMessage;
  }
  return err instanceof Error ? err.message : fallback;
}

export async function listShippers(params?: {
  search?: string;
  status?: ShipperStatus | 'ALL';
}): Promise<Shipper[]> {
  const search = params?.search?.trim() ?? '';
  const status = params?.status ?? 'ALL';

  if (isDemoMode()) {
    const list = readDemoShippers();
    return list.filter((item) => {
      const matchesStatus = status === 'ALL' || item.status === status;
      if (!matchesStatus) return false;
      if (!search) return true;
      const q = search.toLowerCase();
      return (
        item.fullName.toLowerCase().includes(q) ||
        item.phone.toLowerCase().includes(q) ||
        item.licensePlate.toLowerCase().includes(q) ||
        item.currentArea.toLowerCase().includes(q) ||
        item.email.toLowerCase().includes(q)
      );
    });
  }

  try {
    const query: Record<string, string> = {};
    if (search) query.search = search;
    if (status !== 'ALL') query.status = status;
    const response = await apiClient.get<ApiResponse<Shipper[]>>('/shippers', { params: query });
    if (!response.data.success || !response.data.data) {
      throw new Error(response.data.error?.message || 'Không tải được danh sách tài xế.');
    }
    return response.data.data;
  } catch (err) {
    throw new Error(extractErrorMessage(err, 'Không tải được danh sách tài xế.'));
  }
}

export async function createShipper(payload: CreateShipperRequest): Promise<Shipper> {
  if (isDemoMode()) {
    const list = readDemoShippers();
    const normalizedEmail = payload.email.trim().toLowerCase();
    if (list.some((s) => s.email.toLowerCase() === normalizedEmail)) {
      throw new Error('Email tài xế này đã tồn tại trong hệ thống.');
    }

    const newShipper: Shipper = {
      id: `shp-${Date.now()}`,
      userId: `usr-${Date.now()}`,
      fullName: payload.fullName.trim(),
      email: normalizedEmail,
      phone: payload.phone.trim(),
      vehicleType: payload.vehicleType.trim(),
      licensePlate: payload.licensePlate.trim().toUpperCase(),
      currentArea: payload.currentArea.trim(),
      status: 'AVAILABLE',
      isActive: true,
      activeOrderCount: 0,
      createdAt: new Date().toISOString(),
    };
    writeDemoShippers([newShipper, ...list]);
    return newShipper;
  }

  try {
    const response = await apiClient.post<ApiResponse<Shipper>>('/shippers', payload);
    if (!response.data.success || !response.data.data) {
      throw new Error(response.data.error?.message || 'Không thể tạo tài xế mới.');
    }
    return response.data.data;
  } catch (err) {
    throw new Error(extractErrorMessage(err, 'Không thể tạo tài xế mới.'));
  }
}

export async function updateShipper(
  id: string,
  payload: UpdateShipperRequest,
): Promise<Shipper> {
  if (isDemoMode()) {
    const list = readDemoShippers();
    const index = list.findIndex((s) => s.id === id);
    if (index === -1) {
      throw new Error('Không tìm thấy tài xế cần cập nhật.');
    }
    const updated: Shipper = {
      ...list[index],
      fullName: payload.fullName.trim(),
      phone: payload.phone.trim(),
      vehicleType: payload.vehicleType.trim(),
      licensePlate: payload.licensePlate.trim().toUpperCase(),
      currentArea: payload.currentArea.trim(),
      status: payload.status,
    };
    list[index] = updated;
    writeDemoShippers(list);
    return updated;
  }

  try {
    const response = await apiClient.patch<ApiResponse<Shipper>>(`/shippers/${id}`, payload);
    if (!response.data.success || !response.data.data) {
      throw new Error(response.data.error?.message || 'Không thể cập nhật thông tin tài xế.');
    }
    return response.data.data;
  } catch (err) {
    throw new Error(extractErrorMessage(err, 'Không thể cập nhật thông tin tài xế.'));
  }
}

export async function toggleShipperActive(id: string): Promise<Shipper> {
  if (isDemoMode()) {
    const list = readDemoShippers();
    const index = list.findIndex((s) => s.id === id);
    if (index === -1) {
      throw new Error('Không tìm thấy tài xế.');
    }
    const current = list[index];
    const nextActive = !current.isActive;
    const updated: Shipper = {
      ...current,
      isActive: nextActive,
      status: nextActive ? current.status : 'OFFLINE',
    };
    list[index] = updated;
    writeDemoShippers(list);
    return updated;
  }

  try {
    const response = await apiClient.patch<ApiResponse<Shipper>>(
      `/shippers/${id}/toggle-active`,
    );
    if (!response.data.success || !response.data.data) {
      throw new Error(response.data.error?.message || 'Không thể thay đổi trạng thái tài khoản.');
    }
    return response.data.data;
  } catch (err) {
    throw new Error(extractErrorMessage(err, 'Không thể thay đổi trạng thái tài khoản.'));
  }
}

export async function getShipperOrders(id: string): Promise<ShipperAssignedOrder[]> {
  if (isDemoMode()) {
    const sample = DEMO_ORDERS_BY_SHIPPER[id];
    if (sample) return sample;

    const shipper = readDemoShippers().find((s) => s.id === id);
    if (!shipper || shipper.activeOrderCount <= 0) {
      return [];
    }

    return Array.from({ length: shipper.activeOrderCount }, (_, idx) => ({
      id: `ord-demo-${idx + 1}`,
      trackingCode: `LOG-20261209-00${idx + 31}`,
      receiverName: `Khách hàng mẫu ${idx + 1}`,
      district: shipper.currentArea.split(',')[0] || 'TP.HCM',
      status: 'ASSIGNED',
      codAmount: 250000 * (idx + 1),
      updatedAt: new Date().toISOString(),
    }));
  }

  try {
    const response = await apiClient.get<ApiResponse<ShipperAssignedOrder[]>>(
      `/shippers/${id}/orders`,
    );
    if (!response.data.success || !response.data.data) {
      throw new Error(response.data.error?.message || 'Không tải được đơn hàng của tài xế.');
    }
    return response.data.data;
  } catch (err) {
    throw new Error(extractErrorMessage(err, 'Không tải được đơn hàng của tài xế.'));
  }
}
