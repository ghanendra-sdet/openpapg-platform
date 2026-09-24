import { env } from './config/env.js';
import { createApp } from './app.js';
import { prisma } from './db.js';
import { redis } from './redis.js';
import { logger } from './lib/logger.js';

const app = createApp();

const server = app.listen(env.PORT, () => {
  logger.info('server started', { port: env.PORT, environment: env.NODE_ENV });
});

// Graceful shutdown - guide Part 13's reliability principles applied to
// the process lifecycle itself, not just the payment domain: on SIGTERM
// (what a container orchestrator sends before killing a pod/container),
// stop accepting NEW connections first, let in-flight requests finish,
// THEN close the DB/Redis connections - closing them first would fail
// any request still in progress. A hard timeout guards against a stuck
// connection preventing shutdown forever.
const SHUTDOWN_TIMEOUT_MS = 10_000;

async function shutdown(signal: string): Promise<void> {
  logger.info('shutdown initiated', { signal });

  const forceExit = setTimeout(() => {
    logger.error('shutdown timed out - forcing exit', { timeoutMs: SHUTDOWN_TIMEOUT_MS });
    process.exit(1);
  }, SHUTDOWN_TIMEOUT_MS);
  forceExit.unref();

  server.close(async (err) => {
    if (err) {
      logger.error('error while closing HTTP server', { error: err.message });
    }
    try {
      await prisma.$disconnect();
      redis.disconnect();
      logger.info('shutdown complete');
      clearTimeout(forceExit);
      process.exit(0);
    } catch (shutdownErr) {
      logger.error('error during dependency shutdown', {
        error: shutdownErr instanceof Error ? shutdownErr.message : String(shutdownErr),
      });
      process.exit(1);
    }
  });
}

process.on('SIGTERM', () => void shutdown('SIGTERM'));
process.on('SIGINT', () => void shutdown('SIGINT'));
