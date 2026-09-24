import { Router, type Request, type Response, type NextFunction } from 'express';
import { requireAuth, requireRole } from '../../middleware/auth.js';
import { validateBody, validateQuery } from '../../middleware/validate.js';
import { canAccessMerchant, canChangeMerchantStatus } from '../../lib/rbac.js';
import {
  changeMerchantStatusSchema,
  onboardMerchantSchema,
  reviewDocumentSchema,
  setWebhookSchema,
  uploadDocumentSchema,
} from './merchant.schema.js';
import * as merchantService from './merchant.service.js';
import * as webhookService from '../webhooks/webhook.service.js';
import * as settlementService from '../settlement/settlement.service.js';
import { runSettlementSchema } from '../settlement/settlement.schema.js';
import * as reconciliationService from '../reconciliation/reconciliation.service.js';
import { runReconciliationSchema } from '../reconciliation/reconciliation.schema.js';
import * as reportService from '../reports/report.service.js';
import { transactionReportQuerySchema, summaryReportQuerySchema } from '../reports/report.schema.js';
import { prisma } from '../../db.js';

export const merchantRouter = Router();

// Express's ParamsDictionary has an index signature, so under this repo's
// noUncheckedIndexedAccess strictness, req.params.<x> types as possibly
// undefined even for a param declared in the route path (e.g. ':id'). It
// is not actually optional at runtime - Express only invokes the handler
// once the path has matched - so a non-null assertion here is honest, not
// a suppressed bug.
function requiredParam(req: Request, name: string): string {
  return req.params[name]!;
}

// Public/self-service - a prospective merchant applies without an existing
// account, per the guide's Part 7.1 user story ("As a new merchant, I want
// to submit my business documents and get verified...").
merchantRouter.post('/', validateBody(onboardMerchantSchema), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const merchant = await merchantService.onboardMerchant(req.body);
    res.status(201).json(merchant);
  } catch (err) {
    next(err);
  }
});

merchantRouter.get('/:id', requireAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = requiredParam(req, 'id');
    if (!canAccessMerchant(req.user!, id)) {
      res.status(403).json({ error: { code: 'FORBIDDEN', description: 'You cannot view this merchant.' } });
      return;
    }
    const merchant = await merchantService.getMerchantById(id);
    res.status(200).json(merchant);
  } catch (err) {
    next(err);
  }
});

merchantRouter.post(
  '/:id/documents',
  requireAuth,
  validateBody(uploadDocumentSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = requiredParam(req, 'id');
      if (!canAccessMerchant(req.user!, id)) {
        res.status(403).json({ error: { code: 'FORBIDDEN', description: 'You cannot upload documents for this merchant.' } });
        return;
      }
      const doc = await merchantService.uploadDocument(id, req.body);
      res.status(201).json(doc);
    } catch (err) {
      next(err);
    }
  },
);

// Internal-only: OPS_ADMIN reviews a single KYC document (guide Part 7.2).
merchantRouter.patch(
  '/:id/documents/:documentId/status',
  requireAuth,
  requireRole('OPS_ADMIN'),
  validateBody(reviewDocumentSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const doc = await merchantService.reviewDocument(
        requiredParam(req, 'id'),
        requiredParam(req, 'documentId'),
        req.body,
        req.user!.userId,
      );
      res.status(200).json(doc);
    } catch (err) {
      next(err);
    }
  },
);

// Internal-only: only OPS_ADMIN may activate/suspend/reject a merchant -
// requireRole is a coarse gate (must be *some* internal role with API
// access at all), canChangeMerchantStatus is the precise one.
merchantRouter.patch(
  '/:id/status',
  requireAuth,
  requireRole('OPS_ADMIN', 'SUPPORT_AGENT'),
  validateBody(changeMerchantStatusSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!canChangeMerchantStatus(req.user!)) {
        res.status(403).json({ error: { code: 'FORBIDDEN', description: 'Only OPS_ADMIN may change merchant status.' } });
        return;
      }
      const merchant = await merchantService.changeMerchantStatus(requiredParam(req, 'id'), req.body, req.user!.userId);
      res.status(200).json(merchant);
    } catch (err) {
      next(err);
    }
  },
);

