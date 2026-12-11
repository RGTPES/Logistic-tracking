import axios from 'axios';
import { AUTH_STORAGE_KEYS, apiClient } from '../lib/api';
import type { ApiResponse } from '../types/api';
import type { DashboardPeriod, DashboardSummary } from '../types/dashboard';

function formatCompactVnd(amount: number): string {
  if (amount >= 1_000_000_000) {
    return `${(amount / 1_000_000_000).toFixed(1).replace('.', ',')} tỷ đ`;
  }
  if (amount >= 1_000_000) {
    return `${(amount / 1_000_000).toFixed(1).replace('.', ',')}M đ`;
  }
  return `${amount.toLocaleString('vi-VN')} đ`;
}

const DEMO_DASHBOARD_BY_PERIOD: Record<DashboardPeriod, DashboardSummary> = {
  TODAY: {
    period: 'TODAY',
    totalOrders: 64,
    inTransitOrders: 18,
    deliveredOrders: 39,
    failedOrders: 3,
    openIncidents: 4,
    highSeverityIncidents: 1,
    successRate: 92.8,
    successRateDelta: '+2,4% so với hôm qua',
    inTransitDelta: '12 tài xế đang trên tuyến',
    totalCodAmount: 18450000,
    aiExtractedRate: 74,
    avgIncidentResolveMinutes: 28,
    completionProgress: 66,
    statusDistribution: [
      { status: 'DELIVERED', label: 'Giao thành công', count: 39, color: '#3AC47D' },
      { status: 'IN_TRANSIT', label: 'Đang giao', count: 18, color: '#3F6AD8' },
      { status: 'PENDING', label: 'Chờ phân công', count: 4, color: '#F7B924' },
      { status: 'FAILED', label: 'Giao thất bại', count: 3, color: '#D92550' },
    ],
    trendSlides: [
      {
        id: 'ontime',
        label: 'Tỷ lệ giao đúng hẹn hôm nay',
        valueText: '92,8%',
        deltaText: '+2,4%',
        color: '#3AC47D',
        points: [78, 82, 80, 88, 86, 91, 90, 94, 93],
      },
      {
        id: 'ai',
        label: 'Đơn trích xuất bằng Gemini AI',
        valueText: '74,0%',
        deltaText: '+11 đơn',
        color: '#3F6AD8',
        points: [45, 52, 58, 61, 66, 63, 70, 72, 74],
      },
      {
        id: 'resolve',
        label: 'Thời gian xử lý sự cố trung bình',
        valueText: '28 phút',
        deltaText: '-6 phút',
        color: '#F7B924',
        points: [44, 40, 38, 35, 34, 31, 30, 29, 28],
      },
    ],
    sparklines: [
      {
        id: 'total',
        label: 'Tổng đơn hôm nay',
        valueText: '64',
        color: '#3AC47D',
        points: [18, 28, 32, 41, 46, 52, 59, 64],
      },
      {
        id: 'delivered',
        label: 'Giao thành công',
        valueText: '39',
        color: '#3F6AD8',
        points: [10, 15, 19, 24, 28, 33, 36, 39],
      },
      {
        id: 'cod',
        label: 'Tổng thu hộ COD',
        valueText: formatCompactVnd(18450000),
        color: '#F7B924',
        points: [3.2, 5.4, 7.8, 10.1, 12.6, 15.0, 16.8, 18.4],
      },
      {
        id: 'failed',
        label: 'Đơn giao thất bại',
        valueText: '3',
        color: '#D92550',
        points: [4, 3, 5, 4, 3, 2, 4, 3],
      },
    ],
    recentEvents: [
      {
        id: 'ev-1',
        title: 'LOG-20261209-0041 giao thành công',
        detail: 'Tài xế Trần Văn Giao bàn giao tại Quận 1, thu hộ 450.000 đ',
        timeText: '16:10',
        ringColor: '#3AC47D',
      },
      {
        id: 'ev-2',
        title: 'Báo cáo sự cố sai địa chỉ',
        detail: 'LOG-20261209-0038 thiếu số hẻm tại Quận 7, chuyển trạng thái FAILED',
        timeText: '15:52',
        ringColor: '#D92550',
        isNew: true,
      },
      {
        id: 'ev-3',
        title: 'Gemini AI trích xuất đơn mới',
        detail: 'Tách thông tin người nhận từ tin nhắn Zalo, tạo mã LOG-20261209-0042',
        timeText: '15:35',
        ringColor: '#3F6AD8',
      },
      {
        id: 'ev-4',
        title: 'Phân công tài xế Lê Minh Nhanh',
        detail: 'Nhận 3 đơn tuyến Quận 7 và Quận 4',
        timeText: '15:10',
        ringColor: '#F7B924',
      },
      {
        id: 'ev-5',
        title: 'Hoàn tất xử lý sự cố khách hẹn giờ',
        detail: 'Điều phối viên chốt lịch giao lại lúc 18:00 cho LOG-20261209-0029',
        timeText: '14:40',
        ringColor: '#16AAFF',
      },
      {
        id: 'ev-6',
        title: 'Xuất kho ca chiều hoàn tất',
        detail: '18 kiện hàng đã chuyển sang trạng thái đang giao',
        timeText: '13:30',
        ringColor: '#343A40',
      },
    ],
    recentIncidents: [
      {
        id: 'inc-101',
        trackingCode: 'LOG-20261209-0038',
        shipperName: 'Lê Minh Nhanh',
        incidentType: 'Sai địa chỉ',
        severity: 'HIGH',
        status: 'OPEN',
        createdAtText: '15:52 hôm nay',
      },
      {
        id: 'inc-102',
        trackingCode: 'LOG-20261209-0031',
        shipperName: 'Trần Văn Giao',
        incidentType: 'Khách không nghe máy',
        severity: 'MEDIUM',
        status: 'IN_PROGRESS',
        createdAtText: '15:18 hôm nay',
      },
      {
        id: 'inc-103',
        trackingCode: 'LOG-20261209-0027',
        shipperName: 'Phạm Quốc Bảo',
        incidentType: 'Kẹt xe, thời tiết xấu',
        severity: 'LOW',
        status: 'OPEN',
        createdAtText: '14:45 hôm nay',
      },
      {
        id: 'inc-104',
        trackingCode: 'LOG-20261209-0019',
        shipperName: 'Lê Minh Nhanh',
        incidentType: 'Khách không nghe máy',
        severity: 'MEDIUM',
        status: 'OPEN',
        createdAtText: '14:05 hôm nay',
      },
      {
        id: 'inc-105',
        trackingCode: 'LOG-20261209-0012',
        shipperName: 'Trần Văn Giao',
        incidentType: 'Hư hỏng bao bì',
        severity: 'HIGH',
        status: 'RESOLVED',
        createdAtText: '11:20 hôm nay',
      },
    ],
  },
  WEEK: {
    period: 'WEEK',
    totalOrders: 412,
    inTransitOrders: 46,
    deliveredOrders: 341,
    failedOrders: 15,
    openIncidents: 7,
    highSeverityIncidents: 2,
    successRate: 93.4,
    successRateDelta: '+3,1% so với tuần trước',
    inTransitDelta: '18 tài xế hoạt động trong tuần',
    totalCodAmount: 124800000,
    aiExtractedRate: 78,
    avgIncidentResolveMinutes: 25,
    completionProgress: 86,
    statusDistribution: [
      { status: 'DELIVERED', label: 'Giao thành công', count: 341, color: '#3AC47D' },
      { status: 'IN_TRANSIT', label: 'Đang giao', count: 46, color: '#3F6AD8' },
      { status: 'PENDING', label: 'Chờ phân công', count: 10, color: '#F7B924' },
      { status: 'FAILED', label: 'Giao thất bại', count: 15, color: '#D92550' },
    ],
    trendSlides: [
      {
        id: 'ontime',
        label: 'Tỷ lệ giao đúng hẹn 7 ngày qua',
        valueText: '93,4%',
        deltaText: '+3,1%',
        color: '#3AC47D',
        points: [85, 87, 86, 89, 91, 90, 92, 93, 93.4],
      },
      {
        id: 'ai',
        label: 'Đơn trích xuất bằng Gemini AI',
        valueText: '78,0%',
        deltaText: '+64 đơn',
        color: '#3F6AD8',
        points: [58, 62, 65, 68, 71, 73, 75, 77, 78],
      },
      {
        id: 'resolve',
        label: 'Thời gian xử lý sự cố trung bình',
        valueText: '25 phút',
        deltaText: '-9 phút',
        color: '#F7B924',
        points: [42, 39, 36, 33, 31, 29, 27, 26, 25],
      },
    ],
    sparklines: [
      {
        id: 'total',
        label: 'Tổng đơn 7 ngày',
        valueText: '412',
        color: '#3AC47D',
        points: [48, 55, 61, 54, 63, 67, 64],
      },
      {
        id: 'delivered',
        label: 'Giao thành công',
        valueText: '341',
        color: '#3F6AD8',
        points: [39, 46, 51, 45, 53, 55, 52],
      },
      {
        id: 'cod',
        label: 'Tổng thu hộ COD',
        valueText: formatCompactVnd(124800000),
        color: '#F7B924',
        points: [14, 17, 19, 16, 18, 21, 19.8],
      },
      {
        id: 'failed',
        label: 'Đơn giao thất bại',
        valueText: '15',
        color: '#D92550',
        points: [3, 2, 2, 3, 2, 1, 2],
      },
    ],
    recentEvents: [
      {
        id: 'ev-w1',
        title: 'Gemini AI tóm tắt 12 sự cố tuần',
        detail: 'Phát hiện 5 ca khách không nghe máy giờ hành chính ở Quận 7',
        timeText: 'Hôm nay',
        ringColor: '#3F6AD8',
        isNew: true,
      },
      {
        id: 'ev-w2',
        title: 'LOG-20261209-0041 giao thành công',
        detail: 'Tài xế Trần Văn Giao hoàn tất tuyến Quận 1',
        timeText: '16:10',
        ringColor: '#3AC47D',
      },
      {
        id: 'ev-w3',
        title: 'Báo cáo sự cố sai địa chỉ',
        detail: 'LOG-20261209-0038 cần xác minh lại số nhà với người gửi',
        timeText: '15:52',
        ringColor: '#D92550',
      },
      {
        id: 'ev-w4',
        title: 'Thêm tài xế mới Phạm Quốc Bảo',
        detail: 'Phụ trách khu vực Quận Bình Thạnh, TP.HCM',
        timeText: 'Hôm qua',
        ringColor: '#16AAFF',
      },
      {
        id: 'ev-w5',
        title: 'Đóng 8 sự cố giao lại thành công',
        detail: '100% đơn hẹn lại trong tuần đã giao đến tay khách hàng',
        timeText: '2 ngày trước',
        ringColor: '#F7B924',
      },
    ],
    recentIncidents: [
      {
        id: 'inc-101',
        trackingCode: 'LOG-20261209-0038',
        shipperName: 'Lê Minh Nhanh',
        incidentType: 'Sai địa chỉ',
        severity: 'HIGH',
        status: 'OPEN',
        createdAtText: '15:52 hôm nay',
      },
      {
        id: 'inc-102',
        trackingCode: 'LOG-20261209-0031',
        shipperName: 'Trần Văn Giao',
        incidentType: 'Khách không nghe máy',
        severity: 'MEDIUM',
        status: 'IN_PROGRESS',
        createdAtText: '15:18 hôm nay',
      },
      {
        id: 'inc-103',
        trackingCode: 'LOG-20261208-0084',
        shipperName: 'Phạm Quốc Bảo',
        incidentType: 'Sự cố phương tiện',
        severity: 'MEDIUM',
        status: 'OPEN',
        createdAtText: 'Hôm qua',
      },
      {
        id: 'inc-104',
        trackingCode: 'LOG-20261208-0071',
        shipperName: 'Lê Minh Nhanh',
        incidentType: 'Hư hỏng hàng hóa',
        severity: 'HIGH',
        status: 'IN_PROGRESS',
        createdAtText: 'Hôm qua',
      },
      {
        id: 'inc-105',
        trackingCode: 'LOG-20261207-0049',
        shipperName: 'Trần Văn Giao',
        incidentType: 'Khách không nghe máy',
        severity: 'LOW',
        status: 'RESOLVED',
        createdAtText: '2 ngày trước',
      },
    ],
  },
  MONTH: {
    period: 'MONTH',
    totalOrders: 1680,
    inTransitOrders: 46,
    deliveredOrders: 1542,
    failedOrders: 62,
    openIncidents: 7,
    highSeverityIncidents: 2,
    successRate: 94.1,
    successRateDelta: '+4,6% so với tháng trước',
    inTransitDelta: '24 tài xế hoạt động trong tháng',
    totalCodAmount: 512400000,
    aiExtractedRate: 81,
    avgIncidentResolveMinutes: 23,
    completionProgress: 94,
    statusDistribution: [
      { status: 'DELIVERED', label: 'Giao thành công', count: 1542, color: '#3AC47D' },
      { status: 'IN_TRANSIT', label: 'Đang giao', count: 46, color: '#3F6AD8' },
      { status: 'PENDING', label: 'Chờ phân công', count: 30, color: '#F7B924' },
      { status: 'FAILED', label: 'Giao thất bại', count: 62, color: '#D92550' },
    ],
    trendSlides: [
      {
        id: 'ontime',
        label: 'Tỷ lệ giao đúng hẹn tháng này',
        valueText: '94,1%',
        deltaText: '+4,6%',
        color: '#3AC47D',
        points: [82, 85, 87, 88, 90, 91, 92, 93.5, 94.1],
      },
      {
        id: 'ai',
        label: 'Đơn trích xuất bằng Gemini AI',
        valueText: '81,0%',
        deltaText: '+312 đơn',
        color: '#3F6AD8',
        points: [48, 55, 60, 65, 70, 73, 76, 79, 81],
      },
      {
        id: 'resolve',
        label: 'Thời gian xử lý sự cố trung bình',
        valueText: '23 phút',
        deltaText: '-12 phút',
        color: '#F7B924',
        points: [45, 41, 38, 35, 31, 28, 26, 24, 23],
      },
    ],
    sparklines: [
      {
        id: 'total',
        label: 'Tổng đơn tháng này',
        valueText: '1.680',
        color: '#3AC47D',
        points: [320, 380, 410, 395, 440, 475, 510],
      },
      {
        id: 'delivered',
        label: 'Giao thành công',
        valueText: '1.542',
        color: '#3F6AD8',
        points: [290, 345, 378, 362, 405, 441, 472],
      },
      {
        id: 'cod',
        label: 'Tổng thu hộ COD',
        valueText: formatCompactVnd(512400000),
        color: '#F7B924',
        points: [62, 74, 80, 77, 89, 98, 112],
      },
      {
        id: 'failed',
        label: 'Đơn giao thất bại',
        valueText: '62',
        color: '#D92550',
        points: [14, 12, 11, 10, 9, 8, 7],
      },
    ],
    recentEvents: [
      {
        id: 'ev-m1',
        title: 'Đạt mốc 1.500 đơn giao thành công',
        detail: 'Tỷ lệ giao thành công tăng lên 94,1% nhờ đối soát địa chỉ AI',
        timeText: 'Hôm nay',
        ringColor: '#3AC47D',
        isNew: true,
      },
      {
        id: 'ev-m2',
        title: 'Gemini AI tóm tắt sự cố định kỳ',
        detail: 'Giảm 18% lỗi sai phường/quận so với tháng trước',
        timeText: 'Tuần này',
        ringColor: '#3F6AD8',
      },
      {
        id: 'ev-m3',
        title: 'Mở rộng tuyến TP. Thủ Đức',
        detail: 'Cập nhật khu vực phụ trách cho đội xe tải nhỏ',
        timeText: '5 ngày trước',
        ringColor: '#16AAFF',
      },
      {
        id: 'ev-m4',
        title: 'Xử lý dứt điểm 58 sự cố tháng',
        detail: 'Thời gian phản hồi trung bình rút ngắn còn 23 phút',
        timeText: 'Tuần trước',
        ringColor: '#F7B924',
      },
    ],
    recentIncidents: [
      {
        id: 'inc-101',
        trackingCode: 'LOG-20261209-0038',
        shipperName: 'Lê Minh Nhanh',
        incidentType: 'Sai địa chỉ',
        severity: 'HIGH',
        status: 'OPEN',
        createdAtText: '15:52 hôm nay',
      },
      {
        id: 'inc-102',
        trackingCode: 'LOG-20261209-0031',
        shipperName: 'Trần Văn Giao',
        incidentType: 'Khách không nghe máy',
        severity: 'MEDIUM',
        status: 'IN_PROGRESS',
        createdAtText: '15:18 hôm nay',
      },
      {
        id: 'inc-103',
        trackingCode: 'LOG-20261208-0084',
        shipperName: 'Phạm Quốc Bảo',
        incidentType: 'Sự cố phương tiện',
        severity: 'MEDIUM',
        status: 'OPEN',
        createdAtText: 'Hôm qua',
      },
      {
        id: 'inc-104',
        trackingCode: 'LOG-20261208-0071',
        shipperName: 'Lê Minh Nhanh',
        incidentType: 'Hư hỏng hàng hóa',
        severity: 'HIGH',
        status: 'IN_PROGRESS',
        createdAtText: 'Hôm qua',
      },
      {
        id: 'inc-105',
        trackingCode: 'LOG-20261207-0049',
        shipperName: 'Trần Văn Giao',
        incidentType: 'Khách không nghe máy',
        severity: 'LOW',
        status: 'RESOLVED',
        createdAtText: '2 ngày trước',
      },
    ],
  },
};

export async function getDashboardSummary(
  period: DashboardPeriod,
): Promise<DashboardSummary> {
  const isDemo = localStorage.getItem(AUTH_STORAGE_KEYS.MODE) === 'demo';
  if (isDemo) {
    return DEMO_DASHBOARD_BY_PERIOD[period];
  }

  try {
    const response = await apiClient.get<ApiResponse<DashboardSummary>>('/dashboard/summary', {
      params: { period },
    });
    if (!response.data.success || !response.data.data) {
      throw new Error(response.data.error?.message || 'Không tải được dữ liệu tổng quan.');
    }
    return response.data.data;
  } catch (err) {
    if (axios.isAxiosError(err)) {
      const apiMsg = (err.response?.data as ApiResponse<unknown> | undefined)?.error?.message;
      if (apiMsg) throw new Error(apiMsg);
      if (err.response?.status === 404) {
        throw new Error('API /dashboard/summary chưa được bật ở Backend (Sprint 6).');
      }
    }
    throw err instanceof Error ? err : new Error('Không tải được dữ liệu tổng quan.');
  }
}
