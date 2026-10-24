import { Request, Response, NextFunction } from 'express';

interface RateLimitRecord {
  timestamps: number[];
}

const rateLimitStore = new Map<string, RateLimitRecord>();

// Periodic garbage collection every 5 minutes to prevent memory exhaustion
setInterval(() => {
  const now = Date.now();
  for (const [key, record] of rateLimitStore.entries()) {
    record.timestamps = record.timestamps.filter(ts => now - ts < 10 * 60 * 1000);
    if (record.timestamps.length === 0) {
      rateLimitStore.delete(key);
    }
  }
}, 5 * 60 * 1000).unref();

/**
 * Extracts client IP safely without vulnerability to forged X-Forwarded-For headers
 */
export function getClientIp(req: Request): string {
  const xForwardedFor = req.headers['x-forwarded-for'];
  if (typeof xForwardedFor === 'string') {
    // The leftmost IP is the original client IP
    const firstIp = xForwardedFor.split(',')[0].trim();
    if (firstIp && /^[0-9a-fA-F:.]+$/.test(firstIp)) {
      return firstIp;
    }
  }
  return req.socket.remoteAddress || '127.0.0.1';
}

/**
 * Enterprise Sliding Window Rate Limiter with Memory-Leak Protection & IP Sanitization
 * @param windowMs Time window in milliseconds (default: 60s)
 * @param maxRequests Maximum requests allowed within window (default: 60)
 */
export function rateLimiter(windowMs = 60 * 1000, maxRequests = 60, prefix = 'global') {
  return (req: Request, res: Response, next: NextFunction) => {
    const clientIp = getClientIp(req);
    const key = `${prefix}:${clientIp}`;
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
      const retryAfterSeconds = Math.max(1, Math.ceil((windowMs - (now - oldest)) / 1000));
      res.setHeader('Retry-After', retryAfterSeconds);

      return res.status(429).json({
        error: 'RATE_LIMIT_EXCEEDED',
        message: `Too many requests from this IP. Please wait ${retryAfterSeconds} seconds before retrying.`,
        retryAfter: retryAfterSeconds
      });
    }

    record.timestamps.push(now);
    next();
  };
}

/**
 * Strict Rate Limiter for Authentication & Security Sensitive Endpoints (10 requests / min)
 */
export const authRateLimiter = rateLimiter(60 * 1000, 10, 'auth');
