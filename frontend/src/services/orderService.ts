import axios from 'axios';
import { AUTH_STORAGE_KEYS, apiClient } from '../lib/api';
import type { ApiResponse } from '../types/api';
import type { UserRole } from '../types/auth';
import type { CreateOrderRequest, Order, OrderStatus } from '../types/order';
import { canAssignShipper, canReturnOrder, canTransition } from '../utils/orderStateMachine';

const DEMO_ORDERS_KEY = 'demo_orders_v1';

const INITIAL_DEMO_ORDERS: Order[] = [
  {
    id: 'ord-3001',
    trackingCode: 'LOG-20261209-0014',
    receiverName: 'Nguyễn Thị Lan',
    receiverPhone: '0912345678',
    receiverAddress: '45 Lê Lợi',
    ward: 'Phường Bến Nghé',
    district: 'Quận 1',
    city: 'TP. Hồ Chí Minh',
    itemDescription: '3 hộp bánh trung thu cao cấp',
    codAmount: 450000,
    deliveryNote: 'Giao sau 17:00, gọi trước 15 phút',
    rawMessage: null,
    status: 'IN_TRANSIT',
    deliveryAttempts: 0,
    shipperId: 'shp-1001',
    shipperName: 'Trần Văn Giao',
    shipperPhone: '0902000001',
    createdByName: 'Nguyễn Quản Trị',
    createdAt: '2026-12-09T07:30:00Z',
    updatedAt: '2026-12-09T09:15:00Z',
    history: [
      {
        id: 'his-1',
        fromStatus: null,
        toStatus: 'PENDING',
        note: 'Tiếp nhận đơn mới vào hệ thống',
        changedByName: 'Nguyễn Quản Trị',
        changedByRole: 'ADMIN',
        createdAt: '2026-12-09T07:30:00Z',
      },
      {
        id: 'his-2',
        fromStatus: 'PENDING',
        toStatus: 'ASSIGNED',
        note: 'Phân công tuyến trung tâm Quận 1',
        changedByName: 'Nguyễn Quản Trị',
        changedByRole: 'ADMIN',
        createdAt: '2026-12-09T07:45:00Z',
      },
      {
        id: 'his-3',
        fromStatus: 'ASSIGNED',
        toStatus: 'PICKED_UP',
        note: 'Tài xế đã nhận hàng tại kho',
        changedByName: 'Trần Văn Giao',
        changedByRole: 'SHIPPER',
        createdAt: '2026-12-09T08:20:00Z',
      },
      {
        id: 'his-4',
        fromStatus: 'PICKED_UP',
        toStatus: 'IN_TRANSIT',
        note: 'Đang di chuyển tới địa chỉ người nhận',
        changedByName: 'Trần Văn Giao',
        changedByRole: 'SHIPPER',
        createdAt: '2026-12-09T09:15:00Z',
      },
    ],
  },
  {
    id: 'ord-3002',
    trackingCode: 'LOG-20261209-0018',
    receiverName: 'Trần Hữu Phước',
    receiverPhone: '0908334455',
    receiverAddress: '128 Nguyễn Đình Chiểu',
    ward: 'Phường Võ Thị Sáu',
    district: 'Quận 3',
    city: 'TP. Hồ Chí Minh',
    itemDescription: 'Tài liệu hợp đồng đóng dấu hỏa tốc',
    codAmount: 0,
    deliveryNote: 'Giao trực tiếp quầy lễ tân tầng 2',
    rawMessage: null,
    status: 'ASSIGNED',
    deliveryAttempts: 0,
    shipperId: 'shp-1001',
    shipperName: 'Trần Văn Giao',
    shipperPhone: '0902000001',
    createdByName: 'Nguyễn Quản Trị',
    createdAt: '2026-12-09T08:10:00Z',
    updatedAt: '2026-12-09T08:30:00Z',
    history: [
      {
        id: 'his-5',
        fromStatus: null,
        toStatus: 'PENDING',
        note: 'Tạo đơn giao nhanh nội thành',
        changedByName: 'Nguyễn Quản Trị',
        changedByRole: 'ADMIN',
        createdAt: '2026-12-09T08:10:00Z',
      },
      {
        id: 'his-6',
        fromStatus: 'PENDING',
        toStatus: 'ASSIGNED',
        note: 'Gán tài xế Trần Văn Giao',
        changedByName: 'Nguyễn Quản Trị',
        changedByRole: 'ADMIN',
        createdAt: '2026-12-09T08:30:00Z',
      },
    ],
  },
  {
    id: 'ord-3003',
    trackingCode: 'LOG-20261209-0022',
    receiverName: 'Vũ Ngọc Ánh',
    receiverPhone: '0938776655',
    receiverAddress: '214 Hai Bà Trưng',
    ward: 'Phường Tân Định',
    district: 'Quận 1',
    city: 'TP. Hồ Chí Minh',
    itemDescription: '2 bộ mỹ phẩm chăm sóc da (dễ vỡ)',
    codAmount: 890000,
    deliveryNote: 'Hàng dễ vỡ, kiểm tra kỹ trước khi ký nhận',
    rawMessage: null,
    status: 'PENDING',
    deliveryAttempts: 0,
    shipperId: null,
    shipperName: null,
    shipperPhone: null,
    createdByName: 'Nguyễn Quản Trị',
    createdAt: '2026-12-09T09:40:00Z',
    updatedAt: '2026-12-09T09:40:00Z',
    history: [
      {
        id: 'his-7',
        fromStatus: null,
        toStatus: 'PENDING',
        note: 'Đơn mới chờ phân công tài xế',
        changedByName: 'Nguyễn Quản Trị',
        changedByRole: 'ADMIN',
        createdAt: '2026-12-09T09:40:00Z',
      },
    ],
  },
  {
    id: 'ord-3004',
    trackingCode: 'LOG-20261209-0011',
    receiverName: 'Lê Anh Tuấn',
    receiverPhone: '0977112299',
    receiverAddress: '88 Nguyễn Thị Thập',
    ward: 'Phường Tân Phong',
    district: 'Quận 7',
    city: 'TP. Hồ Chí Minh',
    itemDescription: 'Phụ kiện bàn phím cơ không dây',
    codAmount: 320000,
    deliveryNote: 'Gọi trước khi tới cổng chung cư',
    rawMessage: null,
    status: 'PICKED_UP',
    deliveryAttempts: 0,
    shipperId: 'shp-1002',
    shipperName: 'Lê Minh Nhanh',
    shipperPhone: '0902000002',
    createdByName: 'Nguyễn Quản Trị',
    createdAt: '2026-12-09T07:05:00Z',
    updatedAt: '2026-12-09T08:45:00Z',
    history: [
      {
        id: 'his-8',
        fromStatus: null,
        toStatus: 'PENDING',
        note: 'Tạo đơn hàng mới',
        changedByName: 'Nguyễn Quản Trị',
        changedByRole: 'ADMIN',
        createdAt: '2026-12-09T07:05:00Z',
      },
      {
        id: 'his-9',
        fromStatus: 'PENDING',
        toStatus: 'ASSIGNED',
        note: 'Phân công tuyến Quận 7',
        changedByName: 'Nguyễn Quản Trị',
        changedByRole: 'ADMIN',
        createdAt: '2026-12-09T07:20:00Z',
      },
      {
        id: 'his-10',
        fromStatus: 'ASSIGNED',
        toStatus: 'PICKED_UP',
        note: 'Đã nhận kiện hàng tại kho Nam Sài Gòn',
        changedByName: 'Lê Minh Nhanh',
        changedByRole: 'SHIPPER',
        createdAt: '2026-12-09T08:45:00Z',
      },
    ],
  },
  {
    id: 'ord-3005',
    trackingCode: 'LOG-20261209-0038',
    receiverName: 'Đặng Mỹ Linh',
    receiverPhone: '0909554433',
    receiverAddress: '19/4 Huỳnh Tấn Phát',
    ward: 'Phường Phú Thuận',
    district: 'Quận 7',
    city: 'TP. Hồ Chí Minh',
    itemDescription: '1 thùng gốm sứ trang trí',
    codAmount: 650000,
    deliveryNote: 'Liên hệ khách trước 30 phút',
    rawMessage: null,
    status: 'FAILED',
    deliveryAttempts: 1,
    shipperId: 'shp-1002',
    shipperName: 'Lê Minh Nhanh',
    shipperPhone: '0902000002',
    createdByName: 'Nguyễn Quản Trị',
    createdAt: '2026-12-08T13:20:00Z',
    updatedAt: '2026-12-09T08:52:00Z',
    history: [
      {
        id: 'his-11',
        fromStatus: null,
        toStatus: 'PENDING',
        note: 'Tiếp nhận đơn mới',
        changedByName: 'Nguyễn Quản Trị',
        changedByRole: 'ADMIN',
        createdAt: '2026-12-08T13:20:00Z',
      },
      {
        id: 'his-12',
        fromStatus: 'PENDING',
        toStatus: 'ASSIGNED',
        note: 'Giao Lê Minh Nhanh phụ trách',
        changedByName: 'Nguyễn Quản Trị',
        changedByRole: 'ADMIN',
        createdAt: '2026-12-08T14:00:00Z',
      },
      {
        id: 'his-13',
        fromStatus: 'ASSIGNED',
        toStatus: 'PICKED_UP',
        note: 'Đã lấy hàng',
        changedByName: 'Lê Minh Nhanh',
        changedByRole: 'SHIPPER',
        createdAt: '2026-12-09T07:50:00Z',
      },
      {
        id: 'his-14',
        fromStatus: 'PICKED_UP',
        toStatus: 'IN_TRANSIT',
        note: 'Đang giao hàng',
        changedByName: 'Lê Minh Nhanh',
        changedByRole: 'SHIPPER',
        createdAt: '2026-12-09T08:10:00Z',
      },
      {
        id: 'his-15',
        fromStatus: 'IN_TRANSIT',
        toStatus: 'FAILED',
        note: 'Sai số hẻm và khách chưa nghe máy xác nhận lại địa chỉ',
        changedByName: 'Lê Minh Nhanh',
        changedByRole: 'SHIPPER',
        createdAt: '2026-12-09T08:52:00Z',
      },
    ],
  },
  {
    id: 'ord-3006',
    trackingCode: 'LOG-20261209-0005',
    receiverName: 'Hoàng Minh Đức',
    receiverPhone: '0918223344',
    receiverAddress: '310 Xô Viết Nghệ Tĩnh',
    ward: 'Phường 25',
    district: 'Quận Bình Thạnh',
    city: 'TP. Hồ Chí Minh',
    itemDescription: '2 áo sơ mi công sở và thắt lưng',
    codAmount: 540000,
    deliveryNote: 'Giao giờ hành chính',
    rawMessage: null,
    status: 'DELIVERED',
    deliveryAttempts: 0,
    shipperId: 'shp-1003',
    shipperName: 'Phạm Quốc Bảo',
    shipperPhone: '0903456789',
    createdByName: 'Nguyễn Quản Trị',
    createdAt: '2026-12-08T08:00:00Z',
    updatedAt: '2026-12-08T11:30:00Z',
    history: [
      {
        id: 'his-16',
        fromStatus: null,
        toStatus: 'PENDING',
        note: 'Tạo đơn thành công',
        changedByName: 'Nguyễn Quản Trị',
        changedByRole: 'ADMIN',
        createdAt: '2026-12-08T08:00:00Z',
      },
      {
        id: 'his-17',
        fromStatus: 'PENDING',
        toStatus: 'ASSIGNED',
        note: 'Phân công Phạm Quốc Bảo',
        changedByName: 'Nguyễn Quản Trị',
        changedByRole: 'ADMIN',
        createdAt: '2026-12-08T08:25:00Z',
      },
      {
        id: 'his-18',
        fromStatus: 'ASSIGNED',
        toStatus: 'PICKED_UP',
        note: 'Đã nhận kiện hàng',
        changedByName: 'Phạm Quốc Bảo',
        changedByRole: 'SHIPPER',
        createdAt: '2026-12-08T09:10:00Z',
      },
      {
        id: 'his-19',
        fromStatus: 'PICKED_UP',
        toStatus: 'IN_TRANSIT',
        note: 'Đang giao tới Bình Thạnh',
        changedByName: 'Phạm Quốc Bảo',
        changedByRole: 'SHIPPER',
        createdAt: '2026-12-08T10:05:00Z',
      },
      {
        id: 'his-20',
        fromStatus: 'IN_TRANSIT',
        toStatus: 'DELIVERED',
        note: 'Khách đã nhận hàng và thanh toán đủ COD 540.000 đ',
        changedByName: 'Phạm Quốc Bảo',
        changedByRole: 'SHIPPER',
        createdAt: '2026-12-08T11:30:00Z',
      },
    ],
  },
  {
    id: 'ord-3007',
    trackingCode: 'LOG-20261208-0091',
    receiverName: 'Bùi Thị Thu Hương',
    receiverPhone: '0944667788',
    receiverAddress: '75 Hoàng Diệu',
    ward: 'Phường 12',
    district: 'Quận 4',
    city: 'TP. Hồ Chí Minh',
    itemDescription: 'Giày thể thao size 38',
    codAmount: 1150000,
    deliveryNote: 'Cho xem hàng trước khi thanh toán',
    rawMessage: null,
    status: 'RETURNED',
    deliveryAttempts: 3,
    shipperId: 'shp-1002',
    shipperName: 'Lê Minh Nhanh',
    shipperPhone: '0902000002',
    createdByName: 'Nguyễn Quản Trị',
    createdAt: '2026-12-07T09:00:00Z',
    updatedAt: '2026-12-08T17:10:00Z',
    history: [
      {
        id: 'his-21',
        fromStatus: null,
        toStatus: 'PENDING',
        note: 'Tạo đơn mới',
        changedByName: 'Nguyễn Quản Trị',
        changedByRole: 'ADMIN',
        createdAt: '2026-12-07T09:00:00Z',
      },
      {
        id: 'his-22',
        fromStatus: 'PENDING',
        toStatus: 'ASSIGNED',
        note: 'Phân công giao hàng',
        changedByName: 'Nguyễn Quản Trị',
        changedByRole: 'ADMIN',
        createdAt: '2026-12-07T09:30:00Z',
      },
      {
        id: 'his-23',
        fromStatus: 'ASSIGNED',
        toStatus: 'PICKED_UP',
        note: 'Đã lấy hàng',
        changedByName: 'Lê Minh Nhanh',
        changedByRole: 'SHIPPER',
        createdAt: '2026-12-07T10:15:00Z',
      },
      {
        id: 'his-24',
        fromStatus: 'PICKED_UP',
        toStatus: 'FAILED',
        note: 'Khách đi công tác 1 tuần không nhận được hàng',
        changedByName: 'Lê Minh Nhanh',
        changedByRole: 'SHIPPER',
        createdAt: '2026-12-07T15:40:00Z',
      },
      {
        id: 'his-25',
        fromStatus: 'FAILED',
        toStatus: 'RETURNED',
        note: 'Đã nhập kho hoàn hàng theo yêu cầu chủ shop',
        changedByName: 'Nguyễn Quản Trị',
        changedByRole: 'ADMIN',
        createdAt: '2026-12-08T17:10:00Z',
      },
    ],
  },
  {
    id: 'ord-3008',
    trackingCode: 'LOG-20261208-0077',
    receiverName: 'Ngô Quang Khải',
    receiverPhone: '0966123987',
    receiverAddress: '15 Võ Văn Ngân',
    ward: 'Phường Linh Chiểu',
    district: 'TP. Thủ Đức',
    city: 'TP. Hồ Chí Minh',
    itemDescription: 'Đèn bàn học chống cận',
    codAmount: 420000,
    deliveryNote: null,
    rawMessage: null,
    status: 'CANCELLED',
    deliveryAttempts: 0,
    shipperId: null,
    shipperName: null,
    shipperPhone: null,
    createdByName: 'Nguyễn Quản Trị',
    createdAt: '2026-12-08T10:00:00Z',
    updatedAt: '2026-12-08T10:25:00Z',
    history: [
      {
        id: 'his-26',
        fromStatus: null,
        toStatus: 'PENDING',
        note: 'Tiếp nhận đơn mới',
        changedByName: 'Nguyễn Quản Trị',
        changedByRole: 'ADMIN',
        createdAt: '2026-12-08T10:00:00Z',
      },
      {
        id: 'his-27',
        fromStatus: 'PENDING',
        toStatus: 'CANCELLED',
        note: 'Người gửi báo hủy đơn trước khi xuất kho',
        changedByName: 'Nguyễn Quản Trị',
        changedByRole: 'ADMIN',
        createdAt: '2026-12-08T10:25:00Z',
      },
    ],
  },
];

