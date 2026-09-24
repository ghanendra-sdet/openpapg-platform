import { randomUUID } from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { logger } from '../lib/logger.js';

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      correlationId: string;
    }
  }
}

const HEADER_NAME = 'x-correlation-id';

/**
 * Guide Part 13.2: propagate a correlation ID through every request so
 * every log line touching it can be pulled together later. Honors an
 * incoming header (a request arriving via an upstream proxy/gateway that
 * already assigned one - standard distributed-tracing propagation
 * practice) or generates a new one, and always echoes it back on the
 * response so a client can report "X-Correlation-Id: ..." when filing a
 * support ticket about one specific request.
 */
export function correlationIdMiddleware(req: Request, res: Response, next: NextFunction): void {
  const incoming = req.header(HEADER_NAME);
  req.correlationId = incoming && incoming.length > 0 ? incoming : randomUUID();
  res.setHeader('X-Correlation-Id', req.correlationId);

  const start = Date.now();
  res.on('finish', () => {
    logger.info('request completed', {
      correlationId: req.correlationId,
      method: req.method,
      path: req.path,
      status: res.statusCode,
      durationMs: Date.now() - start,
    });
  });

  next();
}
