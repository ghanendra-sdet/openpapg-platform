import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';

// Phase 12 split /health (liveness) from /ready (readiness) - see
// app.ts's comments for why they check different things.
describe('GET /health', () => {
  it('always returns 200 with no dependency checks - liveness only', async () => {
    const app = createApp();
    const res = await request(app).get('/health');

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok' });
  });
});

describe('GET /ready', () => {
  it('returns a status payload with per-dependency detail', async () => {
    const app = createApp();
    const res = await request(app).get('/ready');

    // Accept both 200 (dependencies reachable) and 503 (not, e.g. no
    // Postgres/Redis running in this environment) - this test proves the
    // endpoint and app wiring work, not that real dependencies exist here.
    expect([200, 503]).toContain(res.status);
    expect(res.body).toHaveProperty('status');
    expect(res.body.dependencies).toHaveProperty('database');
    expect(res.body.dependencies).toHaveProperty('redis');
  });
});

describe('Correlation ID middleware', () => {
  it('generates and echoes back a correlation ID when none is supplied', async () => {
    const app = createApp();
    const res = await request(app).get('/health');
    expect(res.headers['x-correlation-id']).toBeTruthy();
  });

  it('honors an incoming X-Correlation-Id header instead of generating a new one', async () => {
    const app = createApp();
    const res = await request(app).get('/health').set('X-Correlation-Id', 'my-custom-trace-id');
    expect(res.headers['x-correlation-id']).toBe('my-custom-trace-id');
  });

  it('generates a different correlation ID for two separate requests with none supplied', async () => {
    const app = createApp();
    const first = await request(app).get('/health');
    const second = await request(app).get('/health');
    expect(first.headers['x-correlation-id']).not.toBe(second.headers['x-correlation-id']);
  });
});
