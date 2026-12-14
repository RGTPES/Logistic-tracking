import { describe, expect, it } from 'vitest';
import {
  canAssignShipper,
  canReturnOrder,
  canTransition,
  getAllowedNextStatuses,
} from '../orderStateMachine';
import type { OrderStatus } from '../../types/order';

describe('orderStateMachine', () => {
  it('allows ADMIN to assign and cancel from PENDING', () => {
    expect(canTransition('PENDING', 'ASSIGNED', 'ADMIN')).toBe(true);
    expect(canTransition('PENDING', 'CANCELLED', 'ADMIN')).toBe(true);
    expect(getAllowedNextStatuses('PENDING', 'ADMIN')).toEqual(['ASSIGNED', 'CANCELLED']);
  });

  it('blocks SHIPPER from transitioning PENDING orders or cancelling orders', () => {
    expect(canTransition('PENDING', 'ASSIGNED', 'SHIPPER')).toBe(false);
    expect(canTransition('ASSIGNED', 'CANCELLED', 'SHIPPER')).toBe(false);
    expect(getAllowedNextStatuses('PENDING', 'SHIPPER')).toEqual([]);
  });

  it('allows SHIPPER to follow the valid delivery lifecycle step-by-step', () => {
    expect(canTransition('ASSIGNED', 'PICKED_UP', 'SHIPPER')).toBe(true);
    expect(canTransition('PICKED_UP', 'IN_TRANSIT', 'SHIPPER')).toBe(true);
    expect(canTransition('PICKED_UP', 'FAILED', 'SHIPPER')).toBe(true);
    expect(canTransition('IN_TRANSIT', 'DELIVERED', 'SHIPPER')).toBe(true);
    expect(canTransition('IN_TRANSIT', 'FAILED', 'SHIPPER')).toBe(true);
  });

  it('blocks skipping states (for example PENDING -> DELIVERED or ASSIGNED -> DELIVERED)', () => {
    expect(canTransition('PENDING', 'DELIVERED', 'ADMIN')).toBe(false);
    expect(canTransition('PENDING', 'IN_TRANSIT', 'ADMIN')).toBe(false);
    expect(canTransition('ASSIGNED', 'DELIVERED', 'SHIPPER')).toBe(false);
    expect(canTransition('ASSIGNED', 'IN_TRANSIT', 'SHIPPER')).toBe(false);
  });

  it('allows ADMIN to reassign or return FAILED orders but blocks SHIPPER', () => {
    expect(canTransition('FAILED', 'ASSIGNED', 'ADMIN')).toBe(true);
    expect(canTransition('FAILED', 'RETURNED', 'ADMIN')).toBe(true);
    expect(canTransition('FAILED', 'ASSIGNED', 'SHIPPER')).toBe(false);
  });

  it('enforces terminal states (DELIVERED, RETURNED, CANCELLED) cannot transition further', () => {
    const terminals: OrderStatus[] = ['DELIVERED', 'RETURNED', 'CANCELLED'];
    for (const status of terminals) {
      expect(getAllowedNextStatuses(status, 'ADMIN')).toEqual([]);
      expect(getAllowedNextStatuses(status, 'SHIPPER')).toEqual([]);
    }
  });

  it('allows shipper assignment on PENDING, ASSIGNED, and FAILED statuses', () => {
    expect(canAssignShipper('PENDING')).toBe(true);
    expect(canAssignShipper('ASSIGNED')).toBe(true);
    expect(canAssignShipper('FAILED')).toBe(true);
    expect(canAssignShipper('PICKED_UP')).toBe(false);
    expect(canAssignShipper('IN_TRANSIT')).toBe(false);
    expect(canAssignShipper('DELIVERED')).toBe(false);
  });

  it('enforces 3-Strike Rule on RETURNED unless explicitReject is confirmed', () => {
    expect(canReturnOrder(0)).toBe(false);
    expect(canReturnOrder(1)).toBe(false);
    expect(canReturnOrder(2)).toBe(false);
    expect(canReturnOrder(3)).toBe(true);
    expect(canReturnOrder(1, true)).toBe(true);
  });
});
