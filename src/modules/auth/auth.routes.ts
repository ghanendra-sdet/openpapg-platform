import { Router, type Request, type Response, type NextFunction } from 'express';
import { validateBody } from '../../middleware/validate.js';
import { loginSchema } from '../merchants/merchant.schema.js';
import * as authService from './auth.service.js';

export const authRouter = Router();

authRouter.post('/login', validateBody(loginSchema), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const result = await authService.login(req.body);
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
});