function isDemoMode(): boolean {
  return localStorage.getItem(AUTH_STORAGE_KEYS.MODE) === 'demo';
}

export function readDemoOrders(): Order[] {
  try {
    const raw = localStorage.getItem(DEMO_ORDERS_KEY);
    if (!raw) {
      localStorage.setItem(DEMO_ORDERS_KEY, JSON.stringify(INITIAL_DEMO_ORDERS));
      return [...INITIAL_DEMO_ORDERS];
    }
    const parsed = JSON.parse(raw) as Order[];
    return Array.isArray(parsed)
      ? parsed.map((o) => ({ ...o, deliveryAttempts: o.deliveryAttempts ?? 0 }))
      : [...INITIAL_DEMO_ORDERS];
  } catch {
    localStorage.setItem(DEMO_ORDERS_KEY, JSON.stringify(INITIAL_DEMO_ORDERS));
    return [...INITIAL_DEMO_ORDERS];
  }
}

export function writeDemoOrders(orders: Order[]): void {
  localStorage.setItem(DEMO_ORDERS_KEY, JSON.stringify(orders));
}

function generateTrackingCode(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const rand = String(Math.floor(1000 + Math.random() * 9000));
  return `LOG-${y}${m}${d}-${rand}`;
}

function extractErrorMessage(err: unknown, fallback: string): string {
  if (axios.isAxiosError(err)) {
    const apiMessage = (err.response?.data as ApiResponse<unknown> | undefined)?.error?.message;
    if (apiMessage) return apiMessage;
  }
  return err instanceof Error ? err.message : fallback;
}

