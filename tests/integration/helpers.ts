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
  // Genuine bug fixed here (found by actually running against a real
  // Postgres for the first time, not caught by any unit test): this list
  // was never updated as later phases added new models with FKs to
  // Payment (riskAssessment, Phase 10) or added entirely new tables that
  // just never got cleaned between tests at all (webhookConfig/
  // webhookDelivery from Phase 4, reconciliationRun/mismatch from Phase
  // 8) - every integration test in every file after Phase 10 was failing
  // on its very first resetDatabase() call.
  await prisma.auditLog.deleteMany();
  await prisma.riskAssessment.deleteMany();
  await prisma.webhookDelivery.deleteMany();
  await prisma.reconciliationMismatch.deleteMany();
  await prisma.reconciliationRun.deleteMany();
  await prisma.paymentEvent.deleteMany();
  await prisma.ledgerEntry.deleteMany();
  await prisma.refund.deleteMany();
  await prisma.payment.deleteMany();
  await prisma.settlement.deleteMany();
  await prisma.merchantWebhookConfig.deleteMany();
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
 * key and its MERCHANT_ADMIN user, so payment-flow integration tests
 * don't need to re-run the whole Phase 2 onboarding dance every time.
 * Uses direct Prisma writes rather than the real onboardMerchant service
 * for test speed - deliberately, not an oversight - but must still create
 * every row the real onboarding flow would, or tests that expect a
 * MERCHANT_ADMIN to exist for this merchant silently fail. (An earlier
 * version of this helper forgot the User row entirely - found only once
 * this ran against a real database and a settlement RBAC test threw
 * "No User found".)
 */
export async function createActiveMerchantWithApiKey() {
  const merchant = await prisma.merchant.create({
    data: {
      name: `Test Merchant ${Date.now()}`,
      panNumber: `TEST${Math.random().toString(36).slice(2, 8).toUpperCase()}`,
    },
  });

  const suffix = `${Date.now()}${Math.floor(Math.random() * 10000)}`;
  await prisma.user.create({
    data: {
      email: `merchant-admin-${suffix}@openpapg.test`,
      passwordHash: await hashPassword('MerchantPass123!'),
      role: 'MERCHANT_ADMIN',
      merchantId: merchant.id,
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
