import crypto from 'crypto';
import { createRazorpayOrder, verifyPaymentSignature } from '../src/services/razorpayService';
import { env } from '../src/config/env';

async function runRazorpayTests() {
  console.log('🧪 Starting Razorpay Standard Checkout Integration Tests...\n');

  // Test 1: Create Order via Razorpay SDK with real test credentials
  console.log('Test 1: Creating Razorpay Order for BASIC Plan (₹79)...');
  try {
    const order = await createRazorpayOrder({
      amountInRupees: 79,
      notes: { plan: 'BASIC', test: 'true' }
    });

    console.log('✅ Order created successfully:');
    console.log(`   Order ID: ${order.order_id}`);
    console.log(`   Amount: ${order.amount} paise (₹${order.amount / 100})`);
    console.log(`   Currency: ${order.currency}`);
    console.log(`   Key ID: ${order.keyId}\n`);

    if (!order.order_id || !order.order_id.startsWith('order_')) {
      throw new Error(`Expected order ID to start with 'order_', got ${order.order_id}`);
    }

    // Test 2: Valid Signature Verification
    console.log('Test 2: Verifying valid HMAC-SHA256 signature...');
    const dummyPaymentId = 'pay_test_' + Date.now();
    const validSignature = crypto
      .createHmac('sha256', env.RAZORPAY_KEY_SECRET)
      .update(`${order.order_id}|${dummyPaymentId}`)
      .digest('hex');

    const isValid = verifyPaymentSignature(order.order_id, dummyPaymentId, validSignature);
    if (isValid) {
      console.log('✅ Valid signature correctly verified (Returned true)\n');
    } else {
      throw new Error('Valid signature verification failed!');
    }

    // Test 3: Tampered / Invalid Signature Verification
    console.log('Test 3: Verifying invalid/tampered signature rejection...');
    const fakeSignature = 'invalid_signature_1234567890abcdef';
    const isInvalidRejected = !verifyPaymentSignature(order.order_id, dummyPaymentId, fakeSignature);
    if (isInvalidRejected) {
      console.log('✅ Tampered signature correctly rejected (Returned false)\n');
    } else {
      throw new Error('Tampered signature was improperly accepted!');
    }

    // Test 4: Missing Fields
    console.log('Test 4: Verifying missing fields rejection...');
    const isMissingRejected = !verifyPaymentSignature('', dummyPaymentId, validSignature);
    if (isMissingRejected) {
      console.log('✅ Missing fields correctly rejected (Returned false)\n');
    } else {
      throw new Error('Missing fields was improperly accepted!');
    }

    console.log('🎉 ALL RAZORPAY INTEGRATION TESTS PASSED SUCCESSFULLY!');
  } catch (err: any) {
    console.error('❌ Test failed with error:', err.message || err);
    process.exit(1);
  }
}

runRazorpayTests();