export async function listOrders(params?: {
  search?: string;
  status?: OrderStatus | 'ALL';
  shipperId?: string;
}): Promise<Order[]> {
  const search = params?.search?.trim() ?? '';
  const status = params?.status ?? 'ALL';
  const shipperId = params?.shipperId ?? '';

  if (isDemoMode()) {
    const list = readDemoOrders();
    return list.filter((order) => {
      if (status !== 'ALL' && order.status !== status) return false;
      if (shipperId && order.shipperId !== shipperId) return false;
      if (!search) return true;
      const q = search.toLowerCase();
      return (
        order.trackingCode.toLowerCase().includes(q) ||
        order.receiverName.toLowerCase().includes(q) ||
        order.receiverPhone.toLowerCase().includes(q) ||
        order.receiverAddress.toLowerCase().includes(q) ||
        (order.district ?? '').toLowerCase().includes(q)
      );
    });
  }

  try {
    const query: Record<string, string> = {};
    if (search) query.search = search;
    if (status !== 'ALL') query.status = status;
    if (shipperId) query.shipperId = shipperId;
    const response = await apiClient.get<ApiResponse<Order[]>>('/orders', { params: query });
    if (!response.data.success || !response.data.data) {
      throw new Error(response.data.error?.message || 'Không tải được danh sách đơn hàng.');
    }
    return response.data.data;
  } catch (err) {
    throw new Error(extractErrorMessage(err, 'Không tải được danh sách đơn hàng.'));
  }
}

