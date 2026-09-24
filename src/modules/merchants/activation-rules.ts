// Pure business rules, deliberately kept free of any database/HTTP
// dependency so they're trivially unit-testable (see tests/unit/) without
// needing a running database - the "cannot activate without KYC" and
// "cannot accept payments before ACTIVE" rules from the guide's Part 7.1
// and Part 7.2 are the two most important invariants in this whole module.

export type MerchantStatus = 'PENDING' | 'ACTIVE' | 'SUSPENDED' | 'REJECTED';
export type DocumentType = 'PAN' | 'GST' | 'BANK_PROOF';
export type DocumentStatus = 'PENDING' | 'VERIFIED' | 'REJECTED';

export interface MerchantForActivation {
  gstNumber: string | null;
}

export interface DocumentForActivation {
  type: DocumentType;
  status: DocumentStatus;
}

/**
 * Returns a list of human-readable reasons a merchant cannot be activated
 * yet. An empty array means activation is allowed.
 *
 * Rules (guide Part 7.2): PAN and a bank proof are always required and must
 * be VERIFIED (not merely uploaded). GST is only required if the merchant
 * declared a GST number in the first place - not every business is required
 * to have one.
 */
export function getActivationBlockers(
  merchant: MerchantForActivation,
  documents: DocumentForActivation[],
): string[] {
  const blockers: string[] = [];

  const isVerified = (type: DocumentType) => documents.some((d) => d.type === type && d.status === 'VERIFIED');

  if (!isVerified('PAN')) {
    blockers.push('PAN document is missing or not yet verified.');
  }
  if (!isVerified('BANK_PROOF')) {
    blockers.push('Bank account proof is missing or not yet verified.');
  }
  if (merchant.gstNumber && !isVerified('GST')) {
    blockers.push('GST document is missing or not yet verified.');
  }

  return blockers;
}

/**
 * The single gate every future payment-initiation endpoint (Phase 3/4) must
 * check before accepting a payment on a merchant's behalf. A merchant that
 * is PENDING, SUSPENDED, or REJECTED must never be able to accept a live
 * payment - see the guide's Part 7.1 QA scenario.
 */
export function canAcceptPayments(merchant: { status: MerchantStatus }): boolean {
  return merchant.status === 'ACTIVE';
}

/**
 * Valid merchant status transitions - mirrors the discipline of the
 * payment state machine in guide Part 5, applied to merchant lifecycle
 * status instead. A merchant already REJECTED or SUSPENDED cannot be
 * silently flipped back to ACTIVE without going through this explicit,
 * checkable rule.
 */
const ALLOWED_TRANSITIONS: Record<MerchantStatus, MerchantStatus[]> = {
  PENDING: ['ACTIVE', 'REJECTED'],
  ACTIVE: ['SUSPENDED'],
  SUSPENDED: ['ACTIVE'],
  REJECTED: [],
};

export function isValidStatusTransition(from: MerchantStatus, to: MerchantStatus): boolean {
  return ALLOWED_TRANSITIONS[from].includes(to);
}
