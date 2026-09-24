import { Router, type Request, type Response, type NextFunction } from 'express';
import { requireApiKey } from '../../middleware/apiKeyAuth.js';
import { validateBody } from '../../middleware/validate.js';
import { rateLimit } from '../../middleware/rateLimit.js';
import { runIdempotent, IdempotencyInProgressError } from '../../lib/idempotency.js';
import { initiatePaymentSchema } from './payment.schema.js';
import { initiateRefundSchema } from '../refunds/refund.schema.js';
import * as paymentService from './payment.service.js';
import * as refundService from '../refunds/refund.service.js';

export const paymentRouter = Router();

function requiredParam(req: Request, name: string): string {
  return req.params[name]!;
}

// Keyed by merchantId (available only after requireApiKey has run), not
// by IP - a merchant's own backend may sit behind a shared NAT/proxy IP
// with other merchants' traffic, so IP-keying would either under- or
// over-limit unrelated accounts. 100 payment initiations/minute is a
// generous illustrative ceiling, not a real capacity number.
const paymentInitiationRateLimit = rateLimit({
  keyPrefix: 'payments',
  max: 100,
  windowSeconds: 60,
  keyFn: (req) => req.merchantId ?? 'unknown',
});

/** Shared by every idempotency-protected mutation below. */
async function withIdempotency(
  req: Request,
  res: Response,
  run: () => Promise<{ status: number; body: unknown }>,
): Promise<{ status: number; body: unknown } | undefined> {
  const idempotencyKey = req.header('idempotency-key');
  if (!idempotencyKey) {
    res.status(422).json({ error: { code: 'VALIDATION_ERROR', description: 'Idempotency-Key header is required.' } });
    return undefined;
  }
  return runIdempotent(req.merchantId!, idempotencyKey, run);
}

// Server-to-server: called from the merchant's own backend using an API
// key, not a logged-in dashboard user - see guide Part 18. As of Phase 4
// this resolves synchronously to a terminal/PENDING status within the same
// response (see payment-processing.service.ts for why) - a real
// integration should still treat the webhook/status-polling as the source
// of truth, since a production bank round-trip is asynchronous.
paymentRouter.post(
  '/',
  requireApiKey,
  paymentInitiationRateLimit,
  validateBody(initiatePaymentSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await withIdempotency(req, res, async () => {
        const payment = await paymentService.initiatePayment(req.merchantId!, req.body);
        return { status: 201, body: payment };
      });
      if (result) res.status(result.status).json(result.body);
    } catch (err) {
      if (err instanceof IdempotencyInProgressError) {
        res.status(409).json({ error: { code: 'IDEMPOTENCY_IN_PROGRESS', description: err.message } });
        return;
      }
      next(err);
    }
  },
);

paymentRouter.get('/:id', requireApiKey, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const payment = await paymentService.getPaymentById(requiredParam(req, 'id'));
    if (payment.merchantId !== req.merchantId) {
      res.status(403).json({ error: { code: 'FORBIDDEN', description: 'This payment does not belong to your merchant account.' } });
      return;
    }
    res.status(200).json(payment);
  } catch (err) {
    next(err);
  }
});

paymentRouter.get('/:id/status', requireApiKey, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const payment = await paymentService.getPaymentById(requiredParam(req, 'id'));
    if (payment.merchantId !== req.merchantId) {
      res.status(403).json({ error: { code: 'FORBIDDEN', description: 'This payment does not belong to your merchant account.' } });
      return;
    }
    res.status(200).json({ id: payment.id, status: payment.status });
  } catch (err) {
    next(err);
  }
});

// Phase 6: full or partial refund - guide Part 4.3/7.6/18.
paymentRouter.post(
  '/:id/refund',
  requireApiKey,
  validateBody(initiateRefundSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = requiredParam(req, 'id');
      const result = await withIdempotency(req, res, async () => {
        const refund = await refundService.initiateRefund(id, req.merchantId!, req.body);
        return { status: 201, body: refund };
      });
      if (result) res.status(result.status).json(result.body);
    } catch (err) {
      if (err instanceof IdempotencyInProgressError) {
        res.status(409).json({ error: { code: 'IDEMPOTENCY_IN_PROGRESS', description: err.message } });
        return;
      }
      next(err);
    }
  },
);

paymentRouter.get('/:id/refunds', requireApiKey, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const refunds = await refundService.listRefunds(requiredParam(req, 'id'), req.merchantId!);
    res.status(200).json(refunds);
  } catch (err) {
    next(err);
  }
});
