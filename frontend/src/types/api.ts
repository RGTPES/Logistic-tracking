export interface ApiError {
  code: string;
  message: string;
  details: unknown;
}

export interface ApiResponse<T> {
  success: boolean;
  data: T | null;
  error: ApiError | null;
  timestamp: string;
}

export interface ComponentStatus {
  status: 'UP' | 'DOWN' | string;
  message: string;
}

export interface HealthData {
  status: 'UP' | 'DEGRADED' | string;
  service: string;
  postgres: ComponentStatus;
  redis: ComponentStatus;
}
