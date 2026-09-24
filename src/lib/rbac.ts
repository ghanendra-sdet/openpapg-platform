import type { AuthTokenPayload } from './jwt.js';

// See the guide's Part 7.3: a "Merchant Viewer" can see but not act, a
// "Merchant Admin" can act on their own merchant only, and internal roles
// (Support Agent, Ops Admin) operate across merchants with different
// privilege levels. Never trust a frontend to enforce this alone - every
// one of these checks must also happen server-side.

export const INTERNAL_ROLES = ['SUPPORT_AGENT', 'OPS_ADMIN'] as const;
export const MERCHANT_ROLES = ['MERCHANT_VIEWER', 'MERCHANT_ADMIN'] as const;

export function isInternalRole(role: string): boolean {
  return (INTERNAL_ROLES as readonly string[]).includes(role);
}

/**
 * Can this authenticated user read/act on the given merchant's data?
 * - Internal staff (SUPPORT_AGENT, OPS_ADMIN) can access any merchant.
 * - Merchant-side users (MERCHANT_VIEWER, MERCHANT_ADMIN) can only access
 *   their own merchant.
 */
export function canAccessMerchant(user: AuthTokenPayload, merchantId: string): boolean {
  if (isInternalRole(user.role)) {
    return true;
  }
  return user.merchantId === merchantId;
}

/**
 * Only OPS_ADMIN may change a merchant's status (activate/suspend/reject) -
 * this is a compliance decision, not something a merchant grants itself,
 * and not something a read-only support agent should be able to do either.
 */
export function canChangeMerchantStatus(user: AuthTokenPayload): boolean {
  return user.role === 'OPS_ADMIN';
}
