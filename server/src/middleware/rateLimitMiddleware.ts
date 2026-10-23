import { Request, Response, NextFunction } from 'express';

interface RateLimitRecord {
  timestamps: number[];
}

const rateLimitStore = new Map<string, RateLimitRecord>();

/**
 * Enterprise Sliding Window In-Memory Rate Limiter
 * @param windowMs Time window in milliseconds (default: 60s)
 * @param maxRequests Maximum requests allowed within window (default: 60)
 */
export function rateLimiter(windowMs = 60 * 1000, maxRequests = 60) {
  return (req: Request, res: Response, next: NextFunction) => {
    const key = (req.headers['x-forwarded-for'] as string) || req.socket.remoteAddress || 'unknown';
    const now = Date.now();

    let record = rateLimitStore.get(key);
    if (!record) {
      record = { timestamps: [] };
      rateLimitStore.set(key, record);
    }

    // Filter out timestamps outside the active window
    record.timestamps = record.timestamps.filter(ts => now - ts < windowMs);

    if (record.timestamps.length >= maxRequests) {
      const oldest = record.timestamps[0];
      const retryAfterSeconds = Math.ceil((windowMs - (now - oldest)) / 1000);
      res.setHeader('Retry-After', retryAfterSeconds);

      return res.status(429).json({
        error: 'RATE_LIMIT_EXCEEDED',
        message: `Too many requests. Please retry after ${retryAfterSeconds} seconds.`,
        retryAfter: retryAfterSeconds
      });
    }

    record.timestamps.push(now);
    next();
  };
}
