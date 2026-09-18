import { Router, Response } from 'express';
import { PrismaClient } from '@prisma/client';
import { authMiddleware, AuthRequest } from '../middleware/authMiddleware';
import { requireProviderAccess } from '../middleware/entitlementMiddleware';
import { decryptApiKey } from '../services/cryptoService';

const router = Router();
const prisma = new PrismaClient();

// POST /ai/generate
router.post('/generate', authMiddleware, requireProviderAccess(), async (req: AuthRequest, res: Response) => {
  try {
    const { prompt, provider, model } = req.body;
    if (!prompt) {
      return res.status(400).json({ error: 'INVALID_INPUT', message: 'Prompt parameter is required.' });
    }

    const userId = req.user!.id;
    const requestedProvider = (provider || 'groq').toString().toLowerCase();

    // Check saved API key in DB for user
    const savedKeyRecord = await prisma.userApiKey.findUnique({
      where: {
        userId_provider: {
          userId,
          provider: requestedProvider
        }
      }
    });

    let decryptedKey: string | null = null;
    if (savedKeyRecord) {
      try {
        decryptedKey = decryptApiKey(savedKeyRecord.encryptedKey, savedKeyRecord.iv, savedKeyRecord.authTag);
      } catch (e) {
        console.error('Failed to decrypt user API key:', e);
      }
    }

    // Record Usage Metering in DB
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0);

    await prisma.usageRecord.create({
      data: {
        userId,
        provider: requestedProvider,
        feature: 'generation',
        requestCount: 1,
        tokensUsed: Math.round(prompt.length / 4) + 500, // estimated tokens
        periodStart: startOfMonth,
        periodEnd: endOfMonth
      }
    });

    // Return structured simulated/proxied AI response with metadata
    return res.json({
      success: true,
      provider: requestedProvider,
      model: model || 'default',
      userHasCustomKey: Boolean(decryptedKey),
      message: 'AI generation request validated and authorized by backend entitlement engine.'
    });
  } catch (err: any) {
    console.error('AI Routing Error:', err);
    return res.status(500).json({ error: 'SERVER_ERROR', message: err.message || 'AI generation failed.' });
  }
});

// POST /ai/stream
router.post('/stream', authMiddleware, requireProviderAccess(), async (req: AuthRequest, res: Response) => {
  return res.json({
    success: true,
    message: 'Stream authorization granted by backend entitlement engine.'
  });
});

export default router;
