import './lib/json-bigint.js'; // must run before any route serializes BigInt amounts
import express, { type Express, type Request, type Response, type NextFunction } from 'express';
import helmet from 'helmet';
import { prisma } from './db.js';
import { redis } from './redis.js';
import { merchantRouter } from './modules/merchants/merchant.routes.js';
import { authRouter } from './modules/auth/auth.routes.js';
import { paymentRouter } from './modules/payments/payment.routes.js';
import { AppError } from './lib/errors.js';
import { correlationIdMiddleware } from './middleware/correlationId.js';
import { logger } from './lib/logger.js';

// Separated from index.ts so tests can import the app without starting a
// listening server (see tests/health.test.ts).
export function createApp(): Express {
  const app = express();
  // Standard OWASP-recommended security headers (guide Part 12) - HSTS,
  // X-Content-Type-Options, a restrictive default Content-Security-Policy,
  // etc. Applied globally, before anything else touches the response.
  app.use(helmet());
  app.use(correlationIdMiddleware);
  app.use(express.json());

  // LIVENESS (guide Part 9.8/13.2): "is the process itself alive and able
  // to respond at all?" Deliberately does NOT check dependencies - if
  // Postgres is briefly unreachable but the process is otherwise fine, a
  // liveness probe restarting the container would make things WORSE, not
  // better (it wouldn't fix the database, and now there's a cold-start
  // too). That's exactly what READINESS below is for instead.
  app.get('/health', (_req: Request, res: Response) => {
    res.status(200).json({ status: 'ok' });
  });

  // READINESS: "is this instance actually able to serve real traffic right
  // now?" Checks every hard dependency - a k8s-style orchestrator should
  // stop routing traffic to an instance failing this, without restarting
  // it, unlike a liveness-probe failure.
  app.get('/ready', async (_req: Request, res: Response) => {
    const [dbOk, redisOk] = await Promise.all([
      prisma.$queryRaw`SELECT 1`.then(() => true).catch(() => false),
      redis.ping().then(() => true).catch(() => false),
    ]);
    const ready = dbOk && redisOk;
    res.status(ready ? 200 : 503).json({
      status: ready ? 'ready' : 'not_ready',
      dependencies: { database: dbOk ? 'connected' : 'unreachable', redis: redisOk ? 'connected' : 'unreachable' },
    });
  });

  app.use('/auth', authRouter);
  app.use('/merchants', merchantRouter);
  app.use('/payments', paymentRouter);

  // Central error handler - route handlers throw/next(err), this is the one
  // place response shape is decided, so every endpoint returns errors in
  // the same shape (guide Part 9.3's "Response Standards").
  app.use((err: unknown, req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof AppError) {
      res.status(err.status).json({ error: { code: err.code, description: err.message } });
      return;
    }
    logger.error('unhandled error', {
      correlationId: req.correlationId,
      error: err instanceof Error ? err.message : String(err),
      stack: err instanceof Error ? err.stack : undefined,
    });
    res.status(500).json({ error: { code: 'INTERNAL_ERROR', description: 'Something went wrong.' } });
  });

  return app;
}
