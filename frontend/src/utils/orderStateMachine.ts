import type { UserRole } from '../types/auth';
import type { OrderStatus } from '../types/order';

interface TransitionRule {
  to: OrderStatus;
  roles: UserRole[];
}

const TRANSITION_TABLE: Record<OrderStatus, TransitionRule[]> = {
  PENDING: [
    { to: 'ASSIGNED', roles: ['ADMIN'] },
    { to: 'CANCELLED', roles: ['ADMIN'] },
  ],
  ASSIGNED: [
    { to: 'PICKED_UP', roles: ['SHIPPER', 'ADMIN'] },
    { to: 'CANCELLED', roles: ['ADMIN'] },
  ],
  PICKED_UP: [
    { to: 'IN_TRANSIT', roles: ['SHIPPER', 'ADMIN'] },
    { to: 'FAILED', roles: ['SHIPPER', 'ADMIN'] },
  ],
  IN_TRANSIT: [
    { to: 'DELIVERED', roles: ['SHIPPER', 'ADMIN'] },
    { to: 'FAILED', roles: ['SHIPPER', 'ADMIN'] },
  ],
  FAILED: [
    { to: 'ASSIGNED', roles: ['ADMIN'] },
    { to: 'RETURNED', roles: ['ADMIN'] },
  ],
  DELIVERED: [],
  RETURNED: [],
  CANCELLED: [],
};

export function canTransition(
  from: OrderStatus,
  to: OrderStatus,
  role: UserRole,
): boolean {
  const rules = TRANSITION_TABLE[from] ?? [];
  return rules.some((rule) => rule.to === to && rule.roles.includes(role));
}

export function getAllowedNextStatuses(
  from: OrderStatus,
  role: UserRole,
): OrderStatus[] {
  const rules = TRANSITION_TABLE[from] ?? [];
  return rules
    .filter((rule) => rule.roles.includes(role))
    .map((rule) => rule.to);
}

export const MAX_FAILED_ATTEMPTS_BEFORE_RETURN = 3;

export function canAssignShipper(status: OrderStatus): boolean {
  return status === 'PENDING' || status === 'ASSIGNED' || status === 'FAILED';
}

export function canReturnOrder(
  deliveryAttempts: number,
  explicitReject = false,
): boolean {
  return deliveryAttempts >= MAX_FAILED_ATTEMPTS_BEFORE_RETURN || explicitReject;
}
