import { z } from 'zod';

export const runSettlementSchema = z.object({
  periodStart: z.string().datetime(),
  periodEnd: z.string().datetime(),
});
export type RunSettlementInput = z.infer<typeof runSettlementSchema>;
