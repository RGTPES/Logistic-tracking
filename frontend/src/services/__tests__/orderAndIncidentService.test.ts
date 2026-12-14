import { beforeEach, describe, expect, it } from 'vitest';
import { AUTH_STORAGE_KEYS } from '../../lib/api';
import { createIncident, listIncidents, updateIncident } from '../incidentService';
import {
  assignOrderShipper,
  createOrder,
  getOrderById,
  transitionOrderStatus,
} from '../orderService';
import { trackOrderPublic } from '../trackingService';

describe('order, incident, and tracking services (demo mode)', () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem(AUTH_STORAGE_KEYS.MODE, 'demo');
  });

  it('runs complete order lifecycle: create -> assign -> picked_up -> in_transit -> delivered', async () => {
    const created = await createOrder(
      {
        receiverName: 'Phạm Minh Tâm',
        receiverPhone: '0911223344',
        receiverAddress: '100 Pasteur',
        district: 'Quận 1',
        city: 'TP. Hồ Chí Minh',
        codAmount: 250000,
      },
      'Nguyễn Quản Trị',
    );
    expect(created.status).toBe('PENDING');
    expect(created.trackingCode).toMatch(/^LOG-\d{8}-\d{4}$/);
    expect(created.history).toHaveLength(1);

    const assigned = await assignOrderShipper(
      created.id,
      { id: 'shp-1001', fullName: 'Trần Văn Giao', phone: '0902000001' },
      'Giao nhanh trong ngày',
      'Nguyễn Quản Trị',
    );
    expect(assigned.status).toBe('ASSIGNED');
    expect(assigned.shipperName).toBe('Trần Văn Giao');

    const picked = await transitionOrderStatus(created.id, 'PICKED_UP', 'Đã lấy', {
      fullName: 'Trần Văn Giao',
      role: 'SHIPPER',
    });
    expect(picked.status).toBe('PICKED_UP');

    const inTransit = await transitionOrderStatus(created.id, 'IN_TRANSIT', 'Đang đi giao', {
      fullName: 'Trần Văn Giao',
      role: 'SHIPPER',
    });
    expect(inTransit.status).toBe('IN_TRANSIT');

    const delivered = await transitionOrderStatus(created.id, 'DELIVERED', 'Khách đã nhận', {
      fullName: 'Trần Văn Giao',
      role: 'SHIPPER',
    });
    expect(delivered.status).toBe('DELIVERED');
    expect(delivered.history).toHaveLength(5);
  });

  it('rejects invalid state transition (PENDING -> DELIVERED)', async () => {
    const created = await createOrder(
      {
        receiverName: 'Lê Test',
        receiverPhone: '0901112223',
        receiverAddress: '20 Nguyễn Huệ',
        codAmount: 0,
      },
      'Nguyễn Quản Trị',
    );

    await expect(
      transitionOrderStatus(created.id, 'DELIVERED', 'Nhảy cóc', {
        fullName: 'Nguyễn Quản Trị',
        role: 'ADMIN',
      }),
    ).rejects.toThrow(/Không thể chuyển trạng thái/);
  });

  it('creates an incident with markOrderFailed=true and resolves it with resolvedAt', async () => {
    const created = await createOrder(
      {
        receiverName: 'Khách Kiểm Thử',
        receiverPhone: '0933445566',
        receiverAddress: '55 Lê Thánh Tôn',
        district: 'Quận 1',
        city: 'TP. Hồ Chí Minh',
        codAmount: 100000,
      },
      'Nguyễn Quản Trị',
    );
    await assignOrderShipper(
      created.id,
      { id: 'shp-1001', fullName: 'Trần Văn Giao', phone: '0902000001' },
      '',
      'Nguyễn Quản Trị',
    );
    await transitionOrderStatus(created.id, 'PICKED_UP', '', {
      fullName: 'Trần Văn Giao',
      role: 'SHIPPER',
    });

    const incident = await createIncident(
      {
        orderId: created.id,
        incidentType: 'DAMAGED_GOODS',
        severity: 'HIGH',
        description: 'Thùng hàng bị rách góc khi bốc xếp',
        markOrderFailed: true,
      },
      { fullName: 'Trần Văn Giao', role: 'SHIPPER' },
    );

    expect(incident.status).toBe('OPEN');
    const updatedOrder = await getOrderById(created.id);
    expect(updatedOrder.status).toBe('FAILED');

    const resolved = await updateIncident(incident.id, {
      status: 'RESOLVED',
      resolutionNote: 'Đã đổi hộp mới và xác nhận giao lại',
    });
    expect(resolved.status).toBe('RESOLVED');
    expect(resolved.resolvedAt).not.toBeNull();

    const allIncidents = await listIncidents({ status: 'RESOLVED' });
    expect(allIncidents.some((i) => i.id === incident.id)).toBe(true);
  });

  it('masks sensitive phone and street address on public tracking lookup', async () => {
    const tracking = await trackOrderPublic('LOG-20261209-0014');
    expect(tracking.trackingCode).toBe('LOG-20261209-0014');
    expect(tracking.maskedPhone).toBe('091****678');
    expect(tracking.maskedArea).toBe('Quận 1, TP. Hồ Chí Minh');
    expect(tracking.maskedArea).not.toContain('45 Lê Lợi');
  });

  it('enforces 3-Strike Rule in demo mode: increments deliveryAttempts and blocks early RETURNED without explicitReject', async () => {
    const created = await createOrder(
      {
        receiverName: 'Khách 3-Strike',
        receiverPhone: '0901234567',
        receiverAddress: '12 Lê Lợi',
        codAmount: 150000,
      },
      'Nguyễn Quản Trị',
    );
    await assignOrderShipper(
      created.id,
      { id: 'shp-1001', fullName: 'Trần Văn Giao', phone: '0902000001' },
      '',
      'Nguyễn Quản Trị',
    );
    await transitionOrderStatus(created.id, 'PICKED_UP', '', {
      fullName: 'Trần Văn Giao',
      role: 'SHIPPER',
    });

    const failed1 = await transitionOrderStatus(created.id, 'FAILED', 'Khách hẹn hôm sau', {
      fullName: 'Trần Văn Giao',
      role: 'SHIPPER',
    });
    expect(failed1.deliveryAttempts).toBe(1);

    await expect(
      transitionOrderStatus(created.id, 'RETURNED', '', {
        fullName: 'Nguyễn Quản Trị',
        role: 'ADMIN',
      }),
    ).rejects.toThrow(/Chưa đủ 3 lần giao thất bại/);

    const earlyReturned = await transitionOrderStatus(
      created.id,
      'RETURNED',
      '',
      { fullName: 'Nguyễn Quản Trị', role: 'ADMIN' },
      { explicitReject: true },
    );
    expect(earlyReturned.status).toBe('RETURNED');
    expect(earlyReturned.history[earlyReturned.history.length - 1].note).toContain(
      'từ chối nhận dứt khoát',
    );
  });

  it('allows reassigning an ASSIGNED order to another shipper and rejects same shipper', async () => {
    const created = await createOrder(
      {
        receiverName: 'Khách Quận 1',
        receiverPhone: '0907778889',
        receiverAddress: '10 Nguyễn Huệ',
        district: 'Quận 1',
        city: 'TP. Hồ Chí Minh',
        codAmount: 0,
      },
      'Nguyễn Quản Trị',
    );

    await assignOrderShipper(
      created.id,
      { id: 'shp-1002', fullName: 'Lê Minh Nhanh', phone: '0902000002' },
      '',
      'Nguyễn Quản Trị',
    );

    await expect(
      assignOrderShipper(
        created.id,
        { id: 'shp-1002', fullName: 'Lê Minh Nhanh', phone: '0902000002' },
        '',
        'Nguyễn Quản Trị',
      ),
    ).rejects.toThrow(/đã được phân công cho tài xế này rồi/);

    const reassigned = await assignOrderShipper(
      created.id,
      { id: 'shp-1001', fullName: 'Trần Văn Giao', phone: '0902000001' },
      '',
      'Nguyễn Quản Trị',
    );
    expect(reassigned.status).toBe('ASSIGNED');
    expect(reassigned.shipperName).toBe('Trần Văn Giao');
    expect(reassigned.history[reassigned.history.length - 1].note).toContain(
      'Đổi tài xế từ Lê Minh Nhanh sang Trần Văn Giao',
    );
  });
});
