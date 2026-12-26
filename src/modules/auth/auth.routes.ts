import { Router, type Request, type Response, type NextFunction } from 'express';
import { validateBody } from '../../middleware/validate.js';
import { rateLimit } from '../../middleware/rateLimit.js';
import { loginSchema } from '../merchants/merchant.schema.js';
import * as authService from './auth.service.js';
import { env } from '../../config/env.js';

export const authRouter = Router();

// Rate-limited by IP, not by the attempted email - keying by email would
// let an attacker brute-force any ONE email's password as fast as they
// like just by trying different emails; keying by IP protects every
// account behind that connection, which is what actually stops a brute-
// force credential-stuffing attempt (guide Part 12).
const loginRateLimit = rateLimit({
  keyPrefix: 'login',
  max: env.LOGIN_RATE_LIMIT_MAX,
  windowSeconds: 15 * 60,
  keyFn: (req) => req.ip ?? 'unknown',
});

authRouter.post(
  '/login',
  loginRateLimit,
  validateBody(loginSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await authService.login(req.body);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  },
);