// Phase 3: API keys for server-to-server calls to /payments. Only the
// merchant's own admin (or internal staff) may generate/revoke keys - a
// key is exactly as powerful as calling the Payment APIs on that
// merchant's behalf, so it needs the same access check as viewing the
// merchant itself.
merchantRouter.post(
  '/:id/api-keys',
  requireAuth,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = requiredParam(req, 'id');
      if (!canAccessMerchant(req.user!, id)) {
        res.status(403).json({ error: { code: 'FORBIDDEN', description: 'You cannot manage API keys for this merchant.' } });
        return;
      }
      const key = await merchantService.createApiKey(id, req.user!.userId);
      res.status(201).json(key);
    } catch (err) {
      next(err);
    }
  },
);

merchantRouter.get(
  '/:id/api-keys',
  requireAuth,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = requiredParam(req, 'id');
      if (!canAccessMerchant(req.user!, id)) {
        res.status(403).json({ error: { code: 'FORBIDDEN', description: 'You cannot view API keys for this merchant.' } });
        return;
      }
      const keys = await merchantService.listApiKeys(id);
      res.status(200).json(keys);
    } catch (err) {
      next(err);
    }
  },
);

merchantRouter.delete(
  '/:id/api-keys/:keyId',
  requireAuth,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = requiredParam(req, 'id');
      if (!canAccessMerchant(req.user!, id)) {
        res.status(403).json({ error: { code: 'FORBIDDEN', description: 'You cannot revoke API keys for this merchant.' } });
        return;
      }
      await merchantService.revokeApiKey(id, requiredParam(req, 'keyId'), req.user!.userId);
      res.status(204).send();
    } catch (err) {
      next(err);
    }
  },
);

// Phase 4: webhook configuration - see guide Part 7.7.
merchantRouter.put(
  '/:id/webhook',
  requireAuth,
  validateBody(setWebhookSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = requiredParam(req, 'id');
      if (!canAccessMerchant(req.user!, id)) {
        res.status(403).json({ error: { code: 'FORBIDDEN', description: 'You cannot configure webhooks for this merchant.' } });
        return;
      }
      const config = await webhookService.setWebhookConfig(id, req.body.url);
      res.status(200).json(config);
    } catch (err) {
      next(err);
    }
  },
);

merchantRouter.get(
  '/:id/webhook',
  requireAuth,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = requiredParam(req, 'id');
      if (!canAccessMerchant(req.user!, id)) {
        res.status(403).json({ error: { code: 'FORBIDDEN', description: 'You cannot view webhook config for this merchant.' } });
        return;
      }
      const config = await webhookService.getWebhookConfig(id);
      res.status(200).json(config);
    } catch (err) {
      next(err);
    }
  },
);

merchantRouter.get(
  '/:id/webhook-deliveries',
  requireAuth,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = requiredParam(req, 'id');
      if (!canAccessMerchant(req.user!, id)) {
        res.status(403).json({ error: { code: 'FORBIDDEN', description: 'You cannot view webhook deliveries for this merchant.' } });
        return;
      }
      const deliveries = await prisma.webhookDelivery.findMany({
        where: { merchantId: id },
        orderBy: { createdAt: 'desc' },
      });
      res.status(200).json(deliveries);
    } catch (err) {
      next(err);
    }
  },
);

merchantRouter.post(
  '/:id/webhook-deliveries/:deliveryId/redeliver',
  requireAuth,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = requiredParam(req, 'id');
      if (!canAccessMerchant(req.user!, id)) {
        res.status(403).json({ error: { code: 'FORBIDDEN', description: 'You cannot redeliver webhooks for this merchant.' } });
        return;
      }
      const delivery = await webhookService.redeliverWebhook(requiredParam(req, 'deliveryId'));
      res.status(200).json(delivery);
    } catch (err) {
      next(err);
    }
  },
);

