import { describe, it, expect } from 'vitest';
import { simulateGenericAuthorization } from '../../src/modules/payments/adapters/generic.adapter.js';

describe('simulateGenericAuthorization', () => {
  it('succeeds for an ordinary amount', () => {
    const result = simulateGenericAuthorization(50000n);
    expect(result.outcome).toBe('SUCCESS');
    expect(result.bankReference).toBeTruthy();
  });

  it('fails for the magic 1-paise amount', () => {
    const result = simulateGenericAuthorization(1n);
    expect(result.outcome).toBe('FAILED');
  });
});