export async function getOrderById(id: string): Promise<Order> {
  if (isDemoMode()) {
    const found = readDemoOrders().find((o) => o.id === id);
    if (!found) {
      throw new Error('Không tìm thấy đơn hàng.');
    }
    return found;
  }

  try {
    const response = await apiClient.get<ApiResponse<Order>>(`/orders/${id}`);
    if (!response.data.success || !response.data.data) {
      throw new Error(response.data.error?.message || 'Không tải được chi tiết đơn hàng.');
    }
    return response.data.data;
  } catch (err) {
    throw new Error(extractErrorMessage(err, 'Không tải được chi tiết đơn hàng.'));
  }
}

export async function createOrder(
  payload: CreateOrderRequest,
  actorName: string,
): Promise<Order> {
  if (isDemoMode()) {
    const now = new Date().toISOString();
    const list = readDemoOrders();
    let code = generateTrackingCode();
    while (list.some((o) => o.trackingCode === code)) {
      code = generateTrackingCode();
    }

    const newOrder: Order = {
      id: `ord-${Date.now()}`,
      trackingCode: code,
      receiverName: payload.receiverName.trim(),
      receiverPhone: payload.receiverPhone.trim(),
      receiverAddress: payload.receiverAddress.trim(),
      ward: payload.ward?.trim() || null,
      district: payload.district?.trim() || null,
      city: payload.city?.trim() || null,
      itemDescription: payload.itemDescription?.trim() || null,
      codAmount: Number.isFinite(payload.codAmount) ? Math.max(0, payload.codAmount) : 0,
      deliveryNote: payload.deliveryNote?.trim() || null,
      rawMessage: payload.rawMessage?.trim() || null,
      status: 'PENDING',
      deliveryAttempts: 0,
      shipperId: null,
      shipperName: null,
      shipperPhone: null,
      createdByName: actorName,
      createdAt: now,
      updatedAt: now,
      history: [
        {
          id: `his-${Date.now()}`,
          fromStatus: null,
          toStatus: 'PENDING',
          note: 'Tạo đơn hàng mới',
          changedByName: actorName,
          changedByRole: 'ADMIN',
          createdAt: now,
        },
      ],
    };

    writeDemoOrders([newOrder, ...list]);
    return newOrder;
  }

  try {
    const response = await apiClient.post<ApiResponse<Order>>('/orders', payload);
    if (!response.data.success || !response.data.data) {
      throw new Error(response.data.error?.message || 'Không thể tạo đơn hàng mới.');
    }
    return response.data.data;
  } catch (err) {
    throw new Error(extractErrorMessage(err, 'Không thể tạo đơn hàng mới.'));
  }
}