// Phase 7: Settlement - internal-only (OPS_ADMIN), same rationale as
// changeMerchantStatus: paying a merchant out is a financial operations
// action, not something a merchant or a read-only support agent triggers.
merchantRouter.post(
  '/:id/settlements',
  requireAuth,
  requireRole('OPS_ADMIN'),
  validateBody(runSettlementSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = requiredParam(req, 'id');
      const settlement = await settlementService.runSettlement(
        id,
        new Date(req.body.periodStart),
        new Date(req.body.periodEnd),
      );
      res.status(201).json(settlement);
    } catch (err) {
      next(err);
    }
  },
);

merchantRouter.get(
  '/:id/settlements',
  requireAuth,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = requiredParam(req, 'id');
      if (!canAccessMerchant(req.user!, id)) {
        res.status(403).json({ error: { code: 'FORBIDDEN', description: 'You cannot view settlements for this merchant.' } });
        return;
      }
      const settlements = await settlementService.listSettlements(id);
      res.status(200).json(settlements);
    } catch (err) {
      next(err);
    }
  },
);

// Phase 8: Reconciliation - internal-only (OPS_ADMIN/SUPPORT_AGENT can
// both run and view this; it's investigative, not money-moving, so it
// doesn't need the stricter OPS_ADMIN-only gate settlement does).
merchantRouter.post(
  '/:id/reconciliation',
  requireAuth,
  requireRole('OPS_ADMIN', 'SUPPORT_AGENT'),
  validateBody(runReconciliationSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const run = await reconciliationService.runReconciliation(requiredParam(req, 'id'), req.body);
      res.status(201).json(run);
    } catch (err) {
      next(err);
    }
  },
);

merchantRouter.get(
  '/:id/reconciliation',
  requireAuth,
  requireRole('OPS_ADMIN', 'SUPPORT_AGENT'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const runs = await reconciliationService.listReconciliationRuns(requiredParam(req, 'id'));
      res.status(200).json(runs);
    } catch (err) {
      next(err);
    }
  },
);

merchantRouter.get(
  '/:id/reconciliation/:runId/mismatches',
  requireAuth,
  requireRole('OPS_ADMIN', 'SUPPORT_AGENT'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const mismatches = await reconciliationService.listMismatches(
        requiredParam(req, 'runId'),
        requiredParam(req, 'id'),
      );
      res.status(200).json(mismatches);
    } catch (err) {
      next(err);
    }
  },
);

merchantRouter.post(
  '/:id/reconciliation/mismatches/:mismatchId/resolve',
  requireAuth,
  requireRole('OPS_ADMIN'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const resolved = await reconciliationService.resolveMismatch(requiredParam(req, 'mismatchId'));
      res.status(200).json(resolved);
    } catch (err) {
      next(err);
    }
  },
);

// Phase 9: Reporting - guide Part 7.13. Same access rule as viewing the
// merchant itself (own merchant, or any if internal staff).
merchantRouter.get(
  '/:id/reports/transactions',
  requireAuth,
  validateQuery(transactionReportQuerySchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = requiredParam(req, 'id');
      if (!canAccessMerchant(req.user!, id)) {
        res.status(403).json({ error: { code: 'FORBIDDEN', description: 'You cannot view reports for this merchant.' } });
        return;
      }
      const report = await reportService.getTransactionReport(id, req.query as never);
      if (report.format === 'csv') {
        res.status(200).header('Content-Type', 'text/csv').send(report.body);
        return;
      }
      res.status(200).json(report.body);
    } catch (err) {
      next(err);
    }
  },
);

merchantRouter.get(
  '/:id/reports/summary',
  requireAuth,
  validateQuery(summaryReportQuerySchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = requiredParam(req, 'id');
      if (!canAccessMerchant(req.user!, id)) {
        res.status(403).json({ error: { code: 'FORBIDDEN', description: 'You cannot view reports for this merchant.' } });
        return;
      }
      const summary = await reportService.getSummaryReport(id, req.query as never);
      res.status(200).json(summary);
    } catch (err) {
      next(err);
    }
  },
);
