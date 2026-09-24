import { z } from 'zod';

// A simulated bank statement, supplied directly in the request - see
// reconciliation-math.ts's file header for why there's no real bank file
// ingestion pipeline here.
export const runReconciliationSchema = z.object({
  periodStart: z.string().datetime(),
  periodEnd: z.string().datetime(),
  bankRecords: z.array(
    z.object({
      bankReference: z.string().min(1),
      amountPaise: z.number().int().positive(),
    }),
  ),
});
export type RunReconciliationInput = z.infer<typeof runReconciliationSchema>;
