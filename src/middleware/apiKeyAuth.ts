import type { NextFunction, Request, Response } from 'express';
import { prisma } from '../db.js';
import { hashApiKey } from '../lib/apikey.js';

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      merchantId?: string;
    }
  }
}

/**
 * Authenticates a request using a merchant API key (guide Part 9.3) -
 * distinct from the human/JWT auth in middleware/auth.ts. Used exclusively
 * by the Payment APIs (Phase 3+), which are called server-to-server from a
 * merchant's own backend, not from a logged-in browser session.
 */
export async function requireApiKey(req: Request, res: Response, next: NextFunction): Promise<void> {
  const header = req.header('authorization');
  const key = header?.startsWith('Bearer ') ? header.slice('Bearer '.length) : undefined;

  if (!key) {
    res.status(401).json({ error: { code: 'UNAUTHENTICATED', description: 'Missing API key.' } });
    return;
  }

  const record = await prisma.merchantApiKey.findFirst({
    where: { keyHash: hashApiKey(key), revokedAt: null },
  });

  if (!record) {
    res.status(401).json({ error: { code: 'UNAUTHENTICATED', description: 'Invalid or revoked API key.' } });
    return;
  }

  req.merchantId = record.merchantId;
  next();
}
