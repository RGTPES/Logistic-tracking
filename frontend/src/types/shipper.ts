export type ShipperStatus = 'AVAILABLE' | 'BUSY' | 'OFFLINE';

export interface ShipperAssignedOrder {
  id: string;
  trackingCode: string;
  receiverName: string;
  district: string;
  status: string;
  codAmount: number;
  updatedAt: string;
}

export interface Shipper {
  id: string;
  userId: string;
  fullName: string;
  email: string;
  phone: string;
  vehicleType: string;
  licensePlate: string;
  currentArea: string;
  status: ShipperStatus;
  isActive: boolean;
  activeOrderCount: number;
  createdAt: string;
}

export interface CreateShipperRequest {
  fullName: string;
  email: string;
  password: string;
  phone: string;
  vehicleType: string;
  licensePlate: string;
  currentArea: string;
}

export interface UpdateShipperRequest {
  fullName: string;
  phone: string;
  vehicleType: string;
  licensePlate: string;
  currentArea: string;
  status: ShipperStatus;
}

export const SHIPPER_STATUS_LABELS: Record<ShipperStatus, string> = {
  AVAILABLE: 'Sẵn sàng',
  BUSY: 'Đang giao',
  OFFLINE: 'Ngoại tuyến',
};
