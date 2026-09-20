const RAZORPAY_KEY_ID = process.env.RAZORPAY_KEY_ID || 'rzp_test_TeIepAUMZ36akV';
const RAZORPAY_KEY_SECRET = process.env.RAZORPAY_KEY_SECRET || 'cmmuSwVUB2IMyMt5mMd9JVFd';

const PLAN_PRICES = {
  BASIC: 7900,
  ENGINEER: 9900,
  PREMIUM: 14900
};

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

    const { plan, amount, email, currency } = body || {};

    let amountInPaise = amount;
    if (plan && PLAN_PRICES[String(plan).toUpperCase()]) {
      amountInPaise = PLAN_PRICES[String(plan).toUpperCase()];
    } else if (typeof amount === 'number') {
      amountInPaise = amount < 100 ? amount * 100 : amount;
    }

    if (!amountInPaise || amountInPaise < 100) {
      return res.status(400).json({
        error: 'INVALID_AMOUNT',
        message: 'Order amount must be at least 100 paise (₹1.00).'
      });
    }

    const authHeader = 'Basic ' + Buffer.from(`${RAZORPAY_KEY_ID}:${RAZORPAY_KEY_SECRET}`).toString('base64');

    const razorpayRes = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': authHeader
      },
      body: JSON.stringify({
        amount: Math.round(amountInPaise),
        currency: currency || 'INR',
        receipt: `rcpt_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
        notes: {
          plan: plan || 'BASIC',
          email: email || ''
        }
      })
    });

    const orderData = await razorpayRes.json();

    if (!razorpayRes.ok || !orderData.id) {
      console.error('Razorpay API error:', orderData);
      return res.status(razorpayRes.status || 500).json({
        error: orderData.error?.code || 'ORDER_CREATION_FAILED',
        message: orderData.error?.description || 'Failed to create Razorpay order.'
      });
    }

    return res.status(200).json({
      success: true,
      order_id: orderData.id,
      id: orderData.id,
      amount: orderData.amount,
      currency: orderData.currency,
      keyId: RAZORPAY_KEY_ID
    });
  } catch (err) {
    console.error('Vercel create-order error:', err);
    return res.status(500).json({
      error: 'ORDER_CREATION_FAILED',
      message: err.message || 'Failed to create Razorpay order.'
    });
  }
};
