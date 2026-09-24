import { describe, it, expect } from 'vitest';
import { signAuthToken, verifyAuthToken } from '../../src/lib/jwt.js';

describe('auth tokens', () => {
  it('round-trips the payload through sign and verify', () => {
    const token = signAuthToken({ userId: 'user_1', role: 'OPS_ADMIN', merchantId: null });
    const decoded = verifyAuthToken(token);
    expect(decoded.userId).toBe('user_1');
    expect(decoded.role).toBe('OPS_ADMIN');
    expect(decoded.merchantId).toBeNull();
  });

  it('rejects a tampered token', () => {
    const token = signAuthToken({ userId: 'user_1', role: 'MERCHANT_ADMIN', merchantId: 'merchant_1' });
    const tampered = token.slice(0, -3) + 'xyz';
    expect(() => verifyAuthToken(tampered)).toThrow();
  });

  it('rejects a completely invalid token', () => {
    expect(() => verifyAuthToken('not-a-real-token')).toThrow();
  });
});
