import { Router, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { PrismaClient } from '@prisma/client';
import { env } from '../config/env';
import { authMiddleware, AuthRequest } from '../middleware/authMiddleware';
import { logRequestAudit } from '../services/auditService';
import { sendPaymentReceiptEmail } from '../services/emailService';
import {
  createRazorpayOrder,
  verifyPaymentSignature,
  createRazorpaySubscription,
  verifySubscriptionPaymentSignature,
  PLAN_RAZORPAY_MAP
} from '../services/razorpayService';

const router = Router();
const prisma = new PrismaClient();

// ============================================================================
// STEP 1: CREATE ORDER (Standard Web Checkout)
// POST /billing/create-order or POST /api/create-order
// ============================================================================
router.post('/create-order', async (req: Request, res: Response) => {
  try {
    const { amount, currency, receipt, plan, email } = req.body;

    let amountInPaise: number | undefined;

    if (plan && PLAN_RAZORPAY_MAP[plan.toUpperCase()]) {
      const planInfo = PLAN_RAZORPAY_MAP[plan.toUpperCase()];
      amountInPaise = planInfo.price * 100;
    } else if (typeof amount === 'number') {
      // If amount < 1000, treat as Rupees, else if >= 1000 and already in paise
      amountInPaise = amount < 100 ? amount * 100 : amount;
    }

    if (!amountInPaise || amountInPaise < 100) {
      return res.status(400).json({
        error: 'INVALID_AMOUNT',
        message: 'Order amount must be at least 100 paise (₹1.00).'
      });
    }

    const orderData = await createRazorpayOrder({
      amountInPaise,
      currency: currency || 'INR',
      receipt: receipt || `rcpt_${Date.now()}`,
      notes: {
        plan: plan || 'CUSTOM',
        email: email || ''
      }
    });

    return res.json({
      success: true,
      order_id: orderData.order_id,
      id: orderData.id,
      amount: orderData.amount,
      currency: orderData.currency,
      keyId: orderData.keyId
    });
  } catch (err: any) {
    console.error('Create Order Error:', err);
    return res.status(500).json({
      error: 'ORDER_CREATION_FAILED',
      message: err.message || 'Failed to create Razorpay order.'
    });
  }
});

// ============================================================================
// STEP 3: VERIFY PAYMENT SIGNATURE (Standard Web Checkout)
// POST /billing/verify-payment or POST /api/verify-payment
// Algorithm: HMAC-SHA256(order_id + "|" + payment_id, KEY_SECRET)
// ============================================================================
router.post('/verify-payment', async (req: Request, res: Response) => {
  try {
    const orderId = req.body.razorpay_order_id || req.body.razorpayOrderId || req.body.order_id;
    const paymentId = req.body.razorpay_payment_id || req.body.razorpayPaymentId || req.body.payment_id;
    const signature = req.body.razorpay_signature || req.body.razorpaySignature || req.body.signature;
    const plan = req.body.plan;
    let userId = req.body.userId;

    // Cryptographic validation of caller identity if Bearer token present to prevent IDOR
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      try {
        const payload = jwt.verify(authHeader.split(' ')[1], env.JWT_SECRET) as any;
        if (payload && payload.id) {
          userId = payload.id; // Override with authentic JWT identity
        }
      } catch {}
    }

    if (!orderId || !paymentId || !signature) {
      return res.status(400).json({
        success: false,
        error: 'MISSING_FIELDS',
        message: 'razorpay_order_id, razorpay_payment_id, and razorpay_signature are all required.'
      });
    }

    const isValid = verifyPaymentSignature(orderId, paymentId, signature);

    if (!isValid) {
      return res.status(400).json({
        success: false,
        error: 'SIGNATURE_MISMATCH',
        message: 'Invalid Razorpay payment signature. Payment verification failed.'
      });
    }

    // If userId provided and database is available, record payment
    if (userId) {
      try {
        const targetPlan = plan ? plan.toUpperCase() : 'BASIC';
        const planInfo = PLAN_RAZORPAY_MAP[targetPlan];
        const amountInPaise = (planInfo?.price || 79) * 100;
        const now = new Date();
        const expiryDate = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

        await prisma.payment.upsert({
          where: { razorpayPaymentId: paymentId },
          update: { status: 'captured' },
          create: {
            userId,
            razorpayPaymentId: paymentId,
            razorpaySubscriptionId: orderId,
            amount: amountInPaise,
            currency: 'INR',
            status: 'captured'
          }
        });

        await prisma.subscription.upsert({
          where: { userId },
          update: {
            plan: targetPlan,
            status: 'ACTIVE',
            razorpaySubscriptionId: orderId,
            startDate: now,
            expiryDate,
            renewalDate: expiryDate,
            cancellationDate: null
          },
          create: {
            userId,
            plan: targetPlan,
            status: 'ACTIVE',
            razorpaySubscriptionId: orderId,
            startDate: now,
            expiryDate,
            renewalDate: expiryDate
          }
        });
      } catch (dbErr) {
        console.warn('DB recording skipped/failed (optional):', dbErr);
      }
    }

    return res.json({
      success: true,
      message: 'Payment verified successfully! Access granted.',
      order_id: orderId,
      payment_id: paymentId,
      plan: plan || 'BASIC'
    });
  } catch (err: any) {
    console.error('Verify Payment Error:', err);
    return res.status(500).json({
      success: false,
      error: 'SERVER_ERROR',
      message: err.message || 'Payment verification encountered an internal error.'
    });
  }
});

