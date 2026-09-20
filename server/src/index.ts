import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { env } from './config/env';

import authRoutes from './routes/authRoutes';
import subscriptionRoutes from './routes/subscriptionRoutes';
import billingRoutes from './routes/billingRoutes';
import aiRoutes from './routes/aiRoutes';
import projectRoutes from './routes/projectRoutes';
import fileRoutes from './routes/fileRoutes';
import adminRoutes from './routes/adminRoutes';
import webhookRoutes from './routes/webhookRoutes';

const app = express();

// Security Middleware
app.use(helmet());
app.use(cors({ origin: env.CORS_ORIGIN, credentials: true }));

// Express Body Parser with rawBody capture for Webhook signature verification
app.use(
  express.json({
    verify: (req: Request, _res: Response, buf: Buffer) => {
      (req as any).rawBody = buf.toString();
    }
  })
);
app.use(express.urlencoded({ extended: true }));

// Healthcheck Route
app.get('/health', (_req: Request, res: Response) => {
  res.json({
    status: 'ok',
    service: 'Diagram AI Subscription & Entitlement Backend Engine',
    timestamp: new Date().toISOString()
  });
});

// API Routes Mounting
app.use('/api', billingRoutes);
app.use('/auth', authRoutes);
app.use('/subscription', subscriptionRoutes);
app.use('/billing', billingRoutes);
app.use('/ai', aiRoutes);
app.use('/project', projectRoutes);
app.use('/files', fileRoutes);
app.use('/admin', adminRoutes);
app.use('/webhooks', webhookRoutes);

// Global Error Handler
app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
  console.error('Unhandled Server Error:', err);
  res.status(500).json({
    error: 'INTERNAL_SERVER_ERROR',
    message: err.message || 'An unexpected error occurred.'
  });
});

if (process.env.NODE_ENV !== 'test') {
  app.listen(env.PORT, () => {
    console.log(`🚀 Subscription & Entitlement Engine running on http://localhost:${env.PORT}`);
  });
}

export default app;
