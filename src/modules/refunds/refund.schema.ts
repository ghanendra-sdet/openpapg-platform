import { z } from 'zod';

// amountPaise omitted -> refund the full remaining refundable balance.
export const initiateRefundSchema = z.object({
  amountPaise: z.number().int().positive().optional(),
});
export type InitiateRefundInput = z.infer<typeof initiateRefundSchema>;
