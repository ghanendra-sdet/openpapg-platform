import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

export interface AuthTokenPayload {
  userId: string;
  role: string;
  merchantId: string | null;
}

const TOKEN_TTL = '8h';

export function signAuthToken(payload: AuthTokenPayload): string {
  return jwt.sign(payload, env.JWT_SECRET, { expiresIn: TOKEN_TTL });
}

export function verifyAuthToken(token: string): AuthTokenPayload {
  // Throws if invalid/expired - callers (the auth middleware) are
  // responsible for catching this and returning 401.
  return jwt.verify(token, env.JWT_SECRET) as AuthTokenPayload;
}
