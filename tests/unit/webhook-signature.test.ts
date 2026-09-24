import { describe, it, expect } from 'vitest';
import { signPayload } from '../../src/modules/webhooks/webhook.service.js';

describe('signPayload', () => {
  it('produces a deterministic signature for the same secret and payload', () => {
    const sigA = signPayload('secret123', '{"a":1}');
    const sigB = signPayload('secret123', '{"a":1}');
    expect(sigA).toBe(sigB);
  });

  it('produces a different signature if the payload changes', () => {
    const sigA = signPayload('secret123', '{"a":1}');
    const sigB = signPayload('secret123', '{"a":2}');
    expect(sigA).not.toBe(sigB);
  });

  it('produces a different signature if the secret changes - a merchant cannot forge a valid signature without it', () => {
    const sigA = signPayload('secret123', '{"a":1}');
    const sigB = signPayload('different-secret', '{"a":1}');
    expect(sigA).not.toBe(sigB);
  });

  it('is a 64-character hex string (SHA-256)', () => {
    const sig = signPayload('secret123', '{"a":1}');
    expect(sig).toMatch(/^[0-9a-f]{64}$/);
  });
});
