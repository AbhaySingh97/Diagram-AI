import { Router, Response } from 'express';
import { PrismaClient } from '@prisma/client';
import { authMiddleware, AuthRequest } from '../middleware/authMiddleware';
import { createRazorpaySubscription, verifySubscriptionPaymentSignature, PLAN_RAZORPAY_MAP } from '../services/razorpayService';

const router = Router();
const prisma = new PrismaClient();

// POST /billing/create-subscription
router.post('/create-subscription', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const { plan } = req.body;
    if (!plan || !['BASIC', 'ENGINEER', 'PREMIUM'].includes(plan.toUpperCase())) {
      return res.status(400).json({
        error: 'INVALID_PLAN',
        message: 'Please specify a valid plan type: BASIC (₹79), ENGINEER (₹99), or PREMIUM (₹149).'
      });
    }

    const requestedPlan = plan.toUpperCase() as 'BASIC' | 'ENGINEER' | 'PREMIUM';
    const result = await createRazorpaySubscription(requestedPlan, req.user!.email);

    return res.json({
      message: `Razorpay subscription created for ${requestedPlan} plan.`,
      subscriptionId: result.subscriptionId,
      planId: result.planId,
      amount: result.amount,
      keyId: result.keyId,
      currency: 'INR'
    });
  } catch (err: any) {
    console.error('Create Subscription Error:', err);
    return res.status(500).json({ error: 'SERVER_ERROR', message: err.message || 'Failed to create subscription.' });
  }
});

// POST /billing/verify-subscription
router.post('/verify-subscription', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const { razorpayPaymentId, razorpaySubscriptionId, razorpaySignature, plan } = req.body;
    if (!razorpayPaymentId || !razorpaySubscriptionId || !razorpaySignature || !plan) {
      return res.status(400).json({
        error: 'INVALID_PAYMENT_DATA',
        message: 'razorpayPaymentId, razorpaySubscriptionId, razorpaySignature, and plan required.'
      });
    }

    const isValid = verifySubscriptionPaymentSignature(
      razorpayPaymentId,
      razorpaySubscriptionId,
      razorpaySignature
    );

    if (!isValid) {
      return res.status(400).json({
        error: 'PAYMENT_VERIFICATION_FAILED',
        message: 'Invalid Razorpay payment signature. Subscription activation denied.'
      });
    }

    const targetPlan = plan.toUpperCase();
    const planInfo = PLAN_RAZORPAY_MAP[targetPlan];
    const amountInPaise = (planInfo?.price || 79) * 100;

    const now = new Date();
    const expiryDate = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000); // 30 days

    // Atomic Database Update: Payment record + Subscription activation
    await prisma.$transaction([
      prisma.payment.upsert({
        where: { razorpayPaymentId },
        update: { status: 'captured' },
        create: {
          userId: req.user!.id,
          razorpayPaymentId,
          razorpaySubscriptionId,
          amount: amountInPaise,
          currency: 'INR',
          status: 'captured'
        }
      }),
      prisma.subscription.upsert({
        where: { userId: req.user!.id },
        update: {
          plan: targetPlan,
          status: 'ACTIVE',
          razorpaySubscriptionId,
          startDate: now,
          expiryDate,
          renewalDate: expiryDate,
          cancellationDate: null
        },
        create: {
          userId: req.user!.id,
          plan: targetPlan,
          status: 'ACTIVE',
          razorpaySubscriptionId,
          startDate: now,
          expiryDate,
          renewalDate: expiryDate
        }
      })
    ]);

    return res.json({
      message: `Payment verified successfully! Subscription activated for plan '${targetPlan}'.`,
      plan: targetPlan,
      status: 'ACTIVE',
      expiryDate
    });
  } catch (err: any) {
    console.error('Verify Subscription Error:', err);
    return res.status(500).json({ error: 'SERVER_ERROR', message: err.message || 'Payment verification failed.' });
  }
});

// POST /billing/cancel-subscription
router.post('/cancel-subscription', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const subscription = await prisma.subscription.findUnique({ where: { userId: req.user!.id } });
    if (!subscription || subscription.status !== 'ACTIVE' || subscription.plan === 'TRIAL') {
      return res.status(400).json({ error: 'NO_ACTIVE_SUBSCRIPTION', message: 'No active paid subscription found to cancel.' });
    }

    const now = new Date();
    await prisma.subscription.update({
      where: { userId: req.user!.id },
      data: {
        status: 'CANCELLED',
        cancellationDate: now
      }
    });

    return res.json({
      message: 'Subscription cancelled. Access remains available until end of current billing period.',
      expiryDate: subscription.expiryDate
    });
  } catch (err: any) {
    return res.status(500).json({ error: 'SERVER_ERROR', message: err.message });
  }
});

// GET /billing/payments
router.get('/payments', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const payments = await prisma.payment.findMany({
      where: { userId: req.user!.id },
      orderBy: { createdAt: 'desc' }
    });

    return res.json(payments);
  } catch (err: any) {
    return res.status(500).json({ error: 'SERVER_ERROR', message: err.message });
  }
});

export default router;
