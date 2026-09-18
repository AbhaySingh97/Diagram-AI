import { Router, Response } from 'express';
import { PrismaClient } from '@prisma/client';
import { authMiddleware, adminOnlyMiddleware, AuthRequest } from '../middleware/authMiddleware';

const router = Router();
const prisma = new PrismaClient();

// Apply auth + adminOnly middleware to all admin endpoints
router.use(authMiddleware, adminOnlyMiddleware);

// GET /admin/users
router.get('/users', async (req: AuthRequest, res: Response) => {
  const users = await prisma.user.findMany({
    select: {
      id: true,
      email: true,
      role: true,
      isEmailVerified: true,
      createdAt: true,
      subscription: {
        select: { plan: true, status: true, expiryDate: true }
      },
      trialRecord: {
        select: { trialStartedAt: true, trialExpiresAt: true }
      }
    },
    orderBy: { createdAt: 'desc' }
  });
  return res.json(users);
});

// GET /admin/subscriptions
router.get('/subscriptions', async (req: AuthRequest, res: Response) => {
  const subscriptions = await prisma.subscription.findMany({
    include: {
      user: { select: { email: true } }
    },
    orderBy: { updatedAt: 'desc' }
  });
  return res.json(subscriptions);
});

// GET /admin/payments
router.get('/payments', async (req: AuthRequest, res: Response) => {
  const payments = await prisma.payment.findMany({
    include: {
      user: { select: { email: true } }
    },
    orderBy: { createdAt: 'desc' }
  });
  return res.json(payments);
});

// GET /admin/webhooks
router.get('/webhooks', async (req: AuthRequest, res: Response) => {
  const webhooks = await prisma.webhookEvent.findMany({
    orderBy: { createdAt: 'desc' },
    take: 50
  });
  return res.json(webhooks);
});

// POST /admin/subscription/modify
router.post('/subscription/modify', async (req: AuthRequest, res: Response) => {
  const { targetUserId, plan, status } = req.body;
  if (!targetUserId || !plan) {
    return res.status(400).json({ error: 'INVALID_INPUT', message: 'targetUserId and plan required.' });
  }

  const updated = await prisma.subscription.upsert({
    where: { userId: targetUserId },
    update: { plan, status: status || 'ACTIVE' },
    create: { userId: targetUserId, plan, status: status || 'ACTIVE' }
  });

  return res.json({ message: 'User subscription modified by admin.', subscription: updated });
});

export default router;
