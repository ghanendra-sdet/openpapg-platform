import { describe, it, expect } from 'vitest';
import { canAccessMerchant, canChangeMerchantStatus, isInternalRole } from '../../src/lib/rbac.js';

describe('isInternalRole', () => {
  it('recognizes internal roles', () => {
    expect(isInternalRole('OPS_ADMIN')).toBe(true);
    expect(isInternalRole('SUPPORT_AGENT')).toBe(true);
  });

  it('does not treat merchant-side roles as internal', () => {
    expect(isInternalRole('MERCHANT_ADMIN')).toBe(false);
    expect(isInternalRole('MERCHANT_VIEWER')).toBe(false);
  });
});

describe('canAccessMerchant', () => {
  it('lets internal staff access any merchant', () => {
    const opsAdmin = { userId: 'u1', role: 'OPS_ADMIN', merchantId: null };
    expect(canAccessMerchant(opsAdmin, 'merchant_999')).toBe(true);
  });

  it('lets a merchant user access their own merchant', () => {
    const admin = { userId: 'u2', role: 'MERCHANT_ADMIN', merchantId: 'merchant_1' };
    expect(canAccessMerchant(admin, 'merchant_1')).toBe(true);
  });

  it('blocks a merchant user from accessing a different merchant - the core RBAC test', () => {
    const admin = { userId: 'u2', role: 'MERCHANT_ADMIN', merchantId: 'merchant_1' };
    expect(canAccessMerchant(admin, 'merchant_2')).toBe(false);
  });
});

describe('canChangeMerchantStatus', () => {
  it('only allows OPS_ADMIN', () => {
    expect(canChangeMerchantStatus({ userId: 'u1', role: 'OPS_ADMIN', merchantId: null })).toBe(true);
    expect(canChangeMerchantStatus({ userId: 'u2', role: 'SUPPORT_AGENT', merchantId: null })).toBe(false);
    expect(canChangeMerchantStatus({ userId: 'u3', role: 'MERCHANT_ADMIN', merchantId: 'm1' })).toBe(false);
  });
});
