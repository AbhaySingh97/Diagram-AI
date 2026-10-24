import express, { Request, Response, NextFunction } from 'express';
import http from 'http';
import { Server as SocketIOServer } from 'socket.io';
import cors from 'cors';
import helmet from 'helmet';
import { env } from './config/env';
import { rateLimiter } from './middleware/rateLimitMiddleware';
import { initSocketService } from './services/socketService';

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

const allowedOrigins = [
  'http://localhost:5173',
  'http://localhost:3000',
  'http://localhost:4000',
  'http://127.0.0.1:5173',
  'http://127.0.0.1:3000'
];
if (env.CORS_ORIGIN && env.CORS_ORIGIN !== '*') {
  allowedOrigins.push(env.CORS_ORIGIN);
}

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin) return callback(null, true);
      if (allowedOrigins.includes(origin) || origin.endsWith('.vercel.app') || origin.endsWith('.pages.dev')) {
        return callback(null, true);
      }
      if (process.env.NODE_ENV !== 'production') {
        return callback(null, true);
      }
      return callback(new Error('CORS policy: Access blocked from unauthorized origin.'));
    },
    credentials: true
  })
);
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

// HTTP Server & Socket.IO Setup
const httpServer = http.createServer(app);

const io = new SocketIOServer(httpServer, {
  cors: {
    origin: (origin, callback) => {
      if (!origin) return callback(null, true);
      if (allowedOrigins.includes(origin) || origin.endsWith('.vercel.app') || origin.endsWith('.pages.dev')) {
        return callback(null, true);
      }
      if (process.env.NODE_ENV !== 'production') {
        return callback(null, true);
      }
      return callback(new Error('CORS blocked.'));
    },
    credentials: true
  }
});

initSocketService(io);

if (process.env.NODE_ENV !== 'test') {
  httpServer.listen(env.PORT, () => {
    console.log(`🚀 Diagram AI Enterprise Backend running on http://localhost:${env.PORT}`);
    console.log(`⚡ WebSocket Multiplayer Service active on ws://localhost:${env.PORT}`);
  });
}

export { httpServer, io };
export default app;