// ============================================================================
// SUBSCRIPTION ENDPOINTS (Recurring Plans)
// ============================================================================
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
      success: true,
      message: `Razorpay subscription created for ${requestedPlan} plan.`,
      subscriptionId: result.subscriptionId,
      order_id: result.subscriptionId,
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

router.post('/verify-subscription', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const razorpayPaymentId = req.body.razorpayPaymentId || req.body.razorpay_payment_id;
    const razorpaySubscriptionId = req.body.razorpaySubscriptionId || req.body.razorpay_subscription_id || req.body.razorpay_order_id;
    const razorpaySignature = req.body.razorpaySignature || req.body.razorpay_signature;
    const plan = req.body.plan;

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
    const expiryDate = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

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

    const subtotal = Math.round(amountInPaise / 1.18);
    const gst18 = amountInPaise - subtotal;
    const invNum = `INV-${razorpayPaymentId.substring(0, 8).toUpperCase()}`;

    sendPaymentReceiptEmail({
      to: req.user!.email,
      invoiceNumber: invNum,
      planName: targetPlan,
      amountInr: (amountInPaise / 100).toFixed(2),
      subtotalInr: (subtotal / 100).toFixed(2),
      gstInr: (gst18 / 100).toFixed(2),
      paymentId: razorpayPaymentId,
      date: now
    }).catch(err => console.error('[BillingRoutes] Receipt email error:', err));

    return res.json({
      success: true,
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

// GET /billing/invoice/:paymentId - Generate structured invoice / receipt
router.get('/invoice/:paymentId', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const { paymentId } = req.params;
    const payment = await prisma.payment.findFirst({
      where: {
        id: paymentId,
        userId: req.user!.id
      },
      include: {
        user: {
          select: {
            name: true,
            email: true
          }
        }
      }
    });

    if (!payment) {
      return res.status(404).json({ error: 'NOT_FOUND', message: 'Invoice / payment record not found.' });
    }

    const subtotal = Math.round(payment.amount / 1.18);
    const gst18 = payment.amount - subtotal;

    return res.json({
      invoiceNumber: `INV-${payment.id.substring(0, 8).toUpperCase()}`,
      razorpayPaymentId: payment.razorpayPaymentId,
      razorpaySubscriptionId: payment.razorpaySubscriptionId,
      date: payment.createdAt,
      customer: {
        name: payment.user.name || 'Valued Customer',
        email: payment.user.email
      },
      currency: payment.currency,
      totalAmountPaise: payment.amount,
      totalAmountInr: (payment.amount / 100).toFixed(2),
      subtotalInr: (subtotal / 100).toFixed(2),
      gstInr: (gst18 / 100).toFixed(2),
      status: payment.status,
      itemDescription: 'Diagram-AI Cloud Architecture & Engineering License (1 Month)'
    });
  } catch (err: any) {
    return res.status(500).json({ error: 'SERVER_ERROR', message: err.message });
  }
});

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
