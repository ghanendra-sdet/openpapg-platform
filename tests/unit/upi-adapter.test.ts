import { describe, it, expect } from 'vitest';
import { simulateUpiAuthorization } from '../../src/modules/payments/adapters/upi.adapter.js';

describe('simulateUpiAuthorization (magic VPA test data)', () => {
  it('defaults to SUCCESS for an ordinary VPA', () => {
    const result = simulateUpiAuthorization('rahul@oksbi');
    expect(result.outcome).toBe('SUCCESS');
    expect(result.bankReference).toBeTruthy();
  });

  it('returns FAILED for a VPA containing "fail"', () => {
    const result = simulateUpiAuthorization('rahul.fail@oksbi');
    expect(result.outcome).toBe('FAILED');
    expect(result.reason).toBeTruthy();
  });

  it('returns PENDING for a VPA containing "pending"', () => {
    const result = simulateUpiAuthorization('priya.pending@okhdfc');
    expect(result.outcome).toBe('PENDING');
  });

  it('returns PENDING (not FAILED) for a VPA containing "timeout" - a timeout means unknown, not no, per guide Part 4.3', () => {
    const result = simulateUpiAuthorization('amit.timeout@okaxis');
    expect(result.outcome).toBe('PENDING');
  });

  it('is case-insensitive', () => {
    expect(simulateUpiAuthorization('rahul.FAIL@oksbi').outcome).toBe('FAILED');
  });

  it('only matches the magic word in the local part, not the whole address', () => {
    // "oksbi" doesn't contain any magic word, and neither does the local part here
    const result = simulateUpiAuthorization('rahul@oksbi');
    expect(result.outcome).toBe('SUCCESS');
  });
});
