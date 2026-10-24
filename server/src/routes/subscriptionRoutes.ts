import { Router, Response } from 'express';
import { PrismaClient } from '@prisma/client';
import { authMiddleware, AuthRequest } from '../middleware/authMiddleware';
import { attachUserEntitlement } from '../middleware/entitlementMiddleware';
import { encryptApiKey, maskApiKey } from '../services/cryptoService';
import { isProviderAllowed } from '../services/entitlementService';

const router = Router();
const prisma = new PrismaClient();

// GET /subscription/me
router.get('/me', authMiddleware, attachUserEntitlement, async (req: AuthRequest, res: Response) => {
  const entitlement = (req as any).entitlement;
  const userId = req.user!.id;

  const subscription = await prisma.subscription.findUnique({ where: { userId } });
  const trialRecord = await prisma.trialRecord.findUnique({ where: { userId } });

  const now = Date.now();
  let trialRemainingMs = 0;
  if (trialRecord?.trialExpiresAt) {
    trialRemainingMs = Math.max(0, new Date(trialRecord.trialExpiresAt).getTime() - now);
  }

  return res.json({
    user_id: userId,
    email: req.user!.email,
    plan: entitlement.plan,
    status: entitlement.status,
    is_active: entitlement.is_active,
    trial_expired: entitlement.trial_expired,
    trial_started_at: trialRecord?.trialStartedAt || null,
    trial_expires_at: trialRecord?.trialExpiresAt || null,
    trial_remaining_ms: trialRemainingMs,
    trial_remaining_hours: Math.ceil(trialRemainingMs / (1000 * 60 * 60)),
    renewal_date: subscription?.renewalDate || null,
    cancellation_date: subscription?.cancellationDate || null,
    features: entitlement.entitlements,
    reason: entitlement.reason || null
  });
});

// GET /subscription/features
router.get('/features', authMiddleware, attachUserEntitlement, async (req: AuthRequest, res: Response) => {
  const entitlement = (req as any).entitlement;
  return res.json(entitlement.entitlements);
});

// GET /subscription/usage
router.get('/usage', authMiddleware, attachUserEntitlement, async (req: AuthRequest, res: Response) => {
  const entitlement = (req as any).entitlement;
  const userId = req.user!.id;

  const now = new Date();
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

  const usageAggregate = await prisma.usageRecord.aggregate({
    where: {
      userId,
      createdAt: { gte: startOfMonth }
    },
    _sum: {
      requestCount: true,
      tokensUsed: true
    }
  });

  const requestsUsed = usageAggregate._sum.requestCount || 0;
  const tokensUsed = usageAggregate._sum.tokensUsed || 0;
  const requestLimit = entitlement.entitlements.monthly_usage_limit;

  return res.json({
    period_start: startOfMonth,
    requests_used: requestsUsed,
    request_limit: requestLimit,
    tokens_used: tokensUsed,
    percentage_used: requestLimit > 0 ? Math.min(100, Math.round((requestsUsed / requestLimit) * 100)) : 100
  });
});

// POST /subscription/api-key
router.post('/api-key', authMiddleware, attachUserEntitlement, async (req: AuthRequest, res: Response) => {
  try {
    const { provider, apiKey } = req.body;
    if (!provider || !apiKey) {
      return res.status(400).json({ error: 'INVALID_INPUT', message: 'Provider name and API key are required.' });
    }

    const entitlement = (req as any).entitlement;
    const normalizedProvider = provider.toLowerCase().trim();

    // Verify if provider is allowed on current user plan
    if (!isProviderAllowed(entitlement, normalizedProvider)) {
      return res.status(403).json({
        error: 'FEATURE_NOT_AVAILABLE',
        message: `Your current plan (${entitlement.plan}) does not allow saving API keys for '${normalizedProvider}'.`,
        required_plan: normalizedProvider === 'groq' ? 'TRIAL' : 'BASIC'
      });
    }

    // Encrypt API Key before saving
    const encrypted = encryptApiKey(apiKey.trim());

    await prisma.userApiKey.upsert({
      where: {
        userId_provider: {
          userId: req.user!.id,
          provider: normalizedProvider
        }
      },
      update: {
        encryptedKey: encrypted.encryptedKey,
        iv: encrypted.iv,
        authTag: encrypted.authTag
      },
      create: {
        userId: req.user!.id,
        provider: normalizedProvider,
        encryptedKey: encrypted.encryptedKey,
        iv: encrypted.iv,
        authTag: encrypted.authTag
      }
    });

    return res.json({
      message: `API key for '${normalizedProvider}' encrypted and saved securely.`,
      provider: normalizedProvider,
      maskedKey: maskApiKey(apiKey)
    });
  } catch (err: any) {
    return res.status(500).json({ error: 'SERVER_ERROR', message: err.message });
  }
});

// GET /subscription/api-keys
router.get('/api-keys', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const keys = await prisma.userApiKey.findMany({
      where: { userId: req.user!.id },
      select: { provider: true, createdAt: true }
    });

    return res.json(keys);
  } catch (err: any) {
    return res.status(500).json({ error: 'SERVER_ERROR', message: err.message });
  }
});

export default router;
