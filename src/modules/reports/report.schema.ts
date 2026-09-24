import { z } from 'zod';

export const transactionReportQuerySchema = z.object({
  from: z.string().datetime(),
  to: z.string().datetime(),
  status: z
    .enum(['CREATED', 'INITIATED', 'PROCESSING', 'AUTHORIZED', 'PENDING', 'SUCCESS', 'FAILED', 'REFUNDED', 'PARTIALLY_REFUNDED', 'DISPUTED'])
    .optional(),
  format: z.enum(['json', 'csv']).default('json'),
});
export type TransactionReportQuery = z.infer<typeof transactionReportQuerySchema>;

export const summaryReportQuerySchema = z.object({
  from: z.string().datetime(),
  to: z.string().datetime(),
});
export type SummaryReportQuery = z.infer<typeof summaryReportQuerySchema>;
