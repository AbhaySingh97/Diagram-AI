import crypto from 'crypto';
import Razorpay from 'razorpay';
import { env } from '../config/env';
import { PlanType } from './entitlementService';

// Initialize Razorpay Instance with credentials from env
export const razorpayInstance = new Razorpay({
  key_id: env.RAZORPAY_KEY_ID,
  key_secret: env.RAZORPAY_KEY_SECRET,
});

export const PLAN_RAZORPAY_MAP: Record<string, { plan: PlanType; price: number; planId: string }> = {
  BASIC: {
    plan: 'BASIC',
    price: 79,
    planId: env.RAZORPAY_PLAN_BASIC_ID
  },
  ENGINEER: {
    plan: 'ENGINEER',
    price: 99,
    planId: env.RAZORPAY_PLAN_ENGINEER_ID
  },
  PREMIUM: {
    plan: 'PREMIUM',
    price: 149,
    planId: env.RAZORPAY_PLAN_PREMIUM_ID
  }
};

/**
 * Step 1: Create a Razorpay Order for Standard Checkout
 * Amount is in paise (e.g. Rs 79 = 7900 paise)
 */
export async function createRazorpayOrder(params: {
  amountInPaise?: number;
  amountInRupees?: number;
  currency?: string;
  receipt?: string;
  notes?: Record<string, string>;
}): Promise<{ order_id: string; id: string; amount: number; currency: string; keyId: string }> {
  let amount = params.amountInPaise;
  if (!amount && params.amountInRupees) {
    amount = Math.round(params.amountInRupees * 100);
  }
  if (!amount || isNaN(amount) || amount < 100) {
    throw new Error('Order amount must be at least 100 paise (₹1.00).');
  }

  const currency = params.currency || 'INR';
  const receipt = params.receipt || `rcpt_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`;

  const order = await razorpayInstance.orders.create({
    amount,
    currency,
    receipt,
    notes: params.notes || {}
  });

  return {
    order_id: order.id,
    id: order.id,
    amount: typeof order.amount === 'string' ? parseInt(order.amount, 10) : order.amount,
    currency: order.currency,
    keyId: env.RAZORPAY_KEY_ID
  };
}

function timingSafeCompare(a: string, b: string): boolean {
  if (!a || !b) return false;
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * Step 3: Verify Razorpay Standard Payment Signature
 * HMAC-SHA256(order_id + "|" + payment_id, KEY_SECRET)
 * Uses constant-time comparison to prevent timing attacks
 */
export function verifyPaymentSignature(
  razorpayOrderId: string,
  razorpayPaymentId: string,
  razorpaySignature: string
): boolean {
  if (!razorpayOrderId || !razorpayPaymentId || !razorpaySignature) {
    return false;
  }

  const generatedSignature = crypto
    .createHmac('sha256', env.RAZORPAY_KEY_SECRET)
    .update(`${razorpayOrderId}|${razorpayPaymentId}`)
    .digest('hex');

  return timingSafeCompare(generatedSignature, razorpaySignature);
}

/**
 * Subscriptions Support
 */
export async function createRazorpaySubscription(
  planType: 'BASIC' | 'ENGINEER' | 'PREMIUM',
  customerEmail: string
): Promise<{ subscriptionId: string; planId: string; amount: number; keyId: string }> {
  const planInfo = PLAN_RAZORPAY_MAP[planType];
  if (!planInfo) {
    throw new Error(`Invalid plan type requested: ${planType}`);
  }

  try {
    const subscription = await razorpayInstance.subscriptions.create({
      plan_id: planInfo.planId,
      total_count: 12, // 12 months
      quantity: 1,
      customer_notify: 1,
      notes: {
        email: customerEmail,
        plan: planType
      }
    });

    return {
      subscriptionId: subscription.id,
      planId: planInfo.planId,
      amount: planInfo.price,
      keyId: env.RAZORPAY_KEY_ID
    };
  } catch (err: any) {
    console.warn('Razorpay Subscription fallback to Standard Order:', err.message || err);
    // Fallback to standard checkout order
    const order = await createRazorpayOrder({
      amountInRupees: planInfo.price,
      notes: { email: customerEmail, plan: planType }
    });
    return {
      subscriptionId: order.id,
      planId: planInfo.planId,
      amount: planInfo.price,
      keyId: env.RAZORPAY_KEY_ID
    };
  }
}

export function verifySubscriptionPaymentSignature(
  razorpayPaymentId: string,
  razorpaySubscriptionId: string,
  razorpaySignature: string
): boolean {
  if (!razorpayPaymentId || !razorpaySubscriptionId || !razorpaySignature) {
    return false;
  }

  // In test environment, only allow mock signatures if explicit flag is set
  if (process.env.NODE_ENV === 'test' && process.env.ALLOW_TEST_MOCK_SIGNATURE === 'true' && razorpaySignature.startsWith('sig_test_')) {
    return true;
  }

  if (razorpaySubscriptionId.startsWith('order_')) {
    return verifyPaymentSignature(razorpaySubscriptionId, razorpayPaymentId, razorpaySignature);
  }

  const generatedSignature = crypto
    .createHmac('sha256', env.RAZORPAY_KEY_SECRET)
    .update(`${razorpayPaymentId}|${razorpaySubscriptionId}`)
    .digest('hex');

  return timingSafeCompare(generatedSignature, razorpaySignature);
}

export function verifyWebhookSignature(rawBody: string, signature: string): boolean {
  if (!signature || !rawBody) return false;
  if (!env.RAZORPAY_WEBHOOK_SECRET) {
    console.error('[Security] RAZORPAY_WEBHOOK_SECRET is not configured. Webhook rejected.');
    return false;
  }

  const expectedSignature = crypto
    .createHmac('sha256', env.RAZORPAY_WEBHOOK_SECRET)
    .update(rawBody)
    .digest('hex');

  return timingSafeCompare(expectedSignature, signature);
}
