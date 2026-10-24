import { Router, Request, Response } from 'express';
import crypto from 'crypto';
import { PrismaClient } from '@prisma/client';
import { verifyWebhookSignature } from '../services/razorpayService';

const router = Router();
const prisma = new PrismaClient();

// POST /webhooks/razorpay
router.post('/razorpay', async (req: Request, res: Response) => {
  try {
    const signature = req.headers['x-razorpay-signature'] as string;
    const rawBody = (req as any).rawBody || JSON.stringify(req.body);

    // 1. Webhook Signature Verification (Strict Mandatory Check)
    if (!signature || !verifyWebhookSignature(rawBody, signature)) {
      console.warn('Razorpay Webhook Signature Verification Failed or Missing!');
      return res.status(400).json({ error: 'INVALID_SIGNATURE', message: 'Valid webhook signature required.' });
    }

    const payload = req.body;
    const eventType = payload.event;
    const eventId = payload.event_id || `evt_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`;

    // 2. Duplicate Webhook Protection (Idempotent Event Processing)
    const existing = await prisma.webhookEvent.findUnique({ where: { eventId } });
    if (existing) {
      // Event already processed — return HTTP 200 OK immediately
      return res.status(200).json({ message: 'Event already processed.' });
    }

    const payloadHash = crypto.createHash('sha256').update(rawBody).digest('hex');

    // 3. Process Trusted Event Types
    if (payload.contains && payload.contains.includes('subscription')) {
      const subData = payload.payload?.subscription?.entity;
      if (subData) {
        const razorpaySubscriptionId = subData.id;
        const customerEmail = subData.notes?.email;

        // Locate target subscription record
        let subRecord = await prisma.subscription.findUnique({
          where: { razorpaySubscriptionId }
        });

        if (!subRecord && customerEmail) {
          const user = await prisma.user.findUnique({ where: { email: customerEmail } });
          if (user) {
            subRecord = await prisma.subscription.findUnique({ where: { userId: user.id } });
          }
        }

        if (subRecord) {
          const now = new Date();
          const nextExpiry = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

          switch (eventType) {
            case 'subscription.charged':
            case 'subscription.activated':
              await prisma.subscription.update({
                where: { id: subRecord.id },
                data: {
                  status: 'ACTIVE',
                  expiryDate: nextExpiry,
                  renewalDate: nextExpiry
                }
              });
              break;

            case 'subscription.halted':
              await prisma.subscription.update({
                where: { id: subRecord.id },
                data: { status: 'HALTED' }
              });
              break;

            case 'subscription.cancelled':
              await prisma.subscription.update({
                where: { id: subRecord.id },
                data: { status: 'CANCELLED', cancellationDate: now }
              });
              break;

            case 'subscription.completed':
              await prisma.subscription.update({
                where: { id: subRecord.id },
                data: { status: 'EXPIRED' }
              });
              break;
          }
        }
      }
    }

    // 4. Record Webhook Event in DB to ensure idempotency
    await prisma.webhookEvent.create({
      data: {
        eventId,
        eventType: eventType || 'unknown',
        payloadHash,
        processed: true
      }
    });

    return res.status(200).json({ status: 'ok', eventId });
  } catch (err: any) {
    console.error('Webhook Processing Error:', err);
    return res.status(500).json({ error: 'WEBHOOK_ERROR', message: err.message });
  }
});

export default router;
