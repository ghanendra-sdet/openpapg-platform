import bcrypt from 'bcryptjs';

// Cost factor 12 - a reasonable balance of slow-enough-to-resist-brute-force
// vs. not punishing every login with excessive latency. See the guide's
// Part 12: passwords must use a strong, slow hash - never plain text or a
// fast general-purpose hash like plain SHA-256.
const SALT_ROUNDS = 12;

export function hashPassword(plainPassword: string): Promise<string> {
  return bcrypt.hash(plainPassword, SALT_ROUNDS);
}

export function verifyPassword(plainPassword: string, passwordHash: string): Promise<boolean> {
  return bcrypt.compare(plainPassword, passwordHash);
}
