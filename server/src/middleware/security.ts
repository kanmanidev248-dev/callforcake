import crypto from 'crypto';
import { Request, Response, NextFunction } from 'express';

/* ── JWT secret ──────────────────────────────────────────────
 * Never fall back to a hardcoded secret. If JWT_SECRET is missing we generate
 * a random one per process (users simply log in again after a restart).
 */
let cachedSecret: string | null = null;
export const getJwtSecret = (): string => {
  if (cachedSecret) return cachedSecret;
  const fromEnv = process.env.JWT_SECRET?.trim();
  if (fromEnv && fromEnv.length >= 16) {
    cachedSecret = fromEnv;
  } else {
    console.warn('⚠️  JWT_SECRET is missing or shorter than 16 characters — using a random per-process secret.');
    cachedSecret = crypto.randomBytes(48).toString('hex');
  }
  return cachedSecret;
};

/* ── Security headers (lightweight helmet equivalent) ──────── */
export const securityHeaders = (_req: Request, res: Response, next: NextFunction): void => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
  next();
};

/* ── In-memory rate limiter ────────────────────────────────── */
export const rateLimit = (opts: { windowMs: number; max: number; message?: string }) => {
  const buckets = new Map<string, { count: number; resetAt: number }>();
  setInterval(() => {
    const now = Date.now();
    for (const [key, b] of buckets) if (b.resetAt <= now) buckets.delete(key);
  }, Math.max(opts.windowMs, 60_000)).unref();

  return (req: Request, res: Response, next: NextFunction): void => {
    const key = req.ip || req.socket.remoteAddress || 'unknown';
    const now = Date.now();
    let bucket = buckets.get(key);
    if (!bucket || bucket.resetAt <= now) {
      bucket = { count: 0, resetAt: now + opts.windowMs };
      buckets.set(key, bucket);
    }
    bucket.count += 1;
    if (bucket.count > opts.max) {
      res.setHeader('Retry-After', Math.ceil((bucket.resetAt - now) / 1000));
      res.status(429).json({ success: false, message: opts.message || 'Too many requests. Please try again later.' });
      return;
    }
    next();
  };
};

/* ── Validation helpers ────────────────────────────────────── */
export const EMAIL_RE = /^[^\s@<>()[\]\\,;:"]+@[^\s@<>()[\]\\,;:"]+\.[a-zA-Z]{2,}$/;

/** Coerce to a trimmed string capped at `max` characters (control chars removed). */
export const cleanStr = (value: unknown, max = 200): string => {
  if (value === undefined || value === null) return '';
  // eslint-disable-next-line no-control-regex
  return String(value).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim().slice(0, max);
};

export const isValidEmail = (email: string): boolean => email.length <= 254 && EMAIL_RE.test(email);

export const isValidPhone = (phone: string): boolean => {
  if (!/^\+?[0-9\s\-().]{7,20}$/.test(phone)) return false;
  const digits = phone.replace(/\D/g, '');
  return digits.length >= 10 && digits.length <= 13;
};

export const escapeHtml = (value: unknown): string =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

export const escapeRegex = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
