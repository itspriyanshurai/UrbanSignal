import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';
import path from 'node:path';
import { env } from './config/env.js';
import { connectDatabase } from './config/db.js';
import authRoutes from './routes/auth.js';
import incidentRoutes from './routes/incidents.js';
import adminRoutes from './routes/admin.js';
import intelligenceRoutes from './routes/intelligence.js';
import notificationRoutes from './routes/notifications.js';
import analyticsRoutes from './routes/analytics.js';
import { errorHandler, notFound } from './middleware/errors.js';

const app = express();
const allowedOrigins = new Set([
  ...env.CLIENT_ORIGIN.split(',').map(value => value.trim()).filter(Boolean),
  process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : '',
  process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : ''
].filter(Boolean));

app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(cors({
  origin(origin, callback) {
    if (!origin || allowedOrigins.has(origin)) return callback(null, true);
    return callback(new Error('Origin is not allowed by UrbanSignal API CORS policy.'));
  },
  credentials: true
}));
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));
if (env.NODE_ENV !== 'test') app.use(morgan('dev'));
app.use('/api', rateLimit({ windowMs: 15 * 60 * 1000, limit: 300, standardHeaders: 'draft-7', legacyHeaders: false }));

app.get('/api/health', (_req, res) => res.json({
  success: true,
  service: 'UrbanSignal API',
  status: 'ok',
  timestamp: new Date().toISOString()
}));

// Vercel Functions are stateless; persistent uploads are handled by Vercel Blob.
// Local Docker development retains the existing disk-backed /uploads route.
if (!process.env.VERCEL) {
  app.use('/uploads', express.static(path.resolve(env.UPLOAD_DIR), { maxAge: '1h', immutable: false }));
}

app.use(async (_req, res, next) => {
  if (!env.MONGODB_URI) {
    return res.status(503).json({
      success: false,
      message: 'Database is not configured for this deployment.'
    });
  }
  try {
    await connectDatabase();
    next();
  } catch (error) {
    next(error);
  }
});

app.use('/api/auth', authRoutes);
app.use('/api/incidents', incidentRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/intelligence', intelligenceRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use(notFound);
app.use(errorHandler);
export default app;
