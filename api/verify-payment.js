const crypto = require('crypto');

const RAZORPAY_KEY_SECRET = process.env.RAZORPAY_KEY_SECRET || 'cmmuSwVUB2IMyMt5mMd9JVFd';

module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'METHOD_NOT_ALLOWED', message: 'Only POST requests are accepted.' });
  }

  try {
    let body = req.body;
    if (typeof body === 'string') {
      try {
        body = JSON.parse(body);
      } catch (e) {}
    }

    const {
      razorpay_order_id,
      razorpayOrderId,
      order_id,
      razorpay_payment_id,
      razorpayPaymentId,
      payment_id,
      razorpay_signature,
      razorpaySignature,
      signature,
      plan
    } = body || {};

    const finalOrderId = razorpay_order_id || razorpayOrderId || order_id;
    const finalPaymentId = razorpay_payment_id || razorpayPaymentId || payment_id;
    const finalSignature = razorpay_signature || razorpaySignature || signature;

    if (!finalOrderId || !finalPaymentId || !finalSignature) {
      return res.status(400).json({
        success: false,
        error: 'MISSING_FIELDS',
        message: 'razorpay_order_id, razorpay_payment_id, and razorpay_signature are required.'
      });
    }

    const generatedSignature = crypto
      .createHmac('sha256', RAZORPAY_KEY_SECRET)
      .update(`${finalOrderId}|${finalPaymentId}`)
      .digest('hex');

    if (generatedSignature !== finalSignature) {
      return res.status(400).json({
        success: false,
        error: 'SIGNATURE_MISMATCH',
        message: 'Invalid Razorpay signature. Verification failed.'
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Payment verified successfully!',
      order_id: finalOrderId,
      payment_id: finalPaymentId,
      plan: plan || 'BASIC'
    });
  } catch (err) {
    console.error('Vercel verify-payment error:', err);
    return res.status(500).json({
      success: false,
      error: 'SERVER_ERROR',
      message: err.message || 'Payment verification failed.'
    });
  }
};