export async function assignOrderShipper(
  orderId: string,
  shipper: { id: string; fullName: string; phone: string },
  note: string,
  actorName: string,
): Promise<Order> {
  if (isDemoMode()) {
    const list = readDemoOrders();
    const idx = list.findIndex((o) => o.id === orderId);
    if (idx === -1) {
      throw new Error('Không tìm thấy đơn hàng.');
    }
    const current = list[idx];
    if (!canAssignShipper(current.status)) {
      throw new Error(
        'Chỉ có thể phân công hoặc đổi tài xế cho đơn ở trạng thái Chờ phân công, Đã gán tài xế hoặc Giao thất bại.',
      );
    }

    const isReassignFromAssigned = current.status === 'ASSIGNED';
    if (isReassignFromAssigned && current.shipperId === shipper.id) {
      throw new Error('Đơn hàng đã được phân công cho tài xế này rồi.');
    }

    const now = new Date().toISOString();
    const defaultNote = isReassignFromAssigned
      ? `Đổi tài xế từ ${current.shipperName ?? 'tài xế cũ'} sang ${shipper.fullName}`
      : `Phân công tài xế ${shipper.fullName}`;

    const updated: Order = {
      ...current,
      status: 'ASSIGNED',
      shipperId: shipper.id,
      shipperName: shipper.fullName,
      shipperPhone: shipper.phone,
      updatedAt: now,
      history: [
        ...current.history,
        {
          id: `his-${Date.now()}`,
          fromStatus: current.status,
          toStatus: 'ASSIGNED',
          note: note.trim() || defaultNote,
          changedByName: actorName,
          changedByRole: 'ADMIN',
          createdAt: now,
        },
      ],
    };
    list[idx] = updated;
    writeDemoOrders(list);
    return updated;
  }

  try {
    const response = await apiClient.patch<ApiResponse<Order>>(`/orders/${orderId}/assign`, {
      shipperId: shipper.id,
      note: note.trim() || undefined,
    });
    if (!response.data.success || !response.data.data) {
      throw new Error(response.data.error?.message || 'Không thể phân công tài xế.');
    }
    return response.data.data;
  } catch (err) {
    throw new Error(extractErrorMessage(err, 'Không thể phân công tài xế.'));
  }
}

