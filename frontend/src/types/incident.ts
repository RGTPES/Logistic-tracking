export type IncidentType =
  | 'WRONG_ADDRESS'
  | 'CUSTOMER_UNREACHABLE'
  | 'DAMAGED_GOODS'
  | 'VEHICLE_ISSUE'
  | 'WEATHER_TRAFFIC'
  | 'OTHER';

export type IncidentSeverity = 'LOW' | 'MEDIUM' | 'HIGH';

export type IncidentStatus = 'OPEN' | 'IN_PROGRESS' | 'RESOLVED';

export interface Incident {
  id: string;
  orderId: string;
  trackingCode: string;
  shipperId: string | null;
  shipperName: string | null;
  reportedByName: string;
  reportedByRole: 'ADMIN' | 'SHIPPER';
  incidentType: IncidentType;
  severity: IncidentSeverity;
  description: string;
  status: IncidentStatus;
  resolutionNote: string | null;
  createdAt: string;
  resolvedAt: string | null;
}

export interface CreateIncidentRequest {
  orderId: string;
  incidentType: IncidentType;
  severity: IncidentSeverity;
  description: string;
  markOrderFailed: boolean;
}

export interface UpdateIncidentRequest {
  status: IncidentStatus;
  resolutionNote: string;
}

export const INCIDENT_TYPE_LABELS: Record<IncidentType, string> = {
  WRONG_ADDRESS: 'Sai địa chỉ',
  CUSTOMER_UNREACHABLE: 'Khách không nghe máy',
  DAMAGED_GOODS: 'Hư hỏng hàng hóa',
  VEHICLE_ISSUE: 'Sự cố phương tiện',
  WEATHER_TRAFFIC: 'Kẹt xe / thời tiết xấu',
  OTHER: 'Sự cố khác',
};

export const INCIDENT_SEVERITY_LABELS: Record<IncidentSeverity, string> = {
  LOW: 'Thấp',
  MEDIUM: 'Trung bình',
  HIGH: 'Cao',
};

export const INCIDENT_STATUS_LABELS: Record<IncidentStatus, string> = {
  OPEN: 'Đang mở',
  IN_PROGRESS: 'Đang xử lý',
  RESOLVED: 'Đã giải quyết',
};

export const INCIDENT_SEVERITY_COLORS: Record<IncidentSeverity, { bg: string; text: string }> = {
  LOW: { bg: '#ECEFF4', text: '#3E4C5E' },
  MEDIUM: { bg: '#FEF3C7', text: '#92400E' },
  HIGH: { bg: '#FDE8E8', text: '#9B1C1C' },
};

export const INCIDENT_STATUS_COLORS: Record<IncidentStatus, { bg: string; text: string }> = {
  OPEN: { bg: '#FDE8E8', text: '#9B1C1C' },
  IN_PROGRESS: { bg: '#E0F3FF', text: '#2E57C2' },
  RESOLVED: { bg: '#E6F4F1', text: '#0F5132' },
};
