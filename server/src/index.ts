import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { env } from './config/env';
import { rateLimiter } from './middleware/rateLimitMiddleware';

import authRoutes from './routes/authRoutes';
import subscriptionRoutes from './routes/subscriptionRoutes';
import billingRoutes from './routes/billingRoutes';
import aiRoutes from './routes/aiRoutes';
import projectRoutes from './routes/projectRoutes';
import ingestionRoutes from './routes/ingestionRoutes';
import iacRoutes from './routes/iacRoutes';
import simulationRoutes from './routes/simulationRoutes';
import threatRoutes from './routes/threatRoutes';
import exportRoutes from './routes/exportRoutes';
import fileRoutes from './routes/fileRoutes';
import adminRoutes from './routes/adminRoutes';
import webhookRoutes from './routes/webhookRoutes';

const app = express();

// Security & Rate Limiting Middleware
app.use(helmet());
app.use(cors({ origin: env.CORS_ORIGIN, credentials: true }));
app.use(rateLimiter(60 * 1000, 120)); // 120 requests per minute per IP

// Express Body Parser with rawBody capture for Webhook signature verification
app.use(
  express.json({
    limit: '25mb',
    verify: (req: Request, _res: Response, buf: Buffer) => {
      (req as any).rawBody = buf.toString();
    }
  })
);
app.use(express.urlencoded({ extended: true, limit: '25mb' }));

// Healthcheck Route
app.get('/health', (_req: Request, res: Response) => {
  res.json({
    status: 'ok',
    service: 'Diagram AI Enterprise Platform Backend Engine',
    capabilities: [
      'Multi-Format Codebase Ingestion (Docker, K8s, Terraform, Prisma, OpenAPI, SQL)',
      'Deterministic Orthogonal Manhattan ELK Layout Engine',
      'Bi-Directional IaC Compiler (Terraform, Docker Compose, Helm)',
      'Living Architecture SPOF & Blast Radius Simulator',
      'Automated STRIDE Threat Modeling & Compliance Auditor',
      'Streaming Multi-Agent AI Orchestration (Groq, OpenAI, Gemini, Anthropic, Ollama)'
    ],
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
app.use('/ingest', ingestionRoutes);
app.use('/compile', iacRoutes);
app.use('/simulate', simulationRoutes);
app.use('/threat', threatRoutes);
app.use('/export', exportRoutes);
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
    console.log(`🚀 Diagram AI Enterprise Backend running on http://localhost:${env.PORT}`);
  });
}

export default app;
