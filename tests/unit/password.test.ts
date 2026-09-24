import { describe, it, expect } from 'vitest';
import { hashPassword, verifyPassword } from '../../src/lib/password.js';

describe('password hashing', () => {
  it('never stores the plaintext password in the hash', async () => {
    const hash = await hashPassword('SuperSecret123!');
    expect(hash).not.toContain('SuperSecret123!');
  });

  it('verifies the correct password', async () => {
    const hash = await hashPassword('SuperSecret123!');
    expect(await verifyPassword('SuperSecret123!', hash)).toBe(true);
  });

  it('rejects an incorrect password', async () => {
    const hash = await hashPassword('SuperSecret123!');
    expect(await verifyPassword('WrongPassword', hash)).toBe(false);
  });

  it('produces a different hash for the same password each time (salted)', async () => {
    const hashA = await hashPassword('SuperSecret123!');
    const hashB = await hashPassword('SuperSecret123!');
    expect(hashA).not.toBe(hashB);
  });
});
