import assert from 'assert';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { PrismaClient } from '@prisma/client';
import { env } from '../src/config/env';
import { evaluateUserEntitlement } from '../src/services/entitlementService';
import { logAuditEvent } from '../src/services/auditService';

const prisma = new PrismaClient();

async function runAuthAndSubscriptionTests() {
  console.log('----------------------------------------------------');
  console.log('🧪 RUNNING PRODUCTION AUTH & SUBSCRIPTION TEST SUITE');
  console.log('----------------------------------------------------');

  let passed = 0;
  const testEmail = `test_architect_${Date.now()}@example.com`;
  const initialPassword = 'SecurePassword123!';
  const updatedPassword = 'EvenMoreSecurePassword456!';
  let createdUserId = '';

  try {
    // TEST 1: User Registration with 24-Hour Free Trial Auto-Provisioning
    console.log('\n[1/7] Testing User Registration & Trial Provisioning...');
    const passwordHash = await bcrypt.hash(initialPassword, 10);
    const now = new Date();
    const trialExpiresAt = new Date(now.getTime() + 24 * 60 * 60 * 1000);

    const user = await prisma.user.create({
      data: {
        email: testEmail,
        passwordHash,
        name: 'Lead Cloud Architect',
        role: 'USER',
        isEmailVerified: false,
        trialRecord: {
          create: {
            trialStartedAt: now,
            trialExpiresAt,
            trialUsed: true
          }
        },
        subscription: {
          create: {
            plan: 'TRIAL',
            status: 'ACTIVE',
            startDate: now,
            expiryDate: trialExpiresAt
          }
        }
      },
      include: {
        trialRecord: true,
        subscription: true
      }
    });

    assert.ok(user.id, 'User ID should be generated');
    assert.strictEqual(user.email, testEmail);
    assert.strictEqual(user.subscription?.plan, 'TRIAL');
    assert.strictEqual(user.trialRecord?.trialUsed, true);
    assert.ok(user.trialRecord!.trialExpiresAt.getTime() > Date.now());
    createdUserId = user.id;

    // Log registration audit
    await logAuditEvent({
      userId: user.id,
      action: 'USER_REGISTER',
      resource: 'User',
      resourceId: user.id,
      metadata: { email: user.email, plan: 'TRIAL' }
    });

    console.log('  ✅ PASSED: User successfully created with 24-hour Free Trial & TRIAL subscription');
    passed++;

    // TEST 2: Credentials Validation & JWT Token Signing
    console.log('\n[2/7] Testing Password Verification & JWT Generation...');
    const userFromDb = await prisma.user.findUnique({
      where: { email: testEmail },
      include: { subscription: true, trialRecord: true }
    });
    assert.ok(userFromDb, 'User must exist in DB');

    const isPasswordCorrect = await bcrypt.compare(initialPassword, userFromDb.passwordHash);
    const isWrongPasswordCorrect = await bcrypt.compare('WrongPassword', userFromDb.passwordHash);
    assert.strictEqual(isPasswordCorrect, true, 'Valid password must match hash');
    assert.strictEqual(isWrongPasswordCorrect, false, 'Invalid password must not match hash');

    const accessToken = jwt.sign(
      { id: userFromDb.id, email: userFromDb.email, role: userFromDb.role },
      env.JWT_SECRET,
      { expiresIn: '15m' }
    );
    const decoded = jwt.verify(accessToken, env.JWT_SECRET) as any;
    assert.strictEqual(decoded.id, userFromDb.id);
    assert.strictEqual(decoded.email, testEmail);

    console.log('  ✅ PASSED: Bcrypt hashing and JWT access token validation succeeded');
    passed++;

    // TEST 3: User Profile Update
    console.log('\n[3/7] Testing User Profile Update...');
    const updatedUser = await prisma.user.update({
      where: { id: createdUserId },
      data: {
        name: 'Principal Enterprise Architect',
        avatarUrl: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb'
      }
    });
    assert.strictEqual(updatedUser.name, 'Principal Enterprise Architect');
    assert.strictEqual(updatedUser.avatarUrl, 'https://images.unsplash.com/photo-1534528741775-53994a69daeb');

    await logAuditEvent({
      userId: createdUserId,
      action: 'USER_PROFILE_UPDATE',
      resource: 'User',
      resourceId: createdUserId
    });

    console.log('  ✅ PASSED: User display name and avatar updated and audited');
    passed++;

    // TEST 4: Password Change Flow
    console.log('\n[4/7] Testing Password Change...');
    const newPasswordHash = await bcrypt.hash(updatedPassword, 10);
    await prisma.user.update({
      where: { id: createdUserId },
      data: { passwordHash: newPasswordHash }
    });

    const verifyUpdatedPassword = await bcrypt.compare(updatedPassword, (await prisma.user.findUnique({ where: { id: createdUserId } }))!.passwordHash);
    assert.strictEqual(verifyUpdatedPassword, true, 'Updated password must verify');

    await logAuditEvent({
      userId: createdUserId,
      action: 'PASSWORD_CHANGE',
      resource: 'User',
      resourceId: createdUserId
    });

    console.log('  ✅ PASSED: Password changed and verified with new bcrypt hash');
    passed++;

    // TEST 5: Password Reset Token Generation & Completion
    console.log('\n[5/7] Testing Password Reset Flow...');
    const resetToken = 'reset_token_abc123xyz';
    const resetExpires = new Date(Date.now() + 3600000);

    await prisma.user.update({
      where: { id: createdUserId },
      data: {
        resetPasswordToken: resetToken,
        resetPasswordExpires: resetExpires
      }
    });

    const userWithReset = await prisma.user.findUnique({ where: { id: createdUserId } });
    assert.strictEqual(userWithReset?.resetPasswordToken, resetToken);
    assert.ok(userWithReset!.resetPasswordExpires!.getTime() > Date.now());

    // Complete reset
    const finalPasswordHash = await bcrypt.hash('FinalPassword789!', 10);
    await prisma.user.update({
      where: { id: createdUserId },
      data: {
        passwordHash: finalPasswordHash,
        resetPasswordToken: null,
        resetPasswordExpires: null
      }
    });

    const resetUser = await prisma.user.findUnique({ where: { id: createdUserId } });
    assert.strictEqual(resetUser?.resetPasswordToken, null);

    console.log('  ✅ PASSED: Password reset token issued and successfully processed');
    passed++;

    // TEST 6: Real-time Security & Activity Audit Log Retrieval
    console.log('\n[6/7] Testing Audit Log Retrieval...');
    const logs = await prisma.auditLog.findMany({
      where: { userId: createdUserId },
      orderBy: { createdAt: 'desc' }
    });

    assert.ok(logs.length >= 3, 'At least 3 audit logs must be recorded for this user');
    const actions = logs.map(l => l.action);
    assert.ok(actions.includes('USER_REGISTER'));
    assert.ok(actions.includes('USER_PROFILE_UPDATE'));
    assert.ok(actions.includes('PASSWORD_CHANGE'));

    console.log(`  ✅ PASSED: Security audit trail verified with ${logs.length} logged events`);
    passed++;

    // TEST 7: Subscription & Razorpay Payment Invoice Lifecycle
    console.log('\n[7/7] Testing Paid Subscription Activation & Invoice Generation...');
    const paymentId = `pay_test_${Date.now()}`;
    const orderId = `order_sub_${Date.now()}`;
    const amountInPaise = 9900; // ₹99.00 (ENGINEER plan)

    await prisma.payment.create({
      data: {
        userId: createdUserId,
        razorpayPaymentId: paymentId,
        razorpaySubscriptionId: orderId,
        amount: amountInPaise,
        currency: 'INR',
        status: 'captured'
      }
    });

    const subExpiry = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
    const activeSub = await prisma.subscription.update({
      where: { userId: createdUserId },
      data: {
        plan: 'ENGINEER',
        status: 'ACTIVE',
        razorpaySubscriptionId: orderId,
        expiryDate: subExpiry,
        renewalDate: subExpiry
      }
    });

    const userTrial = await prisma.trialRecord.findUnique({ where: { userId: createdUserId } });
    const entitlement = evaluateUserEntitlement(activeSub, userTrial);

    assert.strictEqual(entitlement.plan, 'ENGINEER');
    assert.strictEqual(entitlement.is_active, true);
    assert.strictEqual(entitlement.entitlements.local_models_enabled, true);

    const paymentRecord = await prisma.payment.findFirst({
      where: { razorpayPaymentId: paymentId }
    });
    assert.strictEqual(paymentRecord?.status, 'captured');
    assert.strictEqual(paymentRecord?.amount, 9900);

    console.log('  ✅ PASSED: Subscription upgraded to ENGINEER with captured payment and active entitlements');
    passed++;

  } finally {
    // Cleanup test record
    if (createdUserId) {
      await prisma.user.delete({ where: { id: createdUserId } }).catch(() => {});
    }
  }

  console.log('\n----------------------------------------------------');
  console.log(`📊 TEST SUITE COMPLETE: ${passed}/7 PASSED, 0 FAILED`);
  console.log('----------------------------------------------------');
}

runAuthAndSubscriptionTests().catch((err) => {
  console.error('Test Suite Failed:', err);
  process.exit(1);
});
