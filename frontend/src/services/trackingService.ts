import axios from 'axios';
import { AUTH_STORAGE_KEYS, apiClient } from '../lib/api';
import type { ApiResponse } from '../types/api';
import type { OrderStatus, OrderStatusHistoryItem } from '../types/order';
import { maskAddressPublic, maskPhoneNumber } from '../utils/trackingMask';
import { readDemoOrders } from './orderService';

export interface PublicTrackingResult {
  trackingCode: string;
  status: OrderStatus;
  receiverName: string;
  maskedPhone: string;
  maskedArea: string;
  itemDescription: string | null;
  codAmount: number;
  shipperName: string | null;
  updatedAt: string;
  history: OrderStatusHistoryItem[];
}

export async function trackOrderPublic(trackingCode: string): Promise<PublicTrackingResult> {
  const code = trackingCode.trim();
  if (!code) {
    throw new Error('Vui lòng nhập mã vận đơn cần tra cứu.');
  }

  const isDemo = localStorage.getItem(AUTH_STORAGE_KEYS.MODE) === 'demo';

  if (isDemo) {
    const orders = readDemoOrders();
    const matched = orders.find(
      (o) => o.trackingCode.toLowerCase() === code.toLowerCase(),
    );
    if (!matched) {
      throw new Error(`Không tìm thấy thông tin cho mã vận đơn ${code}.`);
    }

    return {
      trackingCode: matched.trackingCode,
      status: matched.status,
      receiverName: matched.receiverName,
      maskedPhone: maskPhoneNumber(matched.receiverPhone),
      maskedArea: maskAddressPublic({
        district: matched.district,
        city: matched.city,
      }),
      itemDescription: matched.itemDescription,
      codAmount: matched.codAmount,
      shipperName: matched.shipperName,
      updatedAt: matched.updatedAt,
      history: matched.history,
    };
  }

  try {
    const response = await apiClient.get<ApiResponse<PublicTrackingResult>>(
      `/public/track/${encodeURIComponent(code)}`,
    );
    if (!response.data.success || !response.data.data) {
      throw new Error(
        response.data.error?.message || `Không tìm thấy thông tin cho mã vận đơn ${code}.`,
      );
    }
    return response.data.data;
  } catch (err) {
    if (axios.isAxiosError(err)) {
      if (err.response?.status === 404) {
        throw new Error(`Không tìm thấy thông tin cho mã vận đơn ${code}.`);
      }
      const apiMessage = (err.response?.data as ApiResponse<unknown> | undefined)?.error?.message;
      if (apiMessage) {
        throw new Error(apiMessage);
      }
    }
    throw err instanceof Error ? err : new Error('Không tra cứu được mã vận đơn.');
  }
}
