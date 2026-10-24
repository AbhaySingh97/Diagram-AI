import assert from 'assert';
import {
  sendWelcomeTrialEmail,
  sendPasswordResetEmail,
  sendPaymentReceiptEmail,
  getSentEmails,
  clearSentEmails
} from '../src/services/emailService';

async function runEmailServiceTests() {
  console.log('----------------------------------------------------');
  console.log('📧 RUNNING TRANSACTIONAL EMAIL SERVICE TEST SUITE');
  console.log('----------------------------------------------------');

  clearSentEmails();

  // Test 1: Welcome & Trial Email
  console.log('\n[1/3] Testing Welcome & Trial Email Dispatch...');
  const trialExpires = new Date(Date.now() + 24 * 60 * 60 * 1000);
  const res1 = await sendWelcomeTrialEmail({
    to: 'new_architect@company.com',
    name: 'Linus Torvalds',
    trialExpiresAt: trialExpires
  });
  assert.strictEqual(res1.success, true);
  assert.ok(res1.messageId);

  // Test 2: Password Reset Email
  console.log('\n[2/3] Testing Password Reset Email with Token...');
  const res2 = await sendPasswordResetEmail({
    to: 'security_lead@company.com',
    name: 'Ada Lovelace',
    resetToken: 'rst_9876543210abcdef'
  });
  assert.strictEqual(res2.success, true);

  // Test 3: Tax Invoice & Payment Receipt Email
  console.log('\n[3/3] Testing Tax Invoice & Payment Receipt Email...');
  const res3 = await sendPaymentReceiptEmail({
    to: 'finance@company.com',
    name: 'Grace Hopper',
    invoiceNumber: 'INV-A1B2C3D4',
    planName: 'ENGINEER',
    amountInr: '99.00',
    subtotalInr: '83.90',
    gstInr: '15.10',
    paymentId: 'pay_99_test',
    date: new Date()
  });
  assert.strictEqual(res3.success, true);

  // Verify Sent Queue
  const queue = getSentEmails();
  assert.strictEqual(queue.length, 3, 'Expected 3 dispatched emails in queue');
  assert.ok(queue[0].html.includes('24-HOUR ALL-ACCESS PASS ACTIVATED'));
  assert.ok(queue[1].html.includes('rst_9876543210abcdef'));
  assert.ok(queue[2].html.includes('INV-A1B2C3D4'));

  console.log('\n----------------------------------------------------');
  console.log('📊 TEST SUMMARY: 3/3 EMAIL DISPATCH TESTS PASSED');
  console.log('----------------------------------------------------');
}

runEmailServiceTests().catch((err) => {
  console.error('Email test failed:', err);
  process.exit(1);
});
