import './lib/json-bigint.js'; // must run before any route serializes BigInt amounts
import express, { type Express, type Request, type Response, type NextFunction } from 'express';
import { prisma } from './db.js';
import { merchantRouter } from './modules/merchants/merchant.routes.js';
import { authRouter } from './modules/auth/auth.routes.js';
import { paymentRouter } from './modules/payments/payment.routes.js';
import { AppError } from './lib/errors.js';

// Separated from index.ts so tests can import the app without starting a
// listening server (see tests/health.test.ts).
export function createApp(): Express {
  const app = express();
  app.use(express.json());

  app.get('/health', async (_req: Request, res: Response) => {
    try {
      await prisma.$queryRaw`SELECT 1`;
      res.status(200).json({ status: 'ok', database: 'connected' });
    } catch {
      res.status(503).json({ status: 'degraded', database: 'unreachable' });
    }
  });

  app.use('/auth', authRouter);
  app.use('/merchants', merchantRouter);
  app.use('/payments', paymentRouter);

  // Central error handler - route handlers throw/next(err), this is the one
  // place response shape is decided, so every endpoint returns errors in
  // the same shape (guide Part 9.3's "Response Standards").
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof AppError) {
      res.status(err.status).json({ error: { code: err.code, description: err.message } });
      return;
    }
    console.error(err);
    res.status(500).json({ error: { code: 'INTERNAL_ERROR', description: 'Something went wrong.' } });
  });

  return app;
}
