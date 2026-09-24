import { describe, it, expect } from 'vitest';
import { isValidPaymentTransition, isTerminalStatus, isRefundable } from '../../src/modules/payments/payment-state.js';

describe('isValidPaymentTransition', () => {
  it('allows the UPI/Net Banking happy path: CREATED -> INITIATED -> PROCESSING -> SUCCESS', () => {
    expect(isValidPaymentTransition('CREATED', 'INITIATED')).toBe(true);
    expect(isValidPaymentTransition('INITIATED', 'PROCESSING')).toBe(true);
    expect(isValidPaymentTransition('PROCESSING', 'SUCCESS')).toBe(true);
  });

  it('allows the card happy path: INITIATED -> AUTHORIZED -> SUCCESS', () => {
    expect(isValidPaymentTransition('INITIATED', 'AUTHORIZED')).toBe(true);
    expect(isValidPaymentTransition('AUTHORIZED', 'SUCCESS')).toBe(true);
  });

  it('allows PROCESSING -> PENDING -> SUCCESS/FAILED for the ambiguous-timeout case', () => {
    expect(isValidPaymentTransition('PROCESSING', 'PENDING')).toBe(true);
    expect(isValidPaymentTransition('PENDING', 'SUCCESS')).toBe(true);
    expect(isValidPaymentTransition('PENDING', 'FAILED')).toBe(true);
  });

  it('rejects a SUCCESS -> FAILED transition - money already moved cannot silently become a failure', () => {
    expect(isValidPaymentTransition('SUCCESS', 'FAILED')).toBe(false);
  });

  it('rejects skipping straight from CREATED to SUCCESS', () => {
    expect(isValidPaymentTransition('CREATED', 'SUCCESS')).toBe(false);
  });

  it('allows SUCCESS -> REFUNDED and SUCCESS -> PARTIALLY_REFUNDED', () => {
    expect(isValidPaymentTransition('SUCCESS', 'REFUNDED')).toBe(true);
    expect(isValidPaymentTransition('SUCCESS', 'PARTIALLY_REFUNDED')).toBe(true);
  });

  it('never allows leaving a terminal FAILED state', () => {
    expect(isValidPaymentTransition('FAILED', 'SUCCESS')).toBe(false);
    expect(isValidPaymentTransition('FAILED', 'PENDING')).toBe(false);
  });
});

describe('isTerminalStatus', () => {
  it('treats FAILED and REFUNDED as terminal', () => {
    expect(isTerminalStatus('FAILED')).toBe(true);
    expect(isTerminalStatus('REFUNDED')).toBe(true);
  });

  it('does not treat SUCCESS as terminal - it can still be refunded or disputed', () => {
    expect(isTerminalStatus('SUCCESS')).toBe(false);
  });
});

describe('isRefundable', () => {
  it('is true only for SUCCESS and PARTIALLY_REFUNDED', () => {
    expect(isRefundable('SUCCESS')).toBe(true);
    expect(isRefundable('PARTIALLY_REFUNDED')).toBe(true);
    expect(isRefundable('FAILED')).toBe(false);
    expect(isRefundable('PENDING')).toBe(false);
    expect(isRefundable('REFUNDED')).toBe(false);
  });
});
