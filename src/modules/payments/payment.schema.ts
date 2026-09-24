import { z } from 'zod';

// Mirrors the illustrative request shape from guide Part 18 - amount is
// always an integer number of paise, never a decimal (Part 1.6).
export const initiatePaymentSchema = z.object({
  orderId: z.string().min(1).max(100),
  amountPaise: z.number().int().positive('amountPaise must be a positive integer.'),
  currency: z.literal('INR').default('INR'),
  method: z.enum(['upi', 'card', 'netbanking', 'wallet']),
  // Method-specific fields, all optional at the schema level - the service
  // layer validates the field required for the chosen method is present.
  // VPA format (e.g. "rahul@oksbi") is name@handle, not a real email domain,
  // so a plain email validator would wrongly reject valid VPAs.
  vpa: z
    .string()
    .regex(/^[\w.-]+@[\w.-]+$/, 'Invalid VPA format.')
    .optional(),
});
export type InitiatePaymentInput = z.infer<typeof initiatePaymentSchema>;
