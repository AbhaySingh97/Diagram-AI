import assert from 'assert';
import { evaluateUserEntitlement, PLAN_CONFIGS } from '../src/services/entitlementService';
import { encryptApiKey, decryptApiKey } from '../src/services/cryptoService';
import { verifySubscriptionPaymentSignature, verifyWebhookSignature } from '../src/services/razorpayService';
import { env } from '../src/config/env';

async function runSecurityAndEntitlementTests() {
  console.log('----------------------------------------------------');
  console.log('🧪 RUNNING PRODUCTION SECURITY & ENTITLEMENT TESTS');
  console.log('----------------------------------------------------\n');

  let passed = 0;
  let failed = 0;

  function test(name: string, fn: () => void) {
    try {
      fn();
      console.log(`  ✅ PASSED: ${name}`);
      passed++;
    } catch (err: any) {
      console.error(`  ❌ FAILED: ${name}`);
      console.error(`     Reason: ${err.message}`);
      failed++;
    }
  }

  // ── TEST 1: FREE TRIAL 24-HOUR CALCULATIONS ──────────────────────
  test('Free Trial expiration is strictly calculated server-side (24h limit)', () => {
    const now = new Date();
    const activeTrialDate = new Date(now.getTime() + 12 * 60 * 60 * 1000); // 12 hours remaining
    const expiredTrialDate = new Date(now.getTime() - 1 * 60 * 60 * 1000); // 1 hour expired

    const activeEval = evaluateUserEntitlement(null, {
      trialStartedAt: new Date(now.getTime() - 12 * 60 * 60 * 1000),
      trialExpiresAt: activeTrialDate,
      trialUsed: true
    });
    assert.strictEqual(activeEval.is_active, true);
    assert.strictEqual(activeEval.plan, 'TRIAL');
    assert.strictEqual(activeEval.trial_expired, false);

    const expiredEval = evaluateUserEntitlement(null, {
      trialStartedAt: new Date(now.getTime() - 25 * 60 * 60 * 1000),
      trialExpiresAt: expiredTrialDate,
      trialUsed: true
    });
    assert.strictEqual(expiredEval.is_active, false);
    assert.strictEqual(expiredEval.trial_expired, true);
    assert.strictEqual(expiredEval.entitlements.monthly_usage_limit, 0);
  });

  // ── TEST 2: FREE TRIAL FEATURE LOCKS ──────────────────────────────
  test('Free Trial users are strictly blocked from Import, Export, Drawio, PDF & Word uploads', () => {
    const trialPlan = PLAN_CONFIGS.TRIAL;
    assert.strictEqual(trialPlan.import_enabled, false, 'Import must be false on Trial');
    assert.strictEqual(trialPlan.export_enabled, false, 'Export must be false on Trial');
    assert.strictEqual(trialPlan.drawio_enabled, false, 'Drawio must be false on Trial');
    assert.strictEqual(trialPlan.pdf_upload_enabled, false, 'PDF upload must be false on Trial');
    assert.strictEqual(trialPlan.word_upload_enabled, false, 'Word upload must be false on Trial');
    assert.strictEqual(trialPlan.cloud_storage_enabled, false, 'Cloud storage must be false on Trial');
    assert.strictEqual(trialPlan.local_models_enabled, false, 'Local models must be false on Trial');
    assert.deepStrictEqual(trialPlan.allowed_llm_providers, ['groq'], 'Only Groq allowed on Trial');
  });

  // ── TEST 3: BASIC PLAN PERMISSIONS & LOCKS ─────────────────────────
  test('Basic Plan (₹79) allows Groq, Google, OpenRouter, Import & Export, but blocks Local Models & PDF Upload', () => {
    const basicPlan = PLAN_CONFIGS.BASIC;
    assert.strictEqual(basicPlan.price_inr, 79);
    assert.strictEqual(basicPlan.import_enabled, true);
    assert.strictEqual(basicPlan.export_enabled, true);
    assert.strictEqual(basicPlan.drawio_enabled, true);
    assert.strictEqual(basicPlan.local_models_enabled, false, 'Local models blocked on Basic');
    assert.strictEqual(basicPlan.pdf_upload_enabled, false, 'PDF upload blocked on Basic');
    assert.strictEqual(basicPlan.cloud_storage_enabled, false, 'Cloud storage blocked on Basic');
    assert.ok(basicPlan.allowed_llm_providers.includes('google'));
    assert.ok(basicPlan.allowed_llm_providers.includes('openrouter'));
    assert.strictEqual(basicPlan.allowed_llm_providers.includes('lmstudio'), false);
  });

  // ── TEST 4: ENGINEER PLAN LOCAL MODEL ACCESS ───────────────────────
  test('Engineer Plan (₹99) allows Local Models (LM Studio & Ollama)', () => {
    const engPlan = PLAN_CONFIGS.ENGINEER;
    assert.strictEqual(engPlan.price_inr, 99);
    assert.strictEqual(engPlan.local_models_enabled, true, 'Local models MUST be allowed on Engineer');
    assert.ok(engPlan.allowed_llm_providers.includes('lmstudio'));
    assert.ok(engPlan.allowed_llm_providers.includes('ollama'));
    assert.strictEqual(engPlan.pdf_upload_enabled, false, 'PDF upload blocked on Engineer');
  });

  // ── TEST 5: PREMIUM PLAN COMPLETE ACCESS ─────────────────────────
  test('Premium Plan (₹149) grants complete access to PDF upload, Word upload, Cloud storage & all providers', () => {
    const premPlan = PLAN_CONFIGS.PREMIUM;
    assert.strictEqual(premPlan.price_inr, 149);
    assert.strictEqual(premPlan.pdf_upload_enabled, true);
    assert.strictEqual(premPlan.word_upload_enabled, true);
    assert.strictEqual(premPlan.cloud_storage_enabled, true);
    assert.strictEqual(premPlan.advanced_features_enabled, true);
    assert.strictEqual(premPlan.local_models_enabled, true);
    assert.strictEqual(premPlan.monthly_usage_limit, 10000);
  });

  // ── TEST 6: AES-256-GCM API KEY ENCRYPTION ────────────────────────
  test('User API keys are encrypted with AES-256-GCM and decrypted only inside authorized backend execution', () => {
    const secretApiKey = 'gsk_LiveProductionGroqApiKey99999';
    const encrypted = encryptApiKey(secretApiKey);
    assert.notStrictEqual(encrypted.encryptedKey, secretApiKey);

    const decrypted = decryptApiKey(encrypted.encryptedKey, encrypted.iv, encrypted.authTag);
    assert.strictEqual(decrypted, secretApiKey);
  });

  // ── TEST 7: RAZORPAY SUBSCRIPTION SIGNATURE & WEBHOOK VERIFICATION ──
  test('Razorpay subscription payment signatures are verified with HMAC SHA256', () => {
    // Generate valid HMAC SHA256 signature
    const realSignature = require('crypto')
      .createHmac('sha256', env.RAZORPAY_KEY_SECRET)
      .update('pay_123|sub_mock_456')
      .digest('hex');

    const isRealSigValid = verifySubscriptionPaymentSignature('pay_123', 'sub_mock_456', realSignature);
    assert.strictEqual(isRealSigValid, true);

    const isTamperedInvalid = verifySubscriptionPaymentSignature('pay_123', 'sub_mock_456', 'sig_tampered_fake');
    assert.strictEqual(isTamperedInvalid, false);

    const testPayload = '{"event":"subscription.charged"}';
    const secret = env.RAZORPAY_WEBHOOK_SECRET || 'mockWebhookSecretKeyabcde';
    const validSignature = require('crypto')
      .createHmac('sha256', secret)
      .update(testPayload)
      .digest('hex');

    const isWebhookValid = verifyWebhookSignature(testPayload, validSignature);
    assert.strictEqual(isWebhookValid, true);

    const isFakeWebhookInvalid = verifyWebhookSignature(testPayload, 'fake_webhook_sig');
    assert.strictEqual(isFakeWebhookInvalid, false);
  });

  console.log('\n----------------------------------------------------');
  console.log(`📊 TEST SUMMARY: ${passed} PASSED, ${failed} FAILED`);
  console.log('----------------------------------------------------\n');

  if (failed > 0) {
    process.exit(1);
  }
}

runSecurityAndEntitlementTests().catch(console.error);
