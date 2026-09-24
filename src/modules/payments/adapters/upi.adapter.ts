// A SIMULATED UPI bank/NPCI response - there is no real bank integration
// here, by design (see guide Part 29: "educational prototype vs production
// financial system"). This exists so the rest of the payment engine has a
// realistic, deterministic "bank" to talk to for development and testing,
// the same way real payment platforms provide sandbox/test-mode magic
// values (e.g. specific test card numbers that trigger specific outcomes).
//
// Magic VPA patterns (case-insensitive substring match on the vpa's local
// part, before the @):
//   contains "fail"     -> FAILED   (simulates issuer decline)
//   contains "pending"  -> PENDING  (simulates an ambiguous/slow response)
//   contains "timeout"  -> PENDING  (simulates no response at all - same
//                                     handling as "fail" from Part 4.3:
//                                     a timeout means "unknown", not "no")
//   anything else       -> SUCCESS  (the default, matching real-world
//                                     majority-success traffic)

export type AdapterOutcome = 'SUCCESS' | 'FAILED' | 'PENDING';

export interface AdapterResult {
  outcome: AdapterOutcome;
  reason?: string;
  bankReference?: string; // simulates a UTR (guide Part 2.2/3.3)
}

function simulatedUtr(): string {
  // Illustrative only - a real UTR format/allocation is bank/NPCI-issued,
  // not something a PG generates.
  return `SIMUTR${Date.now()}${Math.floor(Math.random() * 1000)}`;
}

export function simulateUpiAuthorization(vpa: string): AdapterResult {
  const localPart = vpa.split('@')[0]?.toLowerCase() ?? '';

  if (localPart.includes('fail')) {
    return { outcome: 'FAILED', reason: 'Simulated issuer decline (magic VPA contains "fail").' };
  }
  if (localPart.includes('timeout')) {
    return { outcome: 'PENDING', reason: 'Simulated bank timeout (magic VPA contains "timeout") - no response received.' };
  }
  if (localPart.includes('pending')) {
    return { outcome: 'PENDING', reason: 'Simulated ambiguous/slow bank response (magic VPA contains "pending").' };
  }

  return { outcome: 'SUCCESS', bankReference: simulatedUtr() };
}
