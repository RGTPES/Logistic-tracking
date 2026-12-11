export type OrderStatus =
  | 'PENDING'
  | 'ASSIGNED'
  | 'PICKED_UP'
  | 'IN_TRANSIT'
  | 'DELIVERED'
  | 'FAILED'
  | 'RETURNED'
  | 'CANCELLED';

export interface OrderStatusHistoryItem {
  id: string;
  fromStatus: OrderStatus | null;
  toStatus: OrderStatus;
  note: string | null;
  changedByName: string;
  changedByRole: 'ADMIN' | 'SHIPPER';
  createdAt: string;
}

export interface Order {
  id: string;
  trackingCode: string;
  receiverName: string;
  receiverPhone: string;
  receiverAddress: string;
  ward: string | null;
  district: string | null;
  city: string | null;
  itemDescription: string | null;
  codAmount: number;
  deliveryNote: string | null;
  rawMessage: string | null;
  status: OrderStatus;
  deliveryAttempts: number;
  shipperId: string | null;
  shipperName: string | null;
  shipperPhone: string | null;
  createdByName: string;
  createdAt: string;
  updatedAt: string;
  history: OrderStatusHistoryItem[];
}

export interface CreateOrderRequest {
  receiverName: string;
  receiverPhone: string;
  receiverAddress: string;
  ward?: string;
  district?: string;
  city?: string;
  itemDescription?: string;
  codAmount: number;
  deliveryNote?: string;
  rawMessage?: string;
}

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  PENDING: 'Chờ phân công',
  ASSIGNED: 'Đã gán tài xế',
  PICKED_UP: 'Đã lấy hàng',
  IN_TRANSIT: 'Đang giao',
  DELIVERED: 'Giao thành công',
  FAILED: 'Giao thất bại',
  RETURNED: 'Đã hoàn hàng',
  CANCELLED: 'Đã hủy',
};

export const ORDER_STATUS_COLORS: Record<
  OrderStatus,
  { bg: string; text: string; ring: string }
> = {
  PENDING: { bg: '#FEF3C7', text: '#92400E', ring: '#F7B924' },
  ASSIGNED: { bg: '#E0F3FF', text: '#2E57C2', ring: '#3F6AD8' },
  PICKED_UP: { bg: '#E0F7FF', text: '#0369A1', ring: '#16AAFF' },
  IN_TRANSIT: { bg: '#E0F3FF', text: '#0052CC', ring: '#3F6AD8' },
  DELIVERED: { bg: '#E6F4F1', text: '#0F5132', ring: '#3AC47D' },
  FAILED: { bg: '#FDE8E8', text: '#9B1C1C', ring: '#D92550' },
  RETURNED: { bg: '#ECEFF4', text: '#3E4C5E', ring: '#64748B' },
  CANCELLED: { bg: '#ECEFF4', text: '#556275', ring: '#94A3B8' },
};
