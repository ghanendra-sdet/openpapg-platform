import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';

describe('GET /health', () => {
  it('returns a JSON status payload', async () => {
    const app = createApp();
    const res = await request(app).get('/health');

    // Accept both 200 (DB reachable) and 503 (DB not running in this
    // environment) - this test proves the endpoint and app wiring work,
    // not that a real database is available in every environment.
    expect([200, 503]).toContain(res.status);
    expect(res.body).toHaveProperty('status');
    expect(res.body).toHaveProperty('database');
  });
});
