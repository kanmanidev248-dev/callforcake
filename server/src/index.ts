// Load .env first, before any module reads process.env.
import 'dotenv/config';
import path from 'path';
import fs from 'fs';
import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import { connectDB } from './config/db';
import { seedInitialData } from './seed';
import { securityHeaders, rateLimit } from './middleware/security';
import { UPLOAD_ROOT } from './middleware/upload';
import { HttpError } from './utils/http';
import authRoutes from './routes/auth';
import productRoutes from './routes/products';
import categoryRoutes from './routes/categories';
import orderRoutes from './routes/orders';
import deliveryRoutes from './routes/delivery';
import pageRoutes from './routes/pages';
import settingsRoutes from './routes/settings';
import uploadRoutes from './routes/uploads';
import adminRoutes from './routes/admin';

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);
const PORT = Number(process.env.PORT) || 5000;

// ── CORS ─────────────────────────────────────────────────
// Auth uses Bearer tokens (not cookies). CORS_ORIGINS="https://callforcake.com,https://www.callforcake.com"
const allowedOrigins = (process.env.CORS_ORIGINS || '')
  .split(',')
  .map((o) => o.trim().replace(/\/$/, ''))
  .filter(Boolean);
app.use(
  cors({
    origin: (origin, cb) => {
      if (!origin || allowedOrigins.length === 0) return cb(null, true);
      cb(null, allowedOrigins.includes(origin) || /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin));
    },
  })
);
app.use(securityHeaders);
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));

// ── Rate limiting ────────────────────────────────────────
app.use(['/api/auth/login', '/api/auth/register'], rateLimit({ windowMs: 15 * 60_000, max: 20, message: 'Too many attempts. Please wait 15 minutes and try again.' }));
app.use('/api/auth/check-email', rateLimit({ windowMs: 15 * 60_000, max: 120, message: 'Too many email checks. Please wait a moment and try again.' }));
const orderLimiter = rateLimit({ windowMs: 60 * 60_000, max: 40, message: 'Too many orders from this device. Please try again later.' });
app.use('/api/orders', (req, res, next) => (req.method === 'POST' ? orderLimiter(req, res, next) : next()));

// ── Uploaded images ──────────────────────────────────────
app.use(
  '/uploads',
  express.static(UPLOAD_ROOT, {
    dotfiles: 'deny',
    index: false,
    maxAge: '30d',
    setHeaders: (res) => {
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Content-Security-Policy', "default-src 'none'; img-src 'self'; sandbox");
    },
  })
);

// ── API ──────────────────────────────────────────────────
app.use('/api/auth', authRoutes);
app.use('/api/products', productRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/delivery', deliveryRoutes);
app.use('/api/pages', pageRoutes);
app.use('/api/settings', settingsRoutes);
app.use('/api/uploads', uploadRoutes);
app.use('/api/admin', adminRoutes);
app.get('/api/health', (_req, res) => res.json({ status: 'OK', message: 'Call for Cake API is running 🎂' }));
app.use('/api', (_req, res) => res.status(404).json({ success: false, message: 'Sorry, we could not find what you were looking for.' }));

// ── React build (production: one server for site + API) ──
const CLIENT_DIST = path.join(__dirname, '../../client/dist');
if (fs.existsSync(path.join(CLIENT_DIST, 'index.html'))) {
  app.use(express.static(CLIENT_DIST, { index: false, maxAge: '7d' }));
  app.get('*', (_req, res) => {
    res.setHeader('Cache-Control', 'no-cache');
    res.sendFile(path.join(CLIENT_DIST, 'index.html'));
  });
}

// ── Errors — never leak internals ────────────────────────
// eslint-disable-next-line @typescript-eslint/no-unused-vars
app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof HttpError) {
    res.status(err.status).json({ success: false, message: err.message });
    return;
  }
  if (err?.type === 'entity.too.large') {
    res.status(413).json({ success: false, message: 'Request is too large.' });
    return;
  }
  if (err?.type === 'entity.parse.failed') {
    res.status(400).json({ success: false, message: 'Something went wrong with your request. Please try again.' });
    return;
  }
  if (err?.name === 'MulterError' || err?.message === 'Only image files are allowed') {
    res.status(400).json({
      success: false,
      message: err?.code === 'LIMIT_FILE_SIZE' ? 'This image is too large (max 8 MB).' : 'Please choose an image file (JPG, PNG, WebP or GIF).',
    });
    return;
  }
  if (err?.name === 'ValidationError' || err?.name === 'CastError') {
    res.status(400).json({ success: false, message: 'Some of the information provided is not valid.' });
    return;
  }
  console.error('Unhandled error:', err);
  res.status(500).json({ success: false, message: 'Something went wrong. Please try again.' });
});

(async () => {
  try {
    await connectDB();
    await seedInitialData();
  } catch (err) {
    console.error('❌ Could not start database:', (err as Error).message);
    process.exit(1);
  }
  app.listen(PORT, () => console.log(`🚀 API running on http://localhost:${PORT}`));
})();

export default app;
