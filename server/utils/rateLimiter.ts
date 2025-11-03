// server/utils/rateLimiter.ts
import { Request, Response, NextFunction } from "express";

/**
 * Minimal no-op rate limiters to satisfy imports during development.
 * Replace these with a real rate-limiting implementation when you want actual limits.
 */

const noop = (req: Request, res: Response, next: NextFunction) => {
  next();
};

export const rateLimiters = {
  auth: noop,
  feedback: noop,
};

// also export default to be resilient to either import style
export default rateLimiters;