export async function transitionOrderStatus(
  orderId: string,
  toStatus: OrderStatus,
  note: string,
  actor: { fullName: string; role: UserRole },
  options?: { explicitReject?: boolean },
): Promise<Order> {
  if (isDemoMode()) {
    const list = readDemoOrders();
    const idx = list.findIndex((o) => o.id === orderId);
    if (idx === -1) {
      throw new Error('Không tìm thấy đơn hàng.');
    }
    const current = list[idx];
    if (!canTransition(current.status, toStatus, actor.role)) {
      throw new Error(
        `Không thể chuyển trạng thái từ ${current.status} sang ${toStatus} với quyền ${actor.role}.`,
      );
    }

    const explicitReject = Boolean(options?.explicitReject);
    const currentAttempts = current.deliveryAttempts ?? 0;
    if (toStatus === 'RETURNED' && !canReturnOrder(currentAttempts, explicitReject)) {
      throw new Error(
        `Chưa đủ 3 lần giao thất bại (${currentAttempts}/3). Vui lòng phân công giao lại hoặc xác nhận khách từ chối nhận hàng dứt khoát.`,
      );
    }

    const now = new Date().toISOString();
    const updatedNote =
      toStatus === 'RETURNED' && explicitReject && !note.trim()
        ? 'Hoàn hàng sớm — khách từ chối nhận dứt khoát'
        : note.trim() || null;

    const updated: Order = {
      ...current,
      status: toStatus,
      deliveryAttempts: toStatus === 'FAILED' ? currentAttempts + 1 : currentAttempts,
      updatedAt: now,
      history: [
        ...current.history,
        {
          id: `his-${Date.now()}`,
          fromStatus: current.status,
          toStatus,
          note: updatedNote,
          changedByName: actor.fullName,
          changedByRole: actor.role,
          createdAt: now,
        },
      ],
    };
    list[idx] = updated;
    writeDemoOrders(list);
    return updated;
  }

  try {
    const response = await apiClient.patch<ApiResponse<Order>>(`/orders/${orderId}/status`, {
      toStatus,
      note: note.trim() || undefined,
      explicitReject: options?.explicitReject || undefined,
    });
    if (!response.data.success || !response.data.data) {
      throw new Error(response.data.error?.message || 'Không thể cập nhật trạng thái đơn.');
    }
    return response.data.data;
  } catch (err) {
    throw new Error(extractErrorMessage(err, 'Không thể cập nhật trạng thái đơn.'));
  }
}

