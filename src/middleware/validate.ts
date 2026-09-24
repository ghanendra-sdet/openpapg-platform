import type { NextFunction, Request, Response } from 'express';
import type { ZodType } from 'zod';

// Reject malformed requests before they reach business logic - guide Part
// 6/9.3's "Request Validation" principle applied consistently everywhere.
export function validateBody(schema: ZodType) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      res.status(422).json({
        error: {
          code: 'VALIDATION_ERROR',
          description: 'Request body failed validation.',
          issues: result.error.flatten().fieldErrors,
        },
      });
      return;
    }
    req.body = result.data;
    next();
  };
}
