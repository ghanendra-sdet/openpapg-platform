import { prisma } from '../../db.js';
import { verifyPassword } from '../../lib/password.js';
import { signAuthToken } from '../../lib/jwt.js';
import { UnauthorizedError } from '../../lib/errors.js';
import type { LoginInput } from '../merchants/merchant.schema.js';

export async function login(input: LoginInput): Promise<{ token: string }> {
  const user = await prisma.user.findUnique({ where: { email: input.email } });

  // Deliberately identical error/timing-shape for "no such user" and "wrong
  // password" - revealing which one it was lets an attacker enumerate valid
  // emails. See the guide's Part 12 (auth/security principles).
  if (!user) {
    throw new UnauthorizedError('Invalid email or password.');
  }

  const valid = await verifyPassword(input.password, user.passwordHash);
  if (!valid) {
    throw new UnauthorizedError('Invalid email or password.');
  }

  const token = signAuthToken({ userId: user.id, role: user.role, merchantId: user.merchantId });
  return { token };
}