const SHIPPER_STATUS_PRIORITY: Record<OrderStatus, number> = {
  IN_TRANSIT: 1,
  PICKED_UP: 2,
  ASSIGNED: 3,
  FAILED: 4,
  DELIVERED: 5,
  RETURNED: 6,
  PENDING: 7,
  CANCELLED: 8,
};

export async function listMyOrders(user: {
  fullName: string;
  phone: string | null;
}): Promise<Order[]> {
  if (isDemoMode()) {
    const list = readDemoOrders();
    const myOrders = list.filter((order) => {
      if (user.phone && order.shipperPhone === user.phone) return true;
      return order.shipperName === user.fullName;
    });
    return [...myOrders].sort((a, b) => {
      const pDiff = SHIPPER_STATUS_PRIORITY[a.status] - SHIPPER_STATUS_PRIORITY[b.status];
      if (pDiff !== 0) return pDiff;
      return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
    });
  }

  try {
    const response = await apiClient.get<ApiResponse<Order[]>>('/orders');
    if (!response.data.success || !response.data.data) {
      throw new Error(response.data.error?.message || 'Không tải được đơn hàng được gán.');
    }
    return response.data.data;
  } catch (err) {
    throw new Error(extractErrorMessage(err, 'Không tải được đơn hàng được gán.'));
  }
}
