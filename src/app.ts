import express, { type Express, type Request, type Response } from 'express';
import { prisma } from './db.js';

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

  return app;
}
