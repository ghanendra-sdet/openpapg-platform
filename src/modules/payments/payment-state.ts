// Pure implementation of the guide's Part 5.3 state transition matrix -
// deliberately free of any DB/HTTP dependency, same rationale as
// merchants/activation-rules.ts: this is the single most important
// invariant in the whole payment engine, so it needs to be trivially
// unit-testable and impossible to accidentally bypass.

export type PaymentStatus =
  | 'CREATED'
  | 'INITIATED'
  | 'PROCESSING'
  | 'AUTHORIZED'
  | 'PENDING'
  | 'SUCCESS'
  | 'FAILED'
  | 'REFUNDED'
  | 'PARTIALLY_REFUNDED'
  | 'DISPUTED';

const ALLOWED_TRANSITIONS: Record<PaymentStatus, PaymentStatus[]> = {
  CREATED: ['INITIATED'],
  INITIATED: ['PROCESSING', 'AUTHORIZED', 'FAILED'],
  PROCESSING: ['SUCCESS', 'FAILED', 'PENDING'],
  AUTHORIZED: ['SUCCESS', 'FAILED'],
  PENDING: ['SUCCESS', 'FAILED'],
  SUCCESS: ['REFUNDED', 'PARTIALLY_REFUNDED', 'DISPUTED'],
  FAILED: [],
  REFUNDED: [],
  PARTIALLY_REFUNDED: ['REFUNDED'], // a partial refund can later become a full refund
  DISPUTED: ['SUCCESS', 'REFUNDED'], // dispute won -> back to SUCCESS, dispute lost -> REFUNDED
};

export function isValidPaymentTransition(from: PaymentStatus, to: PaymentStatus): boolean {
  return ALLOWED_TRANSITIONS[from].includes(to);
}

const TERMINAL_STATUSES: readonly PaymentStatus[] = ['FAILED', 'REFUNDED'];

/** A terminal status never transitions again - see guide Part 5. */
export function isTerminalStatus(status: PaymentStatus): boolean {
  return TERMINAL_STATUSES.includes(status);
}

/**
 * The gate every refund must check (guide Part 4.3/7.6): only a payment
 * that has actually moved money can be refunded.
 */
export function isRefundable(status: PaymentStatus): boolean {
  return status === 'SUCCESS' || status === 'PARTIALLY_REFUNDED';
}
