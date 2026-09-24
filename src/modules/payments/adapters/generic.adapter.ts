import type { AdapterResult } from './upi.adapter.js';

// Minimal stub simulation for card/netbanking/wallet - deliberately less
// developed than the UPI adapter, since the guide's own Part 20 roadmap
// suggests building real depth on one rail first (UPI, given its
// dominance in Indian consumer payments) rather than shallow-covering all
// of them at once. Always succeeds, except for one magic amount used in
// tests to exercise the FAILED path without needing method-specific magic
// values for every rail.
const MAGIC_FAILURE_AMOUNT_PAISE = 1n;

export function simulateGenericAuthorization(amountPaise: bigint): AdapterResult {
  if (amountPaise === MAGIC_FAILURE_AMOUNT_PAISE) {
    return { outcome: 'FAILED', reason: 'Simulated decline (magic amount: 1 paise).' };
  }
  return { outcome: 'SUCCESS', bankReference: `SIMREF${Date.now()}` };
}
