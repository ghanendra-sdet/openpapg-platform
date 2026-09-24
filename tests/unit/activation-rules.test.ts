import { describe, it, expect } from 'vitest';
import {
  canAcceptPayments,
  getActivationBlockers,
  isValidStatusTransition,
} from '../../src/modules/merchants/activation-rules.js';

describe('getActivationBlockers', () => {
  it('blocks activation when PAN is not verified', () => {
    const blockers = getActivationBlockers({ gstNumber: null }, [
      { type: 'BANK_PROOF', status: 'VERIFIED' },
    ]);
    expect(blockers).toContain('PAN document is missing or not yet verified.');
  });

  it('blocks activation when bank proof is missing entirely', () => {
    const blockers = getActivationBlockers({ gstNumber: null }, [
      { type: 'PAN', status: 'VERIFIED' },
    ]);
    expect(blockers).toContain('Bank account proof is missing or not yet verified.');
  });

  it('does not require GST when the merchant has no GST number', () => {
    const blockers = getActivationBlockers({ gstNumber: null }, [
      { type: 'PAN', status: 'VERIFIED' },
      { type: 'BANK_PROOF', status: 'VERIFIED' },
    ]);
    expect(blockers).toEqual([]);
  });

  it('requires GST to be verified when the merchant declared a GST number', () => {
    const blockers = getActivationBlockers({ gstNumber: '22AAAAA0000A1Z5' }, [
      { type: 'PAN', status: 'VERIFIED' },
      { type: 'BANK_PROOF', status: 'VERIFIED' },
      { type: 'GST', status: 'PENDING' },
    ]);
    expect(blockers).toContain('GST document is missing or not yet verified.');
  });

  it('treats a REJECTED document the same as missing - not a loophole', () => {
    const blockers = getActivationBlockers({ gstNumber: null }, [
      { type: 'PAN', status: 'REJECTED' },
      { type: 'BANK_PROOF', status: 'VERIFIED' },
    ]);
    expect(blockers.length).toBeGreaterThan(0);
  });

  it('allows activation once every required document is verified', () => {
    const blockers = getActivationBlockers({ gstNumber: '22AAAAA0000A1Z5' }, [
      { type: 'PAN', status: 'VERIFIED' },
      { type: 'BANK_PROOF', status: 'VERIFIED' },
      { type: 'GST', status: 'VERIFIED' },
    ]);
    expect(blockers).toEqual([]);
  });
});

describe('canAcceptPayments', () => {
  it('is true only for ACTIVE merchants', () => {
    expect(canAcceptPayments({ status: 'ACTIVE' })).toBe(true);
    expect(canAcceptPayments({ status: 'PENDING' })).toBe(false);
    expect(canAcceptPayments({ status: 'SUSPENDED' })).toBe(false);
    expect(canAcceptPayments({ status: 'REJECTED' })).toBe(false);
  });
});

describe('isValidStatusTransition', () => {
  it('allows PENDING -> ACTIVE and PENDING -> REJECTED', () => {
    expect(isValidStatusTransition('PENDING', 'ACTIVE')).toBe(true);
    expect(isValidStatusTransition('PENDING', 'REJECTED')).toBe(true);
  });

  it('allows ACTIVE <-> SUSPENDED in both directions', () => {
    expect(isValidStatusTransition('ACTIVE', 'SUSPENDED')).toBe(true);
    expect(isValidStatusTransition('SUSPENDED', 'ACTIVE')).toBe(true);
  });

  it('never allows leaving REJECTED - a rejected merchant must re-apply, not be silently reinstated', () => {
    expect(isValidStatusTransition('REJECTED', 'ACTIVE')).toBe(false);
    expect(isValidStatusTransition('REJECTED', 'PENDING')).toBe(false);
  });

  it('rejects a direct PENDING -> SUSPENDED jump - a merchant must be ACTIVE first', () => {
    expect(isValidStatusTransition('PENDING', 'SUSPENDED')).toBe(false);
  });
});
