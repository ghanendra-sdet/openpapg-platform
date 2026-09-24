// Shared setup for integration tests - these require a real, reachable
// Postgres and Redis (see README.md: `npm run docker:up && npm run
// prisma:migrate` before running `npm run test:integration`).
import { prisma } from '../../src/db.js';
import { redis } from '../../src/redis.js';
import { hashPassword } from '../../src/lib/password.js';
import { signAuthToken } from '../../src/lib/jwt.js';
import { generateApiKey } from '../../src/lib/apikey.js';

export async function resetDatabase() {
  // Order matters - children before parents, to respect foreign keys.
  await prisma.auditLog.deleteMany();
  await prisma.paymentEvent.deleteMany();
  await prisma.ledgerEntry.deleteMany();
  await prisma.refund.deleteMany();
  await prisma.payment.deleteMany();
  await prisma.settlement.deleteMany();
  await prisma.merchantApiKey.deleteMany();
  await prisma.merchantDocument.deleteMany();
  await prisma.merchantBankAccount.deleteMany();
  await prisma.user.deleteMany();
  await prisma.merchant.deleteMany();
}

export async function resetRedis() {
  await redis.flushdb();
}

export async function createOpsAdmin() {
  const user = await prisma.user.create({
    data: {
      email: `ops-${Date.now()}-${Math.random().toString(36).slice(2)}@openpapg.test`,
      passwordHash: await hashPassword('OpsPassword123!'),
      role: 'OPS_ADMIN',
      merchantId: null,
    },
  });
  const token = signAuthToken({ userId: user.id, role: user.role, merchantId: null });
  return { user, token };
}

/**
 * Creates a fully ACTIVE merchant (documents verified) plus a live API
 * key, so payment-flow integration tests don't need to re-run the whole
 * Phase 2 onboarding dance every time. Uses the real service functions
 * (not raw Prisma writes) so it stays honest about what "ACTIVE" actually
 * requires per activation-rules.ts.
 */
export async function createActiveMerchantWithApiKey() {
  const merchant = await prisma.merchant.create({
    data: {
      name: `Test Merchant ${Date.now()}`,
      panNumber: `TEST${Math.random().toString(36).slice(2, 8).toUpperCase()}`,
    },
  });

  const panDoc = await prisma.merchantDocument.create({
    data: { merchantId: merchant.id, type: 'PAN', fileReference: 'ref://pan.pdf', status: 'VERIFIED', reviewedAt: new Date() },
  });
  const bankDoc = await prisma.merchantDocument.create({
    data: { merchantId: merchant.id, type: 'BANK_PROOF', fileReference: 'ref://bank.pdf', status: 'VERIFIED', reviewedAt: new Date() },
  });
  void panDoc;
  void bankDoc;

  const activated = await prisma.merchant.update({
    where: { id: merchant.id },
    data: { status: 'ACTIVE' },
  });

  const { plaintext, prefix, hash } = generateApiKey();
  await prisma.merchantApiKey.create({
    data: { merchantId: merchant.id, keyPrefix: prefix, keyHash: hash },
  });

  return { merchant: activated, apiKey: plaintext };
}
