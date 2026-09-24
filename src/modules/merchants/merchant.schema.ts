import { z } from 'zod';

// Illustrative format checks only - not a certified PAN/GST validator.
// Real format: 5 letters, 4 digits, 1 letter (PAN); 15-char alphanumeric (GST).
const panPattern = /^[A-Z]{5}[0-9]{4}[A-Z]$/;
const gstPattern = /^[0-9A-Z]{15}$/;

export const onboardMerchantSchema = z.object({
  name: z.string().min(2).max(200),
  panNumber: z.string().regex(panPattern, 'Invalid PAN format.'),
  gstNumber: z.string().regex(gstPattern, 'Invalid GST format.').optional(),
  adminEmail: z.string().email(),
  adminPassword: z.string().min(10, 'Password must be at least 10 characters.'),
});
export type OnboardMerchantInput = z.infer<typeof onboardMerchantSchema>;

export const uploadDocumentSchema = z.object({
  type: z.enum(['PAN', 'GST', 'BANK_PROOF']),
  fileReference: z.string().min(1),
});
export type UploadDocumentInput = z.infer<typeof uploadDocumentSchema>;

export const reviewDocumentSchema = z.object({
  status: z.enum(['VERIFIED', 'REJECTED']),
});
export type ReviewDocumentInput = z.infer<typeof reviewDocumentSchema>;

export const changeMerchantStatusSchema = z.object({
  status: z.enum(['ACTIVE', 'SUSPENDED', 'REJECTED']),
  reason: z.string().min(1).optional(),
});
export type ChangeMerchantStatusInput = z.infer<typeof changeMerchantStatusSchema>;

export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});
export type LoginInput = z.infer<typeof loginSchema>;

export const setWebhookSchema = z.object({
  url: z.string().url(),
});
export type SetWebhookInput = z.infer<typeof setWebhookSchema>;
