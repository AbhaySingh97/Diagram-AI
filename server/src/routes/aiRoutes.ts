import { Router, Response } from 'express';
import { PrismaClient } from '@prisma/client';
import { authMiddleware, AuthRequest } from '../middleware/authMiddleware';
import { requireProviderAccess } from '../middleware/entitlementMiddleware';
import { decryptApiKey } from '../services/cryptoService';
import { AiOrchestrationService } from '../services/aiOrchestrationService';
import { logRequestAudit } from '../services/auditService';

const router = Router();
const prisma = new PrismaClient();

// Helper to resolve user's custom API key if present
async function resolveUserApiKey(userId: string, provider: string): Promise<string | null> {
  const record = await prisma.userApiKey.findUnique({
    where: {
      userId_provider: {
        userId,
        provider: provider.toLowerCase()
      }
    }
  });

  if (record) {
    try {
      return decryptApiKey(record.encryptedKey, record.iv, record.authTag);
    } catch (e) {
      console.error('[AiRoutes] Failed to decrypt user key:', e);
    }
  }
  return null;
}

// POST /ai/generate — Non-streaming architecture generation
router.post('/generate', authMiddleware, requireProviderAccess(), async (req: AuthRequest, res: Response) => {
  try {
    const { prompt, provider, model, sessionId } = req.body;
    if (!prompt) {
      return res.status(400).json({ error: 'INVALID_INPUT', message: 'Prompt parameter is required.' });
    }

    const userId = req.user!.id;
    const requestedProvider = (provider || 'groq').toString().toLowerCase();
    const apiKey = await resolveUserApiKey(userId, requestedProvider);

    const result = await AiOrchestrationService.generate({
      userId,
      prompt,
      provider: requestedProvider,
      model,
      apiKey,
      sessionId
    });

    await logRequestAudit(req, 'AI_GENERATE', 'AiSession', sessionId || null, {
      provider: requestedProvider,
      model: result.model,
      tokensUsed: result.tokensUsed
    });

    return res.json(result);
  } catch (err: any) {
    console.error('[AiRoutes] Generation Error:', err);
    return res.status(500).json({ error: 'AI_GENERATION_FAILED', message: err.message || 'AI generation failed.' });
  }
});

// POST /ai/stream — Real-time Server-Sent Events (SSE) Streaming
router.post('/stream', authMiddleware, requireProviderAccess(), async (req: AuthRequest, res: Response) => {
  try {
    const { prompt, provider, model, sessionId } = req.body;
    if (!prompt) {
      return res.status(400).json({ error: 'INVALID_INPUT', message: 'Prompt parameter is required.' });
    }

    const userId = req.user!.id;
    const requestedProvider = (provider || 'groq').toString().toLowerCase();
    const apiKey = await resolveUserApiKey(userId, requestedProvider);

    await logRequestAudit(req, 'AI_STREAM_START', 'AiSession', sessionId || null, {
      provider: requestedProvider,
      model
    });

    await AiOrchestrationService.streamToClient(
      {
        userId,
        prompt,
        provider: requestedProvider,
        model,
        apiKey,
        sessionId
      },
      res
    );
  } catch (err: any) {
    console.error('[AiRoutes] Stream Error:', err);
    if (!res.headersSent) {
      return res.status(500).json({ error: 'STREAM_FAILED', message: err.message });
    }
  }
});

// GET /ai/sessions — List conversational AI sessions
router.get('/sessions', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const sessions = await prisma.aiSession.findMany({
      where: { userId: req.user!.id },
      orderBy: { updatedAt: 'desc' },
      include: {
        _count: { select: { messages: true } }
      }
    });
    return res.json({ sessions });
  } catch (err: any) {
    return res.status(500).json({ error: 'SERVER_ERROR', message: err.message });
  }
});

// POST /ai/sessions — Create new AI conversational session
router.post('/sessions', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const { title, provider, model, systemPrompt } = req.body;
    const session = await prisma.aiSession.create({
      data: {
        userId: req.user!.id,
        title: title || 'New Architecture Brainstorm',
        provider: provider || 'groq',
        model: model || 'llama-3.3-70b-versatile',
        systemPrompt
      }
    });
    return res.json({ session });
  } catch (err: any) {
    return res.status(500).json({ error: 'SERVER_ERROR', message: err.message });
  }
});

// GET /ai/sessions/:id — Retrieve messages in session
router.get('/sessions/:id', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const session = await prisma.aiSession.findFirst({
      where: { id: req.params.id, userId: req.user!.id },
      include: {
        messages: {
          orderBy: { createdAt: 'asc' }
        }
      }
    });
    if (!session) return res.status(404).json({ error: 'NOT_FOUND', message: 'AI session not found.' });
    return res.json({ session });
  } catch (err: any) {
    return res.status(500).json({ error: 'SERVER_ERROR', message: err.message });
  }
});

export default router;
