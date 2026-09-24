import { Router, type Request, type Response, type NextFunction } from 'express';
import { requireApiKey } from '../../middleware/apiKeyAuth.js';
import { validateBody } from '../../middleware/validate.js';
import { runIdempotent, IdempotencyInProgressError } from '../../lib/idempotency.js';
import { initiatePaymentSchema } from './payment.schema.js';
import * as paymentService from './payment.service.js';

export const paymentRouter = Router();

function requiredParam(req: Request, name: string): string {
  return req.params[name]!;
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
  validateBody(initiatePaymentSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const idempotencyKey = req.header('idempotency-key');
      if (!idempotencyKey) {
        res.status(422).json({
          error: { code: 'VALIDATION_ERROR', description: 'Idempotency-Key header is required.' },
        });
        return;
      }

      const { status, body } = await runIdempotent(req.merchantId!, idempotencyKey, async () => {
        const payment = await paymentService.initiatePayment(req.merchantId!, req.body);
        return { status: 201, body: payment };
      });

      res.status(status).json(body);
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
