// Requires a live Postgres - see README.md's "Running Locally" section.
import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import { resetDatabase } from './helpers.js';

const app = createApp();

beforeEach(async () => {
  await resetDatabase();
});

describe('POST /auth/login', () => {
  it('returns a token for correct credentials', async () => {
    await request(app).post('/merchants').send({
      name: 'Login Test Co',
      panNumber: 'LOGIN1234T',
      adminEmail: 'login-test@example.com',
      adminPassword: 'CorrectPassword123!',
    });

    const res = await request(app)
      .post('/auth/login')
      .send({ email: 'login-test@example.com', password: 'CorrectPassword123!' });

    expect(res.status).toBe(200);
    expect(typeof res.body.token).toBe('string');
  });

  it('rejects a wrong password with 401, same as an unknown email', async () => {
    await request(app).post('/merchants').send({
      name: 'Login Test Co 2',
      panNumber: 'LOGIN5678T',
      adminEmail: 'login-test-2@example.com',
      adminPassword: 'CorrectPassword123!',
    });

    const wrongPassword = await request(app)
      .post('/auth/login')
      .send({ email: 'login-test-2@example.com', password: 'WrongPassword' });
    const unknownEmail = await request(app)
      .post('/auth/login')
      .send({ email: 'nobody@example.com', password: 'anything' });

    expect(wrongPassword.status).toBe(401);
    expect(unknownEmail.status).toBe(401);
    // Same error code both times - doesn't reveal which part was wrong.
    expect(wrongPassword.body.error.code).toBe(unknownEmail.body.error.code);
  });
});
