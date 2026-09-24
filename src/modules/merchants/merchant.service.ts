import { Prisma } from '@prisma/client';
import { prisma } from '../../db.js';
import { hashPassword } from '../../lib/password.js';
import { generateApiKey } from '../../lib/apikey.js';
import { recordAuditLog } from '../../lib/audit.js';
import { ConflictError, InvalidTransitionError, NotFoundError } from '../../lib/errors.js';
import {
  getActivationBlockers,
  isValidStatusTransition,
  type MerchantStatus,
} from './activation-rules.js';
import type {
  ChangeMerchantStatusInput,
  OnboardMerchantInput,
  ReviewDocumentInput,
  UploadDocumentInput,
} from './merchant.schema.js';

const UNIQUE_CONSTRAINT_VIOLATION = 'P2002';

/**
 * Self-service merchant onboarding (guide Part 7.1). Creates the Merchant
 * record in PENDING status plus its first MERCHANT_ADMIN user, in a single
 * transaction - a merchant should never exist without at least one way to
 * log in and finish onboarding (uploading documents).
 */
export async function onboardMerchant(input: OnboardMerchantInput) {
  const passwordHash = await hashPassword(input.adminPassword);

  try {
    const merchant = await prisma.$transaction(async (tx) => {
      const created = await tx.merchant.create({
        data: {
          name: input.name,
          panNumber: input.panNumber,
          gstNumber: input.gstNumber,
        },
      });

      await tx.user.create({
        data: {
          email: input.adminEmail,
          passwordHash,
          role: 'MERCHANT_ADMIN',
          merchantId: created.id,
        },
      });

      return created;
    });

    await recordAuditLog({
      actorUserId: null,
      action: 'merchant.created',
      targetType: 'merchant',
      targetId: merchant.id,
      metadata: { name: merchant.name },
    });

    return merchant;
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === UNIQUE_CONSTRAINT_VIOLATION) {
      const target = (err.meta?.target as string[] | undefined)?.join(', ') ?? 'a unique field';
      throw new ConflictError(`A record with this ${target} already exists.`);
    }
    throw err;
  }
}

export async function getMerchantById(merchantId: string) {
  const merchant = await prisma.merchant.findUnique({
    where: { id: merchantId },
    include: { documents: true, bankAccounts: true },
  });
  if (!merchant) {
    throw new NotFoundError(`Merchant ${merchantId} not found.`);
  }
  return merchant;
}

export async function uploadDocument(merchantId: string, input: UploadDocumentInput) {
  await getMerchantById(merchantId); // 404s if the merchant doesn't exist
  return prisma.merchantDocument.create({
    data: {
      merchantId,
      type: input.type,
      fileReference: input.fileReference,
    },
  });
}

/**
 * Internal-only (OPS_ADMIN) action - manual KYC review (guide Part 7.2:
 * "support both automated verification... and manual review fallback").
 * Without this, a document could stay PENDING forever and a merchant could
 * never legally satisfy the activation rule in activation-rules.ts.
 */
export async function reviewDocument(
  merchantId: string,
  documentId: string,
  input: ReviewDocumentInput,
  actorUserId: string,
) {
  const doc = await prisma.merchantDocument.findFirst({
    where: { id: documentId, merchantId },
  });
  if (!doc) {
    throw new NotFoundError(`Document ${documentId} not found for merchant ${merchantId}.`);
  }

  const updated = await prisma.merchantDocument.update({
    where: { id: documentId },
    data: { status: input.status, reviewedAt: new Date() },
  });

  await recordAuditLog({
    actorUserId,
    action: 'merchant_document.reviewed',
    targetType: 'merchant_document',
    targetId: documentId,
    metadata: { merchantId, type: doc.type, status: input.status },
  });

  return updated;
}

/**
 * Internal-only (OPS_ADMIN) action - the RBAC check itself happens in the
 * route layer (guide Part 7.3: never rely on the frontend alone). This
 * function enforces the two business invariants that matter regardless of
 * who's calling: the status transition must be legal (Part 5-style state
 * machine discipline), and activating a merchant requires its KYC
 * documents to actually be verified first (Part 7.2).
 */
export async function changeMerchantStatus(
  merchantId: string,
  input: ChangeMerchantStatusInput,
  actorUserId: string,
) {
  const merchant = await getMerchantById(merchantId);
  const from = merchant.status as MerchantStatus;
  const to = input.status as MerchantStatus;

  if (!isValidStatusTransition(from, to)) {
    throw new InvalidTransitionError(`Cannot transition merchant from ${from} to ${to}.`);
  }

  if (to === 'ACTIVE') {
    const blockers = getActivationBlockers(
      { gstNumber: merchant.gstNumber },
      merchant.documents,
    );
    if (blockers.length > 0) {
      throw new InvalidTransitionError(`Cannot activate merchant: ${blockers.join(' ')}`);
    }
  }

  const updated = await prisma.merchant.update({
    where: { id: merchantId },
    data: { status: to },
  });

  await recordAuditLog({
    actorUserId,
    action: `merchant.status_changed`,
    targetType: 'merchant',
    targetId: merchantId,
    metadata: { from, to, reason: input.reason ?? null },
  });

  return updated;
}

/**
 * Phase 3: server-to-server API key for calling the Payment APIs directly
 * from the merchant's own backend, distinct from the human dashboard login
 * (Part 9.3). The plaintext key is returned exactly once, here - it is
 * never recoverable again after this call, only revocable.
 */
export async function createApiKey(merchantId: string, actorUserId: string) {
  await getMerchantById(merchantId);
  const { plaintext, prefix, hash } = generateApiKey();

  const record = await prisma.merchantApiKey.create({
    data: { merchantId, keyPrefix: prefix, keyHash: hash },
  });

  await recordAuditLog({
    actorUserId,
    action: 'merchant_api_key.created',
    targetType: 'merchant_api_key',
    targetId: record.id,
    metadata: { merchantId, keyPrefix: prefix },
  });

  return { id: record.id, keyPrefix: prefix, plaintext, createdAt: record.createdAt };
}

export async function listApiKeys(merchantId: string) {
  return prisma.merchantApiKey.findMany({
    where: { merchantId },
    select: { id: true, keyPrefix: true, createdAt: true, revokedAt: true },
    orderBy: { createdAt: 'desc' },
  });
}

export async function revokeApiKey(merchantId: string, keyId: string, actorUserId: string) {
  const key = await prisma.merchantApiKey.findFirst({ where: { id: keyId, merchantId } });
  if (!key) {
    throw new NotFoundError(`API key ${keyId} not found for merchant ${merchantId}.`);
  }
  const updated = await prisma.merchantApiKey.update({
    where: { id: keyId },
    data: { revokedAt: new Date() },
  });

  await recordAuditLog({
    actorUserId,
    action: 'merchant_api_key.revoked',
    targetType: 'merchant_api_key',
    targetId: keyId,
    metadata: { merchantId },
  });

  return updated;
}
