import { randomBytes, createHash } from 'node:crypto';

const KEY_PREFIX_LENGTH = 8;

/**
 * Generates a new plaintext API key. Format: `opapg_live_<48 random hex chars>`
 * - a recognizable prefix (helps catch accidentally-committed keys via
 * secret-scanning tools, a real practice used by major API providers).
 */
export function generateApiKey(): { plaintext: string; prefix: string; hash: string } {
  const random = randomBytes(24).toString('hex');
  const plaintext = `opapg_live_${random}`;
  const prefix = plaintext.slice(0, KEY_PREFIX_LENGTH);
  const hash = hashApiKey(plaintext);
  return { plaintext, prefix, hash };
}

/**
 * API keys are hashed with plain SHA-256, not bcrypt - unlike passwords
 * (Part 12), API keys are already high-entropy random strings, not
 * human-chosen, so they're not vulnerable to a dictionary/brute-force
 * attack the way a slow hash defends against. A fast hash is the right
 * tool here; using bcrypt would just make every API request slower for no
 * real security benefit.
 */
export function hashApiKey(plaintext: string): string {
  return createHash('sha256').update(plaintext).digest('hex');
}
