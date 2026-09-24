// Shared setup for integration tests - these require a real, reachable
// Postgres (see README.md: `npm run docker:up && npm run prisma:migrate`
// before running `npm run test:integration`).
import { prisma } from '../../src/db.js';
import { hashPassword } from '../../src/lib/password.js';
import { signAuthToken } from '../../src/lib/jwt.js';

export async function resetDatabase() {
  // Order matters - children before parents, to respect foreign keys.
  await prisma.auditLog.deleteMany();
  await prisma.paymentEvent.deleteMany();
  await prisma.ledgerEntry.deleteMany();
  await prisma.refund.deleteMany();
  await prisma.payment.deleteMany();
  await prisma.settlement.deleteMany();
  await prisma.merchantDocument.deleteMany();
  await prisma.merchantBankAccount.deleteMany();
  await prisma.user.deleteMany();
  await prisma.merchant.deleteMany();
}

export async function createOpsAdmin() {
  const user = await prisma.user.create({
    data: {
      email: `ops-${Date.now()}@openpapg.test`,
      passwordHash: await hashPassword('OpsPassword123!'),
      role: 'OPS_ADMIN',
      merchantId: null,
    },
  });
  const token = signAuthToken({ userId: user.id, role: user.role, merchantId: null });
  return { user, token };
}
